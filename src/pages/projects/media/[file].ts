import type { APIRoute, GetStaticPaths } from 'astro';

import { getMedia } from '@/lib/repository';

/** Pictures from the projects' READMEs, copied from GitHub when the site is built, so they load from our domain. */
export const getStaticPaths: GetStaticPaths = async () => {
	const media = await getMedia();
	return [...media.keys()].map((file) => ({ params: { file } }));
};

export const GET: APIRoute = async ({ params }) => {
	const picture = (await getMedia(params.file)).get(params.file ?? '');
	if (!picture) return new Response('Not found', { status: 404 });
	return new Response(picture.bytes as Uint8Array<ArrayBuffer>, {
		headers: {
			'content-type': picture.type,
			// Pictures can be SVGs, which must never run anything when opened on their own.
			'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
		},
	});
};
