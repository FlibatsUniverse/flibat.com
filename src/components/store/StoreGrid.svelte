<script lang="ts">
	import { onMount } from 'svelte';

	import ProductCard from '@/components/store/ProductCard.svelte';
	import { liveCatalog } from '@/lib/store/client';
	import { wishlist } from '@/lib/store/saved.svelte';
	import type { StoreSummary } from '@/lib/store/types';

	interface Props {
		/** Products known when the site was built, shown until the live list arrives. */
		products: StoreSummary[];
		limit?: number;
		/** Shown when the shop has nothing to list. */
		empty?: string;
		/** Small side-by-side cards that share the row between them, for the home page. */
		compact?: boolean;
	}

	const {
		products: initial,
		limit,
		empty = 'Nothing is for sale right now. Check back soon.',
		compact = false,
	}: Props = $props();

	let products = $state(initial);
	const shown = $derived(limit ? products.slice(0, limit) : products);

	onMount(async () => {
		wishlist.load();
		const live = await liveCatalog();
		if (live) products = live.products;
	});
</script>

{#if shown.length > 0}
	<div class="grid" class:compact style:--columns={Math.min(shown.length, 3)}>
		{#each shown as product (product.slug)}
			<ProductCard {product} {compact} />
		{/each}
	</div>
{:else}
	<p class="empty">{empty}</p>
{/if}

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
	}

	.compact {
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
	}

	.empty {
		padding: 3rem 1rem;
		border: 1px dashed var(--border-subtle);
		border-radius: var(--radius-xl);
		color: var(--text-muted);
		text-align: center;
	}

	@media (max-width: 1000px) {
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 640px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
