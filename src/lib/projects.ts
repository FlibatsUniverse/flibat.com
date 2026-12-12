import { type Category, DETAILS, FEATURED, HIDDEN, ORG, type Project, PROPRIETARY } from '@/data/projects';
import { github } from '@/lib/github';

interface Repository {
	name: string;
	description: string | null;
	private: boolean;
	archived: boolean;
	language: string | null;
	homepage: string | null;
	html_url: string;
	pushed_at: string | null;
	topics?: string[];
	license: { spdx_id: string | null } | null;
	default_branch: string;
	stargazers_count: number;
	forks_count: number;
	/** In kilobytes. Zero for a repository with no commits yet. */
	size: number;
}

async function fetchRepositories(): Promise<Repository[]> {
	const repositories: Repository[] = [];
	for (let page = 1; page <= 10; page++) {
		const { body: batch } = await github<Repository[]>(`/orgs/${ORG}/repos?type=all&per_page=100&page=${page}`);
		repositories.push(...batch);
		if (batch.length < 100) break;
	}
	return repositories;
}

/** A category from the repository's topics, for repositories without one in DETAILS. */
function guessCategory(topics: string[]): Category {
	if (topics.some((topic) => ['discord', 'discord-bot', 'vencord', 'equicord'].includes(topic))) return 'Discord';
	if (topics.some((topic) => ['game', 'minecraft', 'roblox', 'minecraft-plugin'].includes(topic))) return 'Games';
	if (topics.some((topic) => ['app', 'webapp', 'api'].includes(topic))) return 'Apps';
	return 'Tools';
}

function fromRepository(repository: Repository): Project {
	const details = DETAILS[repository.name] ?? {};
	const license = repository.license?.spdx_id;
	return {
		name: repository.name,
		description:
			repository.description ??
			details.description ??
			PROPRIETARY[repository.name]?.description ??
			'No description yet.',
		category: details.category ?? guessCategory(repository.topics ?? []),
		language: repository.language ?? PROPRIETARY[repository.name]?.language ?? undefined,
		site: details.site ?? (repository.homepage || undefined),
		repo: repository.private ? undefined : repository.html_url,
		license: license && license !== 'NOASSERTION' ? license : undefined,
		archived: repository.archived,
		updated: repository.pushed_at ? new Date(repository.pushed_at) : undefined,
		branch: repository.default_branch,
		stars: repository.stargazers_count,
		forks: repository.forks_count,
		topics: repository.topics ?? [],
		empty: repository.size === 0,
	};
}

/** A private project as written in PROPRIETARY, when GitHub could not tell us about it. */
function fromConfig(name: string): Project {
	const details = DETAILS[name] ?? {};
	return {
		name,
		category: 'Tools',
		...PROPRIETARY[name],
		...details,
		description: PROPRIETARY[name]?.description ?? '',
	};
}

/** Featured ones in their order, then the rest by their last change, newest first, with archived ones at the end. */
function sort(projects: Project[]) {
	const rank = (project: Project) => {
		const index = FEATURED.indexOf(project.name);
		return index === -1 ? FEATURED.length + (project.archived ? 1 : 0) : index;
	};
	return projects
		.map((project) => ({ ...project, featured: FEATURED.includes(project.name) }))
		.sort(
			(a, b) =>
				rank(a) - rank(b) || (b.updated?.getTime() ?? 0) - (a.updated?.getTime() ?? 0) || a.name.localeCompare(b.name),
		);
}

/** Whether the last read could not reach GitHub, so the dev server tries again on the next request. */
let failed = false;

async function load(): Promise<Project[]> {
	let repositories: Repository[] = [];
	failed = false;
	try {
		repositories = await fetchRepositories();
	} catch (error) {
		// A build stops rather than publish a projects page without the open-source projects, so the site that is
		// live stays up until GitHub answers again. The dev server carries on with what it has.
		if (!import.meta.env.DEV) throw new Error(`Could not read the ${ORG} repositories from GitHub.`, { cause: error });
		failed = true;
		console.warn(
			`[projects] Could not read the ${ORG} repositories from GitHub, so only private ones are listed:`,
			error,
		);
	}
	const shown = repositories.filter(
		(repository) => !HIDDEN.includes(repository.name) && (!repository.private || repository.name in PROPRIETARY),
	);
	const found = new Set(shown.map((repository) => repository.name));
	const missing = Object.keys(PROPRIETARY).filter((name) => !found.has(name));
	return sort([...shown.map(fromRepository), ...missing.map(fromConfig)]);
}

/**
 * How long GitHub's answers are kept in memory. A build reads GitHub once. The dev server asks again every ten minutes,
 * so new repositories and changes show up there too without using up GitHub's hourly limit.
 */
export const TTL = import.meta.env.DEV ? 10 * 60_000 : Number.POSITIVE_INFINITY;

let cache: { projects: Promise<Project[]>; at: number } | undefined;

/** Every project: the organization's public repositories and the private ones named in PROPRIETARY. */
export function getProjects() {
	if (!cache || failed || Date.now() - cache.at > TTL) cache = { projects: load(), at: Date.now() };
	return cache.projects;
}
