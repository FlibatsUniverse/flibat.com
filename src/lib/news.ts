import { type CollectionEntry, getCollection } from 'astro:content';

import { readingTime } from '@/data/news';

import { getWriters, type Writer } from './writers';

export type Post = CollectionEntry<'news'> & { minutes: number; writers: Writer[] };

/** Every published post, newest first. A post marked `featured` comes before all others. */
export async function getPosts(): Promise<Post[]> {
	const [posts, writers] = await Promise.all([getCollection('news'), getWriters()]);
	return posts
		.map((post) =>
			Object.assign(post, {
				minutes: readingTime(post.body),
				writers: post.data.authors.flatMap(({ id }) => writers.get(id) ?? []),
			}),
		)
		.sort((a, b) => Number(b.data.featured) - Number(a.data.featured) || b.data.date.getTime() - a.data.date.getTime());
}
