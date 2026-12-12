/**
 * The projects page lists the repositories of our GitHub organization, read from GitHub every time the site is built.
 * Every public repository shows up on its own. Proprietary ones, which are private on GitHub, only show up when they are named in PROPRIETARY below.
 */

export type Category = 'Apps' | 'Discord' | 'Games' | 'Tools';
export const CATEGORIES: Category[] = ['Apps', 'Discord', 'Games', 'Tools'];

export interface Project {
	name: string;
	description: string;
	category: Category;
	language?: string;
	/** Where people use it, when it is live somewhere. */
	site?: string;
	/** The public repository. Private projects have none. */
	repo?: string;
	license?: string;
	archived?: boolean;
	featured?: boolean;
	/** When its code last changed. Unknown for private projects unless the build has a GitHub token. */
	updated?: Date;
	/** For open-source projects, what their page on our site shows from GitHub. */
	branch?: string;
	stars?: number;
	forks?: number;
	topics?: string[];
	/** Whether the repository has no commits yet. */
	empty?: boolean;
}

export const ORG = 'FlibatsUniverse';

/** The address of an open-source project's page, such as /projects/allicord. */
export const projectSlug = (name: string) => name.toLowerCase();

/** Public repositories that are not projects. */
export const HIDDEN = ['.github'];

/**
 * Private repositories to list, by name. With a GITHUB_TOKEN that can read them, the build takes their description,
 * language and last change from GitHub, like public ones. Without one, it uses what is written here.
 */
export const PROPRIETARY: Record<string, Pick<Project, 'description' | 'language'>> = {
	Aerolith: { description: 'The everything app. One app for every possibility.', language: 'TypeScript' },
	Monolith: { description: "Public API for Flibat's Universe, served at api.flibat.com.", language: 'Rust' },
	AllianceBot: {
		description: 'Multi-purpose Discord bot that makes community administration simpler.',
		language: 'TypeScript',
	},
	AllianceDashboard: {
		description: 'Website, dashboard and API for AllianceBot, our multi-purpose Discord bot.',
		language: 'Vue',
	},
	FliBot: {
		description: "Private companion bot for Flibat's Universe staff, with incentive tokens and event tools.",
		language: 'TypeScript',
	},
};

/**
 * Anything GitHub does not know, by repository name. A description here is only used when the repository has none,
 * and a category here replaces the one guessed from the repository's topics.
 */
export const DETAILS: Record<string, Partial<Project>> = {
	Aerolith: { category: 'Apps', site: 'https://app.flibat.com' },
	Monolith: { category: 'Apps', site: 'https://api.flibat.com' },
	AllianceBot: { category: 'Discord', site: 'https://alliance.flibat.com' },
	AllianceDashboard: { category: 'Discord', site: 'https://alliance.flibat.com' },
	FliBot: { category: 'Discord' },
	AllianceDocs: { category: 'Discord', description: 'Documentation for Alliance and its dashboard.' },
	Aero: { category: 'Tools' },
};

/** Shown first, in this order, and on the home page. Everything else follows, most recently changed first. */
export const FEATURED = ['Aerolith', 'Monolith', 'Allicord', 'Allidroid'];
