<script lang="ts">
	import { onMount } from 'svelte';

	import bag from '/node_modules/remixicon/icons/Finance/shopping-bag-3-fill.svg?raw';
	import Svg from '@/components/Svg.svelte';
	import { cart } from '@/lib/store/cart.svelte';

	onMount(() => cart.load());
</script>

<button
	type="button"
	class="cart"
	title="Cart"
	aria-label={`Cart, ${cart.count} ${cart.count === 1 ? 'item' : 'items'}`}
	onclick={() => (cart.open = true)}>
	<Svg svg={bag} size={20} />
	{#if cart.count > 0}<span class="count">{cart.count}</span>{/if}
</button>

<style>
	.cart {
		all: unset;
		position: relative;
		display: inline-flex;
		padding: 0.45rem;
		border-radius: var(--radius-md);
		color: var(--text-secondary);
		cursor: pointer;
		transition:
			color 0.15s ease,
			background 0.15s ease;
	}

	.cart:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}

	.cart:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.count {
		position: absolute;
		top: 0;
		right: 0;
		min-width: 1rem;
		padding: 0 0.25rem;
		border-radius: 999px;
		background: var(--text-primary);
		color: var(--bg-app);
		font-size: 0.6875rem;
		font-weight: 700;
		line-height: 1rem;
		text-align: center;
	}
</style>
