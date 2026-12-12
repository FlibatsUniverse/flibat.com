<script lang="ts">
	import { onMount } from 'svelte';

	/** Shows our own tooltip for every `title`, in place of the browser's. */
	const DELAY = 450;
	const GAP = 6;
	const EDGE = 4;

	let text = $state('');
	let target: HTMLElement | null = null;
	let tip: HTMLDivElement | undefined = $state();
	let position = $state({ left: 0, top: 0, visible: false });
	let timer: ReturnType<typeof setTimeout> | undefined;

	function release() {
		clearTimeout(timer);
		if (target?.dataset.tip !== undefined) {
			target.setAttribute('title', target.dataset.tip);
			delete target.dataset.tip;
		}
		target = null;
		text = '';
		position = { ...position, visible: false };
	}

	function place() {
		if (!target || !tip) return;
		const rect = target.getBoundingClientRect();
		const { width, height } = tip.getBoundingClientRect();
		let top = rect.bottom + GAP;
		if (top + height > innerHeight - EDGE) top = rect.top - GAP - height;
		const left = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, EDGE), innerWidth - width - EDGE);
		position = { left, top, visible: true };
	}

	onMount(() => {
		function over(event: PointerEvent) {
			if (event.pointerType === 'touch') return;
			const element = (event.target as Element | null)?.closest<HTMLElement>('[title], [data-tip]');
			if (!element || element === target) return;
			release();
			const title = element.getAttribute('title') ?? element.dataset.tip ?? '';
			if (!title.trim()) return;
			element.dataset.tip = title;
			element.removeAttribute('title');
			target = element;
			timer = setTimeout(async () => {
				text = title;
				await Promise.resolve();
				requestAnimationFrame(place);
			}, DELAY);
		}

		function out(event: PointerEvent) {
			if (target && !target.contains(event.relatedTarget as Node | null)) release();
		}

		addEventListener('pointerover', over, true);
		addEventListener('pointerout', out, true);
		const releases = ['pointerdown', 'keydown', 'scroll', 'blur'] as const;
		for (const name of releases) addEventListener(name, release, true);

		return () => {
			release();
			removeEventListener('pointerover', over, true);
			removeEventListener('pointerout', out, true);
			for (const name of releases) removeEventListener(name, release, true);
		};
	});
</script>

{#if text}
	<div
		bind:this={tip}
		class="tip"
		role="tooltip"
		style:left={`${position.left}px`}
		style:top={`${position.top}px`}
		style:opacity={position.visible ? 1 : 0}>
		{text}
	</div>
{/if}

<style>
	.tip {
		position: fixed;
		z-index: 110;
		width: max-content;
		max-width: 18rem;
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		box-shadow: var(--shadow-popover);
		color: var(--text-primary);
		font-size: 0.75rem;
		line-height: 1.4;
		pointer-events: none;
		transition: opacity 0.12s ease;
	}
</style>
