<script lang="ts">
	import { onMount } from 'svelte';

	import secure from '/node_modules/remixicon/icons/Finance/secure-payment-fill.svg?raw';
	import bag from '/node_modules/remixicon/icons/Finance/shopping-bag-3-fill.svg?raw';
	import add from '/node_modules/remixicon/icons/System/add-fill.svg?raw';
	import close from '/node_modules/remixicon/icons/System/close-fill.svg?raw';
	import trash from '/node_modules/remixicon/icons/System/delete-bin-fill.svg?raw';
	import subtract from '/node_modules/remixicon/icons/System/subtract-fill.svg?raw';
	import Svg from '@/components/Svg.svelte';
	import { cart, MAX_QUANTITY } from '@/lib/store/cart.svelte';
	import { liveCatalog, liveProduct } from '@/lib/store/client';
	import { formatPrice, freeShipping, imageUrl, type StoreProduct } from '@/lib/store/types';

	let dialog = $state<HTMLDialogElement>();
	let busy = $state(false);
	let notice = $state('');
	let perks = $state<string[]>([]);

	const shipping = $derived(freeShipping(perks));
	const shippingLeft = $derived(shipping ? Math.max(0, shipping.cents - cart.subtotalCents) : 0);
	const itemsLeft = $derived(shipping ? Math.max(0, shipping.items - cart.count) : 0);
	const shippingProgress = $derived(
		shipping ? Math.min(1, cart.subtotalCents / shipping.cents, cart.count / shipping.items) : 0,
	);

	onMount(() => cart.load());

	$effect(() => {
		if (!dialog) return;
		if (cart.open && !dialog.open) {
			dialog.showModal();
			// The shop's deals are only fetched once someone opens the cart.
			void liveCatalog().then((catalog) => (perks = catalog?.perks ?? []));
		} else if (!cart.open && dialog.open) dialog.close();
	});

	/** Checks every line against the live store, so nobody pays for something that sold out a minute ago. */
	async function checkout() {
		busy = true;
		notice = '';
		const slugs = [...new Set(cart.lines.map((line) => line.slug))];
		const products = (await Promise.all(slugs.map((slug) => liveProduct(slug)))).filter(
			(product): product is StoreProduct => product !== null,
		);
		if (products.length < slugs.length) {
			busy = false;
			notice = 'We could not reach the store. Try again in a moment.';
			return;
		}
		const removed = cart.refresh(products);
		if (removed.length > 0) {
			busy = false;
			notice = `Sold out and removed: ${removed.join('; ')}.`;
			return;
		}
		if (cart.lines.length > 0) location.href = cart.checkoutUrl();
		else busy = false;
	}
</script>

<dialog
	bind:this={dialog}
	aria-label="Cart"
	onclose={() => (cart.open = false)}
	onclick={(event) => {
		if (event.target === dialog) cart.open = false;
	}}>
	<div class="panel">
		<header>
			<h2>
				Cart{#if cart.count > 0}<span class="items"> ({cart.count})</span>{/if}
			</h2>
			<button type="button" class="icon" aria-label="Close cart" onclick={() => (cart.open = false)}>
				<Svg svg={close} size={20} />
			</button>
		</header>

		{#if notice}<p class="notice" role="alert">{notice}</p>{/if}

		{#if cart.lines.length === 0}
			<div class="empty">
				<Svg svg={bag} size={40} />
				<p>Your cart is empty.</p>
				<a href="/merch" onclick={() => (cart.open = false)}>Browse the merch</a>
			</div>
		{:else}
			{#if shipping}
				<div class="shipping">
					<p>
						{#if shippingLeft === 0 && itemsLeft === 0}
							<strong>You get free shipping!</strong>
						{:else if shippingLeft > 0}
							Spend <strong>{formatPrice(shippingLeft)}</strong> more{itemsLeft > 0
								? ` and add ${itemsLeft} more ${itemsLeft === 1 ? 'item' : 'items'}`
								: ''} for free shipping.
						{:else}
							Add <strong>{itemsLeft} more {itemsLeft === 1 ? 'item' : 'items'}</strong> for free shipping.
						{/if}
					</p>
					<div
						class="bar"
						role="progressbar"
						aria-label="Progress toward free shipping"
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={Math.round(shippingProgress * 100)}>
						<span style:width={`${shippingProgress * 100}%`}></span>
					</div>
				</div>
			{/if}
			<ul>
				{#each cart.lines as line (line.variantId)}
					<li>
						<a class="art" href={`/merch/${line.slug}`} tabindex="-1" aria-hidden="true">
							{#if line.image}
								<img src={imageUrl(line.image)} alt="" loading="lazy" />
							{:else}
								<Svg svg={bag} size={24} />
							{/if}
						</a>
						<div class="info">
							<a class="name" href={`/merch/${line.slug}`}>{line.name}</a>
							{#if line.options}<span class="options">{line.options}</span>{/if}
							<div class="row">
								<div class="quantity">
									<button
										type="button"
										aria-label={`Fewer ${line.name}`}
										onclick={() => cart.setQuantity(line.variantId, line.quantity - 1)}>
										<Svg svg={subtract} size={14} />
									</button>
									<span>{line.quantity}</span>
									<button
										type="button"
										aria-label={`More ${line.name}`}
										disabled={line.quantity >= MAX_QUANTITY}
										onclick={() => cart.setQuantity(line.variantId, line.quantity + 1)}>
										<Svg svg={add} size={14} />
									</button>
								</div>
								<span class="price">{formatPrice(line.priceCents * line.quantity)}</span>
							</div>
						</div>
						<button
							type="button"
							class="icon remove"
							title="Remove"
							aria-label={`Remove ${line.name}`}
							onclick={() => cart.remove(line.variantId)}>
							<Svg svg={trash} size={18} />
						</button>
					</li>
				{/each}
			</ul>

			<footer>
				<details class="promo" open={Boolean(cart.coupon)}>
					<summary>Have a promo code?</summary>
					<label>
						<span class="sr-only">Promo code</span>
						<input
							type="text"
							placeholder="Promo code"
							autocomplete="off"
							spellcheck="false"
							maxlength="64"
							bind:value={cart.coupon} />
					</label>
					<p class="hint">It is applied at checkout.</p>
				</details>
				<div class="subtotal">
					<span>Subtotal</span>
					<strong>{formatPrice(cart.subtotalCents)}</strong>
				</div>
				<p class="hint">Taxes and shipping are calculated at checkout.</p>
				<button type="button" class="checkout" disabled={busy} onclick={checkout}>
					{busy ? 'Checking stock…' : 'Check out'}
				</button>
				<button type="button" class="continue" onclick={() => (cart.open = false)}>Continue shopping</button>
				<p class="secure"><Svg svg={secure} size={16} /> Payment is handled securely by Fourthwall.</p>
			</footer>
		{/if}
	</div>
</dialog>

<style>
	dialog {
		width: min(26rem, 100vw);
		max-width: 100vw;
		height: 100dvh;
		max-height: 100dvh;
		margin: 0 0 0 auto;
		padding: 0;
		border: 0;
		border-left: 1px solid var(--border-subtle);
		background: var(--bg-app);
		color: var(--text-primary);
	}

	dialog[open] {
		animation: slide 0.2s ease;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 45%);
	}

	@keyframes slide {
		from {
			transform: translateX(100%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		dialog[open] {
			animation: none;
		}
	}

	.panel {
		display: flex;
		flex-direction: column;
		height: 100%;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 1.25rem;
		border-bottom: 1px solid var(--border-subtle);
	}

	h2 {
		font-size: 1.125rem;
	}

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

	.icon {
		display: inline-flex;
		padding: 0.4rem;
		border-radius: var(--radius-md);
		color: var(--text-secondary);
	}

	.icon:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}

	.empty {
		display: grid;
		flex: 1;
		place-content: center;
		justify-items: center;
		gap: 0.75rem;
		color: var(--text-muted);
	}

	.empty p {
		color: var(--text-secondary);
	}

	ul {
		flex: 1;
		overflow-y: auto;
		margin: 0;
		padding: 0.5rem 1.25rem;
		list-style: none;
	}

	li {
		display: flex;
		align-items: flex-start;
		gap: 0.875rem;
		padding: 1rem 0;
	}

	li + li {
		border-top: 1px solid var(--border-subtle);
	}

	.art {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		color: var(--text-muted);
	}

	.art img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.info {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.2rem;
		min-width: 0;
	}

	.name {
		color: var(--text-primary);
		font-weight: 600;
		text-decoration: none;
	}

	.name:hover {
		text-decoration: underline;
	}

	.options {
		color: var(--text-secondary);
		font-size: 0.8125rem;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 0.5rem;
	}

	.quantity {
		display: inline-flex;
		align-items: center;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
	}

	.quantity button {
		display: inline-flex;
		padding: 0.4rem;
		color: var(--text-secondary);
	}

	.quantity button:disabled {
		opacity: 0.4;
	}

	.quantity span {
		min-width: 1.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		text-align: center;
	}

	.price {
		font-weight: 600;
	}

	footer {
		padding: 1.25rem;
		border-top: 1px solid var(--border-subtle);
	}

	.notice {
		margin: 1rem 1.25rem 0;
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		font-size: 0.875rem;
	}

	.subtotal {
		display: flex;
		justify-content: space-between;
		font-size: 1.0625rem;
	}

	.hint {
		margin-top: 0.25rem;
		color: var(--text-muted);
		font-size: 0.8125rem;
	}

	.checkout {
		display: block;
		width: 100%;
		margin-top: 1rem;
		padding: 0.8rem;
		border-radius: var(--radius-md);
		background: var(--accent);
		color: var(--accent-fg);
		font-weight: 600;
		text-align: center;
	}

	.checkout:not(:disabled):hover {
		background: var(--accent-hover);
	}

	.checkout:disabled {
		opacity: 0.7;
	}

	.items {
		color: var(--text-muted);
		font-weight: 500;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	.shipping {
		padding: 0.9rem 1.25rem;
		border-bottom: 1px solid var(--border-subtle);
		background: var(--bg-surface);
		font-size: 0.875rem;
	}

	.bar {
		height: 0.375rem;
		margin-top: 0.6rem;
		overflow: hidden;
		border-radius: 999px;
		background: var(--bg-active);
	}

	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--accent);
		transition: width 0.3s ease;
	}

	.promo {
		margin-bottom: 1rem;
		font-size: 0.875rem;
	}

	.promo summary {
		color: var(--text-secondary);
		cursor: pointer;
	}

	.promo input {
		width: 100%;
		margin-top: 0.6rem;
		padding: 0.55rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		color: var(--text-primary);
		font: inherit;
		text-transform: uppercase;
	}

	.continue {
		display: block;
		width: 100%;
		margin-top: 0.6rem;
		padding: 0.7rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		font-weight: 600;
		text-align: center;
	}

	.continue:hover {
		border-color: var(--border-strong);
		background: var(--bg-hover);
	}

	.secure {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		margin-top: 0.75rem;
		color: var(--text-muted);
		font-size: 0.8125rem;
	}
</style>
