import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// The documentation: one Markdown file per page in src/content/docs.
// Each page is published as HTML and, unchanged, as Markdown for agents.
const docs = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/docs' }),
  schema: z.object({
    title: z.string(),
    /** One or two sentences. Used for the meta description, llms.txt and the sitemap. */
    description: z.string().min(50),
    /** Position in the navigation. */
    order: z.number(),
    /** Date of the last real change to the page. */
    updated: z.coerce.date(),
  }),
});

export const collections = { docs };
