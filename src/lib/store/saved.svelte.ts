/** A list of product slugs kept in this browser's local storage and shared by every island on a page. */
class SlugList {
	slugs = $state<string[]>([]);
	private loaded = false;

	constructor(
		private readonly key: string,
		private readonly limit: number,
	) {}

	load() {
		if (this.loaded || typeof window === 'undefined') return;
		this.loaded = true;
		this.slugs = this.read();
		window.addEventListener('storage', (event) => {
			if (event.key === this.key) this.slugs = this.read();
		});
	}

	has(slug: string) {
		return this.slugs.includes(slug);
	}

	/** Puts the slug first, dropping the oldest past the limit. */
	add(slug: string) {
		this.slugs = [slug, ...this.slugs.filter((entry) => entry !== slug)].slice(0, this.limit);
		this.save();
	}

	remove(slug: string) {
		this.slugs = this.slugs.filter((entry) => entry !== slug);
		this.save();
	}

	toggle(slug: string) {
		if (this.has(slug)) this.remove(slug);
		else this.add(slug);
	}

	private read(): string[] {
		try {
			const value: unknown = JSON.parse(localStorage.getItem(this.key) ?? '[]');
			return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
		} catch {
			return [];
		}
	}

	private save() {
		localStorage.setItem(this.key, JSON.stringify(this.slugs));
	}
}

/** Products saved with the heart button. */
export const wishlist = new SlugList('wishlist', 100);

/** The last products opened, newest first. */
export const recentlyViewed = new SlugList('recently-viewed', 12);
