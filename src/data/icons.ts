// Outline icons from Lucide 0.540 (ISC licence) and a few brand marks, as the inside of a 24 × 24 svg.
// Drawn by Icon.astro.
export const ICONS = {
	'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
	braces:
		'<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>',
	// Brand marks: filled, so they undo the outline set on the svg
	'brand-linkedin':
		'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M3 1h18a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2ZM7.6 9.3H4.3v10.4h3.3ZM6 4.1a1.89 1.89 0 1 0 0 3.78A1.89 1.89 0 0 0 6 4.1Zm6.8 5.2H9.7v10.4H13v-5.2c0-1.4.25-2.74 1.96-2.74 1.69 0 1.73 1.57 1.73 2.83v5.11H20v-5.77C20 11.1 19.37 9 16.1 9c-1.57 0-2.66.87-3.26 1.7h-.04Z"/>',
	'brand-whatsapp':
		'<path stroke-width="1.9" stroke-linecap="butt" stroke-linejoin="miter" d="M22 11.8A10 10 0 0 1 7 20.46l-5 1.45 1.42-5.04A10 10 0 1 1 22 11.8Z"/><path fill="currentColor" stroke="none" d="M8.24 6.5c-.76 0-1.88 1.3-1.88 2.84 0 1.43 1.2 3.13 2.32 4.42 1.53 1.8 3.22 2.96 5.6 3.66 1.66.49 3.1-.47 3.43-1.32.17-.45.25-1.15.09-1.31-.17-.18-2.48-1.36-2.79-1.36-.24 0-.35.12-.53.38l-.89 1.09c-.23.2-.42.17-.79 0-1.87-.83-3.4-2.59-3.74-3.43-.1-.25-.03-.36.17-.59.44-.44.97-1.07.85-1.49-.18-.54-.96-2.38-1.08-2.56-.22-.34-.4-.33-.76-.33Z"/>',
	'brand-x':
		'<path fill="currentColor" stroke="none" d="M18.9 1.2h3.4l-7.5 8.6L23.6 23h-6.9l-5.4-7.9-6.9 7.9H1l8.7-10L1.1 1.2h7.1L13.3 8Zm-1 19.6h1.9L7 3.3H5.1Z"/>',
	'calendar-days':
		'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
	'chart-column': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
	check: '<path d="M20 6 9 17l-5-5"/>',
	copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
	download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
	'file-text':
		'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
	'folder-code':
		'<path d="M10 10.5 8 13l2 2.5"/><path d="m14 10.5 2 2.5-2 2.5"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
	'library-big':
		'<rect width="8" height="18" x="3" y="3" rx="1"/><path d="M7 3v18"/><path d="M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z"/>',
	link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
	list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
	mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
	menu: '<path d="M4 12h16"/><path d="M4 18h16"/><path d="M4 6h16"/>',
	minus: '<path d="M5 12h14"/>',
	moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
	mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
	plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
	'refresh-cw':
		'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
	rss: '<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>',
	search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
	share: '<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>',
	'sliders-horizontal':
		'<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
	sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
	'user-round': '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
	'wrap-text': '<path d="m16 16-2 2 2 2"/><path d="M3 12h15a3 3 0 1 1 0 6h-4"/><path d="M3 18h7"/><path d="M3 6h18"/>',
	x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
} as const;

export type IconName = keyof typeof ICONS;
