/**
 * Grammalecte Extension for TipTap (ProseMirror)
 *
 * Renders French spelling, grammar, and typography highlights strictly via
 * ProseMirror `Decoration.inline`. Decorations live solely in the editing view
 * and can never leak into the ProseMirror document model or saved HTML.
 */

import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { grammalecteService } from './grammalecteService.js';

export const grammalectePluginKey = new PluginKey('grammalecte');

const ERROR_TYPES = {
	spelling: {
		className: 'grammalecte-spelling-error',
		title: "Faute d'orthographe"
	},
	grammar: {
		className: 'grammalecte-grammar-error',
		title: 'Erreur grammaticale'
	},
	typo: {
		className: 'grammalecte-typo-error',
		title: 'Typographie'
	}
};

function classifyErrorType(type = 'typo') {
	const normalized = String(type).toLowerCase();
	if (normalized.includes('spell') || normalized.includes('orth')) {
		return ERROR_TYPES.spelling;
	}
	if (normalized.includes('grammar') || normalized.includes('gramm')) {
		return ERROR_TYPES.grammar;
	}
	return ERROR_TYPES.typo;
}

/**
 * Extract plain text (paragraphs separated by `\n`, matching Grammalecte)
 * together with a segment table mapping character offsets -> ProseMirror positions.
 *
 * @param {import('@tiptap/pm/model').Node} doc
 * @returns {{ text: string, segments: Array<{ textStart: number, textEnd: number, pmStart: number }> }}
 */
export function buildTextMap(doc) {
	const segments = [];
	const parts = [];
	let offset = 0;
	let hasTextblock = false;

	doc.descendants((node, pos) => {
		if (node.type.name === 'codeBlock') {
			return false;
		}

		if (node.isTextblock) {
			if (hasTextblock) {
				parts.push('\n');
				offset += 1;
			}
			hasTextblock = true;

			node.forEach((child, childOffset) => {
				const childPos = pos + 1 + childOffset;
				if (child.isText && child.text) {
					const len = child.text.length;
					segments.push({
						textStart: offset,
						textEnd: offset + len,
						pmStart: childPos
					});
					parts.push(child.text);
					offset += len;
				} else if (child.type.name === 'hardBreak') {
					parts.push('\n');
					offset += 1;
				}
			});

			return false;
		}

		return true;
	});

	return {
		text: parts.join(''),
		segments
	};
}

/**
 * Map a character range [startOffset, endOffset) in the extracted plain text
 * back to exact ProseMirror positions { from, to }.
 */
export function mapTextRangeToPm(segments, startOffset, endOffset) {
	let from = null;
	let to = null;

	for (const seg of segments) {
		if (from === null && startOffset >= seg.textStart && startOffset < seg.textEnd) {
			from = seg.pmStart + (startOffset - seg.textStart);
		}
		if (from !== null && endOffset > seg.textStart && endOffset <= seg.textEnd) {
			to = seg.pmStart + (endOffset - seg.textStart);
			break;
		}
	}

	if (from !== null && to !== null && from < to) {
		return { from, to };
	}
	return null;
}

export const GrammalecteExtension = Extension.create({
	name: 'grammalecte',

	addOptions() {
		return {
			enabled: true,
			debounceMs: 800
		};
	},

	addStorage() {
		return {
			view: null,
			debounceTimer: null,
			tooltipEl: null,
			outsideClickHandler: null,
			generation: 0,
			isChecking: false
		};
	},

	addCommands() {
		return {
			checkGrammalecte: () => () => {
				const view = this.storage.view;
				if (!view) return false;
				runGrammarCheck(view, this.storage);
				return true;
			},
			clearGrammalecte: () => ({ tr, dispatch }) => {
				hideTooltip(this.storage);
				if (dispatch) {
					dispatch(tr.setMeta(grammalectePluginKey, { type: 'clear' }));
				}
				return true;
			},
			setGrammalecteEnabled: (enabled) => ({ tr, dispatch }) => {
				const flag = Boolean(enabled);
				clearTimeout(this.storage.debounceTimer);
				hideTooltip(this.storage);
				if (dispatch) {
					dispatch(tr.setMeta(grammalectePluginKey, { type: 'setEnabled', enabled: flag }));
				}
				if (flag && this.storage.view) {
					scheduleGrammarCheck(this.storage.view, this.storage, 150);
				}
				return true;
			}
		};
	},

	addProseMirrorPlugins() {
		const storage = this.storage;
		const initialEnabled = Boolean(this.options.enabled);
		const debounceMs = this.options.debounceMs;

		return [
			new Plugin({
				key: grammalectePluginKey,

				state: {
					init() {
						return {
							decorations: DecorationSet.empty,
							errors: new Map(),
							enabled: initialEnabled
						};
					},
					apply(tr, prev) {
						const meta = tr.getMeta(grammalectePluginKey);
						if (meta) {
							if (meta.type === 'setEnabled') {
								return {
									decorations: meta.enabled ? prev.decorations : DecorationSet.empty,
									errors: meta.enabled ? prev.errors : new Map(),
									enabled: meta.enabled
								};
							}
							if (meta.type === 'clear') {
								return {
									...prev,
									decorations: DecorationSet.empty,
									errors: new Map()
								};
							}
							if (meta.type === 'set') {
								if (!prev.enabled) return prev;
								return {
									...prev,
									decorations: meta.decorations,
									errors: meta.errors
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
						const pluginState = grammalectePluginKey.getState(state);
						return pluginState?.enabled ? pluginState.decorations : DecorationSet.empty;
					},

					handleClick(view, _pos, event) {
						const target = event.target instanceof Element
							? event.target.closest('.grammalecte-error')
							: null;

						if (!target) {
							hideTooltip(storage);
							return false;
						}

						const errorId = target.getAttribute('data-error-id');
						const pluginState = grammalectePluginKey.getState(view.state);
						if (!errorId || !pluginState?.errors.has(errorId)) {
							hideTooltip(storage);
							return false;
						}

						const errorInfo = pluginState.errors.get(errorId);
						const found = pluginState.decorations.find(
							undefined,
							undefined,
							(spec) => spec?.errorId === errorId
						);
						if (!found.length) {
							hideTooltip(storage);
							return false;
						}

						const deco = found[0];
						showSuggestionsTooltip(view, storage, target, errorInfo, deco.from, deco.to);
						return true;
					}
				},

				view(editorView) {
					storage.view = editorView;

					const pluginState = grammalectePluginKey.getState(editorView.state);
					if (pluginState?.enabled) {
						scheduleGrammarCheck(editorView, storage, 250);
					}

					return {
						update(view, prevState) {
							if (prevState.doc !== view.state.doc) {
								hideTooltip(storage);
								const state = grammalectePluginKey.getState(view.state);
								if (state?.enabled) {
									scheduleGrammarCheck(view, storage, debounceMs);
								}
							}
						},
						destroy() {
							clearTimeout(storage.debounceTimer);
							hideTooltip(storage);
							storage.view = null;
						}
					};
				}
			})
		];
	}
});

function scheduleGrammarCheck(view, storage, delayMs) {
	clearTimeout(storage.debounceTimer);
	storage.debounceTimer = setTimeout(() => {
		runGrammarCheck(view, storage);
	}, delayMs);
}

async function runGrammarCheck(view, storage) {
	if (!view || view.isDestroyed) return;

	const pluginState = grammalectePluginKey.getState(view.state);
	if (!pluginState?.enabled) return;

	const docAtStart = view.state.doc;
	const { text, segments } = buildTextMap(docAtStart);

	if (!text.trim()) {
		view.dispatch(view.state.tr.setMeta(grammalectePluginKey, { type: 'clear' }));
		return;
	}

	const gen = ++storage.generation;
	storage.isChecking = true;

	try {
		const result = await grammalecteService.checkGrammar(text);

		// Discard stale results if another check started, doc changed, or plugin disabled
		if (gen !== storage.generation || view.isDestroyed) return;
		const latestState = grammalectePluginKey.getState(view.state);
		if (!latestState?.enabled || view.state.doc !== docAtStart) return;

		if (!result.success || !Array.isArray(result.errors) || result.errors.length === 0) {
			view.dispatch(view.state.tr.setMeta(grammalectePluginKey, { type: 'clear' }));
			return;
		}

		const decorations = [];
		const errorsMap = new Map();

		result.errors.forEach((err, index) => {
			const mapped = mapTextRangeToPm(segments, err.start, err.end);
			if (!mapped) return;

			const errorType = classifyErrorType(err.type);
			const errorId = `g-${gen}-${index}`;

			errorsMap.set(errorId, {
				id: errorId,
				message: err.message || errorType.title,
				suggestions: Array.isArray(err.suggestions) ? err.suggestions : [],
				type: err.type || 'typo'
			});

			decorations.push(
				Decoration.inline(
					mapped.from,
					mapped.to,
					{
						class: `grammalecte-error ${errorType.className}`,
						'data-error-id': errorId,
						title: errorType.title
					},
					{ errorId }
				)
			);
		});

		const decoSet = DecorationSet.create(view.state.doc, decorations);
		view.dispatch(
			view.state.tr.setMeta(grammalectePluginKey, {
				type: 'set',
				decorations: decoSet,
				errors: errorsMap
			})
		);
	} catch (error) {
		console.error('[Grammalecte] Check failed:', error);
	} finally {
		if (gen === storage.generation) {
			storage.isChecking = false;
		}
	}
}

function hideTooltip(storage) {
	if (storage.tooltipEl) {
		storage.tooltipEl.remove();
		storage.tooltipEl = null;
	}
	if (storage.outsideClickHandler) {
		document.removeEventListener('mousedown', storage.outsideClickHandler);
		storage.outsideClickHandler = null;
	}
}

function showSuggestionsTooltip(view, storage, targetEl, errorInfo, from, to) {
	hideTooltip(storage);

	const tooltip = document.createElement('div');
	tooltip.className = 'grammalecte-error-tooltip';

	const msgEl = document.createElement('div');
	msgEl.className = 'error-message';
	msgEl.textContent = errorInfo.message;
	tooltip.appendChild(msgEl);

	if (errorInfo.suggestions.length > 0) {
		const suggestionsWrap = document.createElement('div');
		suggestionsWrap.className = 'suggestions';

		const label = document.createElement('strong');
		label.textContent = 'Suggestions :';
		suggestionsWrap.appendChild(label);

		for (const suggestion of errorInfo.suggestions) {
			const item = document.createElement('button');
			item.type = 'button';
			item.className = 'suggestion-item';
			item.textContent = suggestion;
			item.addEventListener('click', (evt) => {
				evt.preventDefault();
				evt.stopPropagation();
				const tr = view.state.tr.insertText(suggestion, from, to);
				view.dispatch(tr);
				view.focus();
				hideTooltip(storage);
			});
			suggestionsWrap.appendChild(item);
		}

		tooltip.appendChild(suggestionsWrap);
	}

	document.body.appendChild(tooltip);
	storage.tooltipEl = tooltip;

	// Position below the clicked span and keep inside viewport bounds
	const rect = targetEl.getBoundingClientRect();
	const tipRect = tooltip.getBoundingClientRect();
	const left = Math.max(8, Math.min(rect.left, window.innerWidth - tipRect.width - 8));
	const top = rect.bottom + 6 + tipRect.height > window.innerHeight
		? Math.max(8, rect.top - tipRect.height - 6)
		: rect.bottom + 6;

	tooltip.style.left = `${left}px`;
	tooltip.style.top = `${top}px`;

	setTimeout(() => {
		storage.outsideClickHandler = (e) => {
			if (!tooltip.contains(e.target)) {
				hideTooltip(storage);
			}
		};
		document.addEventListener('mousedown', storage.outsideClickHandler);
	}, 0);
}
