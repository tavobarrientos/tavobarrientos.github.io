// A <dialog> that is a bottom sheet on small screens and a normal dialog
// elsewhere. The dialog needs a direct child <header> with a close button in
// it. Styles: .bottom-sheet in main.css. An element marked data-sheet-scroll
// scrolls instead of pulling the sheet down.
const compact = matchMedia(
	'(max-width:760px),(max-aspect-ratio:4/5),(max-width:1024px) and (max-height:615px)'
);

interface Options {
	/** Allow a pull to start on a link (menus). */
	swipeLinks?: boolean;
	/** Abort to drop every listener. Needed for dialogs that belong to one page. */
	signal?: AbortSignal;
}

export function bottomSheet(dialog: HTMLDialogElement, { swipeLinks = false, signal }: Options = {}) {
	const header = dialog.querySelector('header')!;
	let moved = false;
	let drag: { id: number; x: number; y: number; time: number; height: number; pulling: boolean } | undefined;

	function resetDrag() {
		drag = undefined;
		dialog.removeAttribute('data-pulling');
		dialog.style.removeProperty('--pull');
		dialog.style.removeProperty('--shade');
	}

	// Leave vertical scrolling native when the content needs it. The sticky
	// header always stays available as a handle.
	const fit = () => dialog.toggleAttribute('data-fits', dialog.scrollHeight <= dialog.clientHeight + 1);
	const resize = new ResizeObserver(fit);

	function layout() {
		resetDrag();
		dialog.classList.toggle('bottom-sheet', compact.matches);
	}

	function show() {
		if (dialog.open) return;
		moved = false;
		dialog.showModal();
		dialog.scrollTop = 0;
		fit();
		resize.observe(dialog);
		// Lay the sheet out below the screen before it starts to rise
		void dialog.offsetHeight;
		dialog.setAttribute('data-shown', '');
	}

	function closeImmediately() {
		resize.disconnect();
		resetDrag();
		dialog.removeAttribute('data-shown');
		if (dialog.open) dialog.close();
	}

	function close() {
		if (!dialog.hasAttribute('data-shown')) return;
		resetDrag();
		dialog.removeAttribute('data-shown');
		const slide = dialog
			.getAnimations()
			.find((a) => a instanceof CSSTransition && a.transitionProperty === 'transform');
		// Desktop dialogs and reduced motion have no slide to wait for
		if (!slide) return closeImmediately();
		const finish = () => {
			if (dialog.open && !dialog.hasAttribute('data-shown')) closeImmediately();
		};
		slide.finished.then(finish, finish);
	}

	layout();
	compact.addEventListener('change', layout, { signal });
	header.querySelector('button')!.addEventListener('click', close, { signal });
	dialog.addEventListener(
		'cancel',
		(e) => {
			e.preventDefault();
			close();
		},
		{ signal }
	);

	if (swipeLinks) {
		// A tap follows the link, the end of a pull never does
		dialog.addEventListener('dragstart', (e) => e.preventDefault(), { signal });
		dialog.addEventListener(
			'click',
			(e) => {
				if (moved && e.detail > 0 && (e.target as Element).closest('a')) e.preventDefault();
			},
			{ capture: true, signal }
		);
	}

	// A click outside the box is a click on the backdrop
	dialog.addEventListener(
		'click',
		(e) => {
			if (e.target !== dialog) return;
			const { left, right, top, bottom } = dialog.getBoundingClientRect();
			if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) close();
		},
		{ signal }
	);

	dialog.addEventListener(
		'pointerdown',
		(e) => {
			if (!compact.matches || drag || !e.isPrimary || e.button !== 0 || !dialog.hasAttribute('data-shown')) return;
			moved = false;
			const target = e.target as Element;
			const link = target.closest('a');
			if (
				target === dialog ||
				(link && !swipeLinks) ||
				target.closest('button,input,textarea,select,[role="slider"],[data-sheet-scroll]')
			)
				return;
			if (!dialog.hasAttribute('data-fits') && !header.contains(target)) return;
			// Keeps the keyboard open while the handle is pulled
			if (!link) e.preventDefault();
			drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, height: dialog.offsetHeight, pulling: false };
			(link ?? dialog).setPointerCapture(e.pointerId);
		},
		{ signal }
	);

	dialog.addEventListener(
		'pointermove',
		(e) => {
			if (!drag || drag.id !== e.pointerId) return;
			const dy = e.clientY - drag.y;
			if (!drag.pulling) {
				const dx = Math.abs(e.clientX - drag.x);
				if (Math.max(dx, Math.abs(dy)) < 6) return;
				moved = true;
				if (dy <= dx) return resetDrag();
				drag.pulling = true;
				dialog.setAttribute('data-pulling', '');
			}
			const pull = Math.max(0, dy - 6);
			dialog.style.setProperty('--pull', `${pull}px`);
			dialog.style.setProperty('--shade', String(Math.max(0, 1 - pull / drag.height)));
		},
		{ signal }
	);

	dialog.addEventListener(
		'pointerup',
		(e) => {
			if (!drag || drag.id !== e.pointerId) return;
			const distance = e.clientY - drag.y;
			const flick = distance > 32 && distance / Math.max(1, e.timeStamp - drag.time) > 0.55;
			if (drag.pulling && (flick || distance >= Math.min(112, drag.height * 0.23))) close();
			else resetDrag();
		},
		{ signal }
	);

	const cancel = (e: PointerEvent) => {
		if (drag?.id === e.pointerId) resetDrag();
	};
	dialog.addEventListener('pointercancel', cancel, { signal });
	dialog.addEventListener('lostpointercapture', cancel, { signal });
	signal?.addEventListener('abort', closeImmediately);

	return { show, close, closeImmediately };
}
