<!--
	A canvas of small squares that slowly flicker.
	Ported to Svelte from Magic UI's FlickeringGrid (https://magicui.design), MIT License, Copyright (c) Magic UI.
-->
<script lang="ts">
	import { onMount } from 'svelte';

	interface Props {
		/** Size of each square in CSS pixels. */
		squareSize?: number;
		gridGap?: number;
		/** Chance per second that a square changes. */
		flickerChance?: number;
		/** A CSS color or `var(--token)`; read again when the theme changes. */
		color?: string;
		maxOpacity?: number;
		class?: string;
	}

	const {
		squareSize = 4,
		gridGap = 6,
		flickerChance = 0.3,
		color = 'var(--text-primary)',
		maxOpacity = 0.3,
		class: className = '',
	}: Props = $props();

	let container: HTMLDivElement;
	let canvas: HTMLCanvasElement;

	onMount(() => {
		const context = canvas.getContext('2d');
		if (!context) return;
		const ctx = context;
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

		let rgb = '0, 0, 0';
		let cols = 0;
		let rows = 0;
		let dpr = 1;
		let squares = new Float32Array(0);
		let frame: number | null = null;
		let last = 0;
		let visible = false;

		function readColor() {
			const probe = document.createElement('span');
			probe.style.color = color;
			document.body.append(probe);
			const value = getComputedStyle(probe).color;
			probe.remove();
			rgb =
				value
					.match(/[\d.]+/g)
					?.slice(0, 3)
					.join(', ') ?? rgb;
		}

		function setup() {
			const { clientWidth: width, clientHeight: height } = container;
			dpr = devicePixelRatio || 1;
			canvas.width = width * dpr;
			canvas.height = height * dpr;
			canvas.style.width = `${width}px`;
			canvas.style.height = `${height}px`;
			cols = Math.ceil(width / (squareSize + gridGap));
			rows = Math.ceil(height / (squareSize + gridGap));
			squares = new Float32Array(cols * rows);
			for (let index = 0; index < squares.length; index++) squares[index] = Math.random() * maxOpacity;
			draw();
		}

		function draw() {
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			for (let column = 0; column < cols; column++) {
				for (let row = 0; row < rows; row++) {
					ctx.fillStyle = `rgba(${rgb}, ${squares[column * rows + row]})`;
					ctx.fillRect(
						column * (squareSize + gridGap) * dpr,
						row * (squareSize + gridGap) * dpr,
						squareSize * dpr,
						squareSize * dpr,
					);
				}
			}
		}

		function animate(time: number) {
			const delta = last ? (time - last) / 1000 : 0;
			last = time;
			for (let index = 0; index < squares.length; index++) {
				if (Math.random() < flickerChance * delta) squares[index] = Math.random() * maxOpacity;
			}
			draw();
			frame = requestAnimationFrame(animate);
		}

		function start() {
			if (still || frame !== null || !visible || document.hidden) return;
			last = 0;
			frame = requestAnimationFrame(animate);
		}

		function stop() {
			if (frame !== null) cancelAnimationFrame(frame);
			frame = null;
		}

		readColor();
		setup();

		const resize = new ResizeObserver(setup);
		resize.observe(container);

		const view = new IntersectionObserver(([entry]) => {
			visible = entry?.isIntersecting ?? false;
			if (visible) start();
			else stop();
		});
		view.observe(canvas);

		const theme = new MutationObserver(() => {
			readColor();
			draw();
		});
		theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

		function visibility() {
			if (document.hidden) stop();
			else start();
		}
		document.addEventListener('visibilitychange', visibility);

		return () => {
			stop();
			resize.disconnect();
			view.disconnect();
			theme.disconnect();
			document.removeEventListener('visibilitychange', visibility);
		};
	});
</script>

<div bind:this={container} class="flicker {className}" aria-hidden="true">
	<canvas bind:this={canvas}></canvas>
</div>

<style>
	.flicker {
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	canvas {
		display: block;
	}
</style>
