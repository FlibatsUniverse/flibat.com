<!--
	The trail back up the site, from the section a page sits in. Only pages nested under another page use it, such
	as a product, a job or a legal document. Items without `href` are shown as plain text. It is a Svelte
	component so that Astro pages render it as static HTML and the product page can update it live.
-->
<script lang="ts">
	interface Props {
		items: { label: string; href?: string }[];
	}

	const { items }: Props = $props();
	const trail = $derived(items);
</script>

<nav class="crumbs" aria-label="Breadcrumb">
	<ol>
		{#each trail as item, index (index)}
			{#if index === trail.length - 1}
				<li aria-current="page">{item.label}</li>
			{:else if item.href}
				<li><a href={item.href}>{item.label}</a></li>
			{:else}
				<li><span>{item.label}</span></li>
			{/if}
		{/each}
	</ol>
</nav>

<style>
	ol {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		margin: 0;
		padding: 0;
		color: var(--text-muted);
		font-size: 0.875rem;
		line-height: 1.5;
		list-style: none;
	}

	li:not(:last-child)::after {
		content: '›';
		margin-left: 0.5rem;
		color: var(--text-muted);
	}

	a {
		color: var(--text-secondary);
		text-decoration: none;
	}

	a:hover {
		color: var(--text-primary);
	}

	[aria-current] {
		overflow: hidden;
		max-width: 100%;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
