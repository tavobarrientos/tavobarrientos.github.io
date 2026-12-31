/** "Dec 13, 2026", or "13 de diciembre de 2026" with lang 'es' and `long`. */
export const formatDate = (date: Date, lang: 'en' | 'es' = 'en', long = false): string =>
	date.toLocaleDateString(lang === 'es' ? 'es-MX' : 'en-US', {
		year: 'numeric',
		month: long ? 'long' : 'short',
		day: 'numeric',
		timeZone: 'UTC',
	});
