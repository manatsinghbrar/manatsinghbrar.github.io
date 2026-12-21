import { getCollection, type CollectionEntry } from 'astro:content';

export type Article = CollectionEntry<'writing'>;

// Drafts render in dev so they can be read in place; a production build never sees them.
export async function articles(): Promise<Article[]> {
  const all = await getCollection('writing', (a) => import.meta.env.DEV || !a.data.draft);
  // Newest first; undated drafts sit on top in dev.
  return all.sort((a, b) => (b.data.date?.getTime() ?? Infinity) - (a.data.date?.getTime() ?? Infinity));
}

// 230 words a minute, fenced code left out (it is scanned, not read).
export const readMinutes = (body = '') =>
  Math.max(1, Math.round(body.replace(/```[\s\S]*?```/g, '').split(/\s+/).filter(Boolean).length / 230));

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const formatDate = (d?: Date) => (d ? dateFormat.format(d) : 'Draft');
