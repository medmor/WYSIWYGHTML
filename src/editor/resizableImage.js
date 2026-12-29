/**
 * Resizable URL-only Image extension for TipTap (ProseMirror).
 *
 * - Enforces full HTTP(S) image URLs (allowBase64: false, no local uploads/data URLs)
 * - Supports percentage/pixel width resizing via 4 corner drag handles (zoom-aware &
 *   parent-container-aware, including inside table cells) with a live % size badge
 * - Preserves legacy CKEditor `<figure style="width: 50%">` resized image widths on load
 * - Supports clean inline alignment (left / center / right) with zero custom CSS classes
 * - Serializes strictly to semantic `<img src="..." alt="..." style="...">`
 */

import Image from '@tiptap/extension-image';
import { Plugin, PluginKey } from '@tiptap/pm/state';

const IMAGE_URL_REGEX = /^https?:\/\/\S+$/i;
const DIRECT_IMAGE_EXT_REGEX = /^https?:\/\/\S+\.(?:png|jpe?g|gif|webp|svg|avif)(?:\?\S*)?$/i;

/**
 * Validate that a string is a full http(s) URL.
 * @param {string} url
 * @returns {boolean}
 */
export function isValidImageUrl(url) {
	if (!url || typeof url !== 'string') return false;
	return IMAGE_URL_REGEX.test(url.trim());
}

/**
 * Build a clean, single inline `style` string for an image node's width & alignment.
 * @param {{ width?: string | null, align?: 'left' | 'center' | 'right' | null }} attrs
 * @returns {string | null}
 */
export function computeImageStyle({ width = null, align = null } = {}) {
	const parts = [];
	if (width) {
		parts.push(`width: ${width}`);
	}
	if (align === 'center') {
		parts.push('display: block', 'margin-left: auto', 'margin-right: auto');
	} else if (align === 'left') {
		parts.push('display: block', 'margin-left: 0', 'margin-right: auto');
	} else if (align === 'right') {
		parts.push('display: block', 'margin-left: auto', 'margin-right: 0');
	}
	return parts.length > 0 ? `${parts.join('; ')};` : null;
}

/**
 * Parse width from an <img> element (checking inline style, legacy CKEditor <figure>, then width attr).
 * @param {{ styleWidth?: string, figureStyleWidth?: string, attrWidth?: string }} info
 * @returns {string | null}
 */
export function parseImageWidth({ styleWidth = '', figureStyleWidth = '', attrWidth = '' } = {}) {
	const clean = (v) => (typeof v === 'string' ? v.trim() : '');
	if (clean(styleWidth)) return clean(styleWidth);
	// Legacy CKEditor 5 saved `%` width on `<figure class="image image_resized" style="width: 50%;">`
	// while keeping natural pixel dimensions on the inner `<img width="800" height="400">`.
	if (clean(figureStyleWidth)) return clean(figureStyleWidth);
	const rawAttr = clean(attrWidth);
	if (rawAttr) {
		return /^\d+$/.test(rawAttr) ? `${rawAttr}px` : rawAttr;
	}
	return null;
}

/**
 * Parse horizontal alignment from an <img>'s inline margins (or parent <figure> text-align).
 * @param {{ marginLeft?: string, marginRight?: string, figureTextAlign?: string }} info
 * @returns {'left' | 'center' | 'right' | null}
 */
export function parseImageAlign({ marginLeft = '', marginRight = '', figureTextAlign = '' } = {}) {
	const ml = String(marginLeft || '').trim().toLowerCase();
	const mr = String(marginRight || '').trim().toLowerCase();
	if (ml === 'auto' && mr === 'auto') return 'center';
	if (ml === 'auto' && (mr === '0' || mr === '0px')) return 'right';
	if ((ml === '0' || ml === '0px') && mr === 'auto') return 'left';

	const align = String(figureTextAlign || '').trim().toLowerCase();
	if (align === 'left' || align === 'center' || align === 'right') return align;
	return null;
}

export const ResizableImage = Image.extend({
	name: 'image',

	addOptions() {
		return {
			...this.parent?.(),
			inline: false,
			allowBase64: false,
			HTMLAttributes: {}
		};
	},

	addAttributes() {
		return {
			...this.parent?.(),
			width: {
				default: null,
				parseHTML: (element) => {
					const figure = element.closest?.('figure');
					return parseImageWidth({
						styleWidth: element.style?.width || '',
						figureStyleWidth: figure?.style?.width || '',
						attrWidth: element.getAttribute?.('width') || ''
					});
				},
				renderHTML: () => ({})
			},
			align: {
				default: null,
				parseHTML: (element) => {
					const figure = element.closest?.('figure');
					return parseImageAlign({
						marginLeft: element.style?.marginLeft || '',
						marginRight: element.style?.marginRight || '',
						figureTextAlign: figure?.style?.textAlign || ''
					});
				},
				renderHTML: () => ({})
			}
		};
	},

	renderHTML({ node, HTMLAttributes }) {
		const attrs = { ...this.options.HTMLAttributes, ...HTMLAttributes };
		delete attrs.width;
		delete attrs.align;
		const style = computeImageStyle({
			width: node.attrs.width,
			align: node.attrs.align
		});
		if (style) {
			attrs.style = style;
		} else {
			delete attrs.style;
		}
		return ['img', attrs];
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const block = document.createElement('div');
			block.className = 'tiptap-image-block';

			const frame = document.createElement('span');
			frame.className = 'tiptap-image-view';
			frame.setAttribute('data-drag-handle', '');

			const img = document.createElement('img');
			const badge = document.createElement('span');
			badge.className = 'tiptap-image-size-badge';

			const handles = ['nw', 'ne', 'sw', 'se'].map((corner) => {
				const h = document.createElement('span');
				h.className = `tiptap-image-resize-handle handle-${corner}`;
				h.dataset.corner = corner;
				h.title = 'Glisser pour redimensionner (Maj = pas de 5%)';
				return h;
			});

			function syncDom(currentNode) {
				img.src = currentNode.attrs.src || '';
				if (currentNode.attrs.alt) {
					img.alt = currentNode.attrs.alt;
				} else {
					img.removeAttribute('alt');
				}
				if (currentNode.attrs.title) {
					img.title = currentNode.attrs.title;
				} else {
					img.removeAttribute('title');
				}

				const align = currentNode.attrs.align || '';
				if (align) {
					block.dataset.align = align;
				} else {
					delete block.dataset.align;
				}

				if (currentNode.attrs.width) {
					frame.style.width = currentNode.attrs.width;
					img.style.width = '100%';
				} else {
					frame.style.width = '';
					img.style.width = '';
				}
			}

			syncDom(node);

			let isResizing = false;
			let activeCorner = 'se';
			let startX = 0;
			let startWidthPx = 0;
			let containerWidthPx = 1;
			let zoomScale = 1;

			const onMouseMove = (e) => {
				if (!isResizing) return;

				const rawDeltaX = (e.clientX - startX) / zoomScale;
				const isLeftHandle = activeCorner === 'nw' || activeCorner === 'sw';
				let signedDelta = isLeftHandle ? -rawDeltaX : rawDeltaX;

				// When centered (explicit or default), both sides move symmetrically so double the delta to track the pointer 1:1
				if (!node.attrs.align || node.attrs.align === 'center') {
					signedDelta *= 2;
				}

				const nextPx = Math.max(40, Math.min(containerWidthPx, startWidthPx + signedDelta));
				const rawPct = (nextPx / containerWidthPx) * 100;
				const snappedPct = e.shiftKey ? Math.round(rawPct / 5) * 5 : Math.round(rawPct);
				const pct = Math.max(10, Math.min(100, snappedPct));

				frame.style.width = `${pct}%`;
				img.style.width = '100%';
				badge.textContent = `${pct}%`;
			};

			const onMouseUp = () => {
				if (!isResizing) return;
				isResizing = false;
				frame.classList.remove('is-resizing');
				document.removeEventListener('mousemove', onMouseMove);
				document.removeEventListener('mouseup', onMouseUp);

				const finalWidth = frame.style.width;
				if (typeof getPos === 'function' && finalWidth) {
					const pos = getPos();
					if (typeof pos === 'number') {
						editor.view.dispatch(
							editor.state.tr.setNodeMarkup(pos, undefined, {
								...node.attrs,
								width: finalWidth
							})
						);
					}
				}
			};

			for (const h of handles) {
				h.addEventListener('mousedown', (e) => {
					e.preventDefault();
					e.stopPropagation();

					isResizing = true;
					activeCorner = h.dataset.corner || 'se';
					startX = e.clientX;

					// Compute actual CSS zoom factor on the editor canvas
					const editorDom = editor.view.dom;
					zoomScale = editorDom.offsetWidth > 0
						? editorDom.getBoundingClientRect().width / editorDom.offsetWidth
						: 1;

					// Unscaled layout width of the image frame
					startWidthPx = frame.offsetWidth || img.offsetWidth || 200;

					// Measure actual parent container (works inside table cells, blockquotes, and page root)
					const parentEl = block.parentElement || editorDom;
					const parentStyle = getComputedStyle(parentEl);
					const padX = (parseFloat(parentStyle.paddingLeft) || 0) + (parseFloat(parentStyle.paddingRight) || 0);
					containerWidthPx = Math.max(80, parentEl.clientWidth - padX);

					const initialPct = Math.max(10, Math.min(100, Math.round((startWidthPx / containerWidthPx) * 100)));
					badge.textContent = `${initialPct}%`;

					frame.classList.add('is-resizing');
					document.addEventListener('mousemove', onMouseMove);
					document.addEventListener('mouseup', onMouseUp);
				});
			}

			frame.appendChild(img);
			frame.appendChild(badge);
			for (const h of handles) frame.appendChild(h);
			block.appendChild(frame);

			return {
				dom: block,
				update(updatedNode) {
					if (updatedNode.type.name !== 'image') return false;
					node = updatedNode;
					syncDom(updatedNode);
					return true;
				},
				selectNode() {
					frame.classList.add('ProseMirror-selectednode');
				},
				deselectNode() {
					frame.classList.remove('ProseMirror-selectednode');
				},
				destroy() {
					document.removeEventListener('mousemove', onMouseMove);
					document.removeEventListener('mouseup', onMouseUp);
				}
			};
		};
	},

	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: new PluginKey('urlOnlyImageHandler'),
				props: {
					handlePaste(view, event) {
						const clipboard = event.clipboardData;
						if (!clipboard) return false;

						// Block pasting local image files (URL-only policy)
						if (clipboard.files && clipboard.files.length > 0) {
							const hasImageFile = Array.from(clipboard.files).some(f => f.type.startsWith('image/'));
							if (hasImageFile) {
								event.preventDefault();
								return true;
							}
						}

						// Auto-convert pasted direct image URL text into an <img> node
						const plain = clipboard.getData('text/plain')?.trim();
						if (plain && DIRECT_IMAGE_EXT_REGEX.test(plain)) {
							const node = view.state.schema.nodes.image?.create({ src: plain });
							if (node) {
								event.preventDefault();
								view.dispatch(view.state.tr.replaceSelectionWith(node));
								return true;
							}
						}

						return false;
					},
					handleDrop(view, event) {
						const dt = event.dataTransfer;
						if (!dt) return false;

						// Block dropping local image files (URL-only policy)
						if (dt.files && dt.files.length > 0) {
							const hasImageFile = Array.from(dt.files).some(f => f.type.startsWith('image/'));
							if (hasImageFile) {
								event.preventDefault();
								return true;
							}
						}

						// Support dragging a direct image URL from a browser
						const uri = dt.getData('text/uri-list')?.trim() || dt.getData('text/plain')?.trim();
						if (uri && DIRECT_IMAGE_EXT_REGEX.test(uri)) {
							const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
							const node = view.state.schema.nodes.image?.create({ src: uri });
							if (coords && node) {
								event.preventDefault();
								view.dispatch(view.state.tr.insert(coords.pos, node));
								return true;
							}
						}

						return false;
					}
				}
			})
		];
	}
});
