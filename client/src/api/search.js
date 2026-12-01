import { get } from './http.js';

/** Spelling-tolerant suggestions for a search box (scope: gallery | archive). */
export const suggest = (q, scope = 'gallery') => get('/search/suggest', { q, scope });
