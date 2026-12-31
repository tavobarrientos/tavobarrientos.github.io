// The index behind the site search (SearchDialog.astro): every visible post,
// newest first, then every visible project. Fetched when search is first used.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { linesOf } from '../../data/lines';
import { formatDate } from '../../utils/formatDate';
import { getProjects } from '../../utils/projects';

export interface SearchEntry {
	type: 'post' | 'project';
	url: string;
	title: string;
	description: string;
	lang: 'en' | 'es';
	topics: { id: string; name: string }[];
	/** Text matched besides the title and description. */
	keywords: string;
	date?: string;
	datetime?: string;
}

export const GET: APIRoute = async () => {
	const posts = (await getCollection('blog', (p) => !p.data.hidden)).sort(
		(a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
	);
	const projects = await getProjects();

	const index: SearchEntry[] = [
		...posts.map(({ id, data }): SearchEntry => {
			const lines = linesOf(data.line);
			return {
				type: 'post',
				url: `/blog/${id}/`,
				title: data.title,
				description: data.description,
				lang: data.lang,
				topics: lines.map(({ id, name }) => ({ id, name })),
				keywords: [
					...lines.map((l) => `${l.name} ${l.aliases}`),
					'posts articles artículos',
					data.pubDate.getUTCFullYear(),
				].join(' '),
				date: formatDate(data.pubDate),
				datetime: data.pubDate.toISOString(),
			};
		}),
		...projects.map(
			({ id, data }): SearchEntry => ({
				type: 'project',
				url: `/projects/${id}/`,
				title: data.title,
				description: data.description,
				lang: 'en',
				topics: [],
				keywords: [...(data.tags ?? []), 'projects proyectos'].join(' '),
			})
		),
	];

	return new Response(JSON.stringify(index), {
		headers: { 'Content-Type': 'application/json' },
	});
};
