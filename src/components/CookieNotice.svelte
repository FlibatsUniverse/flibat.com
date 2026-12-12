<script lang="ts">
	import { onMount } from 'svelte';

	import chevron from '/node_modules/remixicon/icons/Arrows/arrow-right-s-fill.svg?raw';
	import close from '/node_modules/remixicon/icons/System/close-fill.svg?raw';

	/** Tells visitors what this site stores in their browser. It sets no cookies, so there is nothing to opt into. */
	const KEY = 'cookie-notice';

	const categories = [
		{
			name: 'Strictly necessary',
			status: 'Always active',
			body: 'Your browser keeps a few small entries in local storage: your light or dark theme, that you have seen this notice, and your merch cart, saved items and recently viewed products. They stay on your device; only the cart goes to Fourthwall, when you check out.',
		},
		{
			name: 'Functional',
			status: 'Not used',
			body: 'We do not use functional cookies on this site.',
		},
		{
			name: 'Performance',
			status: 'Not used',
			body: 'We do not run analytics, so we never count your visits or follow how you move around the site.',
		},
		{
			name: 'Targeting',
			status: 'Not used',
			body: 'We do not show ads or let advertising partners build a profile of you.',
		},
	];

	let visible = $state(false);
	let dialog: HTMLDialogElement | undefined = $state();

	function dismiss() {
		localStorage.setItem(KEY, '1');
		visible = false;
		dialog?.close();
	}

	function openSettings() {
		dialog?.showModal();
	}

	onMount(() => {
		visible = localStorage.getItem(KEY) !== '1';

		function onClick(event: MouseEvent) {
			if ((event.target as Element | null)?.closest('[data-cookie-settings]')) {
				event.preventDefault();
				openSettings();
			}
		}
		document.addEventListener('click', onClick);
		return () => document.removeEventListener('click', onClick);
	});
</script>

{#snippet links()}
	Learn more in our <a href="/legal/cookies">Cookie Policy</a>, <a href="/legal/privacy">Privacy Policy</a> and
	<a href="/legal/terms">Terms of Service</a>.
{/snippet}

{#snippet icon(svg: string)}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- the icons are our own SVG files, bundled at build time -->
	<span class="icon" aria-hidden="true">{@html svg}</span>
{/snippet}

{#if visible}
	<div class="notice" role="region" aria-label="Cookie notice">
		<p>
			We do not use cookies on flibat.com. Your browser only remembers your theme, your merch cart and saved items, and
			that you have seen this notice.
			{@render links()}
		</p>
		<div class="actions">
			<button type="button" class="secondary" onclick={openSettings}>Cookie settings</button>
			<button type="button" class="primary" onclick={dismiss}>Got it</button>
		</div>
	</div>
{/if}

<dialog bind:this={dialog} aria-labelledby="cookie-title">
	<div class="head">
		<h2 id="cookie-title">Cookie preferences</h2>
		<button type="button" class="close" aria-label="Close" onclick={() => dialog?.close()}>
			{@render icon(close)}
		</button>
	</div>
	<p class="intro">
		This site sets no cookies and has nothing optional to turn on. Here is everything it keeps in your browser.
		{@render links()}
	</p>

	<div class="categories">
		{#each categories as category (category.name)}
			<details>
				<summary>
					{@render icon(chevron)}
					<span class="name">{category.name}</span>
					<span class="status">{category.status}</span>
				</summary>
				<p>{category.body}</p>
			</details>
		{/each}
	</div>

	<div class="foot">
		<p>When you check out, payment happens on Fourthwall's secure checkout page, which has its own cookie settings.</p>
		<button type="button" class="primary" onclick={dismiss}>Got it</button>
	</div>
</dialog>

<style>
	.notice {
		position: fixed;
		right: 1rem;
		bottom: 1rem;
		z-index: 90;
		width: min(30rem, calc(100vw - 2rem));
		padding: 1.25rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--bg-surface);
		box-shadow: var(--shadow-popover);
		animation: rise 0.3s cubic-bezier(0.2, 0.7, 0.2, 1);
	}

	.notice p,
	.intro,
	.categories p,
	.foot p {
		color: var(--text-secondary);
		font-size: 0.875rem;
		line-height: 1.55;
	}

	a {
		color: var(--text-primary);
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
		margin-top: 1rem;
	}

	button {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
	}

	.primary,
	.secondary {
		padding: 0.5rem 1rem;
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-weight: 600;
		transition:
			background 0.15s ease,
			border-color 0.15s ease;
	}

	.primary {
		background: var(--text-primary);
		color: var(--bg-app);
	}

	.primary:hover {
		background: color-mix(in srgb, var(--text-primary) 85%, transparent);
	}

	.secondary {
		border: 1px solid var(--border-subtle);
		color: var(--text-primary);
	}

	.secondary:hover {
		border-color: var(--border-strong);
		background: var(--bg-hover);
	}

	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	dialog {
		width: min(34rem, calc(100vw - 2rem));
		max-height: calc(100vh - 2rem);
		padding: 1.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--bg-surface);
		color: var(--text-primary);
		box-shadow: var(--shadow-popover);
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.55);
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	h2 {
		font-size: 1.125rem;
	}

	.close {
		display: inline-flex;
		padding: 0.25rem;
		border-radius: var(--radius-md);
		color: var(--text-muted);
	}

	.close:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}

	.icon {
		display: inline-flex;
	}

	.icon :global(svg) {
		width: 18px;
		height: 18px;
	}

	.intro {
		margin-top: 0.75rem;
	}

	.categories {
		margin-top: 1rem;
	}

	details {
		border-top: 1px solid var(--border-subtle);
	}

	details:last-child {
		border-bottom: 1px solid var(--border-subtle);
	}

	summary {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.85rem 0;
		cursor: pointer;
		list-style: none;
		font-size: 0.9375rem;
		font-weight: 600;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary .icon {
		color: var(--text-muted);
		transition: transform 0.15s ease;
	}

	details[open] summary .icon {
		transform: rotate(90deg);
	}

	.name {
		flex: 1;
	}

	.status {
		color: var(--text-muted);
		font-size: 0.875rem;
		font-weight: 450;
	}

	details p {
		padding: 0 0 0.9rem 1.625rem;
	}

	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-top: 1.25rem;
	}

	.foot p {
		font-size: 0.8125rem;
		color: var(--text-muted);
	}

	.foot .primary {
		flex-shrink: 0;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
	}

	@media (max-width: 480px) {
		.notice {
			right: 0.75rem;
			bottom: 0.75rem;
			width: calc(100vw - 1.5rem);
		}

		.foot {
			flex-direction: column;
			align-items: stretch;
			text-align: left;
		}

		.foot .primary {
			text-align: center;
		}
	}
</style>
