import { getCollection } from 'astro:content';

// Shown in this order, then any others
const ORDER = ['acidboy', 'tacomapper', 'raspberry-pi-nes'];
const rank = (id: string) => (ORDER.indexOf(id) + ORDER.length + 1) % (ORDER.length + 1);

/** Visible projects, in display order. */
export async function getProjects() {
	const projects = await getCollection('projects', ({ data }) => !data.hidden);
	return projects.sort((a, b) => rank(a.id) - rank(b.id));
}
