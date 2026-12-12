import { checkoutUrl, type StoreProduct, type Variant } from './types';

export interface CartLine {
	variantId: string;
	slug: string;
	name: string;
	/** The chosen options, such as "Obsidian, Durock T1 - Tactile". Empty for products without options. */
	options: string;
	priceCents: number;
	image?: string;
	quantity: number;
}

const KEY = 'cart';
export const MAX_QUANTITY = 10;

/** The cart lives only in this browser's local storage until checkout. Every island on a page shares it. */
class Cart {
	lines = $state<CartLine[]>([]);
	open = $state(false);
	/** A promo code, applied by Fourthwall at checkout. Only kept for this visit. */
	coupon = $state('');
	count = $derived(this.lines.reduce((total, line) => total + line.quantity, 0));
	subtotalCents = $derived(this.lines.reduce((total, line) => total + line.priceCents * line.quantity, 0));
	private loaded = false;

	/** Reads the saved cart once, and follows changes made in other tabs. */
	load() {
		if (this.loaded || typeof window === 'undefined') return;
		this.loaded = true;
		this.lines = read();
		window.addEventListener('storage', (event) => {
			if (event.key === KEY) this.lines = read();
		});
	}

	add(product: StoreProduct, variant: Variant, quantity = 1) {
		const existing = this.lines.find((line) => line.variantId === variant.id);
		if (existing) existing.quantity = Math.min(MAX_QUANTITY, existing.quantity + quantity);
		else
			this.lines.push({
				variantId: variant.id,
				slug: product.slug,
				name: product.name,
				options: product.options.length ? variant.values.filter(Boolean).join(', ') : '',
				priceCents: variant.priceCents,
				image: variant.image ?? product.images[0],
				quantity: Math.min(MAX_QUANTITY, quantity),
			});
		this.save();
	}

	setQuantity(variantId: string, quantity: number) {
		if (quantity <= 0) return this.remove(variantId);
		const line = this.lines.find((entry) => entry.variantId === variantId);
		if (line) line.quantity = Math.min(MAX_QUANTITY, quantity);
		this.save();
	}

	remove(variantId: string) {
		this.lines = this.lines.filter((line) => line.variantId !== variantId);
		this.save();
	}

	/** Replaces prices with the live ones and drops variants that sold out or no longer exist. */
	refresh(products: StoreProduct[]) {
		const removed: string[] = [];
		this.lines = this.lines.flatMap((line) => {
			const variant = products
				.find((product) => product.slug === line.slug)
				?.variants.find((entry) => entry.id === line.variantId);
			if (!variant?.available) {
				removed.push(line.options ? `${line.name} (${line.options})` : line.name);
				return [];
			}
			return [{ ...line, priceCents: variant.priceCents }];
		});
		this.save();
		return removed;
	}

	checkoutUrl() {
		return checkoutUrl(this.lines, this.coupon);
	}

	private save() {
		localStorage.setItem(KEY, JSON.stringify(this.lines));
	}
}

function read(): CartLine[] {
	try {
		const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		return Array.isArray(value)
			? value.filter(
					(line): line is CartLine =>
						typeof line?.variantId === 'string' && typeof line?.quantity === 'number' && line.quantity > 0,
				)
			: [];
	} catch {
		return [];
	}
}

export const cart = new Cart();
