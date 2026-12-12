<script lang="ts">
	import { onMount } from 'svelte';

	import chevron from '/node_modules/remixicon/icons/Arrows/arrow-down-s-fill.svg?raw';
	import returns from '/node_modules/remixicon/icons/Arrows/arrow-go-back-fill.svg?raw';
	import tag from '/node_modules/remixicon/icons/Finance/price-tag-3-fill.svg?raw';
	import secure from '/node_modules/remixicon/icons/Finance/secure-payment-fill.svg?raw';
	import bag from '/node_modules/remixicon/icons/Finance/shopping-bag-3-fill.svg?raw';
	import heartFill from '/node_modules/remixicon/icons/Health & Medical/heart-3-fill.svg?raw';
	import heartLine from '/node_modules/remixicon/icons/Health & Medical/heart-3-line.svg?raw';
	import truck from '/node_modules/remixicon/icons/Map/truck-fill.svg?raw';
	import add from '/node_modules/remixicon/icons/System/add-fill.svg?raw';
	import check from '/node_modules/remixicon/icons/System/check-fill.svg?raw';
	import close from '/node_modules/remixicon/icons/System/close-fill.svg?raw';
	import share from '/node_modules/remixicon/icons/System/share-forward-fill.svg?raw';
	import subtract from '/node_modules/remixicon/icons/System/subtract-fill.svg?raw';
	import zoom from '/node_modules/remixicon/icons/System/zoom-in-fill.svg?raw';
	import Breadcrumbs from '@/components/Breadcrumbs.svelte';
	import ProductCard from '@/components/store/ProductCard.svelte';
	import Svg from '@/components/Svg.svelte';
	import { cart, MAX_QUANTITY } from '@/lib/store/cart.svelte';
	import { liveCatalog, liveProduct } from '@/lib/store/client';
	import { recentlyViewed, wishlist } from '@/lib/store/saved.svelte';
	import {
		checkoutUrl,
		EMPTY_CATALOG,
		formatPrice,
		freeShipping,
		imageUrl,
		isNew,
		type StoreCatalog,
		type StoreProduct,
		type StoreSummary,
	} from '@/lib/store/types';

	interface Props {
		/** The product as it was at build time. Without it the page loads the product named in the URL. */
		product?: StoreProduct;
		/** The rest of the shop, for suggestions, deals and collection names. */
		catalog?: StoreCatalog;
	}

	const { product: initial, catalog: initialCatalog = EMPTY_CATALOG }: Props = $props();

	/** Stock at or under this many units is called out, as big stores do. */
	const LOW_STOCK = 10;

	let product = $state<StoreProduct | undefined>(initial);
	let catalog = $state(initialCatalog);
	let missing = $state(false);
	let selected = $state<string[]>(defaults(initial));
	let quantity = $state(1);
	let imageIndex = $state(0);
	let shared = $state(false);
	let buyArea = $state<HTMLElement>();
	let buyVisible = $state(true);
	let viewer = $state<HTMLDialogElement>();

	const variant = $derived(
		product?.variants.find((entry) => entry.values.every((value, index) => value === selected[index])) ??
			product?.variants[0],
	);
	const images = $derived(
		product ? [...new Set([variant?.image, ...product.images].filter((image): image is string => Boolean(image)))] : [],
	);
	const canBuy = $derived(Boolean(variant?.available));
	const saved = $derived(product ? wishlist.has(product.slug) : false);
	const shipping = $derived(freeShipping(catalog.perks));
	const collection = $derived(
		product?.collections
			.map((handle) => catalog.collections.find((entry) => entry.handle === handle))
			.find((entry) => entry !== undefined),
	);
	// Deals for the whole shop are shown under the buy button, so only this product's own deals are listed here.
	const deals = $derived(
		product?.promotions.filter((promotion) => !(shipping && /free shipping/i.test(promotion))) ?? [],
	);
	const related = $derived.by(() => {
		if (!product) return [];
		const current = product;
		const others = catalog.products.filter((entry) => entry.slug !== current.slug);
		const shared = (entry: StoreSummary) => entry.collections.some((handle) => current.collections.includes(handle));
		return [...others.filter(shared), ...others.filter((entry) => !shared(entry))]
			.sort((a, b) => Number(b.available) - Number(a.available))
			.slice(0, 4);
	});
	const recent = $derived(
		recentlyViewed.slugs
			.filter((slug) => slug !== product?.slug)
			.map((slug) => catalog.products.find((entry) => entry.slug === slug))
			.filter((entry): entry is StoreSummary => Boolean(entry))
			.slice(0, 4),
	);
	const details = $derived(
		[
			['SKU', variant?.sku],
			['Weight', variant?.weight],
			['Dimensions', variant?.dimensions],
		].filter((row): row is [string, string] => Boolean(row[1])),
	);

	/** Starts on the first variant that can be bought. */
	function defaults(from?: StoreProduct) {
		const first = from?.variants.find((entry) => entry.available) ?? from?.variants[0];
		return first ? [...first.values] : [];
	}

	/** A value can be picked when some buyable variant has it along with the other current choices. */
	function valueAvailable(optionIndex: number, value: string) {
		return Boolean(
			product?.variants.some(
				(entry) =>
					entry.available &&
					entry.values[optionIndex] === value &&
					entry.values.every((other, index) => index === optionIndex || other === selected[index]),
			),
		);
	}

	function choose(optionIndex: number, value: string) {
		selected[optionIndex] = value;
		imageIndex = 0;
		if (variant?.stock !== undefined) quantity = Math.max(1, Math.min(quantity, variant.stock));
	}

	const maxQuantity = $derived(Math.min(MAX_QUANTITY, variant?.stock ?? MAX_QUANTITY));

	function addToCart() {
		if (!product || !variant || !canBuy) return;
		cart.add(product, variant, quantity);
		cart.open = true;
	}

	function buyNow() {
		if (!variant || !canBuy) return;
		location.href = checkoutUrl([{ variantId: variant.id, quantity }]);
	}

	async function shareProduct() {
		if (!product) return;
		const url = `${location.origin}/merch/${product.slug}`;
		try {
			if (navigator.share) await navigator.share({ title: product.name, url });
			else {
				await navigator.clipboard.writeText(url);
				shared = true;
				setTimeout(() => (shared = false), 2000);
			}
		} catch {
			// Closing the share sheet is not an error worth showing.
		}
	}

	function openViewer() {
		if (images[imageIndex]) viewer?.showModal();
	}

	function step(by: number) {
		imageIndex = (imageIndex + by + images.length) % images.length;
	}

	$effect(() => {
		if (!buyArea) return;
		const observer = new IntersectionObserver(
			([entry]) => (buyVisible = entry.isIntersecting || entry.boundingClientRect.top > 0),
		);
		observer.observe(buyArea);
		return () => observer.disconnect();
	});

	onMount(async () => {
		wishlist.load();
		recentlyViewed.load();
		const slug = initial?.slug ?? location.pathname.split('/').filter(Boolean).pop() ?? '';
		const [live, liveShop] = await Promise.all([liveProduct(slug), liveCatalog()]);
		if (liveShop) catalog = liveShop;
		if (live) {
			const keep = variant && live.variants.some((entry) => entry.id === variant.id);
			product = live;
			if (!keep) selected = defaults(live);
			if (!initial) document.title = `${live.name} | Flibat's Universe`;
			recentlyViewed.add(live.slug);
		} else if (initial) {
			recentlyViewed.add(initial.slug);
		} else {
			missing = true;
		}
	});
</script>

<div class="top">
	<Breadcrumbs
		items={[
			{ label: 'Merch', href: '/merch' },
			...(collection ? [{ label: collection.title, href: `/merch?collection=${collection.handle}` }] : []),
			...(product ? [{ label: product.name }] : []),
		]} />
</div>

{#if product}
	<div class="product">
		<div class="gallery">
			<button type="button" class="main" onclick={openViewer} disabled={!images[imageIndex]} aria-label="Enlarge photo">
				{#if images[imageIndex]}
					<img src={imageUrl(images[imageIndex])} alt={product.name} />
					<span class="zoom"><Svg svg={zoom} size={18} /></span>
				{:else}
					<Svg svg={bag} size={96} />
				{/if}
				{#if !product.available}
					<span class="badge">Sold out</span>
				{:else if variant?.compareAtCents}
					<span class="badge sale">Sale</span>
				{:else if isNew(product.createdAt)}
					<span class="badge">New</span>
				{/if}
			</button>
			{#if images.length > 1}
				<div class="thumbs">
					{#each images as image, index (image)}
						<button
							type="button"
							class:active={index === imageIndex}
							onclick={() => (imageIndex = index)}
							aria-label={`Show photo ${index + 1} of ${images.length}`}>
							<img src={imageUrl(image)} alt="" loading="lazy" />
						</button>
					{/each}
				</div>
			{/if}
		</div>

		<div class="details">
			<div class="title">
				<h1>{product.name}</h1>
				<div class="actions">
					<button
						type="button"
						class="icon"
						class:on={saved}
						title={saved ? 'Remove from saved' : 'Save for later'}
						aria-label={saved ? 'Remove from saved' : 'Save for later'}
						aria-pressed={saved}
						onclick={() => product && wishlist.toggle(product.slug)}>
						<Svg svg={saved ? heartFill : heartLine} size={20} />
					</button>
					<button
						type="button"
						class="icon"
						title={shared ? 'Link copied' : 'Share'}
						aria-label="Share"
						onclick={shareProduct}>
						<Svg svg={shared ? check : share} size={20} />
					</button>
				</div>
			</div>

			<div class="price">
				<span class="now">{variant ? formatPrice(variant.priceCents) : ''}</span>
				{#if variant?.compareAtCents}
					<s>{formatPrice(variant.compareAtCents)}</s>
					<span class="save">Save {formatPrice(variant.compareAtCents - variant.priceCents)}</span>
				{/if}
				{#if product.membersOnly}
					<span class="badge inline">Members only</span>
				{/if}
			</div>

			{#each product.options as option, optionIndex (option.name)}
				<fieldset>
					<legend>{option.name}: <span>{selected[optionIndex]}</span></legend>
					<div class="values">
						{#each option.values as value (value.name)}
							{@const available = valueAvailable(optionIndex, value.name)}
							{#if option.kind === 'color'}
								<button
									type="button"
									class="swatch"
									class:active={selected[optionIndex] === value.name}
									class:unavailable={product.available && !available}
									style:--swatch={value.swatch ?? 'var(--bg-active)'}
									title={available || !product.available ? value.name : `${value.name} (sold out)`}
									aria-label={value.name}
									aria-pressed={selected[optionIndex] === value.name}
									onclick={() => choose(optionIndex, value.name)}></button>
							{:else}
								<button
									type="button"
									class="pill"
									class:active={selected[optionIndex] === value.name}
									class:unavailable={product.available && !available}
									aria-pressed={selected[optionIndex] === value.name}
									onclick={() => choose(optionIndex, value.name)}>
									{value.name}
								</button>
							{/if}
						{/each}
					</div>
				</fieldset>
			{/each}

			<div class="buy-area" bind:this={buyArea}>
				{#if canBuy}
					{#if variant?.stock !== undefined && variant.stock <= LOW_STOCK}
						<p class="stock">Only {variant.stock} left</p>
					{/if}
					<div class="buy">
						<div class="quantity" aria-label="Quantity">
							<button
								type="button"
								aria-label="Fewer"
								disabled={quantity <= 1}
								onclick={() => (quantity = Math.max(1, quantity - 1))}>
								<Svg svg={subtract} size={16} />
							</button>
							<span aria-live="polite">{quantity}</span>
							<button
								type="button"
								aria-label="More"
								disabled={quantity >= maxQuantity}
								onclick={() => (quantity = Math.min(maxQuantity, quantity + 1))}>
								<Svg svg={add} size={16} />
							</button>
						</div>
						<button type="button" class="primary" onclick={addToCart}>Add to cart</button>
					</div>
					<button type="button" class="secondary" onclick={buyNow}>Buy now</button>
				{:else}
					<div class="buy">
						<button type="button" class="primary" disabled>
							{product.available ? 'This option is sold out' : 'Sold out'}
						</button>
					</div>
					<button
						type="button"
						class="secondary"
						onclick={() => product && wishlist.add(product.slug)}
						disabled={saved}>
						{saved ? 'Saved for later' : 'Save for later'}
					</button>
				{/if}
			</div>

			<ul class="perks">
				<li>
					<Svg svg={truck} size={20} />
					<span>
						{#if shipping}
							<strong>Free shipping</strong> on orders over {formatPrice(shipping.cents)}{shipping.items > 1
								? ` with ${shipping.items}+ items`
								: ''}.
						{:else}
							<strong>Shipping</strong> is calculated at checkout.
						{/if}
					</span>
				</li>
				<li>
					<Svg svg={returns} size={20} />
					<span><strong>30 days</strong> to report quality issues. <a href="/merch/returns">Returns & FAQ</a></span>
				</li>
				<li>
					<Svg svg={secure} size={20} />
					<span><strong>Secure checkout</strong> handled by Fourthwall.</span>
				</li>
			</ul>

			{#if deals.length > 0}
				<div class="deals">
					<Svg svg={tag} size={18} />
					<ul>
						{#each deals as deal (deal)}
							<li>{deal}</li>
						{/each}
					</ul>
				</div>
			{/if}

			{#if product.descriptionHtml}
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- cleaned by sanitize() in lib/store/fourthwall.ts -->
				<div class="markdown description">{@html product.descriptionHtml}</div>
			{/if}

			<div class="sections">
				{#if details.length > 0}
					<details>
						<summary>Product details <Svg svg={chevron} /></summary>
						<dl>
							{#each details as [label, value] (label)}
								<dt>{label}</dt>
								<dd>{value}</dd>
							{/each}
						</dl>
					</details>
				{/if}
				{#each product.sections as section (section.title)}
					<details>
						<summary>{section.title} <Svg svg={chevron} /></summary>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- cleaned by sanitize() in lib/store/fourthwall.ts -->
						<div class="markdown">{@html section.html}</div>
					</details>
				{/each}
			</div>
		</div>
	</div>

	{#if related.length > 0}
		<section class="more">
			<h2>You may also like</h2>
			<div class="row">
				{#each related as entry (entry.slug)}
					<ProductCard product={entry} />
				{/each}
			</div>
		</section>
	{/if}

	{#if recent.length > 0}
		<section class="more">
			<h2>Recently viewed</h2>
			<div class="row compact">
				{#each recent as entry (entry.slug)}
					<ProductCard product={entry} compact />
				{/each}
			</div>
		</section>
	{/if}

	{#if canBuy && !buyVisible}
		<div class="sticky" role="region" aria-label="Quick add to cart">
			<div class="sticky-inner">
				<div class="sticky-info">
					<strong>{product.name}</strong>
					<span>{variant?.values.filter(Boolean).join(', ')} · {variant ? formatPrice(variant.priceCents) : ''}</span>
				</div>
				<button type="button" class="primary" onclick={addToCart}>Add to cart</button>
			</div>
		</div>
	{/if}

	<dialog
		class="viewer"
		bind:this={viewer}
		aria-label="Photos"
		onclick={(event) => {
			if (event.target === viewer) viewer?.close();
		}}>
		{#if images[imageIndex]}
			<img src={imageUrl(images[imageIndex])} alt={product.name} />
		{/if}
		<button type="button" class="icon viewer-close" aria-label="Close photos" onclick={() => viewer?.close()}>
			<Svg svg={close} size={22} />
		</button>
		{#if images.length > 1}
			<button type="button" class="icon viewer-prev" aria-label="Previous photo" onclick={() => step(-1)}>‹</button>
			<button type="button" class="icon viewer-next" aria-label="Next photo" onclick={() => step(1)}>›</button>
		{/if}
	</dialog>
{:else if missing}
	<div class="missing">
		<h1>Product not found</h1>
		<p>It may have sold out for good or been removed. <a href="/merch">See everything in the store</a>.</p>
	</div>
{:else}
	<p class="loading">Loading product…</p>
{/if}

<style>
	button {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
	}

	button:disabled {
		cursor: not-allowed;
	}

	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	/* Lines the trail up with the breadcrumbs in every other page's header. */
	.top {
		padding-top: 1.5rem;
	}

	.product {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
		gap: 3rem;
		margin-top: 1.5rem;
	}

	.gallery {
		position: sticky;
		top: 5.5rem;
		align-self: start;
	}

	.main {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--bg-surface);
		color: var(--text-muted);
		cursor: zoom-in;
	}

	.main:disabled {
		cursor: default;
	}

	.main img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.zoom {
		position: absolute;
		right: 0.75rem;
		bottom: 0.75rem;
		display: inline-flex;
		padding: 0.45rem;
		border-radius: 50%;
		background: color-mix(in srgb, var(--bg-surface) 85%, transparent);
		color: var(--text-secondary);
	}

	.badge {
		position: absolute;
		top: 0.9rem;
		left: 0.9rem;
		padding: 0.25rem 0.7rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		background: var(--bg-surface);
		color: var(--text-secondary);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.badge.sale {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-fg);
	}

	.badge.inline {
		position: static;
		font-size: 0.75rem;
	}

	.thumbs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}

	.thumbs button {
		width: 4.5rem;
		height: 4.5rem;
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
	}

	.thumbs button.active {
		border-color: var(--text-primary);
	}

	.thumbs img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.title {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
	}

	h1 {
		font-size: clamp(1.75rem, 3.5vw, 2.5rem);
	}

	.actions {
		display: flex;
		flex-shrink: 0;
		gap: 0.25rem;
		margin-top: 0.25rem;
	}

	.icon {
		display: inline-flex;
		padding: 0.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: 50%;
		color: var(--text-secondary);
		transition:
			color 0.15s ease,
			border-color 0.15s ease;
	}

	.icon:hover,
	.icon.on {
		border-color: var(--border-strong);
		color: var(--text-primary);
	}

	.price {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}

	.now {
		font-size: 1.5rem;
		font-weight: 650;
	}

	.price s {
		color: var(--text-muted);
	}

	.save {
		padding: 0.15rem 0.55rem;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-fg);
		font-size: 0.8125rem;
		font-weight: 650;
	}

	fieldset {
		margin: 1.75rem 0 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-bottom: 0.6rem;
		font-size: 0.9375rem;
		font-weight: 600;
	}

	legend span {
		color: var(--text-secondary);
		font-weight: 450;
	}

	.values {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.pill {
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		transition: border-color 0.15s ease;
	}

	.pill:hover {
		border-color: var(--border-strong);
	}

	.pill.active {
		border-color: var(--text-primary);
	}

	.pill.unavailable {
		color: var(--text-muted);
		text-decoration: line-through;
	}

	.swatch {
		width: 2rem;
		height: 2rem;
		border: 2px solid var(--bg-app);
		border-radius: 50%;
		background: var(--swatch);
		box-shadow: 0 0 0 1px var(--border-strong);
	}

	.swatch.active {
		box-shadow: 0 0 0 2px var(--text-primary);
	}

	.swatch.unavailable {
		opacity: 0.45;
	}

	.buy-area {
		margin-top: 2rem;
	}

	.stock {
		margin-bottom: 0.75rem;
		color: var(--accent);
		font-size: 0.9375rem;
		font-weight: 600;
	}

	.buy {
		display: flex;
		gap: 0.75rem;
	}

	.quantity {
		display: inline-flex;
		align-items: center;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
	}

	.quantity button {
		display: inline-flex;
		padding: 0.7rem;
		color: var(--text-secondary);
	}

	.quantity button:disabled {
		opacity: 0.4;
	}

	.quantity span {
		min-width: 1.75rem;
		text-align: center;
		font-weight: 600;
	}

	.primary,
	.secondary {
		flex: 1;
		padding: 0.8rem 1.25rem;
		border-radius: var(--radius-md);
		font-weight: 600;
		text-align: center;
		transition:
			background 0.15s ease,
			border-color 0.15s ease;
	}

	.primary {
		background: var(--accent);
		color: var(--accent-fg);
	}

	.primary:not(:disabled):hover {
		background: var(--accent-hover);
	}

	.secondary {
		display: block;
		width: 100%;
		margin-top: 0.75rem;
		border: 1px solid var(--border-subtle);
	}

	.secondary:not(:disabled):hover {
		border-color: var(--border-strong);
		background: var(--bg-hover);
	}

	.primary:disabled,
	.secondary:disabled {
		background: var(--bg-hover);
		color: var(--text-muted);
	}

	.perks {
		display: grid;
		gap: 0.85rem;
		margin: 1.5rem 0 0;
		padding: 1.1rem 1.25rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		list-style: none;
	}

	.perks li {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		color: var(--text-secondary);
		font-size: 0.9375rem;
	}

	.perks strong {
		color: var(--text-primary);
	}

	.deals {
		display: flex;
		gap: 0.75rem;
		margin-top: 1rem;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		color: var(--text-secondary);
		font-size: 0.875rem;
	}

	.deals ul {
		display: grid;
		gap: 0.35rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.description {
		margin-top: 1.75rem;
	}

	.sections {
		margin-top: 1.75rem;
	}

	details {
		border-top: 1px solid var(--border-subtle);
	}

	details:last-of-type {
		border-bottom: 1px solid var(--border-subtle);
	}

	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 0;
		cursor: pointer;
		list-style: none;
		font-weight: 600;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary :global(.svg) {
		color: var(--text-muted);
		transition: transform 0.15s ease;
	}

	details[open] summary :global(.svg) {
		transform: rotate(180deg);
	}

	details .markdown {
		padding-bottom: 1rem;
		font-size: 0.9375rem;
	}

	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.5rem 1.5rem;
		margin: 0 0 1rem;
		font-size: 0.9375rem;
	}

	dt {
		color: var(--text-muted);
	}

	dd {
		margin: 0;
	}

	.more {
		margin-top: 4.5rem;
	}

	.more h2 {
		margin-bottom: 1rem;
		font-size: 1.375rem;
	}

	.row {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1rem;
	}

	.sticky {
		position: fixed;
		inset: auto 0 0;
		z-index: 40;
		border-top: 1px solid var(--border-subtle);
		background: color-mix(in srgb, var(--bg-app) 92%, transparent);
		backdrop-filter: blur(12px);
	}

	.sticky-inner {
		display: flex;
		align-items: center;
		gap: 1rem;
		width: min(var(--page-width), 100% - 2.5rem);
		margin: 0 auto;
		padding: 0.75rem 0;
	}

	.sticky-info {
		display: grid;
		flex: 1;
		min-width: 0;
		font-size: 0.875rem;
	}

	.sticky-info strong,
	.sticky-info span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.sticky-info span {
		color: var(--text-secondary);
	}

	.sticky .primary {
		flex: 0 0 auto;
	}

	.viewer {
		width: 100vw;
		max-width: 100vw;
		height: 100dvh;
		max-height: 100dvh;
		margin: 0;
		padding: 0;
		border: 0;
		background: rgb(0 0 0 / 92%);
	}

	.viewer[open] {
		display: grid;
		place-items: center;
	}

	.viewer img {
		max-width: min(92vw, 70rem);
		max-height: 88dvh;
		object-fit: contain;
	}

	.viewer .icon {
		position: fixed;
		border-color: rgb(255 255 255 / 20%);
		background: rgb(0 0 0 / 50%);
		color: #fff;
		font-size: 1.5rem;
		line-height: 1;
	}

	.viewer-close {
		top: 1rem;
		right: 1rem;
	}

	.viewer-prev,
	.viewer-next {
		top: 50%;
		width: 2.75rem;
		height: 2.75rem;
		justify-content: center;
		align-items: center;
	}

	.viewer-prev {
		left: 1rem;
	}

	.viewer-next {
		right: 1rem;
	}

	.missing,
	.loading {
		margin-top: 2rem;
		color: var(--text-secondary);
	}

	.missing p {
		margin-top: 0.75rem;
	}

	@media (max-width: 1000px) {
		.row {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 800px) {
		.product {
			grid-template-columns: 1fr;
			gap: 2rem;
		}

		.gallery {
			position: static;
		}
	}

	@media (max-width: 560px) {
		.row.compact {
			grid-template-columns: 1fr;
		}
	}
</style>
