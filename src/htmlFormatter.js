/**
 * HTML Formatter & Normalization Pipeline
 *
 * Ensures saved HTML is clean, semantic, multi-line pretty-printed (2-space indent)
 * with zero proprietary editor attributes or classes, and preserves top-level
 * `<div dir="rtl" lang="ar">` wrappers for RTL documents.
 */

import beautify from 'js-beautify';

const beautifyHtml = beautify.html;

const BEAUTIFY_OPTIONS = {
	indent_size: 2,
	indent_char: ' ',
	indent_inner_html: true,
	preserve_newlines: false,
	max_preserve_newlines: 1,
	wrap_line_length: 0,
	end_with_newline: true,
	content_unformatted: ['pre', 'code'],
	extra_liners: []
};

/**
 * Checks whether the entire HTML string is wrapped in a single balanced
 * `<div ... dir="rtl" ...>...</div>` root element and, if so, extracts its inner HTML.
 *
 * @param {string} rawHtml
 * @returns {{ html: string, isRtl: boolean, lang: string | null }}
 */
export function parseIncomingHtml(rawHtml) {
	if (!rawHtml || typeof rawHtml !== 'string') {
		return { html: '', isRtl: false, lang: null };
	}

	const trimmed = rawHtml.trim();
	const openMatch = trimmed.match(/^<div\b([^>]*)>/i);

	if (openMatch && /\bdir\s*=\s*["']rtl["']/i.test(openMatch[1])) {
		// Verify that this opening <div> is closed by the very final </div>
		const tagRegex = /<\/?div\b[^>]*>/gi;
		let depth = 0;
		let closingStart = -1;
		let match;

		while ((match = tagRegex.exec(trimmed)) !== null) {
			if (match[0].startsWith('</')) {
				depth -= 1;
				if (depth === 0) {
					closingStart = match.index;
					break;
				}
			} else if (!match[0].endsWith('/>')) {
				depth += 1;
			}
		}

		if (closingStart !== -1 && closingStart + 6 === trimmed.length) {
			const langMatch = openMatch[1].match(/\blang\s*=\s*["']([^"']+)["']/i);
			const innerHtml = trimmed.slice(openMatch[0].length, closingStart).trim();
			return {
				html: innerHtml,
				isRtl: true,
				lang: langMatch ? langMatch[1] : 'ar'
			};
		}
	}

	return {
		html: trimmed,
		isRtl: false,
		lang: null
	};
}

/**
 * Strip any proprietary or editor-internal attributes/classes as a defense-in-depth
 * safety net on top of TipTap's strict semantic ProseMirror schema.
 *
 * @param {string} html
 * @returns {string}
 */
export function cleanHtml(html) {
	if (!html || typeof html !== 'string') {
		return '';
	}

	let cleaned = html.trim();

	// Remove editor-only attributes
	cleaned = cleaned
		.replace(/\s+data-list-item-id="[^"]*"/gi, '')
		.replace(/\s+colwidth="[^"]*"/gi, '')
		.replace(/\s+data-error-id="[^"]*"/gi, '')
		.replace(/\s+data-error-message="[^"]*"/gi, '')
		.replace(/\s+contenteditable="[^"]*"/gi, '');

	// Remove proprietary editor classes while keeping standard HTML intact
	cleaned = cleaned.replace(/\s+class="([^"]*)"/gi, (_, classList) => {
		const kept = classList
			.split(/\s+/)
			.filter(Boolean)
			.filter(cls =>
				!cls.startsWith('ck-') &&
				!cls.startsWith('ProseMirror') &&
				!cls.startsWith('grammalecte-') &&
				cls !== 'tiptap' &&
				cls !== 'tiptap-content' &&
				cls !== 'selectedCell' &&
				cls !== 'is-empty' &&
				cls !== 'is-editor-empty'
			);
		return kept.length > 0 ? ` class="${kept.join(' ')}"` : '';
	});

	// Remove empty style attributes and ProseMirror trailing breaks
	cleaned = cleaned
		.replace(/\s+style="\s*"/gi, '')
		.replace(/<br\s+class="ProseMirror-trailingBreak"\s*\/?>/gi, '')
		.replace(/<colgroup>\s*(<col\s*\/?>\s*)*<\/colgroup>/gi, '')
		.trim();

	// Treat empty TipTap document as empty string (after stripping trailingBreak/classes)
	if (/^<p>(<br\s*\/?>|\s|&nbsp;)*<\/p>$/i.test(cleaned)) {
		return '';
	}

	return cleaned;
}

/**
 * Clean, optionally wrap RTL documents, and pretty-print HTML for saving.
 *
 * @param {string} rawHtml
 * @param {Object} [options]
 * @param {boolean} [options.isRtl=false]
 * @param {string} [options.lang='fr']
 * @returns {string}
 */
export function formatSaveHtml(rawHtml, { isRtl = false, lang = 'fr' } = {}) {
	const cleaned = cleanHtml(rawHtml);
	if (!cleaned) {
		return '';
	}

	let output = cleaned;
	const alreadyWrapped = parseIncomingHtml(cleaned).isRtl;

	if (isRtl && !alreadyWrapped) {
		const rtlLang = lang === 'ar' ? 'ar' : 'ar';
		output = `<div dir="rtl" lang="${rtlLang}">${cleaned}</div>`;
	}

	return beautifyHtml(output, BEAUTIFY_OPTIONS);
}
