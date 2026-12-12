import type { APIRoute, GetStaticPaths } from 'astro';

import { aerolithPicture, getWriters } from '@/lib/writers';

/** Copies of writers' Aerolith pictures, made while the site builds, so they are served from flibat.com. */
export const getStaticPaths = (async () => {
	const writers = [...(await getWriters()).values()].filter((writer) => !writer.data.avatar && writer.data.aerolith);
	const paths = await Promise.all(
		writers.map(async (writer) => {
			const picture = await aerolithPicture(writer.data.aerolith ?? '');
			return picture ? { params: { file: `${writer.id}.${picture.extension}` } } : null;
		}),
	);
	return paths.filter((path) => path !== null);
}) satisfies GetStaticPaths;

// Looked up on every request rather than passed from getStaticPaths, which the dev server keeps.
export const GET: APIRoute = async ({ params }) => {
	const [id, extension] = (params.file ?? '').split('.');
	const writer = (await getWriters()).get(id ?? '');
	const picture = writer?.data.aerolith && !writer.data.avatar ? await aerolithPicture(writer.data.aerolith) : null;
	if (!picture || picture.extension !== extension) return new Response(null, { status: 404 });
	return new Response(picture.bytes, { headers: { 'Content-Type': picture.type } });
};
