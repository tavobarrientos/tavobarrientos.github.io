import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const known = new Map<string, Promise<{ width: number; height: number } | undefined>>();

/** Size of an image in public/, as displayed. Undefined for remote or missing files. */
export function imageSize(src: string) {
	if (!known.has(src)) known.set(src, read(src));
	return known.get(src)!;
}

async function read(src: string) {
	const file = join(process.cwd(), 'public', decodeURIComponent(src));
	if (!src.startsWith('/') || !existsSync(file)) return undefined;
	const { autoOrient } = await sharp(file).metadata();
	return { width: autoOrient.width, height: autoOrient.height };
}
