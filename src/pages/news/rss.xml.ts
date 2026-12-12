import type { APIRoute } from 'astro';

import { getPosts } from '@/lib/news';

const escape = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The news as an RSS 2.0 feed, built with the site. Newest post first, as feed readers expect. */
export const GET: APIRoute = async ({ site }) => {
	const base = site ?? new URL('https://flibat.com');
	const posts = (await getPosts()).sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
	const link = (path: string) => escape(new URL(path, base).toString());

	const items = posts
		.map((post) => {
			const url = link(`/news/${post.id}`);
			const cover = post.data.cover
				? `\n\t\t\t<enclosure url="${link(post.data.cover)}" type="image/${post.data.cover.split('.').pop()?.replace('jpg', 'jpeg')}" length="0" />`
				: '';
			return `
		<item>
			<title>${escape(post.data.title)}</title>
			<link>${url}</link>
			<guid isPermaLink="true">${url}</guid>
			<description>${escape(post.data.description)}</description>
			<category>${escape(post.data.tag)}</category>
			<dc:creator>${escape(post.writers.map((writer) => writer.data.name).join(', '))}</dc:creator>
			<pubDate>${post.data.date.toUTCString()}</pubDate>${cover}
		</item>`;
		})
		.join('');

	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
	<channel>
		<title>Flibat's Universe News</title>
		<link>${link('/news')}</link>
		<description>News and updates from Flibat's Universe.</description>
		<language>en-us</language>
		<atom:link href="${link('/news/rss.xml')}" rel="self" type="application/rss+xml" />${
			posts[0] ? `\n\t\t<lastBuildDate>${posts[0].data.date.toUTCString()}</lastBuildDate>` : ''
		}${items}
	</channel>
</rss>
`;

	return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
