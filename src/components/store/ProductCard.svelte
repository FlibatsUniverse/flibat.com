<script lang="ts">
	import bag from '/node_modules/remixicon/icons/Finance/shopping-bag-3-fill.svg?raw';
	import heartFill from '/node_modules/remixicon/icons/Health & Medical/heart-3-fill.svg?raw';
	import heartLine from '/node_modules/remixicon/icons/Health & Medical/heart-3-line.svg?raw';
	import Svg from '@/components/Svg.svelte';
	import { wishlist } from '@/lib/store/saved.svelte';
	import { formatPrice, imageUrl, isNew, priceRange, type StoreSummary } from '@/lib/store/types';

	interface Props {
		product: StoreSummary;
		/** A small side-by-side card, for short rows such as the home page. */
		compact?: boolean;
	}

	const { product, compact = false }: Props = $props();

	const saved = $derived(wishlist.has(product.slug));
	const badge = $derived(
		!product.available ? 'Sold out' : product.savingsCents > 0 ? 'Sale' : isNew(product.createdAt) ? 'New' : '',
	);
	const extraColors = $derived(Math.max(0, product.colors.length - 5));
</script>

<article class="card" class:compact>
	<a class="art" href={`/merch/${product.slug}`} tabindex="-1" aria-hidden="true">
		{#if product.images[0]}
			<img src={imageUrl(product.images[0])} alt="" loading="lazy" />
			{#if product.images[1] && !compact}
				<img class="hover" src={imageUrl(product.images[1])} alt="" loading="lazy" />
			{/if}
		{:else}
			<Svg svg={bag} size={compact ? 28 : 48} />
		{/if}
		{#if badge && !compact}
			<span class="badge" class:sale={badge === 'Sale'}>{badge}</span>
		{/if}
	</a>

	{#if !compact}
		<button
			type="button"
			class="heart"
			class:saved
			title={saved ? 'Remove from saved' : 'Save for later'}
			aria-label={saved ? `Remove ${product.name} from saved` : `Save ${product.name} for later`}
			aria-pressed={saved}
			onclick={() => wishlist.toggle(product.slug)}>
			<Svg svg={saved ? heartFill : heartLine} size={18} />
		</button>
	{/if}

	<div class="body">
		<h3><a href={`/merch/${product.slug}`}>{product.name}</a></h3>
		<p class="price">
			<span>{priceRange(product)}</span>
			{#if product.savingsCents > 0}
				<span class="save">Save up to {formatPrice(product.savingsCents)}</span>
			{/if}
			{#if compact && badge}<span class="tag">{badge}</span>{/if}
		</p>
		{#if product.colors.length > 1 && !compact}
			<ul class="colors" aria-label={`${product.colors.length} colors`}>
				{#each product.colors.slice(0, 5) as color (color.name)}
					<li title={color.name} style:--swatch={color.swatch ?? 'var(--bg-active)'}></li>
				{/each}
				{#if extraColors > 0}<li class="more">+{extraColors}</li>{/if}
			</ul>
		{/if}
	</div>
</article>

<style>
	.card {
		position: relative;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--bg-surface);
		transition:
			border-color 0.2s ease,
			transform 0.2s ease,
			box-shadow 0.2s ease;
	}

	.card:hover {
		border-color: var(--border-strong);
		transform: translateY(-2px);
		box-shadow: var(--shadow-popover);
	}

	.art {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-bottom: 1px solid var(--border-subtle);
		background: var(--bg-app);
		color: var(--text-muted);
	}

	.art img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: opacity 0.25s ease;
	}

	.art .hover {
		opacity: 0;
	}

	.card:hover .hover {
		opacity: 1;
	}

	.badge {
		position: absolute;
		top: 0.75rem;
		left: 0.75rem;
		padding: 0.2rem 0.6rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		background: var(--bg-surface);
		color: var(--text-secondary);
		font-size: 0.75rem;
		font-weight: 600;
	}

	.badge.sale {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-fg);
	}

	.heart {
		all: unset;
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		display: inline-flex;
		padding: 0.45rem;
		border-radius: 50%;
		background: color-mix(in srgb, var(--bg-surface) 85%, transparent);
		color: var(--text-secondary);
		cursor: pointer;
		transition: color 0.15s ease;
	}

	.heart:hover,
	.heart.saved {
		color: var(--text-primary);
	}

	.heart:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.body {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 1rem 1.25rem 1.25rem;
	}

	h3 {
		font-size: 1rem;
	}

	h3 a {
		color: var(--text-primary);
		text-decoration: none;
	}

	/* The whole card opens the product. */
	h3 a::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.heart {
		z-index: 1;
	}

	.price {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.6rem;
		color: var(--text-secondary);
		font-size: 0.9375rem;
	}

	.save {
		color: var(--text-primary);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.tag {
		padding: 0.1rem 0.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		color: var(--text-muted);
		font-size: 0.75rem;
		font-weight: 550;
	}

	.colors {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin: 0.25rem 0 0;
		padding: 0;
		list-style: none;
	}

	.colors li {
		width: 0.875rem;
		height: 0.875rem;
		border-radius: 50%;
		background: var(--swatch);
		box-shadow: 0 0 0 1px var(--border-strong);
	}

	.colors .more {
		width: auto;
		height: auto;
		background: none;
		box-shadow: none;
		color: var(--text-muted);
		font-size: 0.75rem;
	}

	.compact {
		flex-direction: row;
		align-items: center;
	}

	.compact .art {
		flex-shrink: 0;
		width: 5.5rem;
		margin: 0.75rem;
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
	}

	.compact .body {
		min-width: 0;
		padding: 0.75rem 1.25rem 0.75rem 0.25rem;
	}
</style>
