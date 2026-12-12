/** What a news post is about. The news page offers a tab for each one that has posts. */
export const NEWS_TAGS = [
	"Flibat's Universe",
	'Aerolith',
	'Alliance',
	'Alliance Studio',
	'Allicord',
	'Allidroid',
	'Monolith',
	'Minecraft',
	'Roblox',
] as const;

export type NewsTag = (typeof NEWS_TAGS)[number];

/** A URL-safe form of a tag, for `/news?tag=`. */
export const tagSlug = (tag: string) =>
	tag
		.toLowerCase()
		.replace(/[’']/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

/** "Dec 12, 2026". Dates in frontmatter have no time, so they are read as UTC. */
export const formatDate = (date: Date) =>
	date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Minutes to read, at about 225 words a minute. */
export function readingTime(body = '') {
	const words = body
		.replace(/^import .*$/gm, '')
		.replace(/<[^>]+>/g, ' ')
		.split(/\s+/)
		.filter(Boolean).length;
	return Math.max(1, Math.round(words / 225));
}
