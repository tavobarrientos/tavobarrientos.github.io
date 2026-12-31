// Behaviour of Reader.astro. Set up on every page that has one and torn down
// when the page is left.
let page: AbortController | undefined;

function setUp() {
	page?.abort();
	const found = document.querySelector<HTMLElement>('[data-reading]');
	if (!found) return;
	const area = found;
	page = new AbortController();
	const { signal } = page;
	const es = document.documentElement.lang === 'es';
	const article = area.querySelector<HTMLElement>('.prose');

	contents(area, signal);
	progress(area, signal);

	const note = area.querySelector<HTMLElement>('.reader-feedback')!;
	let clear = 0;
	function say(text: string) {
		note.textContent = text;
		clearTimeout(clear);
		clear = window.setTimeout(() => (note.textContent = ''), 2000);
	}

	async function copy(button: HTMLElement, value: string, done: string, fallback: () => void) {
		try {
			await navigator.clipboard.writeText(value);
		} catch {
			return fallback();
		}
		button.dataset.copied = 'true';
		window.setTimeout(() => delete button.dataset.copied, 1700);
		say(done);
	}

	// In the reader's toolbar, or in the byline above it
	const link = document.querySelector<HTMLElement>('[data-copy-link]');
	link?.addEventListener(
		'click',
		() => {
			const url = link.dataset.url ?? location.origin + location.pathname;
			copy(link, url, es ? 'Enlace copiado' : 'Link copied', () =>
				window.prompt(es ? 'Copia este enlace' : 'Copy this link', url)
			);
		},
		{ signal }
	);

	deviceShare(signal, () => say(es ? 'Usa los iconos o copia el enlace' : 'Use the icons or copy the link'));

	if (!article) return;
	textSize(area, article, signal);
	tables(article);
	images(area, article, es, signal);

	const tools = area.querySelector<HTMLTemplateElement>('[data-code-tools]')!;
	article.querySelectorAll('pre').forEach((pre) => {
		if (pre.closest('.code-sample')) return;
		const shell = document.createElement('div');
		shell.className = 'code-sample';
		const bar = document.createElement('div');
		bar.className = 'code-header';
		const language = pre.dataset.language;
		bar.append(!language || language === 'plaintext' ? 'Code' : language, tools.content.cloneNode(true));
		pre.before(shell);
		shell.append(bar, pre);

		const wrap = bar.querySelector('.wrap-code')!;
		wrap.addEventListener('click', () =>
			wrap.setAttribute('aria-pressed', String(pre.classList.toggle('wrapped')))
		);
		const button = bar.querySelector<HTMLElement>('[data-copy-code]')!;
		button.addEventListener('click', () =>
			copy(button, pre.innerText, es ? 'Código copiado' : 'Code copied', () => {
				getSelection()?.selectAllChildren(pre);
				say(es ? 'Seleccionado para copiar' : 'Selected for copying');
			})
		);
	});
}

/** Shows the button for the device's own share menu where there is one. */
function deviceShare(signal: AbortSignal, failed: () => void) {
	const button = document.querySelector<HTMLElement>('[data-share]');
	if (!button || typeof navigator.share !== 'function') return;
	const { title, url } = button.dataset;
	if (navigator.canShare && !navigator.canShare({ title, url })) return;
	button.hidden = false;
	button.addEventListener(
		'click',
		async () => {
			try {
				await navigator.share({ title, url });
			} catch (error) {
				// Closing the menu without sharing is not a failure
				if ((error as DOMException).name !== 'AbortError') failed();
			}
		},
		{ signal }
	);
}

function contents(area: HTMLElement, signal: AbortSignal) {
	const list = area.querySelector<HTMLDetailsElement>('.index-list');
	if (!list) return;
	document.addEventListener(
		'click',
		(e) => {
			const target = e.target as Element;
			if (!target.closest('.index-list') || target.closest('a')) list.open = false;
		},
		{ signal }
	);
	document.addEventListener(
		'keydown',
		(e) => {
			if (e.key !== 'Escape' || !list.open) return;
			list.open = false;
			list.querySelector('summary')?.focus();
		},
		{ signal }
	);
}

function progress(area: HTMLElement, signal: AbortSignal) {
	const bar = area.querySelector<HTMLElement>('.read-progress')!;
	const measure = () => {
		const end = area.getBoundingClientRect().bottom + scrollY - innerHeight;
		bar.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / Math.max(1, end)))})`;
	};
	window.addEventListener('scroll', measure, { passive: true, signal });
	const resize = new ResizeObserver(measure);
	resize.observe(area);
	signal.addEventListener('abort', () => resize.disconnect());
	measure();
}

function textSize(area: HTMLElement, article: HTMLElement, signal: AbortSignal) {
	const buttons = area.querySelectorAll<HTMLButtonElement>('[data-text-size]');
	let size = 0;
	const set = (next: number) => {
		size = Math.min(3, Math.max(-1, next));
		article.style.setProperty('--change', `${size * 0.11}rem`);
		buttons.forEach((b) => (b.disabled = size === (b.dataset.textSize === '1' ? 3 : -1)));
	};
	try {
		size = Number(localStorage.getItem('reading-size')) || 0;
	} catch {}
	set(size);
	buttons.forEach((b) =>
		b.addEventListener(
			'click',
			() => {
				set(size + Number(b.dataset.textSize));
				try {
					localStorage.setItem('reading-size', String(size));
				} catch {}
			},
			{ signal }
		)
	);
}

/** Wide tables scroll inside their own box. */
function tables(article: HTMLElement) {
	article.querySelectorAll('table').forEach((table) => {
		if (table.closest('.data-scroll')) return;
		const box = document.createElement('div');
		box.className = 'data-scroll';
		box.tabIndex = 0;
		table.before(box);
		box.append(table);
	});
}

// A figure's arrowheads and motion paths point at ids inside it, so its enlarged
// copy gets ids of its own and references to match.
function renameIds(copy: Element) {
	const ids = new Set(Array.from(copy.querySelectorAll('[id]'), (el) => el.id));
	for (const el of [copy, ...copy.querySelectorAll('*')]) {
		for (const attr of Array.from(el.attributes)) {
			if (attr.name === 'id' && ids.has(attr.value)) attr.value = `zoom-${attr.value}`;
			else attr.value = attr.value.replace(/#([\w-]+)/g, (all, id) => (ids.has(id) ? `#zoom-${id}` : all));
		}
	}
}

function images(area: HTMLElement, article: HTMLElement, es: boolean, signal: AbortSignal) {
	const view = area.querySelector<HTMLDialogElement>('#illustration')!;
	const box = view.querySelector<HTMLElement>('.enlargement')!;
	const pane = box.querySelector<HTMLElement>('div')!;
	const buttons = view.querySelectorAll<HTMLButtonElement>('[data-zoom]');
	let zoom = 1;

	function scale(next: number) {
		zoom = Math.max(1, Math.min(next, 4));
		const shown = pane.firstElementChild as HTMLElement | SVGElement | null;
		if (!shown) return;
		shown.style.width = `${zoom * 100}%`;
		shown.style.maxHeight = zoom === 1 ? '100%' : 'none';
		buttons.forEach((b) => (b.disabled = zoom === (b.dataset.zoom === '1' ? 4 : 1)));
	}

	article.querySelectorAll<HTMLElement | SVGElement>('img, figure > svg').forEach((el) => {
		if (el.closest('a')) return;
		const about = el.getAttribute('alt') || el.querySelector('title')?.textContent || '';
		el.setAttribute('tabindex', '0');
		el.setAttribute('role', 'button');
		el.setAttribute('aria-haspopup', 'dialog');
		el.setAttribute('aria-label', `${es ? 'Ampliar imagen' : 'Enlarge image'} ${about}`.trim());
		const show = () => {
			const copy = el.cloneNode(true) as HTMLElement;
			['tabindex', 'role', 'aria-haspopup', 'aria-label', 'aria-labelledby', 'loading'].forEach((a) =>
				copy.removeAttribute(a)
			);
			renameIds(copy);
			pane.replaceChildren(copy);
			view.showModal();
			scale(1);
			box.focus();
		};
		el.addEventListener('click', show, { signal });
		el.addEventListener(
			'keydown',
			(e) => {
				const { key } = e as KeyboardEvent;
				if (key !== 'Enter' && key !== ' ') return;
				e.preventDefault();
				show();
			},
			{ signal }
		);
	});

	buttons.forEach((b) => b.addEventListener('click', () => scale(zoom + Number(b.dataset.zoom)), { signal }));
	view.querySelector('[data-zoom-close]')!.addEventListener('click', () => view.close(), { signal });
	view.addEventListener('click', (e) => e.target === view && view.close(), { signal });
	view.addEventListener('close', () => pane.replaceChildren(), { signal });
	signal.addEventListener('abort', () => view.close());
}

document.addEventListener('astro:page-load', setUp);
document.addEventListener('astro:before-swap', () => page?.abort());

export {};
