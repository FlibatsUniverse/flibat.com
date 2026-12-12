import type { StoreCatalog, StoreProduct } from './types';

/** Live store data from our own `/api/store` routes in `server.ts`. Returns null when it cannot be reached. */
async function load<T>(path: string): Promise<T | null> {
	try {
		const response = await fetch(path, { headers: { accept: 'application/json' } });
		return response.ok ? ((await response.json()) as T) : null;
	} catch {
		return null;
	}
}

let catalog: Promise<StoreCatalog | null> | undefined;

/** The whole catalog, fetched once per page however many islands ask for it. */
export const liveCatalog = () => (catalog ??= load<StoreCatalog>('/api/store/catalog'));

export const liveProduct = (slug: string) => load<StoreProduct>(`/api/store/products/${slug}`);
