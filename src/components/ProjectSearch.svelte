<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		categories: string[];
		/** The search icon. */
		children: Snippet;
	}

	const { categories, children }: Props = $props();

	let query = $state('');
	let category = $state('All');

	// The highlight behind the chosen category slides over to the next one, so it is measured from the buttons.
	let group: HTMLDivElement | undefined = $state();
	let highlight = $state({ left: 0, top: 0, width: 0, height: 0 });
	/** Whether the highlight has been placed once. It appears in place first, and only slides from then on. */
	let placed = $state(false);

	function place() {
		const active = group?.querySelector<HTMLElement>('[aria-checked="true"]');
		if (!active) return;
		highlight = {
			left: active.offsetLeft,
			top: active.offsetTop,
			width: active.offsetWidth,
			height: active.offsetHeight,
		};
	}

	$effect(() => {
		void category;
		place();
		requestAnimationFrame(() => (placed = true));
	});

	// Fonts loading or the page narrowing change the buttons' sizes.
	$effect(() => {
		if (!group) return;
		const observer = new ResizeObserver(place);
		observer.observe(group);
		return () => observer.disconnect();
	});

	/** Hides the server rendered cards that do not match, so the list works before this loads. */
	$effect(() => {
		const words = query.toLowerCase().trim();
		let shown = 0;
		for (const card of document.querySelectorAll<HTMLElement>('[data-project]')) {
			const matches =
				(category === 'All' || card.dataset.category === category) &&
				(!words || (card.dataset.project ?? '').includes(words));
			card.hidden = !matches;
			if (matches) shown++;
		}
		const empty = document.getElementById('no-projects');
		if (empty) empty.hidden = shown > 0;
	});
</script>

<div class="controls">
	<label class="search">
		{@render children()}
		<input bind:value={query} type="search" placeholder="Search projects" aria-label="Search projects" />
	</label>
	<div class="segments" role="radiogroup" aria-label="Category" bind:this={group}>
		<span
			class="highlight"
			class:placed
			aria-hidden="true"
			style:transform={`translate(${highlight.left}px, ${highlight.top}px)`}
			style:width={`${highlight.width}px`}
			style:height={`${highlight.height}px`}></span>
		{#each ['All', ...categories] as option (option)}
			<button
				type="button"
				role="radio"
				aria-checked={category === option}
				class:active={category === option}
				onclick={() => (category = option)}>
				{option}
			</button>
		{/each}
	</div>
</div>

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 2rem;
	}

	.search {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex: 1 1 260px;
		padding: 0 0.85rem;
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		color: var(--text-muted);
	}

	.search:focus-within {
		border-color: var(--accent);
	}

	input {
		flex: 1;
		min-width: 0;
		padding: 0.7rem 0;
		border: 0;
		background: none;
		color: var(--text-primary);
		font: inherit;
		outline: none;
		box-shadow: none !important;
	}

	/* One bar of options, with the chosen one on a highlight that slides between them. */
	.segments {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		padding: 0.3rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
	}

	.highlight {
		position: absolute;
		top: 0;
		left: 0;
		border-radius: calc(var(--radius-lg) - 0.3rem);
		background: color-mix(in srgb, var(--accent) 24%, var(--bg-surface));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent);
		pointer-events: none;
	}

	.highlight.placed {
		transition:
			transform 0.3s cubic-bezier(0.3, 0.9, 0.3, 1),
			width 0.3s cubic-bezier(0.3, 0.9, 0.3, 1),
			height 0.3s cubic-bezier(0.3, 0.9, 0.3, 1);
	}

	button {
		position: relative;
		padding: 0.4rem 0.85rem;
		border: 0;
		border-radius: calc(var(--radius-lg) - 0.3rem);
		background: none;
		color: var(--text-secondary);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
		transition: color 0.2s ease;
	}

	button:hover {
		color: var(--text-primary);
	}

	button.active {
		color: var(--text-primary);
	}

	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}

	@media (prefers-reduced-motion: reduce) {
		.highlight.placed {
			transition: none;
		}
	}
</style>
