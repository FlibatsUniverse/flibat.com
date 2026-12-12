<script lang="ts">
	import { onMount } from 'svelte';

	import returns from '/node_modules/remixicon/icons/Arrows/arrow-go-back-fill.svg?raw';
	import secure from '/node_modules/remixicon/icons/Finance/secure-payment-fill.svg?raw';
	import crown from '/node_modules/remixicon/icons/Finance/vip-crown-fill.svg?raw';
	import heart from '/node_modules/remixicon/icons/Health & Medical/heart-3-fill.svg?raw';
	import truck from '/node_modules/remixicon/icons/Map/truck-fill.svg?raw';
	import close from '/node_modules/remixicon/icons/System/close-fill.svg?raw';
	import filter from '/node_modules/remixicon/icons/System/filter-3-fill.svg?raw';
	import search from '/node_modules/remixicon/icons/System/search-fill.svg?raw';
	import shield from '/node_modules/remixicon/icons/System/shield-check-fill.svg?raw';
	import ProductCard from '@/components/store/ProductCard.svelte';
	import Svg from '@/components/Svg.svelte';
	import { liveCatalog } from '@/lib/store/client';
	import { recentlyViewed, wishlist } from '@/lib/store/saved.svelte';
	import { formatPrice, freeShipping, type StoreCatalog, type StoreSummary, SUPPORTERS_URL } from '@/lib/store/types';

	interface Props {
		/** The catalog as it was at build time, replaced by the live one once it loads. */
		catalog: StoreCatalog;
	}

	const { catalog: initial }: Props = $props();

	const SORTS = {
		'featured': 'Featured',
		'newest': 'Newest',
		'price-asc': 'Price: low to high',
		'price-desc': 'Price: high to low',
		'name': 'Name: A to Z',
	} as const;
	type Sort = keyof typeof SORTS;

	let catalog = $state(initial);
	let query = $state('');
	let collection = $state('');
	let saved = $state(false);
	let sort = $state<Sort>('featured');
	let inStock = $state(false);
	let onSale = $state(false);
	let colors = $state<string[]>([]);
	let min = $state('');
	let max = $state('');
	let filtersOpen = $state(false);
	let ready = $state(false);

	const allColors = $derived(
		[
			...new Map(catalog.products.flatMap((product) => product.colors).map((color) => [color.name, color])).values(),
		].sort((a, b) => a.name.localeCompare(b.name)),
	);
	const shipping = $derived(freeShipping(catalog.perks));

	const results = $derived.by(() => {
		const words = query.toLowerCase().split(/\s+/).filter(Boolean);
		const low = min ? Number(min) * 100 : 0;
		const high = max ? Number(max) * 100 : Infinity;
		const matches = catalog.products.filter(
			(product) =>
				(!saved || wishlist.has(product.slug)) &&
				(!collection || product.collections.includes(collection)) &&
				words.every((word) => product.text.includes(word)) &&
				(!inStock || product.available) &&
				(!onSale || product.savingsCents > 0) &&
				(colors.length === 0 || product.colors.some((color) => colors.includes(color.name))) &&
				product.maxCents >= low &&
				product.minCents <= high,
		);
		return sorted(matches, sort);
	});

	const chips = $derived(
		[
			query && { label: `“${query}”`, clear: () => (query = '') },
			inStock && { label: 'In stock', clear: () => (inStock = false) },
			onSale && { label: 'On sale', clear: () => (onSale = false) },
			min && { label: `From $${min}`, clear: () => (min = '') },
			max && { label: `Up to $${max}`, clear: () => (max = '') },
			...colors.map((name) => ({ label: name, clear: () => (colors = colors.filter((entry) => entry !== name)) })),
		].filter((chip): chip is { label: string; clear: () => void } => Boolean(chip)),
	);

	const recent = $derived(
		recentlyViewed.slugs
			.map((slug) => catalog.products.find((product) => product.slug === slug))
			.filter((product): product is StoreSummary => Boolean(product))
			.slice(0, 4),
	);

	function sorted(products: StoreSummary[], by: Sort) {
		const list = [...products];
		if (by === 'newest') list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		else if (by === 'price-asc') list.sort((a, b) => a.minCents - b.minCents);
		else if (by === 'price-desc') list.sort((a, b) => b.maxCents - a.maxCents);
		else if (by === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
		// Like most stores, things that cannot be bought go last whatever the order.
		return list.sort((a, b) => Number(b.available) - Number(a.available));
	}

	function clearFilters() {
		query = '';
		inStock = false;
		onSale = false;
		colors = [];
		min = '';
		max = '';
	}

	function toggleColor(name: string) {
		colors = colors.includes(name) ? colors.filter((entry) => entry !== name) : [...colors, name];
	}

	function showCollection(handle: string, showSaved = false) {
		collection = handle;
		saved = showSaved;
	}

	/** The current view, in the address bar so it can be shared and survives going back. */
	$effect(() => {
		if (!ready) return;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- built and read once here, never kept as state
		const params = new URLSearchParams();
		if (query) params.set('q', query);
		if (collection) params.set('collection', collection);
		if (saved) params.set('saved', '1');
		if (sort !== 'featured') params.set('sort', sort);
		if (inStock) params.set('in-stock', '1');
		if (onSale) params.set('sale', '1');
		if (colors.length) params.set('color', colors.join(','));
		if (min) params.set('min', min);
		if (max) params.set('max', max);
		const search = params.size ? `?${params}` : '';
		if (search !== location.search) history.replaceState(null, '', `${location.pathname}${search}`);
	});

	onMount(async () => {
		wishlist.load();
		recentlyViewed.load();
		const params = new URLSearchParams(location.search);
		query = params.get('q') ?? '';
		collection = params.get('collection') ?? '';
		saved = params.get('saved') === '1';
		const wanted = params.get('sort') ?? '';
		sort = wanted in SORTS ? (wanted as Sort) : 'featured';
		inStock = params.get('in-stock') === '1';
		onSale = params.get('sale') === '1';
		colors = params.get('color')?.split(',').filter(Boolean) ?? [];
		min = params.get('min')?.replace(/[^\d.]/g, '') ?? '';
		max = params.get('max')?.replace(/[^\d.]/g, '') ?? '';
		ready = true;
		const live = await liveCatalog();
		if (live) catalog = live;
	});
</script>

{#if catalog.perks.length > 0}
	<ul class="perks" aria-label="Deals">
		{#each catalog.perks as perk (perk)}
			<li><Svg svg={/shipping/i.test(perk) ? truck : crown} size={16} /> {perk}</li>
		{/each}
	</ul>
{/if}

<div class="tabs" role="tablist" aria-label="Collections">
	<button type="button" role="tab" aria-selected={!collection && !saved} onclick={() => showCollection('')}>
		Shop all
	</button>
	{#each catalog.collections as entry (entry.handle)}
		<button
			type="button"
			role="tab"
			aria-selected={collection === entry.handle && !saved}
			onclick={() => showCollection(entry.handle)}>
			{entry.title}
		</button>
	{/each}
	<button type="button" role="tab" class="saved-tab" aria-selected={saved} onclick={() => showCollection('', true)}>
		<Svg svg={heart} size={16} /> Saved
		{#if wishlist.slugs.length > 0}<span class="count">{wishlist.slugs.length}</span>{/if}
	</button>
</div>

<div class="toolbar">
	<label class="search">
		<Svg svg={search} size={18} />
		<span class="sr-only">Search merch</span>
		<input type="search" placeholder="Search merch" bind:value={query} autocomplete="off" />
	</label>
	<button
		type="button"
		class="filters-button"
		aria-expanded={filtersOpen}
		aria-controls="store-filters"
		onclick={() => (filtersOpen = !filtersOpen)}>
		<Svg svg={filter} size={18} /> Filters
		{#if chips.length > 0}<span class="count">{chips.length}</span>{/if}
	</button>
	<label class="sort">
		<span>Sort by</span>
		<select bind:value={sort}>
			{#each Object.entries(SORTS) as [value, label] (value)}
				<option {value}>{label}</option>
			{/each}
		</select>
	</label>
</div>

<div class="layout">
	<aside id="store-filters" class:open={filtersOpen} aria-label="Filters">
		<fieldset>
			<legend>Availability</legend>
			<label class="check"><input type="checkbox" bind:checked={inStock} /> In stock only</label>
			<label class="check"><input type="checkbox" bind:checked={onSale} /> On sale</label>
		</fieldset>

		<fieldset>
			<legend>Price</legend>
			<div class="price-range">
				<label>
					<span class="sr-only">Lowest price in dollars</span>
					<input type="number" inputmode="decimal" min="0" placeholder="$ Min" bind:value={min} />
				</label>
				<span aria-hidden="true">to</span>
				<label>
					<span class="sr-only">Highest price in dollars</span>
					<input type="number" inputmode="decimal" min="0" placeholder="$ Max" bind:value={max} />
				</label>
			</div>
		</fieldset>

		{#if allColors.length > 0}
			<fieldset>
				<legend>Color</legend>
				<div class="swatches">
					{#each allColors as color (color.name)}
						<label class="swatch-check" title={color.name}>
							<input type="checkbox" checked={colors.includes(color.name)} onchange={() => toggleColor(color.name)} />
							<span class="dot" style:--swatch={color.swatch ?? 'var(--bg-active)'}></span>
							{color.name}
						</label>
					{/each}
				</div>
			</fieldset>
		{/if}

		{#if chips.length > 0}
			<button type="button" class="link" onclick={clearFilters}>Clear all filters</button>
		{/if}
	</aside>

	<section class="results" aria-label="Products">
		<div class="summary">
			<p aria-live="polite">
				{results.length}
				{results.length === 1 ? 'product' : 'products'}
			</p>
			{#if chips.length > 0}
				<ul class="chips">
					{#each chips as chip (chip.label)}
						<li>
							<button type="button" onclick={chip.clear} aria-label={`Remove filter ${chip.label}`}>
								{chip.label}
								<Svg svg={close} size={14} />
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		{#if results.length > 0}
			<div class="grid">
				{#each results as product (product.slug)}
					<ProductCard {product} />
				{/each}
			</div>
		{:else if saved && wishlist.slugs.length === 0}
			<div class="empty">
				<p>You have not saved anything yet.</p>
				<p>Tap the heart on any product to keep it here. Saved items stay on this device.</p>
				<button type="button" class="link" onclick={() => showCollection('')}>Browse all merch</button>
			</div>
		{:else if catalog.products.length === 0}
			<div class="empty"><p>Nothing is for sale right now. Check back soon.</p></div>
		{:else}
			<div class="empty">
				<p>No products match.</p>
				<button type="button" class="link" onclick={clearFilters}>Clear all filters</button>
			</div>
		{/if}
	</section>
</div>

{#if recent.length > 0}
	<section class="recent">
		<h2>Recently viewed</h2>
		<div class="grid recent-grid">
			{#each recent as product (product.slug)}
				<ProductCard {product} compact />
			{/each}
		</div>
	</section>
{/if}

<ul class="trust">
	<li>
		<Svg svg={secure} size={22} />
		<div><strong>Secure checkout</strong><span>Payment is handled by Fourthwall.</span></div>
	</li>
	<li>
		<Svg svg={truck} size={22} />
		<div>
			<strong>{shipping ? 'Free shipping' : 'Shipping'}</strong>
			<span>
				{shipping
					? `Over ${formatPrice(shipping.cents)}${shipping.items > 1 ? ` with ${shipping.items}+ items` : ''}.`
					: 'Calculated at checkout.'}
			</span>
		</div>
	</li>
	<li>
		<Svg svg={returns} size={22} />
		<div>
			<strong>30 days for quality issues</strong><span>See our <a href="/merch/returns">returns & FAQ</a>.</span>
		</div>
	</li>
	<li>
		<Svg svg={shield} size={22} />
		<div><strong>Quality guaranteed</strong><span>Misprints are replaced or refunded.</span></div>
	</li>
</ul>

<nav class="links" aria-label="Store information">
	<a href={SUPPORTERS_URL}>Memberships</a>
	<a href="/merch/returns">Returns & FAQ</a>
	<a href="/merch/privacy">Store privacy</a>
	<a href="/merch/terms">Store terms</a>
</nav>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	button {
		font: inherit;
		cursor: pointer;
	}

	.perks {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem 1.75rem;
		margin: 2rem 0 0;
		padding: 0.7rem 1rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		color: var(--text-secondary);
		font-size: 0.8125rem;
		list-style: none;
	}

	.perks li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}

	.tabs {
		display: flex;
		gap: 0.25rem;
		margin-top: 2rem;
		overflow-x: auto;
		border-bottom: 1px solid var(--border-subtle);
		scrollbar-width: none;
	}

	.tabs button {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.4rem;
		margin-bottom: -1px;
		padding: 0.7rem 0.9rem;
		border: 0;
		border-bottom: 2px solid transparent;
		background: none;
		color: var(--text-secondary);
		font-weight: 550;
	}

	.tabs button:hover {
		color: var(--text-primary);
	}

	.tabs button[aria-selected='true'] {
		border-bottom-color: var(--text-primary);
		color: var(--text-primary);
	}

	.saved-tab {
		margin-left: auto;
	}

	.count {
		min-width: 1.2rem;
		padding: 0 0.35rem;
		border-radius: 999px;
		background: var(--bg-active);
		color: var(--text-primary);
		font-size: 0.75rem;
		line-height: 1.2rem;
		text-align: center;
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 1.25rem;
	}

	.search {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
		min-width: 14rem;
		padding: 0 0.9rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		color: var(--text-muted);
	}

	.search:focus-within {
		border-color: var(--border-strong);
	}

	input,
	select {
		font: inherit;
		color: var(--text-primary);
	}

	.search input {
		flex: 1;
		min-width: 0;
		padding: 0.65rem 0;
		border: 0;
		outline: 0;
		background: none;
	}

	.filters-button {
		display: none;
		align-items: center;
		gap: 0.4rem;
		padding: 0.6rem 0.9rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		color: var(--text-primary);
	}

	.sort {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--text-secondary);
		font-size: 0.875rem;
	}

	select {
		padding: 0.6rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
	}

	.layout {
		display: grid;
		grid-template-columns: 14rem minmax(0, 1fr);
		gap: 2rem;
		margin-top: 1.5rem;
	}

	aside {
		position: sticky;
		top: 5.5rem;
		align-self: start;
		display: grid;
		gap: 1.5rem;
	}

	fieldset {
		display: grid;
		gap: 0.6rem;
		margin: 0;
		padding: 0 0 1.5rem;
		border: 0;
		border-bottom: 1px solid var(--border-subtle);
	}

	legend {
		margin-bottom: 0.75rem;
		font-weight: 600;
	}

	.check,
	.swatch-check {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		color: var(--text-secondary);
		font-size: 0.9375rem;
		cursor: pointer;
	}

	input[type='checkbox'] {
		width: 1rem;
		height: 1rem;
		accent-color: var(--accent);
	}

	.swatch-check input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.dot {
		width: 1.1rem;
		height: 1.1rem;
		border: 2px solid var(--bg-app);
		border-radius: 50%;
		background: var(--swatch);
		box-shadow: 0 0 0 1px var(--border-strong);
	}

	.swatch-check:has(input:checked) {
		color: var(--text-primary);
	}

	.swatch-check:has(input:checked) .dot {
		box-shadow: 0 0 0 2px var(--text-primary);
	}

	.swatch-check:has(input:focus-visible) .dot {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.swatches {
		display: grid;
		gap: 0.5rem;
	}

	.price-range {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.price-range input {
		width: 100%;
		padding: 0.5rem 0.6rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
	}

	.link {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font-weight: 600;
	}

	.link:hover {
		text-decoration: underline;
	}

	.summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		min-height: 2rem;
		margin-bottom: 1rem;
		color: var(--text-secondary);
		font-size: 0.9375rem;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.chips button {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.25rem 0.6rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		background: var(--bg-surface);
		color: var(--text-primary);
		font-size: 0.8125rem;
	}

	.chips button:hover {
		border-color: var(--border-strong);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
	}

	.empty {
		display: grid;
		justify-items: center;
		gap: 0.5rem;
		padding: 4rem 1rem;
		border: 1px dashed var(--border-subtle);
		border-radius: var(--radius-xl);
		color: var(--text-secondary);
		text-align: center;
	}

	.empty .link {
		justify-self: center;
		margin-top: 0.5rem;
	}

	.recent {
		margin-top: 4rem;
	}

	.recent h2 {
		margin-bottom: 1rem;
		font-size: 1.25rem;
	}

	.recent-grid {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}

	.trust {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1rem;
		margin: 4rem 0 0;
		padding: 1.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--bg-surface);
		list-style: none;
	}

	.trust li {
		display: flex;
		gap: 0.75rem;
		color: var(--text-secondary);
	}

	.trust div {
		display: grid;
		gap: 0.15rem;
		font-size: 0.875rem;
	}

	.trust strong {
		color: var(--text-primary);
		font-size: 0.9375rem;
	}

	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		margin-top: 1.5rem;
		font-size: 0.875rem;
	}

	.links a {
		color: var(--text-secondary);
		text-decoration: none;
	}

	.links a:hover {
		color: var(--text-primary);
	}

	/* Below this, four columns are too narrow to keep each line of the store's promises whole. */
	@media (max-width: 1240px) {
		.trust {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 1100px) {
		.grid,
		.recent-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 860px) {
		.layout {
			grid-template-columns: 1fr;
			gap: 1rem;
		}

		.filters-button {
			display: inline-flex;
		}

		aside {
			position: static;
			display: none;
			padding: 1.25rem;
			border: 1px solid var(--border-subtle);
			border-radius: var(--radius-xl);
			background: var(--bg-surface);
		}

		aside.open {
			display: grid;
		}

		.search {
			flex-basis: 100%;
		}
	}

	@media (max-width: 640px) {
		/* One swipeable line of deals instead of a tall stack. */
		.perks {
			flex-wrap: nowrap;
			justify-content: flex-start;
			overflow-x: auto;
			scrollbar-width: none;
		}

		.perks li {
			flex-shrink: 0;
			white-space: nowrap;
		}
	}

	@media (max-width: 560px) {
		.grid {
			grid-template-columns: 1fr;
		}

		.recent-grid,
		.trust {
			grid-template-columns: 1fr;
		}

		.saved-tab {
			margin-left: 0;
		}
	}
</style>
