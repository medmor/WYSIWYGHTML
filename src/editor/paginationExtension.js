/**
 * Word / Google Docs-style Live A4 Pagination Extension for TipTap (ProseMirror)
 *
 * Uses strictly view-only `Decoration.widget` spacers to break top-level blocks
 * into distinct A4 sheets with real top/bottom margins and desktop gaps.
 * Zero markup ever enters the ProseMirror document model or saved HTML.
 *
 * Handles:
 * - Margin-aware usable printable height (`297mm - 2 * marginMm`)
 * - Orphan heading avoidance (pushes a heading to the next page with its next block)
 * - Giant blocks taller than a full page (e.g. multi-page SVT20 merged-cell tables),
 *   computing interior visual break offsets without breaking the table DOM
 */

import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { PAGE } from '../pageConfig.js';

export const paginationPluginKey = new PluginKey('livePagination');

export const MM_TO_PX = 96 / 25.4;
export const PAGE_HEIGHT_PX = PAGE.heightMm * MM_TO_PX;

/**
 * Pure pagination layout solver (unit-testable in Node without a DOM).
 *
 * @param {Array<{ pos: number, height: number, marginTop: number, marginBottom: number, isHeading?: boolean }>} blocks
 * @param {number} usableHeightPx - Printable height per page (PAGE_HEIGHT_PX - 2 * marginPx)
 * @returns {{
 *   breaks: Array<{ pos: number, spacerPx: number, pageFrom: number, pageTo: number }>,
 *   internalBreaks: Array<{ pos: number, offsetWithinBlockPx: number, pageNumber: number }>,
 *   pageCount: number
 * }}
 */
export function computePageBreaks(blocks, usableHeightPx) {
	const breaks = [];
	const internalBreaks = [];

	if (!Array.isArray(blocks) || blocks.length === 0 || usableHeightPx <= 40) {
		return { breaks, internalBreaks, pageCount: 1 };
	}

	let currentPage = 1;
	let usedY = 0;
	let prevMarginBottom = 0;

	for (let i = 0; i < blocks.length; i++) {
		const block = blocks[i];
		const collapsedGap = usedY === 0 ? 0 : Math.max(prevMarginBottom, block.marginTop);
		const blockSpan = collapsedGap + block.height;

		// Check orphan heading: if this is a heading that fits, but the very next block
		// would immediately overflow onto the next page, move the heading to the next page too.
		const nextBlock = blocks[i + 1];
		const nextBlockTotal = nextBlock
			? Math.max(block.marginBottom, nextBlock.marginTop) + nextBlock.height
			: 0;
		const wouldOrphanHeading =
			Boolean(block.isHeading) &&
			usedY > 0 &&
			nextBlock &&
			nextBlock.height <= usableHeightPx &&
			usedY + blockSpan <= usableHeightPx &&
			usedY + blockSpan + nextBlockTotal > usableHeightPx;

		// Giant block taller than a full page (e.g. a 2-page merged-cell table)
		if (block.height > usableHeightPx) {
			// If current page is already mostly full (>80%), start the giant block cleanly on next page
			if (usedY > usableHeightPx * 0.8) {
				const spacerPx = Math.max(0, Math.round(usableHeightPx - usedY));
				breaks.push({
					pos: block.pos,
					spacerPx,
					pageFrom: currentPage,
					pageTo: currentPage + 1
				});
				currentPage += 1;
				usedY = 0;
				prevMarginBottom = 0;
			}

			const startGap = usedY === 0 ? 0 : Math.max(prevMarginBottom, block.marginTop);
			let remainingInBlock = block.height;
			let offsetWithinBlock = 0;
			let spaceLeftOnPage = usableHeightPx - (usedY + startGap);

			while (remainingInBlock > spaceLeftOnPage + 1) {
				offsetWithinBlock += Math.max(0, spaceLeftOnPage);
				currentPage += 1;
				internalBreaks.push({
					pos: block.pos,
					offsetWithinBlockPx: Math.round(offsetWithinBlock),
					pageNumber: currentPage
				});
				remainingInBlock -= Math.max(1, spaceLeftOnPage);
				spaceLeftOnPage = usableHeightPx;
			}

			usedY = Math.max(0, remainingInBlock);
			prevMarginBottom = block.marginBottom;
			continue;
		}

		// Standard block (<= 1 page tall)
		if (usedY > 0 && (usedY + blockSpan > usableHeightPx || wouldOrphanHeading)) {
			const spacerPx = Math.max(0, Math.round(usableHeightPx - usedY));
			breaks.push({
				pos: block.pos,
				spacerPx,
				pageFrom: currentPage,
				pageTo: currentPage + 1
			});
			currentPage += 1;
			usedY = block.height;
			prevMarginBottom = block.marginBottom;
		} else {
			usedY += blockSpan;
			prevMarginBottom = block.marginBottom;
		}
	}

	return {
		breaks,
		internalBreaks,
		pageCount: currentPage
	};
}

function breaksEqual(a, b) {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		if (
			a[i].pos !== b[i].pos ||
			a[i].pageFrom !== b[i].pageFrom ||
			a[i].pageTo !== b[i].pageTo ||
			Math.abs(a[i].spacerPx - b[i].spacerPx) > 2
		) {
			return false;
		}
	}
	return true;
}

function createPageBreakElement({ spacerPx, pageFrom, pageTo }) {
	const wrap = document.createElement('div');
	wrap.className = 'pm-page-break';
	wrap.setAttribute('contenteditable', 'false');
	wrap.setAttribute('aria-hidden', 'true');

	if (spacerPx > 0) {
		const spacer = document.createElement('div');
		spacer.className = 'pm-page-break__spacer';
		spacer.style.height = `${spacerPx}px`;
		wrap.appendChild(spacer);
	}

	const footer = document.createElement('div');
	footer.className = 'pm-page-break__footer';
	const footerLabel = document.createElement('span');
	footerLabel.className = 'pm-page-break__label';
	footerLabel.textContent = `Page ${pageFrom}`;
	footer.appendChild(footerLabel);
	wrap.appendChild(footer);

	const gap = document.createElement('div');
	gap.className = 'pm-page-break__gap';
	wrap.appendChild(gap);

	const header = document.createElement('div');
	header.className = 'pm-page-break__header';
	const headerLabel = document.createElement('span');
	headerLabel.className = 'pm-page-break__label';
	headerLabel.textContent = `Page ${pageTo}`;
	header.appendChild(headerLabel);
	wrap.appendChild(header);

	return wrap;
}

function measureTopLevelBlocks(view) {
	const blocks = [];
	const doc = view.state.doc;

	doc.forEach((node, offset) => {
		const dom = view.nodeDOM(offset);
		if (!(dom instanceof HTMLElement)) return;

		const style = getComputedStyle(dom);
		const marginTop = parseFloat(style.marginTop) || 0;
		const marginBottom = parseFloat(style.marginBottom) || 0;
		// offsetHeight is in unscaled CSS layout pixels (immune to parent transform: scale zoom!)
		const height = dom.offsetHeight;

		blocks.push({
			pos: offset,
			height,
			marginTop,
			marginBottom,
			isHeading: node.type.name === 'heading'
		});
	});

	return blocks;
}

function getUsablePageHeightPx(view) {
	const style = getComputedStyle(view.dom);
	const padTop = parseFloat(style.paddingTop) || 0;
	const padBottom = parseFloat(style.paddingBottom) || 0;
	return Math.max(100, PAGE_HEIGHT_PX - padTop - padBottom);
}

export const PaginationExtension = Extension.create({
	name: 'livePagination',

	addOptions() {
		return {
			enabled: false,
			debounceMs: 140,
			onLayoutChange: null
		};
	},

	addStorage() {
		return {
			view: null,
			timer: null,
			lastBreaks: [],
			lastInternalBreaks: [],
			pageCount: 1
		};
	},

	addCommands() {
		return {
			setPaginationEnabled: (enabled) => ({ tr, dispatch }) => {
				const flag = Boolean(enabled);
				clearTimeout(this.storage.timer);
				this.storage.lastBreaks = [];
				this.storage.lastInternalBreaks = [];
				if (dispatch) {
					dispatch(tr.setMeta(paginationPluginKey, { type: 'setEnabled', enabled: flag }));
				}
				if (flag && this.storage.view) {
					schedulePaginationUpdate(this.storage.view, this.storage, this.options, 0);
				} else {
					this.options.onLayoutChange?.({ pageCount: 1, internalBreaks: [], enabled: false });
				}
				return true;
			},
			refreshPagination: () => () => {
				if (!this.storage.view) return false;
				const pluginState = paginationPluginKey.getState(this.storage.view.state);
				if (!pluginState?.enabled) return false;
				schedulePaginationUpdate(this.storage.view, this.storage, this.options, 40);
				return true;
			}
		};
	},

	addProseMirrorPlugins() {
		const storage = this.storage;
		const options = this.options;
		const initialEnabled = Boolean(options.enabled);

		return [
			new Plugin({
				key: paginationPluginKey,

				state: {
					init() {
						return {
							enabled: initialEnabled,
							decorations: DecorationSet.empty
						};
					},
					apply(tr, prev) {
						const meta = tr.getMeta(paginationPluginKey);
						if (meta) {
							if (meta.type === 'setEnabled') {
								return {
									enabled: meta.enabled,
									decorations: meta.enabled ? prev.decorations : DecorationSet.empty
								};
							}
							if (meta.type === 'setDecorations') {
								if (!prev.enabled) return prev;
								return {
									...prev,
									decorations: meta.decorations
								};
							}
						}

						if (tr.docChanged && prev.decorations !== DecorationSet.empty) {
							return {
								...prev,
								decorations: prev.decorations.map(tr.mapping, tr.doc)
							};
						}

						return prev;
					}
				},

				props: {
					decorations(state) {
						const pluginState = paginationPluginKey.getState(state);
						return pluginState?.enabled ? pluginState.decorations : DecorationSet.empty;
					}
				},

				view(editorView) {
					storage.view = editorView;

					const onImageLoad = (e) => {
						if (e.target?.tagName === 'IMG') {
							const state = paginationPluginKey.getState(editorView.state);
							if (state?.enabled) {
								schedulePaginationUpdate(editorView, storage, options, options.debounceMs);
							}
						}
					};
					editorView.dom.addEventListener('load', onImageLoad, true);

					if (initialEnabled) {
						schedulePaginationUpdate(editorView, storage, options, 80);
					}

					return {
						update(view, prevState) {
							if (prevState.doc !== view.state.doc) {
								const state = paginationPluginKey.getState(view.state);
								if (state?.enabled) {
									schedulePaginationUpdate(view, storage, options, options.debounceMs);
								}
							}
						},
						destroy() {
							clearTimeout(storage.timer);
							editorView.dom.removeEventListener('load', onImageLoad, true);
							storage.view = null;
						}
					};
				}
			})
		];
	}
});

function schedulePaginationUpdate(view, storage, options, delayMs) {
	clearTimeout(storage.timer);
	storage.timer = setTimeout(() => {
		recalculatePagination(view, storage, options);
	}, delayMs);
}

function recalculatePagination(view, storage, options) {
	if (!view || view.isDestroyed) return;

	const pluginState = paginationPluginKey.getState(view.state);
	if (!pluginState?.enabled) return;
	if (!view.dom.offsetWidth) return;

	const blocks = measureTopLevelBlocks(view);
	const usableHeightPx = getUsablePageHeightPx(view);
	const { breaks, internalBreaks, pageCount } = computePageBreaks(blocks, usableHeightPx);

	storage.pageCount = pageCount;
	storage.lastInternalBreaks = internalBreaks;

	if (!breaksEqual(breaks, storage.lastBreaks)) {
		storage.lastBreaks = breaks;

		const widgets = breaks.map((brk) =>
			Decoration.widget(
				brk.pos,
				() => createPageBreakElement(brk),
				{
					side: -1,
					key: `pb-${brk.pageFrom}-${brk.pageTo}-${brk.pos}`,
					ignoreSelection: true,
					stopEvent: () => true
				}
			)
		);

		const decoSet = DecorationSet.create(view.state.doc, widgets);
		view.dispatch(
			view.state.tr.setMeta(paginationPluginKey, {
				type: 'setDecorations',
				decorations: decoSet
			})
		);
	}

	// Notify overlay manager (for any >1-page giant table interior guides & page count badge)
	requestAnimationFrame(() => {
		if (!view.isDestroyed) {
			options.onLayoutChange?.({ pageCount, internalBreaks, enabled: true });
		}
	});
}
