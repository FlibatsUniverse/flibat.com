import { join, normalize } from 'node:path';

import { Elysia } from 'elysia';

import { LINKS } from './src/data/links';
import { fetchCatalog, fetchProduct } from './src/lib/store/fourthwall';

const root = join(import.meta.dir, 'dist');

const headers = {
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'strict-origin-when-cross-origin',
	'permissions-policy': 'camera=(), microphone=(), geolocation=()',
	'content-security-policy':
		"default-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'",
};

/** The file a path points to, trying `/page.html` for clean URLs. Paths outside `dist` never resolve. */
async function fileFor(pathname: string) {
	let decoded: string;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return null;
	}
	const path = normalize(decoded).replace(/^([/\\])+/, '');
	for (const candidate of [path, `${path}.html`, join(path, 'index.html')]) {
		const full = join(root, candidate);
		if (!full.startsWith(root)) return null;
		const file = Bun.file(full);
		if (await file.exists()) return file;
	}
	return null;
}

/** Store answers are kept for a minute, so stock stays fresh without calling Fourthwall on every visit. */
const STORE_TTL = 60_000;
const cache = new Map<string, { expires: number; value: Promise<unknown> }>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
	const hit = cache.get(key);
	if (hit && hit.expires > Date.now()) return hit.value as Promise<T>;
	const value = load();
	cache.set(key, { expires: Date.now() + STORE_TTL, value });
	value.catch(() => cache.delete(key));
	return value;
}

const json = (body: unknown, status = 200) =>
	Response.json(body, { status, headers: { ...headers, 'cache-control': 'public, max-age=60' } });

/** Only Fourthwall's own image hosts can be fetched through the image proxy. */
const IMAGE_HOSTS = /(^|\.)fourthwall\.(com|dev)$/;

async function storeImage(source: string | undefined) {
	let url: URL;
	try {
		url = new URL(source ?? '');
	} catch {
		return new Response('Bad image', { status: 400 });
	}
	if (url.protocol !== 'https:' || !IMAGE_HOSTS.test(url.hostname)) return new Response('Bad image', { status: 400 });
	const upstream = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
	const type = upstream.headers.get('content-type') ?? '';
	if (!upstream.ok || !type.startsWith('image/')) return new Response('Image unavailable', { status: 502 });
	return new Response(upstream.body, {
		headers: { ...headers, 'content-type': type, 'cache-control': 'public, max-age=86400' },
	});
}

/** Answers with the store's error instead of a stack trace when Fourthwall fails. */
async function guarded(handle: () => Promise<Response>) {
	try {
		return await handle();
	} catch (error) {
		console.error('[store]', error);
		return json({ error: 'The store is unavailable right now' }, 502);
	}
}

/** The store API the product pages and cart read from. It only relays Fourthwall's public data. */
const store = new Elysia({ prefix: '/api/store' })
	.get('/catalog', () => guarded(async () => json(await cached('catalog', fetchCatalog))))
	.get('/products/:slug', ({ params: { slug } }) =>
		guarded(async () => {
			if (!/^[a-z0-9-]+$/.test(slug)) return json({ error: 'Not found' }, 404);
			const product = await cached(`product:${slug}`, async () => {
				const catalog = await cached('catalog', fetchCatalog).catch(() => null);
				const collections = catalog?.products.find((entry) => entry.slug === slug)?.collections ?? [];
				return fetchProduct(slug, collections);
			});
			return product ? json(product) : json({ error: 'Not found' }, 404);
		}),
	)
	.get('/image', ({ query }) => guarded(() => storeImage(query.src)))
	.all('/*', () => json({ error: 'Not found' }, 404));

/** The built site. Hashed assets are cached for a year, pages are revalidated. */
async function site(pathname: string) {
	const link = LINKS[pathname as keyof typeof LINKS];
	if (link) return Response.redirect(link, 301);
	let file = pathname === '/' ? Bun.file(join(root, 'index.html')) : await fileFor(pathname);
	// Products added after the last build still open: the product page loads them live.
	if (!file && /^\/merch\/[a-z0-9-]+$/.test(pathname)) file = Bun.file(join(root, 'merch', 'view.html'));
	if (!file) return new Response(Bun.file(join(root, '404.html')), { status: 404, headers: { ...headers } });
	const cacheControl = pathname.startsWith('/_astro/')
		? 'public, max-age=31536000, immutable'
		: 'public, max-age=0, must-revalidate';
	// Pictures copied from READMEs can be SVGs, which could run scripts if opened on their own. Here they never can.
	const policy = pathname.startsWith('/projects/media/')
		? { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox" }
		: {};
	return new Response(file, { headers: { ...headers, ...policy, 'cache-control': cacheControl } });
}

/** The site lives on www. Cloudflare redirects the bare domain first; this covers requests that reach us anyway. */
function toWww(request: Request) {
	const url = new URL(request.url);
	const host = (request.headers.get('host') ?? url.host).toLowerCase();
	if (host !== 'flibat.com' && host !== 'flibat.com:443') return;
	return Response.redirect(`https://www.flibat.com${url.pathname}${url.search}`, 301);
}

/** The whole server: a health check for Coolify, the store API and the site. */
export function createApp() {
	return new Elysia()
		.onRequest(({ request }) => toWww(request))
		.get('/health', () => new Response('ok'))
		.use(store)
		.all('/*', ({ request }) => site(new URL(request.url).pathname));
}

if (import.meta.main) {
	const port = Number(process.env.PORT ?? 5150);
	createApp().listen({ port, hostname: process.env.HOST ?? '0.0.0.0' });
	console.log(`flibat.com is served at http://localhost:${port}`);
}
