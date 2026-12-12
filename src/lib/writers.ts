import { type CollectionEntry, getCollection } from 'astro:content';

export type Writer = CollectionEntry<'writers'> & { avatarUrl: string };

const AEROLITH = 'https://app.flibat.com';
const EXTENSIONS: Record<string, string> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp',
	'image/gif': 'gif',
	'image/avif': 'avif',
	'image/svg+xml': 'svg',
};

export interface Picture {
	bytes: ArrayBuffer;
	type: string;
	extension: string;
}

const pictures = new Map<string, { picture: Promise<Picture | null>; at: number }>();
// A build fetches each picture once. The dev server checks again after a minute, so a new picture shows up.
const PICTURE_TTL = import.meta.env.DEV ? 60_000 : Number.POSITIVE_INFINITY;

/**
 * A writer's Aerolith picture, fetched once while the site builds. The site then serves its own copy, so
 * visitors never load it from anywhere else. Null when it cannot be fetched, such as when building offline.
 */
export function aerolithPicture(userId: string) {
	const cached = pictures.get(userId);
	if (cached && Date.now() - cached.at < PICTURE_TTL) return cached.picture;
	const picture = fetch(`${AEROLITH}/v1/avatars/${encodeURIComponent(userId)}`, { signal: AbortSignal.timeout(10_000) })
		.then(async (response) => {
			const type = (response.headers.get('content-type') ?? '').split(';')[0]?.trim() ?? '';
			const extension = EXTENSIONS[type];
			if (!response.ok || !extension) return null;
			return { bytes: await response.arrayBuffer(), type, extension };
		})
		.catch(() => null);
	pictures.set(userId, { picture, at: Date.now() });
	return picture;
}

/** The first letter of their name on our accent color, for writers without a picture. */
function letter(name: string) {
	const initial = [...name.trim()][0]?.toUpperCase() ?? '?';
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#d6336c"/><text x="32" y="42" font-family="Inter, system-ui, sans-serif" font-size="30" font-weight="600" fill="#fff" text-anchor="middle">${initial.replace(/[<>&]/g, '')}</text></svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

async function avatarUrl(writer: CollectionEntry<'writers'>) {
	if (writer.data.avatar) return writer.data.avatar;
	const picture = writer.data.aerolith ? await aerolithPicture(writer.data.aerolith) : null;
	return picture ? `/news/avatars/${writer.id}.${picture.extension}` : letter(writer.data.name);
}

let all: Promise<Map<string, Writer>> | undefined;

/** Every writer, by file name. Read once per build, and fresh on every request in the dev server. */
export function getWriters() {
	if (import.meta.env.DEV) all = undefined;
	all ??= getCollection('writers').then(
		async (writers) =>
			new Map(
				await Promise.all(
					writers.map(
						async (writer) => [writer.id, Object.assign(writer, { avatarUrl: await avatarUrl(writer) })] as const,
					),
				),
			),
	);
	return all;
}

/** "Name (@username)", or just the name. */
export const writerLabel = (writer: Writer) =>
	writer.data.username ? `${writer.data.name} (@${writer.data.username})` : writer.data.name;

/** How the breadcrumbs name a writer: their username, or their file name when they have none. */
export const writerHandle = (writer: Writer) => writer.data.username ?? writer.id;
