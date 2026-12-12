/** Our Fourthwall shop. Product data comes from its public feeds and payment happens on its checkout. */
export const SHOP_URL = 'https://itzflibat-shop.fourthwall.com';
export const SUPPORTERS_URL = `${SHOP_URL}/supporters`;
export const CURRENCY = 'USD';

/** Products published within this many days get a "New" badge. */
const NEW_FOR_DAYS = 30;

export interface OptionValue {
	name: string;
	/** A CSS color for color options. */
	swatch?: string;
	available: boolean;
}

export interface ProductOption {
	name: string;
	kind: 'color' | 'list';
	values: OptionValue[];
}

export interface Variant {
	id: string;
	title: string;
	/** One value per product option, in the same order. */
	values: string[];
	priceCents: number;
	/** The price before a sale, when the variant is on sale. */
	compareAtCents?: number;
	available: boolean;
	/** Units left, only when the shop tracks stock for this variant. */
	stock?: number;
	image?: string;
	sku?: string;
	weight?: string;
	dimensions?: string;
}

export interface ProductSection {
	title: string;
	html: string;
}

export interface StoreProduct {
	slug: string;
	name: string;
	descriptionHtml: string;
	images: string[];
	options: ProductOption[];
	variants: Variant[];
	sections: ProductSection[];
	promotions: string[];
	available: boolean;
	membersOnly: boolean;
	minCents: number;
	maxCents: number;
	/** ISO date the product was published. */
	createdAt: string;
	/** Handles of the collections the product is in. */
	collections: string[];
}

export interface Collection {
	handle: string;
	title: string;
}

/** Just enough of a product for a card, the filters and search. */
export interface StoreSummary {
	slug: string;
	name: string;
	images: string[];
	available: boolean;
	minCents: number;
	maxCents: number;
	/** The biggest amount saved on any variant, when something is on sale. */
	savingsCents: number;
	createdAt: string;
	collections: string[];
	colors: { name: string; swatch?: string }[];
	/** Lowercase name and description, for search. */
	text: string;
}

export interface StoreCatalog {
	products: StoreSummary[];
	collections: Collection[];
	/** Deals that apply to everything in the shop, such as free shipping. */
	perks: string[];
}

export const EMPTY_CATALOG: StoreCatalog = { products: [], collections: [], perks: [] };

const plainText = (html: string) =>
	html
		.replace(/<[^>]+>/g, ' ')
		.replace(/&[a-z]+;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

export const summarize = (product: StoreProduct): StoreSummary => ({
	slug: product.slug,
	name: product.name,
	images: product.images.slice(0, 2),
	available: product.available,
	minCents: product.minCents,
	maxCents: product.maxCents,
	savingsCents: Math.max(
		0,
		...product.variants.map((variant) =>
			variant.compareAtCents ? Math.max(0, variant.compareAtCents - variant.priceCents) : 0,
		),
	),
	createdAt: product.createdAt,
	collections: product.collections,
	colors: product.options
		.filter((option) => option.kind === 'color')
		.flatMap((option) => option.values.map(({ name, swatch }) => ({ name, swatch }))),
	text: `${product.name} ${plainText(product.descriptionHtml)}`.toLowerCase().slice(0, 2000),
});

export const isNew = (createdAt: string) =>
	Boolean(createdAt) && Date.now() - Date.parse(createdAt) < NEW_FOR_DAYS * 24 * 60 * 60 * 1000;

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY });

export const formatPrice = (cents: number) => money.format(cents / 100);

export const priceRange = ({ minCents, maxCents }: { minCents: number; maxCents: number }) =>
	minCents === maxCents ? formatPrice(minCents) : `From ${formatPrice(minCents)}`;

/** Reads the free shipping deal, such as "Free shipping when you spend $75.00+ and order 2+ items". */
export function freeShipping(perks: string[]) {
	for (const perk of perks) {
		const match = /free shipping when you spend \$([\d,.]+)\+?(?: and order (\d+)\+ items?)?/i.exec(perk);
		if (match?.[1])
			return { cents: Math.round(Number(match[1].replace(/,/g, '')) * 100), items: Number(match[2] ?? 1) };
	}
	return null;
}

/** Fourthwall's direct checkout link: it builds the cart from variant IDs, so no token or API cart is needed. */
export function checkoutUrl(lines: { variantId: string; quantity: number }[], coupon = '') {
	const products = lines.map(({ variantId, quantity }) => `${variantId}:${quantity}`).join(',');
	const params = new URLSearchParams({ products, currency: CURRENCY });
	if (coupon.trim()) params.set('coupon', coupon.trim());
	return `${SHOP_URL}/cart/checkout?${params}`;
}

/** Product photos are served through our own domain, so browsing never contacts Fourthwall. */
export const imageUrl = (src: string) => `/api/store/image?${new URLSearchParams({ src })}`;
