/**
 * Extra Markdown for every page written in Markdown or MDX, on top of GitHub Flavored Markdown
 * (tables, task lists, strikethrough, footnotes and autolinks, which Astro turns on itself):
 *
 * - `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]` and `> [!CAUTION]` become callouts, as on GitHub.
 * - An image on its own line becomes a figure, and its title, `![Alt](/a.png "Like this")`, its caption.
 *   Several images on one line sit side by side.
 * - `images: top` or `images: bottom` in a page's frontmatter gathers every image into one gallery there.
 */

interface Node {
	type: string;
	tagName?: string;
	value?: string;
	properties?: Record<string, unknown>;
	children?: Node[];
}

/** What Sätteri hands the plugin about the page: its data, which holds the frontmatter, and a way to swap the tree. */
interface Context {
	readonly data: { astro?: { frontmatter?: Record<string, unknown> } };
	replaceNode(node: never, replacement: never): void;
}

const element = (tagName: string, properties: Record<string, unknown>, children: Node[] = []): Node => ({
	type: 'element',
	tagName,
	properties,
	children,
});
const text = (value: string): Node => ({ type: 'text', value });
type Element = Node & { type: 'element'; tagName: string };
const isElement = (node: Node | undefined, tagName?: string): node is Element =>
	node?.type === 'element' && (tagName === undefined || node.tagName === tagName);
/** Whether the element has the class, which can be a list or, from Sätteri, a string. */
const hasClass = (node: Node, name: string) => {
	const value = node.properties?.className;
	return (Array.isArray(value) ? value : String(value ?? '').split(/\s+/)).includes(name);
};
const isBlank = (node: Node) => node.type === 'text' && !node.value?.trim();

const ALERTS: Record<string, string> = {
	note: 'Note',
	tip: 'Tip',
	important: 'Important',
	warning: 'Warning',
	caution: 'Caution',
};

/** Turns a GitHub-style alert blockquote into a callout. Returns null for any other blockquote. */
function callout(quote: Node): Node | null {
	const first = quote.children?.find((child) => !isBlank(child));
	const lead = isElement(first, 'p') ? first.children?.[0] : undefined;
	const match = lead?.type === 'text' ? /^\s*\[!(\w+)\][ \t]*\n?/.exec(lead.value ?? '') : null;
	const kind = match?.[1]?.toLowerCase();
	if (!match || !kind || !(kind in ALERTS) || !lead || !first) return null;

	lead.value = (lead.value ?? '').slice(match[0].length);
	if (!lead.value) first.children?.shift();
	const body = (quote.children ?? []).filter((child) => child !== first || (first.children?.length ?? 0) > 0);
	return element('div', { className: ['callout', `callout-${kind}`], role: 'note' }, [
		element('p', { className: ['callout-title'] }, [text(ALERTS[kind] ?? kind)]),
		...body,
	]);
}

/** The image, lazy loaded, as a figure with its title as the caption. */
function figure(image: Node): Node {
	const properties = image.properties ?? {};
	const caption = typeof properties.title === 'string' ? properties.title : '';
	delete properties.title;
	properties.loading = 'lazy';
	properties.decoding = 'async';
	return element('figure', {}, caption ? [image, element('figcaption', {}, [text(caption)])] : [image]);
}

/** The images in a paragraph that holds nothing else, or null. Line breaks between them are fine. */
function onlyImages(paragraph: Node): Node[] | null {
	const content = (paragraph.children ?? []).filter((child) => !isBlank(child) && !isElement(child, 'br'));
	return content.length > 0 && content.every((child) => isElement(child, 'img')) ? content : null;
}

/** Applies the callouts and, unless `figures` is false, the figures throughout the tree. Returns whether it changed anything. */
function transform(parent: Node, figures = true): boolean {
	let changed = false;
	const children = parent.children ?? [];
	for (const [index, child] of children.entries()) {
		if (!isElement(child)) continue;
		if (child.tagName === 'blockquote') {
			const note = callout(child);
			if (note) children[index] = note;
		} else if (child.tagName === 'p' && figures) {
			const images = onlyImages(child);
			if (images?.length === 1 && images[0]) children[index] = figure(images[0]);
			else if (images) children[index] = element('div', { className: ['image-row'] }, images.map(figure));
		}
		const replaced = children[index];
		if (replaced !== child) changed = true;
		if (replaced && replaced.tagName !== 'figure' && transform(replaced, figures)) changed = true;
	}
	return changed;
}

/** GitHub's own extras for Markdown written for GitHub, such as READMEs: callouts, but no figures. */
export function githubCallouts(tree: Node) {
	transform(tree, false);
}

/** Takes every image out of the tree, dropping figures and rows left empty, and returns them as figures. */
function takeImages(parent: Node): Node[] {
	const taken: Node[] = [];
	parent.children = (parent.children ?? []).filter((child) => {
		if (isElement(child, 'img')) {
			taken.push(figure(child));
			return false;
		}
		if (isElement(child, 'figure') && child.children?.some((part) => isElement(part, 'img'))) {
			taken.push(child);
			return false;
		}
		if (!isElement(child)) return true;
		taken.push(...takeImages(child));
		const left = (child.children ?? []).filter((part) => !isBlank(part));
		const holder = child.tagName === 'p' || hasClass(child, 'image-row');
		return !(holder && left.length === 0);
	});
	return taken;
}

/**
 * A Sätteri plugin, Astro's Markdown processor. It runs once the page's tree is built, works on a copy, and
 * swaps the copy in only when something changed, so pages without callouts or images are left as they were.
 */
export const markdownExtras = {
	name: 'flibat-markdown-extras',
	after(root: Readonly<Node>, context: Context) {
		const tree = JSON.parse(JSON.stringify(root)) as Node;
		let changed = transform(tree);
		const place = context.data.astro?.frontmatter?.images;
		if (place === 'top' || place === 'bottom') {
			const images = takeImages(tree);
			if (images.length > 0) {
				const gallery = element('div', { className: ['gallery'] }, images);
				const children = (tree.children ??= []);
				// At the bottom, the gallery still goes above the footnotes.
				const notes = children.findIndex((child) => hasClass(child, 'footnotes'));
				if (place === 'top') children.unshift(gallery);
				else children.splice(notes === -1 ? children.length : notes, 0, gallery);
				changed = true;
			}
		}
		if (changed) context.replaceNode(root as never, tree as never);
	},
};
