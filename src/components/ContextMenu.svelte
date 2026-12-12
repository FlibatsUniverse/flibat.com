<script lang="ts">
	import { onMount, tick } from 'svelte';

	import undo from '/node_modules/remixicon/icons/Arrows/arrow-go-back-fill.svg?raw';
	import back from '/node_modules/remixicon/icons/Arrows/arrow-left-line.svg?raw';
	import forward from '/node_modules/remixicon/icons/Arrows/arrow-right-line.svg?raw';
	import top from '/node_modules/remixicon/icons/Arrows/arrow-up-line.svg?raw';
	import print from '/node_modules/remixicon/icons/Business/printer-fill.svg?raw';
	import highlight from '/node_modules/remixicon/icons/Design/mark-pen-fill.svg?raw';
	import scissors from '/node_modules/remixicon/icons/Design/scissors-fill.svg?raw';
	import code from '/node_modules/remixicon/icons/Development/code-s-slash-fill.svg?raw';
	import paste from '/node_modules/remixicon/icons/Document/clipboard-fill.svg?raw';
	import copy from '/node_modules/remixicon/icons/Document/file-copy-fill.svg?raw';
	import link from '/node_modules/remixicon/icons/Editor/link-m.svg?raw';
	import image from '/node_modules/remixicon/icons/Media/image-fill.svg?raw';
	import selectAll from '/node_modules/remixicon/icons/System/checkbox-multiple-fill.svg?raw';
	import erase from '/node_modules/remixicon/icons/System/delete-back-2-fill.svg?raw';
	import download from '/node_modules/remixicon/icons/System/download-fill.svg?raw';
	import external from '/node_modules/remixicon/icons/System/external-link-fill.svg?raw';
	import reload from '/node_modules/remixicon/icons/System/refresh-line.svg?raw';
	import share from '/node_modules/remixicon/icons/System/share-forward-fill.svg?raw';
	import moon from '/node_modules/remixicon/icons/Weather/moon-fill.svg?raw';
	import sun from '/node_modules/remixicon/icons/Weather/sun-fill.svg?raw';

	/**
	 * Our own right-click menu, in place of the browser's. Like Firefox's, it opens with page
	 * navigation, then shows what fits what was clicked: a link, an image, selected text or a text
	 * field.
	 */
	interface Item {
		label: string;
		icon: string;
		run: () => unknown;
		shortcut?: string;
		disabled?: boolean;
	}

	interface Target {
		field: HTMLInputElement | HTMLTextAreaElement | null;
		editable: boolean;
		selection: string;
		link: string | null;
		image: string | null;
	}

	const EDGE = 4;

	let open = $state(false);
	let row: Item[] = $state([]);
	let sections: Item[][] = $state([]);
	let position = $state({ left: 0, top: 0 });
	let menu: HTMLDivElement | undefined = $state();
	let notice = $state('');
	let noticeTimer: ReturnType<typeof setTimeout> | undefined;
	let returnFocus: HTMLElement | null = null;

	const mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
	const key = (letter: string) => (mac ? `⌘${letter}` : `Ctrl+${letter}`);

	function describe(element: Element | null): Target {
		const field = element?.closest<HTMLInputElement | HTMLTextAreaElement>('input, textarea') ?? null;
		const editable =
			Boolean(field && !field.readOnly && !field.disabled) || Boolean(element?.closest('[contenteditable="true"]'));
		const selection = field
			? field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0)
			: (getSelection()?.toString() ?? '');
		const anchor = element?.closest<HTMLAnchorElement>('a[href]');
		const picture = element instanceof HTMLImageElement ? element : null;
		return {
			field,
			editable,
			selection: selection.trim(),
			link: anchor?.href ?? null,
			image: picture?.currentSrc || picture?.src || null,
		};
	}

	function say(message: string) {
		notice = message;
		clearTimeout(noticeTimer);
		noticeTimer = setTimeout(() => (notice = ''), 1800);
	}

	async function copyText(text: string, done: string) {
		try {
			await navigator.clipboard.writeText(text);
			say(done);
		} catch {
			say('Could not copy');
		}
	}

	async function copyImage(src: string) {
		try {
			let blob = await (await fetch(src)).blob();
			if (blob.type !== 'image/png') {
				const bitmap = await createImageBitmap(blob);
				const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
				canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
				blob = await canvas.convertToBlob({ type: 'image/png' });
			}
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
			say('Image copied');
		} catch {
			say('Could not copy the image');
		}
	}

	function saveImage(src: string) {
		const anchor = document.createElement('a');
		anchor.href = src;
		anchor.download = new URL(src, location.href).pathname.split('/').pop() || 'image';
		anchor.click();
	}

	/** A link that scrolls to and highlights the selected text, where the browser supports it. */
	function highlightLink(text: string) {
		const encode = (part: string) => encodeURIComponent(part).replace(/-/g, '%2D');
		const words = text.replace(/\s+/g, ' ').split(' ');
		const fragment =
			words.length > 8
				? `${encode(words.slice(0, 4).join(' '))},${encode(words.slice(-4).join(' '))}`
				: encode(words.join(' '));
		return `${location.origin}${location.pathname}${location.search}#:~:text=${fragment}`;
	}

	function edit(command: string, field: Target['field']) {
		field?.focus();
		document.execCommand(command);
	}

	/** This page's own file on GitHub, which the layout puts in the page head. */
	function sourceFile() {
		return document.querySelector<HTMLMetaElement>('meta[name="source-file"]')?.content ?? '/source';
	}

	function setTheme(theme: 'light' | 'dark') {
		localStorage.theme = theme;
		dispatchEvent(new Event('themechange'));
	}

	function build(target: Target) {
		const { field, editable, selection, link: href, image: src } = target;
		const history = (window as { navigation?: { canGoBack: boolean; canGoForward: boolean } }).navigation;
		const page = location.href.split('#')[0] ?? location.href;
		const canShare = 'share' in navigator;

		row = [
			{ label: 'Back', icon: back, run: () => window.history.back(), disabled: history ? !history.canGoBack : false },
			{
				label: 'Forward',
				icon: forward,
				run: () => window.history.forward(),
				disabled: history ? !history.canGoForward : false,
			},
			{ label: 'Reload', icon: reload, run: () => location.reload(), shortcut: key('R') },
			{ label: 'Copy page link', icon: link, run: () => copyText(page, 'Page link copied') },
		];

		const list: Item[][] = [];
		if (href) {
			list.push([
				{ label: 'Open link', icon: external, run: () => (location.href = href) },
				{ label: 'Open link in new tab', icon: external, run: () => window.open(href, '_blank', 'noopener') },
				{ label: 'Copy link', icon: link, run: () => copyText(href, 'Link copied') },
				...(canShare ? [{ label: 'Share link', icon: share, run: () => navigator.share({ url: href }) }] : []),
			]);
		}
		if (src) {
			list.push([
				{ label: 'Open image in new tab', icon: image, run: () => window.open(src, '_blank', 'noopener') },
				{ label: 'Copy image', icon: copy, run: () => copyImage(src) },
				{ label: 'Copy image link', icon: link, run: () => copyText(src, 'Image link copied') },
				{ label: 'Save image', icon: download, run: () => saveImage(src) },
			]);
		}
		if (editable) {
			list.push([
				{ label: 'Undo', icon: undo, run: () => edit('undo', field), shortcut: key('Z') },
				{ label: 'Cut', icon: scissors, run: () => edit('cut', field), shortcut: key('X'), disabled: !selection },
				{ label: 'Copy', icon: copy, run: () => edit('copy', field), shortcut: key('C'), disabled: !selection },
				{
					label: 'Paste',
					icon: paste,
					shortcut: key('V'),
					run: async () => {
						const text = await navigator.clipboard.readText().catch(() => '');
						field?.focus();
						if (text) document.execCommand('insertText', false, text);
					},
				},
				{ label: 'Delete', icon: erase, run: () => edit('delete', field), disabled: !selection },
				{ label: 'Select all', icon: selectAll, run: () => field?.select(), shortcut: key('A') },
			]);
		} else if (selection) {
			list.push([
				{ label: 'Copy', icon: copy, run: () => document.execCommand('copy'), shortcut: key('C') },
				{
					label: 'Copy link to highlight',
					icon: highlight,
					run: () => copyText(highlightLink(selection), 'Link to highlight copied'),
				},
			]);
		}
		if (!href && !src && !editable) {
			list.push(
				[
					{ label: 'Select all', icon: selectAll, run: () => document.execCommand('selectAll'), shortcut: key('A') },
					...(scrollY > 0 ? [{ label: 'Back to top', icon: top, run: () => scrollTo({ top: 0 }) }] : []),
					...(canShare
						? [{ label: 'Share page', icon: share, run: () => navigator.share({ title: document.title, url: page }) }]
						: []),
					{ label: 'Print page', icon: print, run: () => window.print(), shortcut: key('P') },
				],
				[
					document.documentElement.dataset.theme === 'light'
						? { label: 'Switch to dark theme', icon: moon, run: () => setTheme('dark') }
						: { label: 'Switch to light theme', icon: sun, run: () => setTheme('light') },
					{ label: 'View source code', icon: code, run: () => window.open(sourceFile(), '_blank', 'noopener') },
				],
			);
		}
		sections = list;
	}

	function close(restore = false) {
		open = false;
		if (restore) returnFocus?.focus();
	}

	async function choose(item: Item) {
		if (item.disabled) return;
		close();
		try {
			await item.run();
		} catch {
			// The share sheet was dismissed, or the browser refused the action.
		}
	}

	function buttons() {
		return [...(menu?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
	}

	function move(step: number) {
		const list = buttons();
		const current = list.indexOf(document.activeElement as HTMLButtonElement);
		const next = current === -1 ? (step > 0 ? 0 : list.length - 1) : (current + step + list.length) % list.length;
		list[next]?.focus();
	}

	onMount(() => {
		async function show(event: MouseEvent) {
			if (event.shiftKey) return;
			event.preventDefault();
			returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			build(describe(event.target as Element | null));
			position = { left: event.clientX, top: event.clientY };
			open = true;
			await tick();
			if (!menu) return;
			const { width, height } = menu.getBoundingClientRect();
			position = {
				left: Math.max(EDGE, Math.min(event.clientX, innerWidth - width - EDGE)),
				top: Math.max(EDGE, Math.min(event.clientY, innerHeight - height - EDGE)),
			};
			menu.focus();
		}

		function onKey(event: KeyboardEvent) {
			if (!open) return;
			if (event.key === 'Escape') close(true);
			else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') move(1);
			else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') move(-1);
			else if (event.key === 'Home') buttons()[0]?.focus();
			else if (event.key === 'End') buttons().at(-1)?.focus();
			else if (event.key === 'Tab') close(true);
			else return;
			event.preventDefault();
		}

		function outside(event: PointerEvent) {
			if (open && !menu?.contains(event.target as Node | null)) close();
		}

		const dismiss = () => close();

		addEventListener('contextmenu', show);
		addEventListener('keydown', onKey, true);
		addEventListener('pointerdown', outside, true);
		addEventListener('blur', dismiss);
		addEventListener('resize', dismiss);
		addEventListener('scroll', dismiss, true);

		return () => {
			removeEventListener('contextmenu', show);
			removeEventListener('keydown', onKey, true);
			removeEventListener('pointerdown', outside, true);
			removeEventListener('blur', dismiss);
			removeEventListener('resize', dismiss);
			removeEventListener('scroll', dismiss, true);
			clearTimeout(noticeTimer);
		};
	});
</script>

{#if open}
	<div
		bind:this={menu}
		class="menu"
		role="menu"
		tabindex="-1"
		aria-label="Page actions"
		style:left={`${position.left}px`}
		style:top={`${position.top}px`}>
		<div class="row" role="group" aria-label="Navigation">
			{#each row as item (item.label)}
				<button
					type="button"
					role="menuitem"
					aria-label={item.label}
					title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
					disabled={item.disabled}
					onpointerenter={(event) => event.currentTarget.focus()}
					onclick={() => choose(item)}>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- the icons are our own SVG files, bundled at build time -->
					<span class="icon" aria-hidden="true">{@html item.icon}</span>
				</button>
			{/each}
		</div>

		{#each sections as section, index (index)}
			<div class="separator" role="separator"></div>
			{#each section as item (item.label)}
				<button
					type="button"
					role="menuitem"
					class="item"
					disabled={item.disabled}
					onpointerenter={(event) => event.currentTarget.focus()}
					onclick={() => choose(item)}>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- the icons are our own SVG files, bundled at build time -->
					<span class="icon" aria-hidden="true">{@html item.icon}</span>
					<span class="label">{item.label}</span>
					{#if item.shortcut}<kbd>{item.shortcut}</kbd>{/if}
				</button>
			{/each}
		{/each}
	</div>
{/if}

<div class="notice" role="status" aria-live="polite">
	{#if notice}<span>{notice}</span>{/if}
</div>

<style>
	.menu {
		position: fixed;
		z-index: 100;
		width: max-content;
		min-width: 14rem;
		max-width: 20rem;
		padding: 0.25rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		box-shadow: var(--shadow-popover);
		outline: none;
		animation: pop 0.12s ease-out;
	}

	.row {
		display: flex;
		justify-content: space-between;
		gap: 0.25rem;
		padding: 0.125rem;
	}

	button {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: var(--radius-md);
		color: var(--text-primary);
		font-size: 0.875rem;
		cursor: default;
	}

	.row button {
		justify-content: center;
		flex: 1;
		padding: 0.4rem;
	}

	.item {
		width: 100%;
		padding: 0.375rem 0.5rem;
	}

	button:focus,
	button:focus-visible {
		background: var(--bg-hover);
		box-shadow: none;
	}

	button:disabled {
		opacity: 0.4;
	}

	.icon {
		display: inline-flex;
		flex-shrink: 0;
		color: var(--text-secondary);
	}

	.icon :global(svg) {
		width: 16px;
		height: 16px;
		fill: currentColor;
	}

	.row .icon {
		color: var(--text-primary);
	}

	.label {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	kbd {
		margin-left: 1rem;
		color: var(--text-muted);
		font-family: inherit;
		font-size: 0.75rem;
	}

	.separator {
		height: 1px;
		margin: 0.25rem 0.375rem;
		background: var(--border-subtle);
	}

	.notice {
		position: fixed;
		bottom: 1.5rem;
		left: 50%;
		z-index: 101;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.notice span {
		display: block;
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		background: var(--bg-surface);
		box-shadow: var(--shadow-popover);
		color: var(--text-primary);
		font-size: 0.875rem;
		animation: pop 0.12s ease-out;
	}

	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.96);
		}
	}
</style>
