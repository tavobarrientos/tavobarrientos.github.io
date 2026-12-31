// The header shrinks onto a solid bar once the page has scrolled.
function syncHeader(): void {
	document
		.querySelector('[data-site-header]')
		?.toggleAttribute('data-scrolled', window.scrollY > 12);
}

document.addEventListener('astro:page-load', syncHeader);
document.addEventListener('astro:after-swap', syncHeader);
window.addEventListener('scroll', syncHeader, { passive: true });
window.addEventListener('pageshow', syncHeader);

export {};
