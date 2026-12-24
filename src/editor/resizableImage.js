/**
 * Resizable URL-only Image extension for TipTap (ProseMirror).
 *
 * - Enforces full HTTP(S) image URLs (allowBase64: false, no local uploads/data URLs)
 * - Supports alt text and percentage/pixel width resizing via drag handle or toolbar
 * - Renders clean semantic `<img src="..." alt="..." style="width: 50%;">` on save
 *   (the interactive resize wrapper exists strictly in the ProseMirror NodeView)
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
					const styleWidth = element.style?.width;
					if (styleWidth) return styleWidth;
					const attrWidth = element.getAttribute('width');
					if (attrWidth) {
						return /^\d+$/.test(attrWidth) ? `${attrWidth}px` : attrWidth;
					}
					return null;
				},
				renderHTML: (attributes) => {
					if (!attributes.width) return {};
					return {
						style: `width: ${attributes.width};`
					};
				}
			}
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const wrapper = document.createElement('span');
			wrapper.className = 'tiptap-image-view';
			wrapper.setAttribute('data-drag-handle', '');

			const img = document.createElement('img');
			img.src = node.attrs.src || '';
			if (node.attrs.alt) img.alt = node.attrs.alt;
			if (node.attrs.title) img.title = node.attrs.title;
			if (node.attrs.width) {
				wrapper.style.width = node.attrs.width;
				img.style.width = '100%';
			}

			const handle = document.createElement('span');
			handle.className = 'tiptap-image-resize-handle';
			handle.title = 'Glisser pour redimensionner';

			let isResizing = false;
			let startX = 0;
			let startWidthPx = 0;
			let containerWidthPx = 1;

			const onMouseMove = (e) => {
				if (!isResizing) return;
				const isRtl = editor.view.dom.getAttribute('dir') === 'rtl';
				const delta = isRtl ? startX - e.clientX : e.clientX - startX;
				const nextPx = Math.max(48, Math.min(containerWidthPx, startWidthPx + delta));
				const pct = Math.max(10, Math.min(100, Math.round((nextPx / containerWidthPx) * 100)));
				wrapper.style.width = `${pct}%`;
				img.style.width = '100%';
			};

			const onMouseUp = () => {
				if (!isResizing) return;
				isResizing = false;
				wrapper.classList.remove('is-resizing');
				document.removeEventListener('mousemove', onMouseMove);
				document.removeEventListener('mouseup', onMouseUp);

				const finalWidth = wrapper.style.width;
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

			handle.addEventListener('mousedown', (e) => {
				e.preventDefault();
				e.stopPropagation();
				isResizing = true;
				startX = e.clientX;
				startWidthPx = img.getBoundingClientRect().width || wrapper.getBoundingClientRect().width || 200;
				const editableStyle = getComputedStyle(editor.view.dom);
				const padX = (parseFloat(editableStyle.paddingLeft) || 0) + (parseFloat(editableStyle.paddingRight) || 0);
				containerWidthPx = Math.max(100, editor.view.dom.clientWidth - padX);
				wrapper.classList.add('is-resizing');
				document.addEventListener('mousemove', onMouseMove);
				document.addEventListener('mouseup', onMouseUp);
			});

			wrapper.appendChild(img);
			wrapper.appendChild(handle);

			return {
				dom: wrapper,
				update(updatedNode) {
					if (updatedNode.type.name !== 'image') return false;
					node = updatedNode;
					img.src = updatedNode.attrs.src || '';
					if (updatedNode.attrs.alt) {
						img.alt = updatedNode.attrs.alt;
					} else {
						img.removeAttribute('alt');
					}
					if (updatedNode.attrs.title) {
						img.title = updatedNode.attrs.title;
					} else {
						img.removeAttribute('title');
					}
					if (updatedNode.attrs.width) {
						wrapper.style.width = updatedNode.attrs.width;
						img.style.width = '100%';
					} else {
						wrapper.style.width = '';
						img.style.width = '';
					}
					return true;
				},
				selectNode() {
					wrapper.classList.add('ProseMirror-selectednode');
				},
				deselectNode() {
					wrapper.classList.remove('ProseMirror-selectednode');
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
