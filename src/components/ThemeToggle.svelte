<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Light, dark or the device's setting, the same three choices Aerolith offers. */
	type Preference = 'light' | 'dark' | 'system';

	interface Props {
		light: Snippet;
		dark: Snippet;
		system: Snippet;
		/** Astro hands slotted content to Svelte as children too. */
		children?: Snippet;
	}

	const { light, dark, system }: Props = $props();

	function read(): Preference {
		const stored = localStorage.theme as unknown;
		return stored === 'light' || stored === 'dark' ? stored : 'system';
	}

	let preference: Preference = $state(read());

	// The right-click menu can change the theme too.
	$effect(() => {
		const sync = () => (preference = read());
		addEventListener('themechange', sync);
		return () => removeEventListener('themechange', sync);
	});

	const options: { value: Preference; label: string; icon: Snippet }[] = [
		{ value: 'light', label: 'Light theme', icon: light },
		{ value: 'dark', label: 'Dark theme', icon: dark },
		{ value: 'system', label: 'Match this device', icon: system },
	];

	function choose(value: Preference) {
		preference = value;
		if (value === 'system') localStorage.removeItem('theme');
		else localStorage.theme = value;
		// The script in the page head applies it and keeps following the device.
		dispatchEvent(new Event('themechange'));
	}
</script>

<div class="switch" role="radiogroup" aria-label="Theme">
	{#each options as option (option.value)}
		<button
			type="button"
			role="radio"
			aria-checked={preference === option.value}
			aria-label={option.label}
			title={option.label}
			onclick={() => choose(option.value)}>
			{@render option.icon()}
		</button>
	{/each}
</div>

<style>
	.switch {
		display: inline-flex;
		gap: 0.125rem;
		padding: 0.125rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
	}

	button {
		all: unset;
		display: inline-flex;
		padding: 0.3rem;
		border-radius: 999px;
		color: var(--text-muted);
		cursor: pointer;
		transition:
			color 0.15s ease,
			background 0.15s ease;
	}

	button:hover {
		color: var(--text-primary);
	}

	button[aria-checked='true'] {
		background: var(--bg-active);
		color: var(--text-primary);
	}

	button:focus-visible {
		box-shadow: 0 0 0 2px var(--accent);
	}
</style>
