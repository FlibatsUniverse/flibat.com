import colors from './languageColors.json';

/** GitHub's color for a language, so project cards match their repository. */
export function getLanguageColor(language: string) {
	return (colors as Record<string, string>)[language] ?? 'var(--text-muted)';
}
