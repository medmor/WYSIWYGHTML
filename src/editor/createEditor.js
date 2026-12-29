/**
 * Core TipTap v3 (ProseMirror) Editor Factory
 *
 * Configured for pure semantic HTML output:
 * - Zero proprietary classes or attributes
 * - Full merged-cell table support (colspan / rowspan)
 * - Scientific formatting (sub / sup, colors, fonts, alignment, lists, todo lists)
 * - URL-only resizable images
 * - Live FR/AR document direction & Grammalecte ProseMirror decoration plugin
 */

import { Editor } from '@tiptap/core';
import { EditorState } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import {
	TextStyle,
	Color,
	BackgroundColor,
	FontFamily,
	FontSize
} from '@tiptap/extension-text-style';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import TextAlign from '@tiptap/extension-text-align';

import { ResizableImage } from './resizableImage.js';
import { PaginationExtension } from './paginationExtension.js';
import { FindReplaceExtension } from '../components/findReplace.js';

/**
 * Strip `colwidth` from rendered HTML while preserving semantic `colspan` and `rowspan`.
 */
const SemanticTableCell = TableCell.extend({
	renderHTML({ HTMLAttributes }) {
		const { colwidth, ...rest } = HTMLAttributes;
		return ['td', rest, 0];
	}
});

const SemanticTableHeader = TableHeader.extend({
	renderHTML({ HTMLAttributes }) {
		const { colwidth, ...rest } = HTMLAttributes;
		return ['th', rest, 0];
	}
});

/**
 * Create and mount a TipTap Editor instance.
 *
 * @param {Object} options
 * @param {HTMLElement} options.element - Mount target element
 * @param {'ltr'|'rtl'} [options.dir='ltr'] - Initial document direction
 * @param {'fr'|'ar'} [options.lang='fr'] - Initial document language
 * @param {() => string} options.getPlaceholder - Dynamic placeholder getter
 * @param {import('@tiptap/core').Extension} [options.grammalecteExtension]
 * @param {(ctx: { editor: Editor }) => void} [options.onUpdate]
 * @param {(ctx: { editor: Editor }) => void} [options.onSelectionUpdate]
 * @param {(ctx: { editor: Editor }) => void} [options.onTransaction]
 * @returns {Editor}
 */
export function createTipTapEditor({
	element,
	dir = 'ltr',
	lang = 'fr',
	getPlaceholder,
	grammalecteExtension,
	paginationOptions,
	onUpdate,
	onSelectionUpdate,
	onTransaction
}) {
	const extensions = [
		StarterKit.configure({
			heading: {
				levels: [1, 2, 3, 4, 5, 6]
			},
			link: {
				openOnClick: false,
				autolink: true,
				defaultProtocol: 'https',
				HTMLAttributes: {
					rel: 'noopener noreferrer',
					target: '_blank'
				}
			}
		}),
		Subscript,
		Superscript,
		TextStyle,
		Color,
		BackgroundColor,
		FontFamily,
		FontSize,
		TextAlign.configure({
			types: ['heading', 'paragraph']
		}),
		TaskList,
		TaskItem.configure({
			nested: true
		}),
		Table.configure({
			resizable: false
		}),
		TableRow,
		SemanticTableHeader,
		SemanticTableCell,
		ResizableImage,
		Placeholder.configure({
			placeholder: () => (typeof getPlaceholder === 'function' ? getPlaceholder() : '')
		})
	];

	if (grammalecteExtension) {
		extensions.push(grammalecteExtension);
	}

	extensions.push(
		PaginationExtension.configure(paginationOptions || { enabled: false }),
		FindReplaceExtension
	);

	return new Editor({
		element,
		extensions,
		editorProps: {
			attributes: {
				class: 'tiptap-content',
				dir,
				lang,
				spellcheck: 'false'
			}
		},
		...(typeof onUpdate === 'function' ? { onUpdate } : {}),
		...(typeof onSelectionUpdate === 'function' ? { onSelectionUpdate } : {}),
		...(typeof onTransaction === 'function' ? { onTransaction } : {})
	});
}

/**
 * Replace editor content cleanly and reset the ProseMirror undo history so
 * Ctrl+Z after opening/creating a file cannot revert to the previous document.
 *
 * @param {Editor} editor
 * @param {string} html
 */
export function resetEditorContent(editor, html) {
	editor.commands.setContent(html || '', { emitUpdate: false });
	const newState = EditorState.create({
		doc: editor.state.doc,
		plugins: editor.state.plugins
	});
	editor.view.updateState(newState);
}
