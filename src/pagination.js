/**
 * Pagination Manager
 *
 * Coordinates the ProseMirror `PaginationExtension` (Word/Google Docs-style
 * view-only A4 page-break cards) with the navbar toggle button, persisted
 * preference, fullscreen/zoom/margin refreshes, and lightweight dashed
 * interior page-break guides for giant blocks taller than 1 A4 page
 * (such as multi-page SVT20 merged-cell tables).
 */

const STORAGE_KEY = 'paginationView';

class PaginationManager {
	constructor() {
		this.editor = null;
		this.editable = null;
		this.container = null;
		this.root = null;
		this.overlay = null;
		this.enabled = localStorage.getItem(STORAGE_KEY) === 'on';
		this.pageCount = 1;
		this.onWindowResize = this.onWindowResize.bind(this);
	}

	/**
	 * @param {import('@tiptap/core').Editor} editor
	 */
	init(editor) {
		this.editor = editor;
		this.editable = editor.view.dom;
		this.container = document.querySelector('.editor-container__editor');
		this.root = document.querySelector('.editor-container');

		if (!this.editable || !this.container || !this.root) return;

		window.addEventListener('resize', this.onWindowResize);

		if (this.enabled) {
			this.enable({ silent: true });
		}
		this.syncButton();
	}

	onWindowResize() {
		if (!this.enabled) return;
		this.refresh();
	}

	enable(options = {}) {
		if (!this.editor || !this.root || !this.container) return;
		this.enabled = true;
		localStorage.setItem(STORAGE_KEY, 'on');
		this.root.classList.add('editor-container_paginated');
		this.container.classList.add('pagination-active');
		this.editor.commands.setPaginationEnabled?.(true);
		if (!options.silent) this.syncButton();
	}

	disable(options = {}) {
		this.enabled = false;
		localStorage.setItem(STORAGE_KEY, 'off');
		if (this.root) this.root.classList.remove('editor-container_paginated');
		if (this.container) this.container.classList.remove('pagination-active');
		this.editor?.commands.setPaginationEnabled?.(false);
		this.clearOverlay();
		if (!options.silent) this.syncButton();
	}

	toggle() {
		if (this.enabled) {
			this.disable();
		} else {
			this.enable();
		}
	}

	/** Re-sync pagination after margin, zoom, fullscreen, or file-open changes. */
	refresh() {
		if (!this.enabled || !this.editor) return;
		this.root?.classList.add('editor-container_paginated');
		this.container?.classList.add('pagination-active');
		this.editor.commands.setPaginationEnabled?.(true);
		this.editor.commands.refreshPagination?.();
	}

	syncButton() {
		const btn = document.getElementById('toggle-pagination');
		if (btn) btn.classList.toggle('btn-active', this.enabled);
	}

	/**
	 * Callback invoked by `PaginationExtension` after computing breaks.
	 * Draws subtle dashed lines ONLY for interior cuts inside >1-page tall blocks
	 * (such as multi-page merged-cell tables where a widget cannot split <tr>).
	 */
	handleLayoutChange({ pageCount = 1, internalBreaks = [], enabled = false }) {
		this.pageCount = pageCount;
		if (!enabled || !this.enabled || !this.editable || !this.container) {
			this.clearOverlay();
			return;
		}

		if (!internalBreaks.length) {
			this.clearOverlay();
			return;
		}

		if (!this.overlay) {
			this.overlay = document.createElement('div');
			this.overlay.className = 'pagination-overlay';
			this.overlay.setAttribute('aria-hidden', 'true');
			this.container.appendChild(this.overlay);
		}

		this.overlay.style.left = `${this.editable.offsetLeft}px`;
		this.overlay.style.top = `${this.editable.offsetTop}px`;
		this.overlay.style.width = `${this.editable.offsetWidth}px`;
		this.overlay.style.height = `${this.editable.offsetHeight}px`;

		const frag = document.createDocumentFragment();
		for (const brk of internalBreaks) {
			const dom = this.editor.view.nodeDOM(brk.pos);
			if (!(dom instanceof HTMLElement)) continue;
			const topPx = dom.offsetTop + brk.offsetWithinBlockPx;

			const line = document.createElement('div');
			line.className = 'pagination-boundary';
			line.style.top = `${topPx}px`;
			frag.appendChild(line);

			const label = document.createElement('div');
			label.className = 'pagination-page-label';
			label.textContent = `Page ${brk.pageNumber}`;
			label.style.top = `${topPx}px`;
			frag.appendChild(label);
		}

		this.overlay.textContent = '';
		this.overlay.appendChild(frag);
	}

	clearOverlay() {
		if (this.overlay && this.overlay.parentNode) {
			this.overlay.parentNode.removeChild(this.overlay);
		}
		this.overlay = null;
	}
}

export const paginationManager = new PaginationManager();
