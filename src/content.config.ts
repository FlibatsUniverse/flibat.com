import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { defineCollection, reference } from 'astro:content';

import { NEWS_TAGS } from './data/news';

/**
 * Every Markdown or MDX file in `src/content/<folder>/` and its subfolders, picked up as soon as it is added.
 * Files whose name starts with an underscore, like `_template.mdx`, are left out.
 */
const files = (folder: string) => glob({ pattern: ['**/*.{md,mdx}', '!**/_*'], base: `./src/content/${folder}` });

export const collections = {
	faq: defineCollection({
		loader: files('faq'),
		schema: z.object({ title: z.string(), order: z.number() }),
	}),
	careers: defineCollection({
		loader: files('careers'),
		schema: z.object({
			title: z.string(),
			description: z.string(),
			team: z.string(),
			type: z.enum(['Full-time', 'Part-time', 'Contract', 'Internship', 'Volunteer']),
			location: z.string(),
		}),
	}),
	/**
	 * People who write news posts, one file each, named after them: `src/content/writers/<username>.mdx`.
	 * The file's text is their bio. Only display names and usernames go here, never anyone's real name.
	 */
	writers: defineCollection({
		loader: files('writers'),
		schema: z.object({
			/** Their display name. */
			name: z.string(),
			/** Shown as @username after the name. Leave out for the team. */
			username: z.string().optional(),
			/** Their Aerolith user id (`user_…`). The build copies their Aerolith picture into the site. */
			aerolith: z.string().startsWith('user_').optional(),
			/** Or a square picture in `public/news/writers/`. Used instead of the Aerolith one when both are set. */
			avatar: z.string().startsWith('/').optional(),
		}),
	}),
	// One file per post, named after its address: `src/content/news/<slug>.mdx` is `/news/<slug>`.
	news: defineCollection({
		loader: files('news'),
		schema: z.object({
			title: z.string(),
			/** One or two sentences, shown on the news page, in link previews and in the RSS feed. */
			description: z.string(),
			date: z.coerce.date(),
			/** Set when a post is changed after it went out. */
			updated: z.coerce.date().optional(),
			tag: z.enum(NEWS_TAGS),
			/** Who wrote it: file names from `src/content/writers/`, in the order they should be shown. */
			authors: z
				.array(reference('writers'))
				.min(1)
				.default([{ collection: 'writers', id: 'team' }]),
			/** An image in `public/news/<slug>/`, 40:21 works best. Posts without one get a plain cover. */
			cover: z.string().startsWith('/news/').optional(),
			coverAlt: z.string().optional(),
			/** `top` or `bottom` gathers every image in the post into a gallery there. Leave out to keep them in place. */
			images: z.enum(['top', 'bottom']).optional(),
			/** Pins the post to the top of the news page instead of the newest one. */
			featured: z.boolean().default(false),
		}),
	}),
	legal: defineCollection({
		loader: files('legal'),
		schema: z.object({
			title: z.string(),
			description: z.string(),
			updated: z.coerce.date(),
			/** The footer's label, like "Terms". Leave out to use the title. */
			short: z.string().optional(),
			/** Where it sits in the footer, lowest first. Leave out to put it after the numbered ones. */
			order: z.number().default(Number.MAX_SAFE_INTEGER),
		}),
	}),
};
