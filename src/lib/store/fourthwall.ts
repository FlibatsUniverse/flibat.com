/**
 * Reads our Fourthwall shop through its public endpoints, which need no token:
 * `/collections/{slug}.json` for the catalog, `/products/{slug}.js` for a product and
 * `/platform/api/v1/pages/{handle}.json` for the store's own policy pages.
 * Runs at build time and in `server.ts`, never in the browser.
 */
import { type ProductOption, SHOP_URL, type StoreCatalog, type StoreProduct, summarize, type Variant } from './types';

interface RawMoney {
	cents: number;
}

interface RawVariant {
	id: string;
	title: string;
	price: RawMoney;
	compare_at_price?: RawMoney | null;
	strikethrough_price?: RawMoney | null;
	available: boolean;
	inventory_quantity?: number | null;
	inventory_management?: string | null;
	sku?: string | null;
	weight?: string | null;
	dimensions?: { length?: string; width?: string; height?: string } | null;
	option1?: string | null;
	option2?: string | null;
	option3?: string | null;
	image?: unknown;
	images?: unknown[];
}

interface RawOption {
	name: string;
	type: string;
	values: string[];
	values_metadata: Record<string, { colorSwatch?: string; available?: boolean }>;
}

interface RawProduct {
	slug: string;
	name: string;
	description?: string;
	images?: unknown[];
	featured_image?: unknown;
	options_with_values?: RawOption[];
	variants: RawVariant[];
	additional_sections?: { title: string; bodyHtml: string }[];
	promotion_descriptions?: { label: string }[];
	available: boolean;
	members_only?: boolean;
	status?: string;
	created_at?: string;
	published_at?: string;
}

interface RawCollection {
	handle: string;
	title: string;
	products: { handle: string }[];
}

const TIMEOUT = 10_000;

async function get<T>(path: string): Promise<T | null> {
	const response = await fetch(`${SHOP_URL}${path}`, {
		headers: { accept: 'application/json' },
		signal: AbortSignal.timeout(TIMEOUT),
	});
	if (response.status === 404) return null;
	if (!response.ok) throw new Error(`Fourthwall answered ${response.status} for ${path}`);
	return (await response.json()) as T;
}

const ALLOWED_TAGS = new Set([
	'p',
	'br',
	'strong',
	'b',
	'em',
	'i',
	'u',
	'ul',
	'ol',
	'li',
	'h2',
	'h3',
	'h4',
	'a',
	'blockquote',
]);

/** Keeps only simple formatting from the shop's HTML: no styles, scripts, classes or event handlers. */
export function sanitize(html: string) {
	return html
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<(style|script|iframe|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, '')
		.replace(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi, (_, slash: string, rawTag: string, attributes: string) => {
			const tag = rawTag.toLowerCase();
			if (!ALLOWED_TAGS.has(tag)) return '';
			if (slash) return `</${tag}>`;
			if (tag === 'a') {
				const href = /href\s*=\s*"([^"]*)"/i.exec(attributes)?.[1] ?? '';
				return /^(https?:|mailto:|\/)/i.test(href) ? `<a href="${href}" rel="noopener noreferrer">` : '<a>';
			}
			return tag === 'br' ? '<br>' : `<${tag}>`;
		})
		.replace(/(<p>\s*<\/p>|\n{2,})/g, '')
		.trim();
}

/** Fourthwall images come as plain URLs or objects, sometimes without a protocol. */
function imageOf(value: unknown): string | undefined {
	const raw =
		typeof value === 'string'
			? value
			: value && typeof value === 'object'
				? ((value as Record<string, unknown>).transformedUrl ??
					(value as Record<string, unknown>).url ??
					(value as Record<string, unknown>).src)
				: undefined;
	if (typeof raw !== 'string' || !raw) return undefined;
	return raw.startsWith('//') ? `https:${raw}` : raw;
}

/** The price before a sale, only when it is higher than the price now. */
function saleBase(variant: RawVariant) {
	const base = variant.compare_at_price?.cents ?? variant.strikethrough_price?.cents;
	return base && base > variant.price.cents ? base : undefined;
}

/** "10.00 in (127/5000 m)" becomes "10.00 in": the metric fraction Fourthwall appends is not useful to read. */
function dimensionsOf(raw: RawVariant['dimensions']) {
	const parts = [raw?.length, raw?.width, raw?.height].map((part) => part?.replace(/\s*\(.*\)$/, '').trim());
	return parts.every(Boolean) ? parts.join(' × ') : undefined;
}

function normalize(raw: RawProduct, collections: string[] = []): StoreProduct {
	const options: ProductOption[] = (raw.options_with_values ?? []).map((option) => ({
		name: option.name,
		kind: option.type === 'COLOR' ? 'color' : 'list',
		values: option.values.map((name) => ({
			name,
			swatch: option.values_metadata[name]?.colorSwatch,
			available: option.values_metadata[name]?.available ?? true,
		})),
	}));

	const variants: Variant[] = raw.variants.map((variant) => ({
		id: variant.id,
		title: variant.title,
		values: [variant.option1, variant.option2, variant.option3].slice(0, options.length).map((value) => value ?? ''),
		priceCents: variant.price.cents,
		compareAtCents: saleBase(variant),
		available: variant.available,
		stock:
			variant.inventory_management && typeof variant.inventory_quantity === 'number'
				? Math.max(0, variant.inventory_quantity)
				: undefined,
		image: imageOf(variant.image) ?? imageOf(variant.images?.[0]),
		sku: variant.sku ?? undefined,
		weight: variant.weight ?? undefined,
		dimensions: dimensionsOf(variant.dimensions),
	}));

	const images = [
		...new Set(
			[
				imageOf(raw.featured_image),
				...(raw.images ?? []).map(imageOf),
				...variants.map((variant) => variant.image),
			].filter((image): image is string => Boolean(image)),
		),
	];
	const prices = variants.map((variant) => variant.priceCents);

	return {
		slug: raw.slug,
		name: raw.name,
		descriptionHtml: sanitize(raw.description ?? ''),
		images,
		options,
		variants,
		sections: (raw.additional_sections ?? [])
			.map((section) => ({ title: section.title, html: sanitize(section.bodyHtml) }))
			.filter((section) => section.html),
		promotions: (raw.promotion_descriptions ?? []).map((promotion) => promotion.label),
		available: raw.available,
		membersOnly: raw.members_only ?? false,
		minCents: prices.length ? Math.min(...prices) : 0,
		maxCents: prices.length ? Math.max(...prices) : 0,
		createdAt: raw.published_at ?? raw.created_at ?? '',
		collections,
	};
}

export async function fetchProduct(slug: string, collections: string[] = []): Promise<StoreProduct | null> {
	if (!/^[a-z0-9-]+$/.test(slug)) return null;
	const raw = await get<RawProduct>(`/products/${slug}.js`);
	return raw && raw.status !== 'ARCHIVED' ? normalize(raw, collections) : null;
}

/** A collection's title and every product handle in it, following the feed's pages. */
async function fetchCollection(handle: string) {
	let title = '';
	const slugs: string[] = [];
	for (let page = 1; page <= 20; page++) {
		const collection = await get<RawCollection>(
			page === 1 ? `/collections/${handle}.json` : `/collections/${handle}/${page}.json`,
		);
		if (!collection) break;
		title ||= collection.title;
		const handles = collection.products.map((product) => product.handle);
		if (handles.length === 0) break;
		slugs.push(...handles);
	}
	return { handle, title, slugs: [...new Set(slugs)] };
}

/** Fourthwall has no list of collections, so they are read from the links on the shop's home page and sitemap. */
async function collectionHandles() {
	const pages = await Promise.all(
		['/', '/sitemap.xml'].map(async (path) => {
			const response = await fetch(`${SHOP_URL}${path}`, { signal: AbortSignal.timeout(TIMEOUT) });
			return response.ok ? response.text() : '';
		}),
	);
	const handles = pages.join('\n').matchAll(/\/collections\/([a-z0-9-]+)(?=["<?#/])/g);
	return [...new Set([...handles].map((match) => match[1] ?? ''))].filter((handle) => handle && handle !== 'all');
}

/** One shop read serves every page of a build, and a minute of visits on the server. */
let recent: { expires: number; value: ReturnType<typeof readEverything> } | undefined;

function fetchEverything() {
	if (!recent || recent.expires < Date.now()) {
		const value = readEverything();
		recent = { expires: Date.now() + 60_000, value };
		value.catch(() => (recent = undefined));
	}
	return recent.value;
}

/** Every product with the collections it belongs to, and the collections that have something in them. */
async function readEverything() {
	const [all, handles] = await Promise.all([fetchCollection('all'), collectionHandles().catch((): string[] => [])]);
	const collections = (await Promise.all(handles.map(fetchCollection))).filter((entry) => entry.slugs.length > 0);
	const products = await Promise.all(
		all.slugs.map((slug) =>
			fetchProduct(
				slug,
				collections.filter((entry) => entry.slugs.includes(slug)).map((entry) => entry.handle),
			),
		),
	);
	return {
		products: products.filter((product): product is StoreProduct => product !== null),
		collections: collections.map(({ handle, title }) => ({ handle, title: title || handle })),
	};
}

export const fetchProducts = async (): Promise<StoreProduct[]> => (await fetchEverything()).products;

/** Deals listed on every product apply to the whole shop. */
function perksOf(products: StoreProduct[]) {
	const [first, ...rest] = products;
	return first
		? first.promotions.filter((promotion) => rest.every((product) => product.promotions.includes(promotion)))
		: [];
}

export async function fetchCatalog(): Promise<StoreCatalog> {
	const { products, collections } = await fetchEverything();
	return { products: products.map(summarize), collections, perks: perksOf(products) };
}

export interface StorePage {
	handle: string;
	title: string;
	description: string;
	html: string;
}

/** The returns, privacy and terms pages written in the Fourthwall dashboard. */
export async function fetchPage(handle: string): Promise<StorePage | null> {
	const raw = await get<{ title: string; description?: string; bodyHtml: string }>(
		`/platform/api/v1/pages/${handle}.json`,
	);
	if (!raw) return null;
	// Our page shows the title itself, so the copy Fourthwall puts at the top is dropped.
	const html = sanitize(raw.bodyHtml)
		.replace(/\s*\n\s*/g, '\n')
		.replace(/^<h2>[^<]*<\/h2>\s*/, '');
	return { handle, title: raw.title, description: raw.description ?? '', html };
}

/** Build-time loading never fails the build: without Fourthwall the store pages load live instead. */
export async function safely<T>(load: () => Promise<T>, fallback: T): Promise<T> {
	try {
		return await load();
	} catch (error) {
		console.warn(`[store] ${error instanceof Error ? error.message : String(error)}`);
		return fallback;
	}
}
