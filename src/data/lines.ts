// The blog's topics, in the order they are listed. A post names its topics in
// the `line` frontmatter field: one id, or a list whose first id is the main one.
export type LineId = 'agents' | 'hardware' | 'dotnet' | 'ai' | 'typescript';

export type LineField = LineId | readonly LineId[] | undefined;

export interface LineInfo {
	id: LineId;
	name: string;
	/** Label where space is short (home page filter on phones). */
	short: string;
	/** Lead of the topic's page. */
	blurb: string;
	/** Extra words the site search matches, in English and Spanish. */
	aliases: string;
	/** Left out of the home page filter. */
	archiveOnly?: boolean;
}

export const LINES: LineInfo[] = [
	{
		id: 'agents',
		name: 'AI agents',
		short: 'AI agents',
		blurb: 'Build, connect, and test AI agents with Microsoft Agent Framework, LangChain and graph memory.',
		aliases: 'agentes de IA inteligencia artificial AI agents agentic',
	},
	{
		id: 'hardware',
		name: 'Retro computing',
		short: 'Retro',
		blurb: 'Experiments with emulators, vintage game consoles, and Raspberry Pi builds.',
		aliases: 'retrocomputacion emulacion emuladores hardware emulation videojuegos consolas',
	},
	{
		id: 'dotnet',
		name: '.NET & C#',
		short: '.NET',
		blurb: 'C# and .NET in practice, from object mapping and agent memory to Game Boy emulation.',
		aliases: 'dotnet csharp',
	},
	{
		id: 'ai',
		name: 'Azure AI',
		short: 'Azure',
		blurb: 'Notes from Microsoft Build and practical guides to Azure AI, Promptflow, and language models.',
		aliases: 'inteligencia artificial IA',
	},
	{
		id: 'typescript',
		name: 'TypeScript',
		short: 'TypeScript',
		blurb: 'Build an agent router in TypeScript with LangChain.js and LangGraph.js.',
		aliases: 'javascript',
		archiveOnly: true,
	},
];

const FALLBACK = LINES.find((l) => l.id === 'dotnet')!;

/** Topics offered by the home page filter. */
export const HOME_LINES = LINES.filter((l) => !l.archiveOnly);

export const lineById = (id: LineId | undefined): LineInfo =>
	LINES.find((l) => l.id === id) ?? FALLBACK;

export const topicPath = (id: LineId): string => `/blog/topic/${id}/`;

// Every topic of a post, main one first. Never empty.
export const linesOf = (field: LineField): LineInfo[] => {
	const ids = field === undefined ? [] : typeof field === 'string' ? [field] : field;
	const found = ids.map((id) => LINES.find((l) => l.id === id)).filter((l): l is LineInfo => !!l);
	return found.length ? found : [FALLBACK];
};

export const hasLine = (field: LineField, id: LineId): boolean => linesOf(field).some((l) => l.id === id);
