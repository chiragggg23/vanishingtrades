import { get, post } from './http.js';

export const queue = (params) => get('/review/queue', params);
export const getOne = (storyId) => get(`/review/${storyId}`);
export const approve = (storyId, body = {}) => post(`/review/${storyId}/approve`, body);
export const reject = (storyId, note) => post(`/review/${storyId}/reject`, { note });

// Gallery review: new and edited pieces.
export const galleryQueue = (params) => get('/gallery-review/queue', params);
export const approvePiece = (craftId) => post(`/gallery-review/${craftId}/approve`, {});
export const sendBackPiece = (craftId, note) => post(`/gallery-review/${craftId}/reject`, { note });
