<script lang="ts">
	/** Draws one of our bundled Remix icons inside a Svelte island. */
	interface Props {
		/** The raw SVG file, imported with `?raw`. */
		svg: string;
		size?: number;
		class?: string;
	}

	const { svg, size = 18, class: className = '' }: Props = $props();
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- the icons are our own SVG files, bundled at build time -->
<span class="svg {className}" style:--size={`${size}px`} aria-hidden="true">{@html svg}</span>

<style>
	.svg {
		display: inline-flex;
		flex-shrink: 0;
	}

	.svg :global(svg) {
		width: var(--size);
		height: var(--size);
	}
</style>
