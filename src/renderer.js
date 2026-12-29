/**
 * TipTap (ProseMirror) Renderer Entry Point
 * Bundled by Vite and loaded by index.html
 */

import './style.css';

// Core TipTap editor & HTML formatter
import { createTipTapEditor, resetEditorContent } from './editor/createEditor.js';
import { parseIncomingHtml, formatSaveHtml, cleanHtml } from './htmlFormatter.js';

// Grammalecte ProseMirror Decoration extension
import { GrammalecteExtension } from './grammalectePlugin.js';

// AI Integration
import { AIFeatures } from './aiFeatures.js';

// Live pagination (visual A4 page boundaries)
import { paginationManager } from './pagination.js';

// Shared page geometry (editor canvas + PDF export margins)
import { PAGE, MARGIN_PRESETS_MM, PAGE_MARGIN_STORAGE_KEY } from './pageConfig.js';

// UI Components
import { createNavbarHTML, initNavbar } from './components/navbar.js';
import { initToolbar } from './components/toolbar.js';
import { initFindReplace } from './components/findReplace.js';

// French UI strings + document FR/AR direction helpers
import {
	getDocLanguage,
	setDocLanguage,
	getOtherDocLanguage,
	getDocDirection,
	getEditorPlaceholder,
	t
} from './i18n.js';

const AUTOSAVE_DELAY_MS = 5000;

/**
 * Current page margin (mm) from storage, falling back to the configured default.
 * @returns {number}
 */
function getPageMargin() {
	const saved = parseFloat(localStorage.getItem(PAGE_MARGIN_STORAGE_KEY));
	return MARGIN_PRESETS_MM.includes(saved) ? saved : PAGE.defaultMarginMm;
}

/**
 * Publish the page geometry as CSS custom properties so the editor canvas and
 * the pagination overlay stay in sync with the configured page size/margins.
 * @param {number} marginMm
 */
function applyPageGeometry(marginMm) {
	const root = document.documentElement.style;
	root.setProperty('--page-width', `${PAGE.widthMm}mm`);
	root.setProperty('--page-height', `${PAGE.heightMm}mm`);
	root.setProperty('--page-margin', `${marginMm}mm`);
}

applyPageGeometry(getPageMargin());

// Editor state
let isDirty = false;
let lastSavedRawHtml = '';
let lastSavedDocDir = '';
let autosaveTimer = null;
let currentDocLang = getDocLanguage();
let currentDocDir = getDocDirection(currentDocLang);

// Initialize Navbar component
const navbarContainer = document.getElementById('navbar-container');
if (navbarContainer) {
	navbarContainer.innerHTML = createNavbarHTML();
}
const navbar = initNavbar();

function cancelAutosave() {
	if (autosaveTimer) {
		clearTimeout(autosaveTimer);
		autosaveTimer = null;
	}
}

function scheduleAutosave(editor) {
	cancelAutosave();
	if (!window.electronAPI || !window.currentFilePath) return;
	autosaveTimer = setTimeout(() => {
		autosaveTimer = null;
		if (window.currentFilePath && isDirty) {
			window.electronAPI.saveFile(getSaveContent(editor));
		}
	}, AUTOSAVE_DELAY_MS);
}

function markDirty() {
	isDirty = true;
	navbar?.setSaveStatus(true);
}

function markClean(editor = window.currentEditor) {
	isDirty = false;
	cancelAutosave();
	if (editor) {
		lastSavedRawHtml = editor.getHTML();
		lastSavedDocDir = currentDocDir;
	}
	navbar?.setSaveStatus(false);
}

function hasContentChanged(editor) {
	return editor.getHTML() !== lastSavedRawHtml || currentDocDir !== lastSavedDocDir;
}

function checkUnsaved() {
	return isDirty;
}

/**
 * Format editor HTML for saving: clean semantic multi-line HTML with 2-space indent,
 * wrapped in `<div dir="rtl" lang="ar">` when the document is RTL.
 *
 * @param {import('@tiptap/core').Editor} editor
 * @returns {string}
 */
function getSaveContent(editor) {
	return formatSaveHtml(editor.getHTML(), {
		isRtl: currentDocDir === 'rtl',
		lang: currentDocLang
	});
}

/**
 * Payload for the PDF export window, including the active document direction/lang.
 * @param {import('@tiptap/core').Editor} editor
 */
function getPdfPayload(editor) {
	const margin = getPageMargin();
	return {
		content: cleanHtml(editor.getHTML()),
		margins: { top: margin, right: margin, bottom: margin, left: margin },
		dir: currentDocDir,
		lang: currentDocLang
	};
}

function showToast(message, type = 'success') {
	const toast = document.createElement('div');
	toast.className = 'toast toast-end toast-bottom z-50';
	const alertEl = document.createElement('div');
	const variantClass = type === 'error' ? 'alert-error' : 'alert-success';
	alertEl.className = `alert ${variantClass} py-2 px-4 text-sm shadow-lg`;
	alertEl.textContent = message;
	toast.appendChild(alertEl);
	document.body.appendChild(toast);
	setTimeout(() => toast.remove(), 3500);
}

async function handleDirectPdfExport(editor, btn) {
	const api = window.electronAPI;
	if (!api?.exportPdfDirect) return;

	if (btn) btn.disabled = true;
	try {
		const result = await api.exportPdfDirect(getPdfPayload(editor));
		if (result?.success) {
			const fileName = result.filePath.split('/').pop().split('\\').pop();
			showToast(`PDF enregistré : ${fileName}`, 'success');
		} else if (result && !result.canceled && result.error) {
			alert(`Erreur PDF : ${result.error}`);
		}
	} catch (err) {
		console.error('[PDF] Export failed:', err);
		alert(`Erreur PDF : ${err.message}`);
	} finally {
		if (btn) btn.disabled = false;
	}
}

/**
 * Switch the editor document direction/language live (FR LTR <-> AR RTL)
 * without reloading the window. App UI remains in French.
 */
function applyDocDirection(editor, toolbar, lang, { persist = true } = {}) {
	currentDocLang = lang === 'ar' ? 'ar' : 'fr';
	currentDocDir = getDocDirection(currentDocLang);

	if (persist) {
		setDocLanguage(currentDocLang);
	}

	const dom = editor.view.dom;
	dom.setAttribute('dir', currentDocDir);
	dom.setAttribute('lang', currentDocLang);

	// Refresh placeholder decoration if editor is empty
	editor.view.dispatch(editor.state.tr);

	const isRtl = currentDocDir === 'rtl';
	navbar?.setDocLanguage(currentDocLang);
	toolbar?.setGrammalecteVisible(!isRtl);
	editor.commands.setGrammalecteEnabled(!isRtl);
	paginationManager.refresh();
}

// Mount TipTap editor
const editorMount = document.querySelector('#editor');
let toolbar = null;

const editor = createTipTapEditor({
	element: editorMount,
	dir: currentDocDir,
	lang: currentDocLang,
	getPlaceholder: () => getEditorPlaceholder(currentDocLang),
	grammalecteExtension: GrammalecteExtension.configure({
		enabled: currentDocDir === 'ltr',
		debounceMs: 800
	}),
	paginationOptions: {
		enabled: paginationManager.enabled,
		onLayoutChange: (info) => paginationManager.handleLayoutChange(info)
	},
	onUpdate: ({ editor: ed }) => {
		if (hasContentChanged(ed)) {
			markDirty();
			scheduleAutosave(ed);
		} else {
			markClean(ed);
		}
	}
});

window.currentEditor = editor;

// Initialize DaisyUI toolbar & Find/Replace
toolbar = initToolbar(editor, {
	onFullscreenChange: () => paginationManager.refresh()
});
toolbar?.setGrammalecteVisible(currentDocDir === 'ltr');

const findReplace = initFindReplace(editor);

// Initial clean state
markClean(editor);

// Setup UI & IPC handlers
setupFileButtons(editor, navbar);
setupMenuActions(editor, navbar, toolbar, findReplace);
setupIPCHandlers(editor, navbar, toolbar);
setupKeyboardShortcuts(editor, navbar, toolbar, findReplace);
setupUnsavedChangesProtection();
setupDirectionToggle(editor, toolbar);

// Initialize live pagination (binds to editor.view.dom)
paginationManager.init(editor);
navbar?.setPaginationActive(paginationManager.enabled);

// Load persisted recent files into the Fichier > Fichiers récents submenu
window.electronAPI?.getRecentFiles?.().then((files) => {
	navbar?.setRecentFiles(files);
});

// Initialize AI sidebar
initializeAIFeatures(editor);
setupAISidebarResize();

/**
 * Wire the live FR/AR document direction toggle (zero reload).
 */
function setupDirectionToggle(editor, toolbar) {
	const toggle = document.getElementById('language-toggle');
	if (!toggle) return;

	toggle.addEventListener('click', () => {
		const nextLang = getOtherDocLanguage(currentDocLang);
		applyDocDirection(editor, toolbar, nextLang, { persist: true });

		// Switching RTL changes the saved wrapper (`<div dir="rtl">`), so re-check dirty state
		if (hasContentChanged(editor)) {
			markDirty();
			scheduleAutosave(editor);
		} else {
			markClean(editor);
		}
	});
}

function computeDocumentStats(editor) {
	const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ', ' ');
	const trimmed = text.trim();
	const words = trimmed ? trimmed.split(/\s+/).length : 0;
	const chars = text.length;
	const charsNoSpaces = text.replace(/\s+/g, '').length;

	let blocks = 0;
	let tables = 0;
	let images = 0;
	editor.state.doc.descendants((node) => {
		if (node.type.name === 'paragraph' || node.type.name === 'heading') blocks += 1;
		if (node.type.name === 'table') tables += 1;
		if (node.type.name === 'image') images += 1;
		return true;
	});

	return {
		words,
		chars,
		charsNoSpaces,
		blocks,
		tables,
		images,
		pages: paginationManager.pageCount || 1
	};
}

async function copyCleanHtml(editor) {
	const html = getSaveContent(editor);
	try {
		await navigator.clipboard.writeText(html);
		showToast('Code HTML copié dans le presse-papiers.', 'success');
	} catch (err) {
		console.error('[Clipboard] Failed to copy HTML:', err);
		showToast('Impossible de copier dans le presse-papiers.', 'error');
	}
}

function setupMenuActions(editor, navbar, toolbar, findReplace) {
	const api = window.electronAPI;

	navbar?.onOpenRecentFile((filePath) => {
		if (checkUnsaved() && !confirm(t('unsavedPrompt'))) return;
		api?.openFilePath?.(filePath);
	});

	navbar?.onMenuAction((action) => {
		switch (action) {
			case 'newFile':
				if (checkUnsaved() && !confirm(t('unsavedPrompt'))) return;
				createNewDocument(editor, navbar);
				break;
			case 'openFile':
				if (checkUnsaved() && !confirm(t('unsavedPrompt'))) return;
				api?.openFile?.();
				break;
			case 'clearRecentFiles':
				api?.clearRecentFiles?.().then((files) => navbar?.setRecentFiles(files));
				break;
			case 'saveFile':
				cancelAutosave();
				if (window.currentFilePath) {
					api?.saveFile?.(getSaveContent(editor));
				} else {
					api?.saveFileAs?.(getSaveContent(editor));
				}
				break;
			case 'saveFileAs':
				cancelAutosave();
				api?.saveFileAs?.(getSaveContent(editor));
				break;
			case 'exportPdf':
				handleDirectPdfExport(editor, document.getElementById('export-pdf'));
				break;
			case 'copyHtml':
				copyCleanHtml(editor);
				break;
			case 'viewHtml':
				navbar?.showHtmlSourceModal(getSaveContent(editor), () => copyCleanHtml(editor));
				break;
			case 'revealInFolder':
				if (window.currentFilePath) {
					api?.revealInFolder?.(window.currentFilePath);
				}
				break;
			case 'undo':
				editor.chain().focus().undo().run();
				break;
			case 'redo':
				editor.chain().focus().redo().run();
				break;
			case 'find':
				findReplace.open({ showReplace: false });
				break;
			case 'replace':
				findReplace.open({ showReplace: true });
				break;
			case 'selectAll':
				editor.chain().focus().selectAll().run();
				break;
			case 'clearFormat':
				editor.chain().focus().unsetAllMarks().clearNodes().run();
				break;
			case 'checkGrammar':
				editor.commands.checkGrammalecte?.();
				break;
			case 'togglePagination':
				paginationManager.toggle();
				navbar?.setPaginationActive(paginationManager.enabled);
				break;
			case 'toggleFullscreen':
				toolbar?.toggleFullscreen?.();
				break;
			case 'zoomIn':
				document.getElementById('zoom-in')?.click();
				break;
			case 'zoomOut':
				document.getElementById('zoom-out')?.click();
				break;
			case 'zoomReset':
				document.getElementById('zoom-reset')?.click();
				break;
			case 'toggleDirection':
				document.getElementById('language-toggle')?.click();
				break;
			case 'toggleTheme':
				navbar?.toggleTheme();
				break;
			case 'docStats':
				navbar?.showDocStatsModal(computeDocumentStats(editor));
				break;
		}
	});
}

function createNewDocument(editor, navbar) {
	resetEditorContent(editor, '');
	editor.commands.setGrammalecteEnabled(currentDocDir === 'ltr');
	paginationManager.refresh();
	window.currentFilePath = null;
	window.electronAPI?.newFileReset?.();
	document.title = t('appTitleNew');
	navbar?.setFilePath(t('newDocument'), false);
	markClean(editor);
}

/**
 * Setup IPC handlers for Electron file operations
 */
function setupIPCHandlers(editor, navbar, toolbar) {
	const api = window.electronAPI;
	if (!api) return;

	api.onFileOpened((data) => {
		if (data.success) {
			const parsed = parseIncomingHtml(data.content);
			resetEditorContent(editor, parsed.html);

			// Auto-match editor canvas direction to the opened document (UI stays French)
			applyDocDirection(editor, toolbar, parsed.isRtl ? 'ar' : 'fr', { persist: false });

			window.currentFilePath = data.filePath;
			const fileName = data.filePath.split('/').pop().split('\\').pop();
			document.title = `WYSIWYG HTML Editor : ${fileName}`;
			navbar?.setFilePath(fileName, true);
			markClean(editor);
			paginationManager.refresh();
		} else {
			alert(t('errorOpen') + data.error);
		}
	});

	api.onFileSaved((data) => {
		if (data.success) {
			window.currentFilePath = data.filePath;
			const fileName = data.filePath.split('/').pop().split('\\').pop();
			document.title = `WYSIWYG HTML Editor : ${fileName}`;
			navbar?.setFilePath(fileName, true);
			markClean(editor);
		} else {
			alert(t('errorSave') + data.error);
		}
	});

	api.onRecentFilesUpdated?.((files) => {
		navbar?.setRecentFiles(files);
	});

	api.onShortcutNewFile(() => {
		if (checkUnsaved() && !confirm(t('unsavedPrompt'))) {
			return;
		}
		createNewDocument(editor, navbar);
	});

	api.onCheckUnsaved(() => {
		if (checkUnsaved()) {
			const choice = confirm(t('unsavedQuitPrompt'));
			if (choice) {
				const content = getSaveContent(editor);
				if (window.currentFilePath) {
					api.saveFile(content);
				} else {
					api.saveFileAs(content);
				}
				api.closeWindow();
			} else {
				api.closeWindow();
			}
		} else {
			api.closeWindow();
		}
	});
}

function setupUnsavedChangesProtection() {
	window.addEventListener('beforeunload', (e) => {
		if (checkUnsaved()) {
			e.preventDefault();
			e.returnValue = '';
		}
	});
}

function setupFileButtons(editor, navbar) {
	const api = window.electronAPI;

	document.getElementById('new-file')?.addEventListener('click', () => {
		if (checkUnsaved() && !confirm(t('unsavedPrompt'))) {
			return;
		}
		createNewDocument(editor, navbar);
	});

	document.getElementById('open-file')?.addEventListener('click', () => {
		if (checkUnsaved() && !confirm(t('unsavedPrompt'))) {
			return;
		}
		api?.openFile();
	});

	document.getElementById('save-file')?.addEventListener('click', () => {
		cancelAutosave();
		const content = getSaveContent(editor);
		if (window.currentFilePath) {
			api?.saveFile(content);
		} else {
			api?.saveFileAs(content);
		}
	});

	document.getElementById('save-file-as')?.addEventListener('click', () => {
		cancelAutosave();
		api?.saveFileAs(getSaveContent(editor));
	});

	// Zoom controls
	const minZoom = 25;
	const maxZoom = 200;
	const zoomStep = 10;
	const editorContainer = document.querySelector('.editor-container__editor');
	const zoomLevelSpan = document.getElementById('zoom-level');

	let currentZoom = parseInt(localStorage.getItem('zoomLevel'), 10) || 100;
	currentZoom = Math.max(minZoom, Math.min(maxZoom, currentZoom));

	function updateZoom() {
		if (editorContainer) {
			editorContainer.style.transform = `scale(${currentZoom / 100})`;
			editorContainer.style.transformOrigin = 'top center';
		}
		if (zoomLevelSpan) {
			zoomLevelSpan.textContent = `${currentZoom}%`;
		}
		localStorage.setItem('zoomLevel', currentZoom.toString());
		paginationManager.refresh();
	}

	updateZoom();

	document.getElementById('zoom-in')?.addEventListener('click', () => {
		if (currentZoom < maxZoom) {
			currentZoom = Math.min(currentZoom + zoomStep, maxZoom);
			updateZoom();
		}
	});

	document.getElementById('zoom-out')?.addEventListener('click', () => {
		if (currentZoom > minZoom) {
			currentZoom = Math.max(currentZoom - zoomStep, minZoom);
			updateZoom();
		}
	});

	document.getElementById('zoom-reset')?.addEventListener('click', () => {
		currentZoom = 100;
		updateZoom();
	});

	// Export PDF button (direct save, no preview popup)
	const exportPdfBtn = document.getElementById('export-pdf');
	exportPdfBtn?.addEventListener('click', () => handleDirectPdfExport(editor, exportPdfBtn));

	// Toggle pagination (A4 page boundaries) view
	document.getElementById('toggle-pagination')?.addEventListener('click', () => {
		paginationManager.toggle();
		navbar?.setPaginationActive(paginationManager.enabled);
	});

	// Page margin selector
	const marginSelect = document.getElementById('page-margin-select');
	if (marginSelect) {
		const currentMargin = getPageMargin();
		marginSelect.innerHTML = MARGIN_PRESETS_MM
			.map(mm => `<option value="${mm}"${mm === currentMargin ? ' selected' : ''}>${mm} mm</option>`)
			.join('');
		marginSelect.addEventListener('change', () => {
			const mm = parseFloat(marginSelect.value) || PAGE.defaultMarginMm;
			localStorage.setItem(PAGE_MARGIN_STORAGE_KEY, String(mm));
			applyPageGeometry(mm);
			paginationManager.refresh();
		});
	}
}

async function initializeAIFeatures(editor) {
	const aiFeatures = new AIFeatures(editor);
	await aiFeatures.initialize();
	window.aiFeatures = aiFeatures;
}

function setupKeyboardShortcuts(editor, navbar, toolbar, findReplace) {
	const api = window.electronAPI;

	document.addEventListener('keydown', (e) => {
		if (e.key === 'F11') {
			e.preventDefault();
			toolbar?.toggleFullscreen?.();
			return;
		}

		const isCtrl = e.ctrlKey || e.metaKey;
		if (!isCtrl) return;

		switch (true) {
			case e.key.toLowerCase() === 'f':
				e.preventDefault();
				findReplace.open({ showReplace: false });
				break;

			case e.key.toLowerCase() === 'h':
				e.preventDefault();
				findReplace.open({ showReplace: true });
				break;

			case e.key.toLowerCase() === 'n' && !e.shiftKey:
				e.preventDefault();
				if (checkUnsaved() && !confirm(t('unsavedPrompt'))) return;
				createNewDocument(editor, navbar);
				break;

			case e.key.toLowerCase() === 'o':
				e.preventDefault();
				if (checkUnsaved() && !confirm(t('unsavedPrompt'))) return;
				api?.openFile();
				break;

			case e.key.toLowerCase() === 's' && e.shiftKey:
				e.preventDefault();
				cancelAutosave();
				api?.saveFileAs(getSaveContent(editor));
				break;

			case e.key.toLowerCase() === 's' && !e.shiftKey:
				e.preventDefault();
				cancelAutosave();
				if (window.currentFilePath) {
					api?.saveFile(getSaveContent(editor));
				} else {
					api?.saveFileAs(getSaveContent(editor));
				}
				break;

			case e.key.toLowerCase() === 'p':
				e.preventDefault();
				handleDirectPdfExport(editor, document.getElementById('export-pdf'));
				break;

			case e.key === '=' || e.key === '+':
				e.preventDefault();
				document.getElementById('zoom-in')?.click();
				break;

			case e.key === '-':
				e.preventDefault();
				document.getElementById('zoom-out')?.click();
				break;

			case e.key === '0':
				e.preventDefault();
				document.getElementById('zoom-reset')?.click();
				break;
		}
	});
}

function setupAISidebarResize() {
	const sidebar = document.getElementById('ai-sidebar');
	const resizeHandle = document.getElementById('ai-sidebar-resize');

	if (!resizeHandle || !sidebar) return;

	let isResizing = false;
	let startX = 0;
	let startWidth = 0;

	resizeHandle.addEventListener('mousedown', (e) => {
		isResizing = true;
		startX = e.clientX;
		startWidth = sidebar.offsetWidth;
		resizeHandle.classList.add('active');
		document.body.style.cursor = 'col-resize';
		document.body.style.userSelect = 'none';
		e.preventDefault();
	});

	document.addEventListener('mousemove', (e) => {
		if (!isResizing) return;
		const diff = e.clientX - startX;
		const newWidth = Math.min(1000, Math.max(200, startWidth + diff));
		sidebar.style.width = `${newWidth}px`;
	});

	document.addEventListener('mouseup', () => {
		if (!isResizing) return;
		isResizing = false;
		resizeHandle.classList.remove('active');
		document.body.style.cursor = '';
		document.body.style.userSelect = '';
	});
}
