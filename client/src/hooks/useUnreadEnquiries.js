import { useEffect, useState } from 'react';
import { enquiries } from '../api/index.js';
import { useSocketEvent } from '../lib/realtime.js';

/** How many of my enquiry threads have something I have not read (refreshes live). */
export function useUnreadEnquiries() {
  const [count, setCount] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    enquiries
      .list({ limit: 50 })
      .then((page) => alive && setCount(page.items.filter((e) => e.unread).length))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [tick]);
  useSocketEvent('enquiry:new', () => setTick((n) => n + 1));
  return count;
}
