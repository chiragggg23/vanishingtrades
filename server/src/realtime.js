// Live enquiry chat over WebSockets (Socket.IO).
// Rooms: `user:<id>` (every signed-in socket joins its own) and `enquiry:<id>` (only the buyer,
// the artisan and the admin may join). Replies are still saved through the REST route; the
// service calls notifyReply() afterwards, which pushes them to whoever is watching.
import { Server } from 'socket.io';
import { config } from './config/env.js';
import { userFromToken } from './middleware/auth.js';
import { Artisan, Enquiry } from './models/index.js';
import { isObjectId } from './utils/http.js';

let io = null;

async function canSee(user, enquiryId) {
  if (!isObjectId(String(enquiryId))) return false;
  const e = await Enquiry.findById(enquiryId, { buyerId: 1, artisanId: 1 }).lean();
  if (!e) return false;
  if (user.role === 'admin' || String(e.buyerId) === String(user._id)) return true;
  const a = await Artisan.findById(e.artisanId, { userId: 1 }).lean();
  return String(a?.userId) === String(user._id);
}

/** Start the socket server on the API's HTTP server (same CORS allow-list as the REST API). */
export function attachRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
    },
  });
  // Sign in with the same JWT as the REST API; a bad or revoked token never connects.
  io.use(async (socket, next) => {
    const user = await userFromToken(socket.handshake.auth?.token).catch(() => null);
    if (!user) return next(new Error('Please sign in.'));
    socket.data.user = user;
    next();
  });
  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user._id}`);
    socket.on('enquiry:join', async (id, ack) => {
      const ok = await canSee(user, id).catch(() => false);
      if (ok) socket.join(`enquiry:${id}`);
      if (typeof ack === 'function') ack({ ok });
    });
    socket.on('enquiry:leave', (id) => socket.leave(`enquiry:${id}`));
    socket.on('enquiry:typing', (id) => {
      if (socket.rooms.has(`enquiry:${id}`))
        socket
          .to(`enquiry:${id}`)
          .emit('enquiry:typing', { enquiryId: String(id), name: user.name });
    });
  });
  return io;
}

export async function closeRealtime() {
  if (io) await io.close();
  io = null;
}

/**
 * After a reply is saved: send the updated thread to everyone watching it, and tell the other
 * person (wherever they are on the site) that something new arrived. No-op without a socket server.
 */
export function notifyReply(view, doc) {
  if (!io) return;
  const id = String(doc.id || doc._id);
  io.to(`enquiry:${id}`).emit('enquiry:reply', { enquiry: { ...view, unread: false } });
  const author = String(doc.replies?.at(-1)?.authorId ?? '');
  const tell = (userId) => io.to(`user:${userId}`).emit('enquiry:new', { enquiryId: id });
  if (author !== String(doc.buyerId)) tell(doc.buyerId);
  else
    Artisan.findById(doc.artisanId, { userId: 1 })
      .lean()
      .then((a) => a && tell(a.userId))
      .catch(() => {});
}

/** A buyer wrote a new enquiry: tell the artisan (wherever they are on the site). */
export function notifyNewEnquiry(enquiryId, artisanUserId) {
  if (!io || !artisanUserId) return;
  io.to(`user:${artisanUserId}`).emit('enquiry:new', { enquiryId: String(enquiryId) });
}
