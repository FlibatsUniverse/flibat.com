/**
 * What an open-source project's page shows, read from its GitHub repository: the files at its root, its latest
 * commit, its languages, and its README and other Markdown documents, rendered the way GitHub renders them.
 *
 * Pictures in those documents are copied to our own domain, so visitors never load anything from another site.
 * HTML written in the documents is cleaned first: only plain formatting is kept, never scripts, styles or frames.
 */
import { createHash } from 'node:crypto';

import { hastToHtml, markdownToHast } from 'satteri';
import { COMMENT_NODE, ELEMENT_NODE, parse, renderSync, TEXT_NODE, walkSync } from 'ultrahtml';

import { ORG, type Project, projectSlug } from '@/data/projects';
import { github } from '@/lib/github';
import { githubCallouts } from '@/lib/markdown';
import { getProjects, TTL } from '@/lib/projects';
import { getLanguageColor } from '@/scripts/languageColors';

export interface RepositoryFile {
	name: string;
	folder: boolean;
	href: string;
}

export interface RepositoryDocument {
	/** Its tab's id, such as `readme` or `privacy-policy`. */
	id: string;
	label: string;
	path: string;
	html: string;
	/** Licenses are plain text rather than Markdown. */
	plain: boolean;
}

export interface RepositoryLanguage {
	name: string;
	percent: number;
	color: string;
}

export interface RepositoryPage {
	project: Project & { repo: string; branch: string };
	files: RepositoryFile[];
	documents: RepositoryDocument[];
	languages: RepositoryLanguage[];
	commit?: { message: string; sha: string; date: Date; href: string };
	commits?: number;
	/** Whether GitHub refused part of it, so it is worth reading again soon. */
	partial?: boolean;
}

interface Commit {
	sha: string;
	html_url: string;
	commit: { message: string; committer: { date: string } };
}

interface TreeEntry {
	path: string;
	mode: string;
	type: 'blob' | 'tree' | 'commit';
	size?: number;
}

/** Instructions for coding assistants, which GitHub lists but nobody reading about the project needs. */
const SKIPPED = /^(agents|claude|gemini|copilot-instructions)\.md$/i;
const LICENSE = /^(license|licence|copying)(\.(md|txt))?$/i;
/** Tabs in this order, as on GitHub. Every other document follows, alphabetically. */
const ORDER = ['readme', 'contributing', 'license', 'security', 'code-of-conduct'];
const LABELS: Record<string, string> = {
	'readme': 'README',
	'code-of-conduct': 'Code of conduct',
};

const raw = (project: RepositoryPage['project'], path: string) =>
	`https://raw.githubusercontent.com/${ORG}/${project.name}/${project.branch}/${path.split('/').map(encodeURIComponent).join('/')}`;

function text(url: string) {
	return remember(url, async () => {
		const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
		if (!response.ok) throw new Error(`${url} answered ${response.status}`);
		return response.text();
	});
}

/** The id and label of a document's tab, from its file name. */
function describe(path: string) {
	const base = path.replace(/\.(md|markdown|txt)$/i, '');
	const id = LICENSE.test(path) ? 'license' : base.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-');
	const words = id.replaceAll('-', ' ');
	return { id, label: LABELS[id] ?? words.charAt(0).toUpperCase() + words.slice(1) };
}

// Pictures --------------------------------------------------------------------------------------------------------

export interface Media {
	type: string;
	bytes: Uint8Array;
}

const TYPES: Record<string, string> = {
	'image/svg+xml': 'svg',
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/gif': 'gif',
	'image/webp': 'webp',
	'image/avif': 'avif',
};
const MAX_PICTURE = 8 * 1024 * 1024;

/**
 * What has been read from GitHub so far: its answers, by address, every picture copied, by its file name, and the
 * address of each copy, by where it came from. Kept on globalThis, so the dev server does not read GitHub again
 * each time it reloads this file. Pages are rendered again from these answers instead.
 */
const kept = globalThis as { flibatRepositories?: Partial<Store> };
// An older version of this file may have left something else there, which is then started over.
if (!(kept.flibatRepositories?.answers && kept.flibatRepositories.media && kept.flibatRepositories.copies))
	kept.flibatRepositories = { answers: new Map(), media: new Map(), copies: new Map() };
const store = kept.flibatRepositories as Store;
interface Store {
	answers: Map<string, { value: Promise<unknown>; at: number }>;
	media: Map<string, Media>;
	copies: Map<string, Promise<string | null>>;
}
const { media, copies } = store;

/** An answer from GitHub, read again once TTL has passed. Failures are not kept, so they are tried again. */
function remember<T>(key: string, read: () => Promise<T>): Promise<T> {
	const cached = store.answers.get(key);
	if (cached && Date.now() - cached.at <= TTL) return cached.value as Promise<T>;
	const value = read();
	store.answers.set(key, { value, at: Date.now() });
	value.catch(() => store.answers.delete(key));
	return value;
}

/** A call to GitHub's API, kept in memory too, so the dev server does not ask GitHub on every request. */
const api = <T>(path: string) => remember(path, () => github<T>(path));

/** Copies a picture to our domain and returns its address there, or null when it cannot be copied. */
function copy(source: string): Promise<string | null> {
	let copied = copies.get(source);
	if (!copied) {
		copied = (async () => {
			try {
				const response = await fetch(source, { signal: AbortSignal.timeout(15_000) });
				const type = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
				const extension = TYPES[type];
				if (!response.ok || !extension) return null;
				const bytes = new Uint8Array(await response.arrayBuffer());
				if (bytes.byteLength > MAX_PICTURE) return null;
				const name = `${createHash('sha256').update(source).digest('hex').slice(0, 20)}.${extension}`;
				media.set(name, { type, bytes });
				return `/projects/media/${name}`;
			} catch {
				return null;
			}
		})();
		copies.set(source, copied);
		// A picture that could not be copied is tried again next time.
		void copied.then((address: string | null) => address ?? copies.delete(source));
	}
	return copied;
}

/** A picture copied from a README, by its file name. Loads every project's page first, so it is there to find. */
export async function getMedia(name?: string) {
	// One project at a time: GitHub refuses bursts of calls from one address.
	if (!name || !media.has(name)) for (const project of await openSource()) await getRepositoryPage(project.name);
	return media;
}

// Cleaning ---------------------------------------------------------------------------------------------------------

/** Elements kept from a document. Everything else is dropped, though the text inside stays. */
const KEEP = new Set(
	'a abbr b bdi bdo blockquote br caption center cite code col colgroup dd del details dfn div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img input ins kbd li mark ol p picture pre q rp rt ruby s samp section small span strong sub summary sup table tbody td tfoot th thead tr tt u ul var wbr'.split(
		' ',
	),
);
/** Elements dropped along with everything inside them. */
const DROP = new Set(
	'script style iframe frame frameset object embed applet form button select textarea option link meta base noscript template svg math video audio source track canvas dialog portal'.split(
		' ',
	),
);
/** Attributes kept, on any element. Links, pictures and ids are handled on their own. */
const ATTRIBUTES = new Set([
	'align',
	'alt',
	'title',
	'width',
	'height',
	'colspan',
	'rowspan',
	'start',
	'reversed',
	'open',
	'dir',
	'lang',
]);
/** Classes our own Markdown adds, which the site styles. Others mean nothing here. */
const CLASSES = /^(callout(-\w+)?|footnotes|sr-only|contains-task-list|task-list-item)$/;

interface HtmlNode {
	type: number;
	name: string;
	value: string;
	attributes: Record<string, string>;
	children: HtmlNode[];
	parent?: HtmlNode;
}

const character = (code: number) => (code > 0 && code <= 0x10_ff_ff ? String.fromCodePoint(code) : '');
/** An address as written in an attribute, with its character references, such as `&amp;`, read. */
const decode = (value: string) =>
	value
		.replaceAll(/&#x([\da-f]{1,6});/gi, (_, code: string) => character(Number.parseInt(code, 16)))
		.replaceAll(/&#(\d{1,7});/g, (_, code: string) => character(Number(code)))
		.replaceAll('&quot;', '"')
		.replaceAll('&#39;', "'")
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&amp;', '&');
/** Percent-decoding that leaves malformed text as it is instead of throwing. */
const unescapePath = (value: string) => {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
};
/** An address ready to write back into an attribute. ultrahtml writes attributes as they are. */
const attribute = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

const slugify = (value: string) =>
	value
		.toLowerCase()
		.trim()
		.replaceAll(/[^\p{L}\p{N}\s-]/gu, '')
		.replaceAll(/\s+/g, '-');

/** A heading's text, for its id. ultrahtml keeps character references as they were written, so they are left out. */
function textOf(node: HtmlNode): string {
	if (node.type === TEXT_NODE) return node.value.replaceAll(/&[#\w]+;/g, ' ');
	return (node.children ?? []).map(textOf).join('');
}

/** Turns a picture that cannot be shown into its alt text. ultrahtml writes text as it is, so it is escaped here. */
function asText(node: HtmlNode, alt = '') {
	Object.assign(node, { type: TEXT_NODE, value: alt.replaceAll('<', '&lt;').replaceAll('>', '&gt;'), children: [] });
}

/**
 * Cleans a document's HTML and points it at the right places: links to files go to GitHub, links to the other
 * documents open their tab, and pictures are copied to our domain.
 */
async function clean(
	html: string,
	document: { id: string; path: string },
	page: RepositoryPage,
	ids: Map<string, string>,
) {
	const { project } = page;
	const folder = document.path.includes('/') ? document.path.slice(0, document.path.lastIndexOf('/') + 1) : '';
	const blob = `https://github.com/${ORG}/${project.name}/blob/${project.branch}/`;
	const tree = parse(html) as HtmlNode;
	const pictures: { node: HtmlNode; source: string }[] = [];
	const used = new Map<string, number>();

	/** A link from the document, made absolute, or a tab on this page for the documents we show. */
	const link = (href: string) => {
		const value = href.trim();
		if (value.startsWith('#')) return `#${document.id}-${slugify(unescapePath(value.slice(1)))}`;
		let url: URL;
		try {
			url = new URL(value.startsWith('/') ? value.slice(1) : value, `${blob}${value.startsWith('/') ? '' : folder}`);
		} catch {
			return null;
		}
		if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) return null;
		if (url.href.startsWith(blob) && !url.hash) {
			const tab = ids.get(unescapePath(url.pathname.slice(new URL(blob).pathname.length)).toLowerCase());
			if (tab) return `#${tab}`;
		}
		return url.href;
	};

	walkSync(tree as never, (current) => {
		const node = current as unknown as HtmlNode;
		if (node.type === COMMENT_NODE) {
			node.type = TEXT_NODE;
			node.value = '';
			return;
		}
		if (node.type !== ELEMENT_NODE) return;
		const name = node.name.toLowerCase();
		if (DROP.has(name) || (name === 'input' && node.attributes.type !== 'checkbox')) {
			node.children = [];
			node.type = TEXT_NODE;
			node.value = '';
			return;
		}
		const before = node.attributes;
		const after: Record<string, string> = {};
		for (const [key, value] of Object.entries(before)) {
			if (ATTRIBUTES.has(key.toLowerCase()) && !/[<>"]/.test(value)) after[key.toLowerCase()] = value;
		}
		const classes = (before.class ?? '').split(/\s+/).filter((name) => CLASSES.test(name));
		if (classes.length > 0) after.class = classes.join(' ');
		if (name === 'input')
			Object.assign(after, { type: 'checkbox', disabled: '' }, 'checked' in before ? { checked: '' } : {});
		if (/^h[1-6]$/.test(name)) {
			const base = `${document.id}-${slugify(textOf(node)) || 'section'}`;
			const count = used.get(base) ?? 0;
			used.set(base, count + 1);
			after.id = count ? `${base}-${count}` : base;
		} else if (before.id) {
			after.id = `${document.id}-${slugify(before.id)}`;
		}
		if (name === 'a' && before.href) {
			const href = link(decode(before.href));
			if (href) after.href = attribute(href);
			if (href && !href.startsWith('#') && !href.startsWith('mailto:')) after.rel = 'noopener noreferrer';
		}
		if (name === 'img') {
			const source = link(decode(before.src ?? ''));
			if (source?.startsWith(blob))
				pictures.push({ node, source: raw(project, unescapePath(source.slice(blob.length))) });
			else if (source?.startsWith('http')) pictures.push({ node, source });
			else asText(node, before.alt);
			after.loading = 'lazy';
			after.decoding = 'async';
		}
		if (!KEEP.has(name)) {
			// Unknown elements go, but their text stays.
			node.name = 'span';
			node.attributes = {};
			return;
		}
		node.name = name;
		node.attributes = after;
	});

	// GitHub serves pictures in repositories from its own address for them.
	await Promise.all(
		pictures.map(async ({ node, source }) => {
			const url = source.replace(
				/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//,
				'https://raw.githubusercontent.com/$1/',
			);
			const copied = await copy(url);
			if (copied) node.attributes.src = copied;
			else asText(node, node.attributes.alt);
		}),
	);
	return renderSync(tree as never);
}

const escape = (value: string) =>
	value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/**
 * A plain-text license as paragraphs. Licenses wrap their lines at 80 characters, which breaks up badly in a
 * narrower column, so the lines of each paragraph are joined. Lines indented far, the centered titles, stay centered.
 */
function paragraphs(source: string) {
	return source
		.replaceAll('\r\n', '\n')
		.split(/\n\s*\n/)
		.filter((block) => block.trim())
		.map((block) => {
			const lines = block.split('\n');
			const centered = lines.every((line) => /^\s{8,}\S/.test(line));
			const joined = lines.map((line) => line.trim()).join(' ');
			return `<p${centered ? ' align="center"' : ''}>${escape(joined)}</p>`;
		})
		.join('\n');
}

// Loading ----------------------------------------------------------------------------------------------------------

async function openSource() {
	return (await getProjects()).filter((project): project is RepositoryPage['project'] =>
		Boolean(project.repo && project.branch),
	);
}

/** The languages GitHub counted, largest first, with anything under one percent together as "Other". */
function share(bytes: Record<string, number>): RepositoryLanguage[] {
	const total = Object.values(bytes).reduce((sum, value) => sum + value, 0);
	if (!total) return [];
	const all = Object.entries(bytes)
		.map(([name, value]) => ({ name, percent: (value / total) * 100, color: getLanguageColor(name) }))
		.sort((a, b) => b.percent - a.percent);
	const shown = all.filter((language) => language.percent >= 1);
	const rest = all.length - shown.length > 0 ? 100 - shown.reduce((sum, language) => sum + language.percent, 0) : 0;
	return rest > 0 ? [...shown, { name: 'Other', percent: rest, color: 'var(--text-muted)' }] : shown;
}

async function load(project: RepositoryPage['project']): Promise<RepositoryPage> {
	const page: RepositoryPage = { project, files: [], documents: [], languages: [] };
	if (project.empty) return page;
	const base = `/repos/${ORG}/${project.name}`;
	const warn = (what: string) => (error: unknown) => {
		page.partial = true;
		console.warn(`[projects] Could not read ${what} of ${project.name} from GitHub:`, error);
		return null;
	};

	const [entries, languages, commits] = await Promise.all([
		api<{ tree: TreeEntry[] }>(`${base}/git/trees/${project.branch}`)
			.then((answer) => answer.body.tree)
			.catch(warn('the files')),
		api<Record<string, number>>(`${base}/languages`)
			.then((answer) => answer.body)
			.catch(warn('the languages')),
		api<Commit[]>(`${base}/commits?sha=${project.branch}&per_page=1`).catch(warn('the latest commit')),
	]);

	page.languages = share(languages ?? {});
	if (commits) {
		const [latest] = commits.body;
		if (latest)
			page.commit = {
				message: latest.commit.message.split('\n')[0] ?? '',
				sha: latest.sha.slice(0, 7),
				date: new Date(latest.commit.committer.date),
				href: latest.html_url,
			};
		// With one commit per page, the last page's number is how many commits there are.
		const last = /[?&]page=(\d+)>;\s*rel="last"/.exec(commits.link)?.[1];
		page.commits = last ? Number(last) : latest ? 1 : 0;
	}

	const tree = `https://github.com/${ORG}/${project.name}`;
	page.files = (entries ?? [])
		.map((entry) => ({
			name: entry.path,
			folder: entry.type !== 'blob',
			href: `${tree}/${entry.type === 'blob' ? 'blob' : 'tree'}/${project.branch}/${encodeURIComponent(entry.path)}`,
			entry,
		}))
		.sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
		.map(({ name, folder, href }) => ({ name, folder, href }));

	// Without the file list, the README is still worth a try.
	const found = entries
		? entries.filter(
				(entry) =>
					entry.type === 'blob' &&
					entry.mode !== '120000' &&
					(entry.size ?? 0) > 32 &&
					(/\.(md|markdown)$/i.test(entry.path) || LICENSE.test(entry.path)) &&
					!SKIPPED.test(entry.path),
			)
		: [{ path: 'README.md' } as TreeEntry];
	const documents = found
		.map((entry) => ({ path: entry.path, ...describe(entry.path) }))
		.sort((a, b) => {
			const rank = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);
			return rank(a.id) - rank(b.id) || a.label.localeCompare(b.label);
		});
	const ids = new Map(documents.map((document) => [document.path.toLowerCase(), document.id]));

	const rendered = await Promise.all(
		documents.map(async (document) => {
			try {
				const source = await text(raw(project, document.path));
				const plain = !/\.(md|markdown)$/i.test(document.path);
				if (plain) return { ...document, plain, html: paragraphs(source) };
				const hast = markdownToHast(source);
				githubCallouts(hast as never);
				const html = await clean(hastToHtml(hast), document, page, ids);
				return { ...document, plain, html };
			} catch (error) {
				warn(document.path)(error);
				return null;
			}
		}),
	);
	page.documents = rendered.filter((document) => document !== null);
	return page;
}

const pages = new Map<string, { page: Promise<RepositoryPage>; at: number; ttl: number }>();

/** The page of an open-source project, by its name or the slug of its address. Undefined for anything else. */
export async function getRepositoryPage(name: string) {
	const project = (await openSource()).find((candidate) => projectSlug(candidate.name) === projectSlug(name));
	if (!project) return undefined;
	const cached = pages.get(project.name);
	if (cached && Date.now() - cached.at <= cached.ttl) return cached.page;
	const page = load(project);
	const entry = { page, at: Date.now(), ttl: TTL };
	pages.set(project.name, entry);
	// When GitHub refused some of it, the dev server asks again a minute later rather than ten.
	void page.then((loaded) => {
		if (loaded.partial) entry.ttl = Math.min(TTL, 60_000);
	});
	return page;
}

/** Every open-source project, which each have a page. */
export const getOpenSourceProjects = openSource;
