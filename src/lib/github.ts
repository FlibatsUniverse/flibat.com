/**
 * Calls to GitHub's API, kept on disk with GitHub's ETag for each answer.
 *
 * GitHub allows 60 calls an hour without a token, which the dev server and a few builds can use up. When GitHub
 * refuses, the last answer it gave stands in, so a page never loses what it showed before. With a token, asking
 * whether a kept answer is still current costs nothing when it is, so only changes spend calls.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Optional. A read-only GitHub token lets the build fill in private repositories from GitHub too. Public ones need none.
 * Never used in the browser: the site is built ahead of time, and the token stays on the machine that builds it.
 */
const TOKEN = process.env.GITHUB_TOKEN;
const FOLDER = join(process.cwd(), 'node_modules', '.cache', 'flibat-github');

export interface Answer<T> {
	body: T;
	/** The link header, which says how many pages there are. */
	link: string;
}

interface Saved extends Answer<unknown> {
	etag: string;
}

/** Where an answer is kept. Answers read with a token can hold private repositories, so they are kept apart. */
const fileFor = (path: string) =>
	join(
		FOLDER,
		`${createHash('sha256')
			.update(`${TOKEN ? 'token' : 'public'} ${path}`)
			.digest('hex')
			.slice(0, 32)}.json`,
	);

async function load(file: string) {
	try {
		return JSON.parse(await readFile(file, 'utf8')) as Saved;
	} catch {
		return undefined;
	}
}

/** A call to GitHub's API, such as `/orgs/FlibatsUniverse/repos`. Throws only when GitHub fails and nothing is kept. */
export async function github<T>(path: string): Promise<Answer<T>> {
	const file = fileFor(path);
	const saved = await load(file);
	const stale = (reason: string) => {
		console.warn(`[github] ${path}: ${reason}, so the last answer GitHub gave is used.`);
		return saved as Answer<T>;
	};

	let response: Response;
	try {
		response = await fetch(`https://api.github.com${path}`, {
			headers: {
				'Accept': 'application/vnd.github+json',
				'User-Agent': 'flibat.com',
				'X-GitHub-Api-Version': '2022-11-28',
				...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
				...(saved?.etag ? { 'If-None-Match': saved.etag } : {}),
			},
			signal: AbortSignal.timeout(15_000),
		});
	} catch (error) {
		if (saved) return stale('GitHub could not be reached');
		throw error;
	}
	if (response.status === 304 && saved) return saved as Answer<T>;
	if (!response.ok) {
		if (saved) return stale(`GitHub answered ${response.status}`);
		throw new Error(`GitHub answered ${response.status} for ${path}`);
	}

	const answer: Saved = {
		etag: response.headers.get('etag') ?? '',
		body: await response.json(),
		link: response.headers.get('link') ?? '',
	};
	try {
		await mkdir(FOLDER, { recursive: true });
		await writeFile(file, JSON.stringify(answer));
	} catch (error) {
		console.warn('[github] Could not keep an answer on disk:', error);
	}
	return answer as Answer<T>;
}
