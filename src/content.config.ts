import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Long-form articles: src/content/writing/<slug>.md. The file name is the URL slug.
// Drafts show in `astro dev` only; production builds leave them out (see src/data/writing.ts).
const writing = defineCollection({
  loader: glob({ base: './src/content/writing', pattern: '*.md' }),
  schema: z
    .object({
      title: z.string(),
      description: z.string().max(200), // meta description and the LinkedIn card text
      date: z.coerce.date().optional(),
      updated: z.coerce.date().optional(),
      image: z.string().startsWith('/').optional(), // root-relative 1200×630 OG image; falls back to /og.png
      draft: z.boolean().default(false),
    })
    .refine((d) => d.draft || d.date, { message: 'A published article needs a date.' }),
});

export const collections = { writing };
