/**
 * View-only Find & Replace Extension + Floating DaisyUI Panel for TipTap
 *
 * Highlights matches strictly via ProseMirror `Decoration.inline` so search
 * highlights can never leak into saved HTML.
 */

import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const findReplacePluginKey = new PluginKey('findReplace');

function findMatchesInDoc(doc, query, caseSensitive) {
	if (!query) return [];
	const needle = caseSensitive ? query : query.toLowerCase();
	const matches = [];

	doc.descendants((node, pos) => {
		if (!node.isTextblock) return true;

		const segments = [];
		const parts = [];
		let offset = 0;

		node.forEach((child, childOffset) => {
			if (child.isText && child.text) {
				const len = child.text.length;
				segments.push({ start: offset, end: offset + len, pmStart: pos + 1 + childOffset });
				parts.push(child.text);
				offset += len;
			}
		});

		const blockText = parts.join('');
		const haystack = caseSensitive ? blockText : blockText.toLowerCase();
		let idx = haystack.indexOf(needle);

		while (idx !== -1) {
			const endIdx = idx + needle.length;
			let from = null;
			let to = null;

			for (const seg of segments) {
				if (from === null && idx >= seg.start && idx < seg.end) {
					from = seg.pmStart + (idx - seg.start);
				}
				if (from !== null && endIdx > seg.start && endIdx <= seg.end) {
					to = seg.pmStart + (endIdx - seg.start);
					break;
				}
			}

			if (from !== null && to !== null && from < to) {
				matches.push({ from, to });
			}

			idx = haystack.indexOf(needle, idx + Math.max(1, needle.length));
		}

		return false;
	});

	return matches;
}

function buildDecorations(doc, matches, activeIndex) {
	if (!matches.length) return DecorationSet.empty;
	const decos = matches.map((m, i) =>
		Decoration.inline(m.from, m.to, {
			class: i === activeIndex ? 'find-match find-match-active' : 'find-match'
		})
	);
	return DecorationSet.create(doc, decos);
}

export const FindReplaceExtension = Extension.create({
	name: 'findReplace',

	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: findReplacePluginKey,
				state: {
					init() {
						return {
							query: '',
							caseSensitive: false,
							matches: [],
							activeIndex: -1,
							decorations: DecorationSet.empty
						};
					},
					apply(tr, prev) {
						const meta = tr.getMeta(findReplacePluginKey);
						if (meta) {
							const query = meta.query ?? prev.query;
							const caseSensitive = meta.caseSensitive ?? prev.caseSensitive;
							const matches = findMatchesInDoc(tr.doc, query, caseSensitive);
							let activeIndex = meta.activeIndex ?? prev.activeIndex;
							if (!matches.length) {
								activeIndex = -1;
							} else if (activeIndex < 0 || activeIndex >= matches.length) {
								activeIndex = 0;
							}
							return {
								query,
								caseSensitive,
								matches,
								activeIndex,
								decorations: buildDecorations(tr.doc, matches, activeIndex)
							};
						}

						if (tr.docChanged && prev.query) {
							const matches = findMatchesInDoc(tr.doc, prev.query, prev.caseSensitive);
							const activeIndex = matches.length
								? Math.min(Math.max(0, prev.activeIndex), matches.length - 1)
								: -1;
							return {
								...prev,
								matches,
								activeIndex,
								decorations: buildDecorations(tr.doc, matches, activeIndex)
							};
						}

						return prev;
					}
				},
				props: {
					decorations(state) {
						return findReplacePluginKey.getState(state)?.decorations ?? DecorationSet.empty;
					}
				}
			})
		];
	}
});

/**
 * Mount and wire the floating Find & Replace bar.
 * @param {import('@tiptap/core').Editor} editor
 */
export function initFindReplace(editor) {
	if (!document.getElementById('find-replace-bar')) {
		const bar = document.createElement('div');
		bar.id = 'find-replace-bar';
		bar.className = 'find-replace-bar hidden bg-base-100 border border-base-300 shadow-xl rounded-lg p-2.5 flex flex-col gap-2';
		bar.innerHTML = `
			<div class="flex items-center gap-1.5">
				<input type="text" id="find-input" class="input input-bordered input-xs flex-1 min-w-44" placeholder="Rechercher..." />
				<button type="button" id="find-case-btn" class="btn btn-ghost btn-xs font-mono" title="Respecter la casse">Aa</button>
				<span id="find-count" class="text-xs opacity-70 min-w-12 text-center">0 / 0</span>
				<button type="button" id="find-prev" class="btn btn-ghost btn-xs" title="Précédent (Maj+Entrée)">▲</button>
				<button type="button" id="find-next" class="btn btn-ghost btn-xs" title="Suivant (Entrée)">▼</button>
				<button type="button" id="find-close" class="btn btn-ghost btn-xs" title="Fermer (Échap)">✕</button>
			</div>
			<div id="replace-row" class="flex items-center gap-1.5">
				<input type="text" id="replace-input" class="input input-bordered input-xs flex-1 min-w-44" placeholder="Remplacer par..." />
				<button type="button" id="replace-one" class="btn btn-outline btn-xs">Remplacer</button>
				<button type="button" id="replace-all" class="btn btn-primary btn-xs">Tout</button>
			</div>`;
		document.body.appendChild(bar);
	}

	const bar = document.getElementById('find-replace-bar');
	const findInput = document.getElementById('find-input');
	const replaceInput = document.getElementById('replace-input');
	const replaceRow = document.getElementById('replace-row');
	const caseBtn = document.getElementById('find-case-btn');
	const countEl = document.getElementById('find-count');

	let caseSensitive = false;

	function updateState(meta) {
		editor.view.dispatch(editor.state.tr.setMeta(findReplacePluginKey, meta));
		syncCountAndScroll(meta.scrollToActive !== false);
	}

	function syncCountAndScroll(shouldScroll = false) {
		const st = findReplacePluginKey.getState(editor.state);
		const total = st?.matches.length || 0;
		const current = total > 0 && st.activeIndex >= 0 ? st.activeIndex + 1 : 0;
		if (countEl) countEl.textContent = `${current} / ${total}`;

		if (shouldScroll && total > 0 && st.activeIndex >= 0) {
			const active = st.matches[st.activeIndex];
			try {
				const dom = editor.view.domAtPos(active.from).node;
				const el = dom.nodeType === Node.TEXT_NODE ? dom.parentElement : dom;
				el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
			} catch {
				// Ignore scroll errors
			}
		}
	}

	function open({ showReplace = true } = {}) {
		bar.classList.remove('hidden');
		replaceRow.classList.toggle('hidden', !showReplace);

		// Pre-fill with selected text if short and single-line
		const { from, to, empty } = editor.state.selection;
		if (!empty) {
			const selected = editor.state.doc.textBetween(from, to, ' ');
			if (selected && selected.length <= 80 && !selected.includes('\n')) {
				findInput.value = selected;
			}
		}

		findInput.focus();
		findInput.select();
		updateState({ query: findInput.value, caseSensitive, activeIndex: 0 });
	}

	function close() {
		bar.classList.add('hidden');
		editor.view.dispatch(
			editor.state.tr.setMeta(findReplacePluginKey, { query: '', activeIndex: -1 })
		);
		editor.commands.focus();
	}

	function step(delta) {
		const st = findReplacePluginKey.getState(editor.state);
		if (!st?.matches.length) return;
		const nextIdx = (st.activeIndex + delta + st.matches.length) % st.matches.length;
		updateState({ activeIndex: nextIdx, scrollToActive: true });
	}

	function replaceCurrent() {
		const st = findReplacePluginKey.getState(editor.state);
		if (!st?.matches.length || st.activeIndex < 0) return;
		const target = st.matches[st.activeIndex];
		const replacement = replaceInput.value;
		editor.view.dispatch(editor.state.tr.insertText(replacement, target.from, target.to));
		syncCountAndScroll(true);
	}

	function replaceAll() {
		const st = findReplacePluginKey.getState(editor.state);
		if (!st?.matches.length) return;
		const replacement = replaceInput.value;
		let tr = editor.state.tr;
		// Replace from end to start so earlier positions remain valid
		for (let i = st.matches.length - 1; i >= 0; i--) {
			const { from, to } = st.matches[i];
			tr = tr.insertText(replacement, from, to);
		}
		editor.view.dispatch(tr);
		syncCountAndScroll(false);
	}

	findInput.addEventListener('input', () => {
		updateState({ query: findInput.value, caseSensitive, activeIndex: 0 });
	});

	findInput.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			step(e.shiftKey ? -1 : 1);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			close();
		}
	});

	replaceInput.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			replaceCurrent();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			close();
		}
	});

	caseBtn.addEventListener('click', () => {
		caseSensitive = !caseSensitive;
		caseBtn.classList.toggle('btn-active', caseSensitive);
		updateState({ query: findInput.value, caseSensitive, activeIndex: 0 });
	});

	document.getElementById('find-prev')?.addEventListener('click', () => step(-1));
	document.getElementById('find-next')?.addEventListener('click', () => step(1));
	document.getElementById('find-close')?.addEventListener('click', close);
	document.getElementById('replace-one')?.addEventListener('click', replaceCurrent);
	document.getElementById('replace-all')?.addEventListener('click', replaceAll);

	editor.on('update', () => {
		if (!bar.classList.contains('hidden')) {
			syncCountAndScroll(false);
		}
	});

	return { open, close };
}
