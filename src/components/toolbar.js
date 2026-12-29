/**
 * Tailwind + DaisyUI Headless Toolbar for TipTap
 *
 * Covers:
 * - Undo/Redo, Fullscreen, Grammalecte manual check (LTR only)
 * - Headings (P, H1–H6), Font family, Font size
 * - Bold, Italic, Underline, Strikethrough, Subscript, Superscript, Inline Code, Clear formatting
 * - Text color & Background color palettes + custom color picker
 * - Text alignment (left, center, right, justify)
 * - Bullet list, Numbered list, Todo list, Outdent, Indent
 * - Link modal, URL-only Image modal, Insert Table modal, Blockquote, Code block, Horizontal rule
 * - Contextual sub-bar for Table operations (merge/split cells, add/remove rows & cols, header toggle, delete)
 *   and Image operations (25/50/75/100/Auto resize, alt text, delete)
 */

import { isValidImageUrl } from '../editor/resizableImage.js';

const TEXT_COLORS = [
	'#000000', '#374151', '#6b7280', '#dc2626', '#ea580c', '#d97706',
	'#16a34a', '#0d9488', '#2563eb', '#4f46e5', '#9333ea', '#db2777'
];

const BG_COLORS = [
	'#fef08a', '#fed7aa', '#fecaca', '#bbf7d0', '#bfdbfe', '#ddd6fe',
	'#fbcfe8', '#e5e7eb', '#ccfbf1', '#fef3c7', '#fee2e2', '#dcfce7'
];

const FONT_FAMILIES = [
	{ label: 'Police (défaut)', value: '' },
	{ label: 'Lato', value: 'Lato' },
	{ label: 'Cairo', value: 'Cairo' },
	{ label: 'Amiri', value: 'Amiri' },
	{ label: 'Arial', value: 'Arial' },
	{ label: 'Georgia', value: 'Georgia' },
	{ label: 'Trebuchet MS', value: 'Trebuchet MS' },
	{ label: 'Verdana', value: 'Verdana' }
];

const FONT_SIZES = [
	{ label: 'Taille', value: '' },
	{ label: '10 px', value: '10px' },
	{ label: '12 px', value: '12px' },
	{ label: '14 px', value: '14px' },
	{ label: '16 px', value: '16px' },
	{ label: '18 px', value: '18px' },
	{ label: '20 px', value: '20px' },
	{ label: '22 px', value: '22px' },
	{ label: '24 px', value: '24px' },
	{ label: '28 px', value: '28px' }
];

function createToolbarMarkup() {
	const fontOptions = FONT_FAMILIES
		.map(f => `<option value="${f.value}">${f.label}</option>`)
		.join('');
	const sizeOptions = FONT_SIZES
		.map(s => `<option value="${s.value}">${s.label}</option>`)
		.join('');
	const textSwatches = TEXT_COLORS
		.map(c => `<button type="button" class="color-swatch" data-text-color="${c}" style="background:${c}" title="${c}"></button>`)
		.join('');
	const bgSwatches = BG_COLORS
		.map(c => `<button type="button" class="color-swatch" data-bg-color="${c}" style="background:${c}" title="${c}"></button>`)
		.join('');

	return `
	<div class="tiptap-toolbar bg-base-200 border-b border-base-300 px-3 py-1.5 flex flex-wrap items-center gap-1">
		<!-- Undo / Redo / Fullscreen / Grammalecte -->
		<div class="toolbar-group">
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="undo" title="Annuler (Ctrl+Z)">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 10h10a5 5 0 015 5v2M3 10l5-5M3 10l5 5"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="redo" title="Rétablir (Ctrl+Y)">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 10H11a5 5 0 00-5 5v2m15-7l-5-5m5 5l-5 5"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="fullscreen" title="Plein écran">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" id="toolbar-grammalecte-btn" data-action="grammalecte" title="Vérifier l'orthographe et la grammaire (Grammalecte)">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
				<span class="hidden xl:inline text-xs">Gramm.</span>
			</button>
		</div>

		<span class="toolbar-divider"></span>

		<!-- Headings, Font Family, Font Size -->
		<div class="toolbar-group">
			<select id="toolbar-heading" class="select select-bordered select-xs w-28" title="Style de titre">
				<option value="paragraph">Paragraphe</option>
				<option value="1">Titre 1 (H1)</option>
				<option value="2">Titre 2 (H2)</option>
				<option value="3">Titre 3 (H3)</option>
				<option value="4">Titre 4 (H4)</option>
				<option value="5">Titre 5 (H5)</option>
				<option value="6">Titre 6 (H6)</option>
			</select>
			<select id="toolbar-font-family" class="select select-bordered select-xs w-32" title="Police">
				${fontOptions}
			</select>
			<select id="toolbar-font-size" class="select select-bordered select-xs w-22" title="Taille de police">
				${sizeOptions}
			</select>
		</div>

		<span class="toolbar-divider"></span>

		<!-- Inline Marks -->
		<div class="toolbar-group">
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn font-bold" data-action="bold" title="Gras (Ctrl+B)">B</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn italic font-serif" data-action="italic" title="Italique (Ctrl+I)">I</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn underline" data-action="underline" title="Souligné (Ctrl+U)">U</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn line-through" data-action="strike" title="Barré">S</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="subscript" title="Indice (sub)">X<sub>2</sub></button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="superscript" title="Exposant (sup)">X<sup>2</sup></button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn font-mono" data-action="code" title="Code en ligne">&lt;/&gt;</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="clearFormat" title="Effacer le formatage">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M8 6h10l-3 7m-4 5H5"/></svg>
			</button>
		</div>

		<span class="toolbar-divider"></span>

		<!-- Text & Background Colors -->
		<div class="toolbar-group">
			<div class="dropdown dropdown-bottom">
				<button type="button" tabindex="0" class="btn btn-ghost btn-xs toolbar-btn" title="Couleur du texte">
					<span class="font-bold">A</span>
					<span id="text-color-indicator" class="color-bar" style="background: currentColor"></span>
				</button>
				<div tabindex="0" class="dropdown-content z-30 p-2 shadow-lg bg-base-100 border border-base-300 rounded-box w-48">
					<div class="text-xs font-semibold mb-1.5 opacity-75">Couleur du texte</div>
					<div class="grid grid-cols-6 gap-1.5 mb-2">${textSwatches}</div>
					<div class="flex items-center gap-1.5">
						<input type="color" id="custom-text-color" class="w-7 h-6 cursor-pointer rounded border border-base-300" value="#000000" title="Couleur personnalisée" />
						<button type="button" class="btn btn-ghost btn-xs flex-1" data-action="unsetTextColor">Réinitialiser</button>
					</div>
				</div>
			</div>

			<div class="dropdown dropdown-bottom">
				<button type="button" tabindex="0" class="btn btn-ghost btn-xs toolbar-btn" title="Couleur de surlignage / fond">
					<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536M9 11l6.232-6.232a2.5 2.5 0 013.536 3.536L12.536 14.536a4 4 0 01-1.789 1.03L7 16.5l.934-3.747A4 4 0 019 11z"/></svg>
					<span id="bg-color-indicator" class="color-bar" style="background: #fef08a"></span>
				</button>
				<div tabindex="0" class="dropdown-content z-30 p-2 shadow-lg bg-base-100 border border-base-300 rounded-box w-48">
					<div class="text-xs font-semibold mb-1.5 opacity-75">Couleur d'arrière-plan</div>
					<div class="grid grid-cols-6 gap-1.5 mb-2">${bgSwatches}</div>
					<div class="flex items-center gap-1.5">
						<input type="color" id="custom-bg-color" class="w-7 h-6 cursor-pointer rounded border border-base-300" value="#fef08a" title="Couleur personnalisée" />
						<button type="button" class="btn btn-ghost btn-xs flex-1" data-action="unsetBgColor">Réinitialiser</button>
					</div>
				</div>
			</div>
		</div>

		<span class="toolbar-divider"></span>

		<!-- Alignment -->
		<div class="toolbar-group">
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="alignLeft" title="Aligner à gauche">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="alignCenter" title="Centrer">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="alignRight" title="Aligner à droite">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="alignJustify" title="Justifier">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg>
			</button>
		</div>

		<span class="toolbar-divider"></span>

		<!-- Lists & Indent -->
		<div class="toolbar-group">
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="bulletList" title="Liste à puces">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="orderedList" title="Liste numérotée">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M10 6h10M10 12h10M10 18h10"/><text x="3" y="8" font-size="7" fill="currentColor" stroke="none">1</text><text x="3" y="14" font-size="7" fill="currentColor" stroke="none">2</text><text x="3" y="20" font-size="7" fill="currentColor" stroke="none">3</text></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="taskList" title="Liste de tâches">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="5" rx="1"/><path stroke-linecap="round" d="M11 6.5h10M11 17.5h10"/><path stroke-linecap="round" stroke-linejoin="round" d="M3.5 17.5l1.5 1.5 3-3"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="outdent" title="Diminuer le retrait de liste">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 6h9M11 12h9M11 18h9M7 9l-3 3 3 3"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="indent" title="Augmenter le retrait de liste">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 6h9M11 12h9M11 18h9M4 9l3 3-3 3"/></svg>
			</button>
		</div>

		<span class="toolbar-divider"></span>

		<!-- Links, Images, Tables, Blockquote, CodeBlock, HR -->
		<div class="toolbar-group">
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="link" title="Insérer / modifier un lien">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="image" title="Insérer une image par URL">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path stroke-linecap="round" stroke-linejoin="round" d="M21 16l-5-5L5 20"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="table" title="Insérer un tableau">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="blockquote" title="Citation">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M7 8h4v4H7V8zm0 4c0 2-1 3-3 4m11-8h4v4h-4V8zm0 4c0 2-1 3-3 4"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="codeBlock" title="Bloc de code">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 9l-3 3 3 3m6-6l3 3-3 3"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs toolbar-btn" data-action="hr" title="Ligne horizontale">
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M3 12h18"/></svg>
			</button>
		</div>
	</div>`;
}

function createContextBarMarkup() {
	return '';
}

function createFloatingImageMarkup() {
	return `
	<!-- Floating Image Toolbar (anchored right above the selected image) -->
	<div id="image-floating-toolbar" class="image-floating-toolbar hidden bg-base-100 border border-base-300 shadow-lg rounded-lg px-2 py-1 flex flex-wrap items-center gap-1.5 text-xs">
		<div class="join">
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-width="25%" title="Largeur 25%">25%</button>
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-width="50%" title="Largeur 50%">50%</button>
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-width="75%" title="Largeur 75%">75%</button>
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-width="100%" title="Largeur 100%">100%</button>
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-width="" title="Taille originale">Auto</button>
		</div>
		<span class="toolbar-divider"></span>
		<div class="join">
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-align="left" title="Aligner l'image à gauche">
				<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M4 6h16M4 12h10M4 18h14"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-align="center" title="Centrer l'image">
				<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M4 6h16M7 12h10M5 18h14"/></svg>
			</button>
			<button type="button" class="btn btn-ghost btn-xs join-item" data-image-align="right" title="Aligner l'image à droite">
				<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M4 6h16M10 12h10M6 18h14"/></svg>
			</button>
		</div>
		<span class="toolbar-divider"></span>
		<button type="button" id="context-image-edit-url" class="btn btn-outline btn-xs" title="Modifier l'URL de l'image">URL</button>
		<span class="toolbar-divider"></span>
		<label class="flex items-center gap-1">
			<span class="opacity-70">Alt :</span>
			<input type="text" id="context-image-alt" class="input input-bordered input-xs w-40" placeholder="Texte alternatif..." />
		</label>
		<button type="button" id="context-image-alt-apply" class="btn btn-primary btn-xs">OK</button>
		<span class="toolbar-divider"></span>
		<button type="button" id="context-image-delete" class="btn btn-ghost btn-xs text-error" title="Supprimer l'image">Supprimer</button>
	</div>`;
}

function createFloatingTableMarkup() {
	return `
	<!-- Floating Table Toolbar (anchored right above the active table) -->
	<div id="table-floating-toolbar" class="table-floating-toolbar hidden bg-base-100 border border-base-300 shadow-lg rounded-lg px-2 py-1 flex flex-wrap items-center gap-1 text-xs">
		<button type="button" class="btn btn-ghost btn-xs" data-table-action="addRowBefore" title="Insérer une ligne au-dessus">+ Ligne ↑</button>
		<button type="button" class="btn btn-ghost btn-xs" data-table-action="addRowAfter" title="Insérer une ligne en dessous">+ Ligne ↓</button>
		<button type="button" class="btn btn-ghost btn-xs text-error" data-table-action="deleteRow" title="Supprimer la ligne">− Ligne</button>
		<span class="toolbar-divider"></span>
		<button type="button" class="btn btn-ghost btn-xs" data-table-action="addColumnBefore" title="Insérer une colonne avant">+ Col ←</button>
		<button type="button" class="btn btn-ghost btn-xs" data-table-action="addColumnAfter" title="Insérer une colonne après">+ Col →</button>
		<button type="button" class="btn btn-ghost btn-xs text-error" data-table-action="deleteColumn" title="Supprimer la colonne">− Col</button>
		<span class="toolbar-divider"></span>
		<button type="button" class="btn btn-outline btn-xs" data-table-action="mergeCells" title="Sélectionnez plusieurs cellules puis cliquez pour fusionner">Fusionner</button>
		<button type="button" class="btn btn-outline btn-xs" data-table-action="splitCell" title="Diviser la cellule fusionnée">Diviser</button>
		<span class="toolbar-divider"></span>
		<button type="button" class="btn btn-ghost btn-xs" data-table-action="toggleHeaderRow" title="Basculer la ligne d'en-tête">En-tête L</button>
		<button type="button" class="btn btn-ghost btn-xs" data-table-action="toggleHeaderColumn" title="Basculer la colonne d'en-tête">En-tête C</button>
		<span class="toolbar-divider"></span>
		<button type="button" class="btn btn-ghost btn-xs text-error" data-table-action="deleteTable" title="Supprimer tout le tableau">Supprimer</button>
	</div>

	<!-- Right-Click Context Menu for Table Cells -->
	<ul id="table-context-menu" class="table-context-menu hidden menu menu-xs bg-base-100 border border-base-300 shadow-xl rounded-box w-56 p-1.5">
		<li><button type="button" data-table-action="addRowBefore">+ Insérer une ligne au-dessus</button></li>
		<li><button type="button" data-table-action="addRowAfter">+ Insérer une ligne en dessous</button></li>
		<li><button type="button" class="text-error" data-table-action="deleteRow">− Supprimer la ligne</button></li>
		<li class="menu-divider"></li>
		<li><button type="button" data-table-action="addColumnBefore">+ Insérer une colonne avant</button></li>
		<li><button type="button" data-table-action="addColumnAfter">+ Insérer une colonne après</button></li>
		<li><button type="button" class="text-error" data-table-action="deleteColumn">− Supprimer la colonne</button></li>
		<li class="menu-divider"></li>
		<li><button type="button" data-table-action="mergeCells">Fusionner les cellules</button></li>
		<li><button type="button" data-table-action="splitCell">Diviser la cellule</button></li>
		<li class="menu-divider"></li>
		<li><button type="button" data-table-action="toggleHeaderRow">Basculer ligne d'en-tête</button></li>
		<li><button type="button" data-table-action="toggleHeaderColumn">Basculer colonne d'en-tête</button></li>
		<li class="menu-divider"></li>
		<li><button type="button" class="text-error font-semibold" data-table-action="deleteTable">Supprimer le tableau</button></li>
	</ul>`;
}

function createModalsMarkup() {
	return `
	<!-- Link Modal -->
	<dialog id="modal-link" class="modal">
		<div class="modal-box max-w-md">
			<h3 class="font-bold text-base mb-3">Insérer / modifier un lien</h3>
			<form id="form-link" class="flex flex-col gap-3">
				<label class="form-control w-full">
					<span class="label-text text-sm mb-1">URL du lien</span>
					<input type="url" id="modal-link-url" class="input input-bordered input-sm w-full" placeholder="https://svt20.com/..." required />
				</label>
				<div class="modal-action mt-2">
					<button type="button" id="modal-link-remove" class="btn btn-error btn-outline btn-sm mr-auto hidden">Supprimer le lien</button>
					<button type="button" class="btn btn-ghost btn-sm" data-close-modal="modal-link">Annuler</button>
					<button type="submit" class="btn btn-primary btn-sm">Appliquer</button>
				</div>
			</form>
		</div>
		<form method="dialog" class="modal-backdrop"><button>Fermer</button></form>
	</dialog>

	<!-- Image URL Modal -->
	<dialog id="modal-image" class="modal">
		<div class="modal-box max-w-md">
			<h3 id="modal-image-title" class="font-bold text-base mb-3">Insérer une image par URL</h3>
			<form id="form-image" class="flex flex-col gap-3">
				<label class="form-control w-full">
					<span class="label-text text-sm mb-1">URL complète de l'image (http:// ou https://)</span>
					<input type="url" id="modal-image-url" class="input input-bordered input-sm w-full" placeholder="https://..." required />
				</label>
				<label class="form-control w-full">
					<span class="label-text text-sm mb-1">Texte alternatif (alt)</span>
					<input type="text" id="modal-image-alt" class="input input-bordered input-sm w-full" placeholder="Description de l'image..." />
				</label>
				<p id="modal-image-error" class="text-error text-xs hidden"></p>
				<div class="modal-action mt-2">
					<button type="button" class="btn btn-ghost btn-sm" data-close-modal="modal-image">Annuler</button>
					<button type="submit" id="modal-image-submit" class="btn btn-primary btn-sm">Insérer</button>
				</div>
			</form>
		</div>
		<form method="dialog" class="modal-backdrop"><button>Fermer</button></form>
	</dialog>

	<!-- Insert Table Modal -->
	<dialog id="modal-table" class="modal">
		<div class="modal-box max-w-sm">
			<h3 class="font-bold text-base mb-3">Insérer un tableau</h3>
			<form id="form-table" class="flex flex-col gap-3">
				<div class="grid grid-cols-2 gap-3">
					<label class="form-control">
						<span class="label-text text-sm mb-1">Lignes</span>
						<input type="number" id="modal-table-rows" class="input input-bordered input-sm w-full" min="1" max="30" value="3" required />
					</label>
					<label class="form-control">
						<span class="label-text text-sm mb-1">Colonnes</span>
						<input type="number" id="modal-table-cols" class="input input-bordered input-sm w-full" min="1" max="15" value="3" required />
					</label>
				</div>
				<label class="label cursor-pointer justify-start gap-2">
					<input type="checkbox" id="modal-table-header" class="checkbox checkbox-sm" checked />
					<span class="label-text text-sm">Inclure une ligne d'en-tête</span>
				</label>
				<div class="modal-action mt-2">
					<button type="button" class="btn btn-ghost btn-sm" data-close-modal="modal-table">Annuler</button>
					<button type="submit" class="btn btn-primary btn-sm">Insérer</button>
				</div>
			</form>
		</div>
		<form method="dialog" class="modal-backdrop"><button>Fermer</button></form>
	</dialog>`;
}

/**
 * Mount and wire the DaisyUI toolbar + contextual bars + modals for a TipTap editor.
 *
 * @param {import('@tiptap/core').Editor} editor
 * @param {Object} [options]
 * @param {() => void} [options.onFullscreenChange]
 */
export function initToolbar(editor, options = {}) {
	const toolbarHost = document.getElementById('editor-toolbar');
	const contextHost = document.getElementById('editor-context-bar');
	if (!toolbarHost) return null;

	toolbarHost.innerHTML = createToolbarMarkup();
	if (contextHost) {
		contextHost.innerHTML = createContextBarMarkup();
	}

	// Inject modals and floating table/image controls once into body
	if (!document.getElementById('modal-link')) {
		const modalRoot = document.createElement('div');
		modalRoot.id = 'editor-modals';
		modalRoot.innerHTML = createModalsMarkup() + createFloatingTableMarkup() + createFloatingImageMarkup();
		document.body.appendChild(modalRoot);
	}

	const editorContainer = document.querySelector('.editor-container');
	let isFullscreen = false;

	function setFullscreen(enabled) {
		isFullscreen = Boolean(enabled);
		if (editorContainer) {
			editorContainer.classList.toggle('editor-container_fullscreen', isFullscreen);
		}
		const fsBtn = toolbarHost.querySelector('[data-action="fullscreen"]');
		if (fsBtn) fsBtn.classList.toggle('btn-active', isFullscreen);
		options.onFullscreenChange?.(isFullscreen);
	}

	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && isFullscreen) {
			setFullscreen(false);
		}
	});

	// Close modal buttons
	document.querySelectorAll('[data-close-modal]').forEach(btn => {
		btn.addEventListener('click', () => {
			document.getElementById(btn.dataset.closeModal)?.close();
		});
	});

	// ---- Modals wiring ----
	const linkModal = document.getElementById('modal-link');
	const linkForm = document.getElementById('form-link');
	const linkUrlInput = document.getElementById('modal-link-url');
	const linkRemoveBtn = document.getElementById('modal-link-remove');

	function openLinkModal() {
		const existingHref = editor.getAttributes('link').href || '';
		linkUrlInput.value = existingHref;
		linkRemoveBtn.classList.toggle('hidden', !existingHref);
		linkModal.showModal();
		linkUrlInput.focus();
		linkUrlInput.select();
	}

	linkForm.addEventListener('submit', (e) => {
		e.preventDefault();
		const url = linkUrlInput.value.trim();
		if (url) {
			editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
		}
		linkModal.close();
	});

	linkRemoveBtn.addEventListener('click', () => {
		editor.chain().focus().extendMarkRange('link').unsetLink().run();
		linkModal.close();
	});

	const imageModal = document.getElementById('modal-image');
	const imageModalTitle = document.getElementById('modal-image-title');
	const imageModalSubmit = document.getElementById('modal-image-submit');
	const imageForm = document.getElementById('form-image');
	const imageUrlInput = document.getElementById('modal-image-url');
	const imageAltInput = document.getElementById('modal-image-alt');
	const imageErrorEl = document.getElementById('modal-image-error');
	let editingImagePos = null;

	function openImageModal(editPos = null) {
		editingImagePos = typeof editPos === 'number' ? editPos : null;
		const existingNode = editingImagePos !== null ? editor.state.doc.nodeAt(editingImagePos) : null;
		const isEdit = Boolean(existingNode && existingNode.type.name === 'image');

		if (imageModalTitle) {
			imageModalTitle.textContent = isEdit ? "Modifier l'URL de l'image" : 'Insérer une image par URL';
		}
		if (imageModalSubmit) {
			imageModalSubmit.textContent = isEdit ? 'Enregistrer' : 'Insérer';
		}

		imageUrlInput.value = isEdit ? (existingNode.attrs.src || '') : '';
		imageAltInput.value = isEdit ? (existingNode.attrs.alt || '') : '';
		imageErrorEl.textContent = '';
		imageErrorEl.classList.add('hidden');
		imageModal.showModal();
		imageUrlInput.focus();
		if (isEdit) imageUrlInput.select();
	}

	imageForm.addEventListener('submit', (e) => {
		e.preventDefault();
		const url = imageUrlInput.value.trim();
		const alt = imageAltInput.value.trim();
		if (!isValidImageUrl(url)) {
			imageErrorEl.textContent = "Veuillez saisir une URL complète commençant par http:// ou https://.";
			imageErrorEl.classList.remove('hidden');
			return;
		}
		if (typeof editingImagePos === 'number') {
			const targetNode = editor.state.doc.nodeAt(editingImagePos);
			if (targetNode && targetNode.type.name === 'image') {
				editor.view.dispatch(
					editor.state.tr.setNodeMarkup(editingImagePos, undefined, {
						...targetNode.attrs,
						src: url,
						alt: alt || null
					})
				);
				editor.commands.focus();
				editingImagePos = null;
				imageModal.close();
				return;
			}
		}
		editingImagePos = null;
		editor.chain().focus().setImage({ src: url, alt: alt || undefined }).run();
		imageModal.close();
	});

	const tableModal = document.getElementById('modal-table');
	const tableForm = document.getElementById('form-table');
	const tableRowsInput = document.getElementById('modal-table-rows');
	const tableColsInput = document.getElementById('modal-table-cols');
	const tableHeaderInput = document.getElementById('modal-table-header');

	function openTableModal() {
		tableModal.showModal();
		tableRowsInput.focus();
	}

	tableForm.addEventListener('submit', (e) => {
		e.preventDefault();
		const rows = Math.max(1, Math.min(30, parseInt(tableRowsInput.value, 10) || 3));
		const cols = Math.max(1, Math.min(15, parseInt(tableColsInput.value, 10) || 3));
		const withHeaderRow = Boolean(tableHeaderInput.checked);
		editor.chain().focus().insertTable({ rows, cols, withHeaderRow }).run();
		tableModal.close();
	});

	// ---- Main toolbar actions ----
	const actionHandlers = {
		undo: () => editor.chain().focus().undo().run(),
		redo: () => editor.chain().focus().redo().run(),
		fullscreen: () => setFullscreen(!isFullscreen),
		grammalecte: () => editor.commands.checkGrammalecte?.(),
		bold: () => editor.chain().focus().toggleBold().run(),
		italic: () => editor.chain().focus().toggleItalic().run(),
		underline: () => editor.chain().focus().toggleUnderline().run(),
		strike: () => editor.chain().focus().toggleStrike().run(),
		subscript: () => {
			if (editor.isActive('superscript')) editor.chain().focus().unsetSuperscript().toggleSubscript().run();
			else editor.chain().focus().toggleSubscript().run();
		},
		superscript: () => {
			if (editor.isActive('subscript')) editor.chain().focus().unsetSubscript().toggleSuperscript().run();
			else editor.chain().focus().toggleSuperscript().run();
		},
		code: () => editor.chain().focus().toggleCode().run(),
		clearFormat: () => editor.chain().focus().unsetAllMarks().clearNodes().run(),
		unsetTextColor: () => editor.chain().focus().unsetColor().run(),
		unsetBgColor: () => editor.chain().focus().unsetBackgroundColor().run(),
		alignLeft: () => editor.chain().focus().setTextAlign('left').run(),
		alignCenter: () => editor.chain().focus().setTextAlign('center').run(),
		alignRight: () => editor.chain().focus().setTextAlign('right').run(),
		alignJustify: () => editor.chain().focus().setTextAlign('justify').run(),
		bulletList: () => editor.chain().focus().toggleBulletList().run(),
		orderedList: () => editor.chain().focus().toggleOrderedList().run(),
		taskList: () => editor.chain().focus().toggleTaskList().run(),
		outdent: () => {
			if (editor.isActive('taskItem')) editor.chain().focus().liftListItem('taskItem').run();
			else editor.chain().focus().liftListItem('listItem').run();
		},
		indent: () => {
			if (editor.isActive('taskItem')) editor.chain().focus().sinkListItem('taskItem').run();
			else editor.chain().focus().sinkListItem('listItem').run();
		},
		link: () => openLinkModal(),
		image: () => openImageModal(),
		table: () => openTableModal(),
		blockquote: () => editor.chain().focus().toggleBlockquote().run(),
		codeBlock: () => editor.chain().focus().toggleCodeBlock().run(),
		hr: () => editor.chain().focus().setHorizontalRule().run()
	};

	toolbarHost.addEventListener('click', (e) => {
		const actionBtn = e.target.closest('[data-action]');
		if (actionBtn) {
			const fn = actionHandlers[actionBtn.dataset.action];
			if (fn) {
				fn();
				if (actionBtn.closest('.dropdown-content')) {
					document.activeElement?.blur?.();
				}
			}
			return;
		}

		const textColorBtn = e.target.closest('[data-text-color]');
		if (textColorBtn) {
			editor.chain().focus().setColor(textColorBtn.dataset.textColor).run();
			document.activeElement?.blur?.();
			return;
		}

		const bgColorBtn = e.target.closest('[data-bg-color]');
		if (bgColorBtn) {
			editor.chain().focus().setBackgroundColor(bgColorBtn.dataset.bgColor).run();
			document.activeElement?.blur?.();
		}
	});

	// Custom color inputs
	const customTextColor = document.getElementById('custom-text-color');
	customTextColor?.addEventListener('input', (e) => {
		editor.chain().focus().setColor(e.target.value).run();
	});

	const customBgColor = document.getElementById('custom-bg-color');
	customBgColor?.addEventListener('input', (e) => {
		editor.chain().focus().setBackgroundColor(e.target.value).run();
	});

	// Selects: Heading, Font Family, Font Size
	const headingSelect = document.getElementById('toolbar-heading');
	headingSelect?.addEventListener('change', (e) => {
		const val = e.target.value;
		if (val === 'paragraph') {
			editor.chain().focus().setParagraph().run();
		} else {
			editor.chain().focus().toggleHeading({ level: parseInt(val, 10) }).run();
		}
	});

	const fontFamilySelect = document.getElementById('toolbar-font-family');
	fontFamilySelect?.addEventListener('change', (e) => {
		const val = e.target.value;
		if (val) {
			editor.chain().focus().setFontFamily(val).run();
		} else {
			editor.chain().focus().unsetFontFamily().run();
		}
	});

	const fontSizeSelect = document.getElementById('toolbar-font-size');
	fontSizeSelect?.addEventListener('change', (e) => {
		const val = e.target.value;
		if (val) {
			editor.chain().focus().setFontSize(val).run();
		} else {
			editor.chain().focus().unsetFontSize().run();
		}
	});

	// ---- Floating Table Toolbar & Right-Click Context Menu ----
	const tableBar = document.getElementById('table-floating-toolbar');
	const tableMenu = document.getElementById('table-context-menu');
	const editorScrollWrapper = document.querySelector('.editor-container__editor-wrapper');

	const tableActions = {
		addRowBefore: () => editor.chain().focus().addRowBefore().run(),
		addRowAfter: () => editor.chain().focus().addRowAfter().run(),
		deleteRow: () => editor.chain().focus().deleteRow().run(),
		addColumnBefore: () => editor.chain().focus().addColumnBefore().run(),
		addColumnAfter: () => editor.chain().focus().addColumnAfter().run(),
		deleteColumn: () => editor.chain().focus().deleteColumn().run(),
		mergeCells: () => editor.chain().focus().mergeCells().run(),
		splitCell: () => editor.chain().focus().splitCell().run(),
		toggleHeaderRow: () => editor.chain().focus().toggleHeaderRow().run(),
		toggleHeaderColumn: () => editor.chain().focus().toggleHeaderColumn().run(),
		deleteTable: () => editor.chain().focus().deleteTable().run()
	};

	function hideTableContextMenu() {
		tableMenu?.classList.add('hidden');
	}

	function getActiveTableElement() {
		try {
			const { selection } = editor.state;
			const domAtPos = editor.view.domAtPos(selection.from);
			let node = domAtPos.node;
			if (node && node.nodeType === Node.TEXT_NODE) {
				node = node.parentElement;
			}
			return node?.closest?.('table') || null;
		} catch {
			return null;
		}
	}

	function positionFloatingTableBar() {
		if (!tableBar || tableBar.classList.contains('hidden')) return;
		const tableEl = getActiveTableElement();
		if (!tableEl) {
			tableBar.classList.add('hidden');
			return;
		}
		const tableRect = tableEl.getBoundingClientRect();
		const wrapperRect = editorScrollWrapper?.getBoundingClientRect() || { top: 80, left: 8, right: window.innerWidth - 8 };
		const barRect = tableBar.getBoundingClientRect();

		const minTop = wrapperRect.top + 6;
		const idealTop = tableRect.top - barRect.height - 8;
		const top = Math.max(minTop, Math.min(idealTop, window.innerHeight - barRect.height - 8));
		const left = Math.max(8, Math.min(tableRect.left, window.innerWidth - barRect.width - 8));

		tableBar.style.top = `${Math.round(top)}px`;
		tableBar.style.left = `${Math.round(left)}px`;
	}

	// Prevent buttons from stealing focus & collapsing multi-cell selection before click fires
	tableBar?.addEventListener('mousedown', (e) => e.preventDefault());
	tableMenu?.addEventListener('mousedown', (e) => e.preventDefault());

	tableBar?.addEventListener('click', (e) => {
		const btn = e.target.closest('[data-table-action]');
		if (!btn || btn.disabled) return;
		tableActions[btn.dataset.tableAction]?.();
		hideTableContextMenu();
	});

	tableMenu?.addEventListener('click', (e) => {
		const btn = e.target.closest('[data-table-action]');
		if (!btn || btn.disabled) return;
		tableActions[btn.dataset.tableAction]?.();
		hideTableContextMenu();
	});

	// Right-click inside any table cell opens the table context menu
	editor.view.dom.addEventListener('contextmenu', (e) => {
		const cell = e.target instanceof Element ? e.target.closest('td, th') : null;
		if (!cell || !tableMenu) {
			hideTableContextMenu();
			return;
		}
		e.preventDefault();
		syncTableActionAvailability();
		tableMenu.classList.remove('hidden');
		const menuRect = tableMenu.getBoundingClientRect();
		const left = Math.max(8, Math.min(e.clientX, window.innerWidth - menuRect.width - 8));
		const top = Math.max(8, Math.min(e.clientY, window.innerHeight - menuRect.height - 8));
		tableMenu.style.left = `${Math.round(left)}px`;
		tableMenu.style.top = `${Math.round(top)}px`;
	});

	document.addEventListener('mousedown', (e) => {
		if (tableMenu && !tableMenu.classList.contains('hidden') && !tableMenu.contains(e.target)) {
			hideTableContextMenu();
		}
	});
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape') hideTableContextMenu();
	});
	editorScrollWrapper?.addEventListener('scroll', () => {
		positionFloatingTableBar();
		positionFloatingImageBar();
		hideTableContextMenu();
	}, { passive: true });
	window.addEventListener('resize', () => {
		positionFloatingTableBar();
		positionFloatingImageBar();
	});

	function syncTableActionAvailability() {
		const canMerge = editor.can().mergeCells();
		const canSplit = editor.can().splitCell();
		document.querySelectorAll('[data-table-action="mergeCells"]').forEach(btn => {
			btn.disabled = !canMerge;
		});
		document.querySelectorAll('[data-table-action="splitCell"]').forEach(btn => {
			btn.disabled = !canSplit;
		});
	}

	// ---- Floating Image Toolbar ----
	const imageBar = document.getElementById('image-floating-toolbar');
	const contextImageEditUrl = document.getElementById('context-image-edit-url');
	const contextImageAlt = document.getElementById('context-image-alt');
	const contextImageAltApply = document.getElementById('context-image-alt-apply');
	const contextImageDelete = document.getElementById('context-image-delete');
	let activeImagePos = null;

	contextImageEditUrl?.addEventListener('click', () => {
		const pos = editor.isActive('image') ? editor.state.selection.from : activeImagePos;
		if (typeof pos === 'number') {
			openImageModal(pos);
		}
	});

	editor.view.dom.addEventListener('dblclick', (e) => {
		const imgEl = e.target instanceof Element ? e.target.closest('.tiptap-image-view img') : null;
		if (!imgEl) return;
		const pos = editor.isActive('image') ? editor.state.selection.from : activeImagePos;
		if (typeof pos === 'number') {
			e.preventDefault();
			openImageModal(pos);
		}
	});

	function getActiveImageElement() {
		try {
			const pos = editor.isActive('image') ? editor.state.selection.from : activeImagePos;
			if (typeof pos !== 'number') return null;
			const dom = editor.view.nodeDOM(pos);
			if (dom instanceof HTMLElement) {
				return dom.querySelector('.tiptap-image-view') || dom;
			}
			return null;
		} catch {
			return null;
		}
	}

	function positionFloatingImageBar() {
		if (!imageBar || imageBar.classList.contains('hidden')) return;
		const imgEl = getActiveImageElement();
		if (!imgEl) {
			imageBar.classList.add('hidden');
			return;
		}
		const imgRect = imgEl.getBoundingClientRect();
		const wrapperRect = editorScrollWrapper?.getBoundingClientRect() || { top: 80, left: 8, right: window.innerWidth - 8 };
		const barRect = imageBar.getBoundingClientRect();

		const minTop = wrapperRect.top + 6;
		const idealTop = imgRect.top - barRect.height - 8;
		const top = Math.max(minTop, Math.min(idealTop, window.innerHeight - barRect.height - 8));
		const centeredLeft = imgRect.left + (imgRect.width - barRect.width) / 2;
		const left = Math.max(8, Math.min(centeredLeft, window.innerWidth - barRect.width - 8));

		imageBar.style.top = `${Math.round(top)}px`;
		imageBar.style.left = `${Math.round(left)}px`;
	}

	// Prevent buttons from stealing focus from the selected image node, while letting Alt input receive focus
	imageBar?.addEventListener('mousedown', (e) => {
		if (e.target !== contextImageAlt) {
			e.preventDefault();
		}
	});

	imageBar?.addEventListener('click', (e) => {
		const widthBtn = e.target.closest('[data-image-width]');
		if (widthBtn) {
			const width = widthBtn.dataset.imageWidth || null;
			editor.chain().focus().updateAttributes('image', { width }).run();
			requestAnimationFrame(positionFloatingImageBar);
			return;
		}

		const alignBtn = e.target.closest('[data-image-align]');
		if (alignBtn) {
			const requested = alignBtn.dataset.imageAlign;
			const current = editor.getAttributes('image')?.align || null;
			const nextAlign = current === requested ? null : requested;
			editor.chain().focus().updateAttributes('image', { align: nextAlign }).run();
			requestAnimationFrame(positionFloatingImageBar);
		}
	});

	function applyImageAlt() {
		const alt = contextImageAlt.value.trim() || null;
		if (editor.isActive('image')) {
			editor.chain().focus().updateAttributes('image', { alt }).run();
			return;
		}
		if (typeof activeImagePos === 'number') {
			const targetNode = editor.state.doc.nodeAt(activeImagePos);
			if (targetNode && targetNode.type.name === 'image') {
				editor.view.dispatch(
					editor.state.tr.setNodeMarkup(activeImagePos, undefined, {
						...targetNode.attrs,
						alt
					})
				);
				editor.commands.focus();
			}
		}
	}

	contextImageAltApply?.addEventListener('click', applyImageAlt);
	contextImageAlt?.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			applyImageAlt();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			editor.commands.focus();
		}
	});
	contextImageDelete?.addEventListener('click', () => {
		activeImagePos = null;
		editor.chain().focus().deleteSelection().run();
	});

	// ---- Active state synchronization ----
	const textColorIndicator = document.getElementById('text-color-indicator');
	const bgColorIndicator = document.getElementById('bg-color-indicator');
	const grammalecteBtn = document.getElementById('toolbar-grammalecte-btn');

	function syncState() {
		const toggleActive = (action, isActive) => {
			const btn = toolbarHost.querySelector(`[data-action="${action}"]`);
			if (btn) btn.classList.toggle('btn-active', Boolean(isActive));
		};
		const toggleDisabled = (selector, isDisabled) => {
			const btn = document.querySelector(selector);
			if (btn) btn.disabled = Boolean(isDisabled);
		};

		toggleDisabled('[data-action="undo"]', !editor.can().undo());
		toggleDisabled('[data-action="redo"]', !editor.can().redo());

		toggleActive('bold', editor.isActive('bold'));
		toggleActive('italic', editor.isActive('italic'));
		toggleActive('underline', editor.isActive('underline'));
		toggleActive('strike', editor.isActive('strike'));
		toggleActive('subscript', editor.isActive('subscript'));
		toggleActive('superscript', editor.isActive('superscript'));
		toggleActive('code', editor.isActive('code'));
		toggleActive('link', editor.isActive('link'));
		toggleActive('bulletList', editor.isActive('bulletList'));
		toggleActive('orderedList', editor.isActive('orderedList'));
		toggleActive('taskList', editor.isActive('taskList'));
		toggleActive('blockquote', editor.isActive('blockquote'));
		toggleActive('codeBlock', editor.isActive('codeBlock'));
		toggleActive('alignLeft', editor.isActive({ textAlign: 'left' }));
		toggleActive('alignCenter', editor.isActive({ textAlign: 'center' }));
		toggleActive('alignRight', editor.isActive({ textAlign: 'right' }));
		toggleActive('alignJustify', editor.isActive({ textAlign: 'justify' }));

		// Heading select
		if (headingSelect) {
			let currentHeading = 'paragraph';
			for (let level = 1; level <= 6; level++) {
				if (editor.isActive('heading', { level })) {
					currentHeading = String(level);
					break;
				}
			}
			headingSelect.value = currentHeading;
		}

		// TextStyle attributes (color, backgroundColor, fontFamily, fontSize)
		const textStyle = editor.getAttributes('textStyle') || {};
		if (fontFamilySelect) fontFamilySelect.value = textStyle.fontFamily || '';
		if (fontSizeSelect) fontSizeSelect.value = textStyle.fontSize || '';
		if (textColorIndicator) {
			textColorIndicator.style.background = textStyle.color || 'currentColor';
		}
		if (bgColorIndicator) {
			bgColorIndicator.style.background = textStyle.backgroundColor || '#fef08a';
		}

		// Floating Table bar
		const inTable = editor.isActive('table');
		if (tableBar) {
			tableBar.classList.toggle('hidden', !inTable);
			if (inTable) {
				syncTableActionAvailability();
				requestAnimationFrame(positionFloatingTableBar);
			} else {
				hideTableContextMenu();
			}
		}

		// Floating Image bar
		const onImage = editor.isActive('image');
		const editingAlt = contextImageAlt && document.activeElement === contextImageAlt;
		if (imageBar) {
			const showImageBar = onImage || (editingAlt && activeImagePos !== null);
			imageBar.classList.toggle('hidden', !showImageBar);
			if (onImage) {
				activeImagePos = editor.state.selection.from;
				const attrs = editor.getAttributes('image') || {};
				if (contextImageAlt && !editingAlt) {
					contextImageAlt.value = attrs.alt || '';
				}
				const currentWidth = attrs.width || '';
				imageBar.querySelectorAll('[data-image-width]').forEach(btn => {
					btn.classList.toggle('btn-active', btn.dataset.imageWidth === currentWidth);
				});
				const currentAlign = attrs.align || '';
				imageBar.querySelectorAll('[data-image-align]').forEach(btn => {
					btn.classList.toggle('btn-active', btn.dataset.imageAlign === currentAlign);
				});
				requestAnimationFrame(positionFloatingImageBar);
			} else if (!editingAlt) {
				activeImagePos = null;
			}
		}
	}

	editor.on('selectionUpdate', syncState);
	editor.on('transaction', syncState);
	syncState();

	return {
		syncState,
		setGrammalecteVisible(visible) {
			if (grammalecteBtn) {
				grammalecteBtn.classList.toggle('hidden', !visible);
			}
		},
		setFullscreen,
		toggleFullscreen() {
			setFullscreen(!isFullscreen);
		}
	};
}
