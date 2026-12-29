/**
 * Navbar & Desktop Menu Bar Component
 *
 * Left:   Fichier (with Fichiers récents submenu) · Édition · Affichage · Quick Save · File name + dirty indicator
 * Right:  Margins · Pagination · PDF · Zoom · FR/AR Direction · Theme
 */

import { t, getDocLanguage } from '../i18n.js';

function escapeHtml(str) {
	return String(str)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function splitFilePath(fullPath) {
	const parts = String(fullPath).split(/[\\/]+/).filter(Boolean);
	const name = parts.pop() || fullPath;
	const parent = parts.slice(-2).join('/');
	return { name, parent };
}

/**
 * Creates the navbar HTML structure.
 * @returns {string}
 */
export function createNavbarHTML() {
	return `
  <!-- Desktop Menu Bar + View Controls -->
  <div class="navbar bg-base-200 border-b border-base-300 px-3 gap-2">
    <div class="navbar-start gap-1.5 min-w-0 flex-1">
      <!-- Top-level Menus -->
      <div class="menubar flex items-center gap-0.5" id="app-menubar">
        <!-- FICHIER -->
        <div class="menubar-item" data-menu="file">
          <button type="button" class="btn btn-ghost btn-sm menubar-trigger" data-menu-trigger="file">
            Fichier
            <svg class="h-3 w-3 opacity-60" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/></svg>
          </button>
          <div class="menubar-panel hidden bg-base-100 border border-base-300 shadow-xl rounded-box py-1.5 w-64" data-menu-panel="file">
            <button type="button" class="menu-row" data-menu-action="newFile">
              <span>Nouveau document</span><kbd class="menu-kbd">Ctrl+N</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="openFile">
              <span>Ouvrir…</span><kbd class="menu-kbd">Ctrl+O</kbd>
            </button>

            <!-- Recent Files Submenu -->
            <div class="menu-submenu-wrap" id="recent-files-submenu-wrap">
              <button type="button" class="menu-row" id="recent-files-trigger">
                <span>Fichiers récents</span>
                <span class="opacity-60 text-xs">▸</span>
              </button>
              <div class="menu-submenu hidden bg-base-100 border border-base-300 shadow-xl rounded-box py-1.5 w-80" id="recent-files-panel">
                <div id="recent-files-list"></div>
                <div class="menu-sep"></div>
                <button type="button" class="menu-row text-error" data-menu-action="clearRecentFiles" id="clear-recent-btn">
                  <span>Effacer l'historique</span>
                </button>
              </div>
            </div>

            <div class="menu-sep"></div>
            <button type="button" class="menu-row" data-menu-action="saveFile">
              <span>Enregistrer</span><kbd class="menu-kbd">Ctrl+S</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="saveFileAs">
              <span>Enregistrer sous…</span><kbd class="menu-kbd">Ctrl+Maj+S</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="exportPdf">
              <span>Exporter en PDF…</span><kbd class="menu-kbd">Ctrl+P</kbd>
            </button>

            <div class="menu-sep"></div>
            <button type="button" class="menu-row" data-menu-action="copyHtml">
              <span>Copier le HTML propre</span>
            </button>
            <button type="button" class="menu-row" data-menu-action="viewHtml">
              <span>Voir le code HTML…</span>
            </button>
            <button type="button" class="menu-row" data-menu-action="revealInFolder" id="menu-reveal-folder" disabled>
              <span>Afficher dans l'Explorateur</span>
            </button>
          </div>
        </div>

        <!-- ÉDITION -->
        <div class="menubar-item" data-menu="edit">
          <button type="button" class="btn btn-ghost btn-sm menubar-trigger" data-menu-trigger="edit">
            Édition
            <svg class="h-3 w-3 opacity-60" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/></svg>
          </button>
          <div class="menubar-panel hidden bg-base-100 border border-base-300 shadow-xl rounded-box py-1.5 w-64" data-menu-panel="edit">
            <button type="button" class="menu-row" data-menu-action="undo">
              <span>Annuler</span><kbd class="menu-kbd">Ctrl+Z</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="redo">
              <span>Rétablir</span><kbd class="menu-kbd">Ctrl+Y</kbd>
            </button>
            <div class="menu-sep"></div>
            <button type="button" class="menu-row" data-menu-action="find">
              <span>Rechercher…</span><kbd class="menu-kbd">Ctrl+F</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="replace">
              <span>Rechercher et remplacer…</span><kbd class="menu-kbd">Ctrl+H</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="selectAll">
              <span>Tout sélectionner</span><kbd class="menu-kbd">Ctrl+A</kbd>
            </button>
            <div class="menu-sep"></div>
            <button type="button" class="menu-row" data-menu-action="clearFormat">
              <span>Effacer le formatage</span>
            </button>
            <button type="button" class="menu-row" data-menu-action="checkGrammar" id="menu-check-grammar">
              <span>Vérifier la grammaire (Grammalecte)</span>
            </button>
          </div>
        </div>

        <!-- AFFICHAGE -->
        <div class="menubar-item" data-menu="view">
          <button type="button" class="btn btn-ghost btn-sm menubar-trigger" data-menu-trigger="view">
            Affichage
            <svg class="h-3 w-3 opacity-60" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/></svg>
          </button>
          <div class="menubar-panel hidden bg-base-100 border border-base-300 shadow-xl rounded-box py-1.5 w-64" data-menu-panel="view">
            <button type="button" class="menu-row" data-menu-action="togglePagination">
              <span>Vue paginée (A4)</span>
              <span id="menu-pagination-check" class="text-primary font-bold text-xs"></span>
            </button>
            <button type="button" class="menu-row" data-menu-action="toggleFullscreen">
              <span>Plein écran</span><kbd class="menu-kbd">F11</kbd>
            </button>
            <div class="menu-sep"></div>
            <button type="button" class="menu-row" data-menu-action="zoomIn">
              <span>Zoom avant</span><kbd class="menu-kbd">Ctrl++</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="zoomOut">
              <span>Zoom arrière</span><kbd class="menu-kbd">Ctrl+−</kbd>
            </button>
            <button type="button" class="menu-row" data-menu-action="zoomReset">
              <span>Réinitialiser le zoom (100%)</span><kbd class="menu-kbd">Ctrl+0</kbd>
            </button>
            <div class="menu-sep"></div>
            <button type="button" class="menu-row" data-menu-action="toggleDirection">
              <span>Basculer FR (LTR) / AR (RTL)</span>
            </button>
            <button type="button" class="menu-row" data-menu-action="toggleTheme">
              <span>Thème clair / sombre</span>
            </button>
            <div class="menu-sep"></div>
            <button type="button" class="menu-row" data-menu-action="docStats">
              <span>Statistiques du document…</span>
            </button>
          </div>
        </div>
      </div>

      <span class="toolbar-divider"></span>

      <!-- Quick Save button + Document name + Save status -->
      <button id="save-file" class="btn btn-ghost btn-sm btn-square" title="Enregistrer (Ctrl+S)">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
      </button>
      <span id="current-file-path" class="text-sm text-base-content/75 truncate max-w-64" title="${t('newDocument')}">${t('newDocument')}</span>
      <span id="save-status" class="save-status saved" title="${t('noChanges')}">
        <svg class="save-icon-saved" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
        <svg class="save-icon-dirty" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="6"></circle></svg>
      </span>
    </div>

    <!-- Right-side Quick Controls -->
    <div class="navbar-end gap-2 w-auto">
      <!-- Page margins -->
      <select id="page-margin-select" class="select select-sm w-24" title="${t('margins')}"></select>

      <!-- Pagination and Direct PDF Export -->
      <div class="join">
        <button id="toggle-pagination" class="btn btn-ghost btn-sm join-item" title="${t('paginationView')}">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><rect x="8" y="3" width="12" height="15" rx="1.5" stroke-width="2" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 21H6a2 2 0 01-2-2V8" /></svg>
        </button>
        <button id="export-pdf" class="btn btn-ghost btn-sm join-item" title="${t('exportPdf')} (Ctrl+P)">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          <span>${t('pdf')}</span>
        </button>
      </div>

      <!-- Zoom controls -->
      <div class="join">
        <button id="zoom-out" class="btn btn-ghost btn-sm join-item" title="${t('zoomOut')}">−</button>
        <span id="zoom-level" class="btn btn-ghost btn-sm join-item pointer-events-none min-w-14">100%</span>
        <button id="zoom-in" class="btn btn-ghost btn-sm join-item" title="${t('zoomIn')}">+</button>
        <button id="zoom-reset" class="btn btn-ghost btn-sm join-item" title="${t('resetZoom')}">⟲</button>
      </div>

      <!-- Document direction toggle (FR LTR / AR RTL) -->
      <button id="language-toggle" class="btn btn-outline btn-sm font-semibold" title="${t('docDirectionToggle')}">
        <span id="language-toggle-label"></span>
      </button>

      <!-- Theme toggle -->
      <label class="swap swap-rotate btn btn-ghost btn-circle btn-sm" title="Thème clair / sombre">
        <input type="checkbox" id="theme-toggle" />
        <svg class="swap-on h-5 w-5 fill-current" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5.64,17l-.71.71a1,1,0,0,0,0,1.41,1,1,0,0,0,1.41,0l.71-.71A1,1,0,0,0,5.64,17ZM5,12a1,1,0,0,0-1-1H3a1,1,0,0,0,0,2H4A1,1,0,0,0,5,12Zm7-7a1,1,0,0,0,1-1V3a1,1,0,0,0-2,0V4A1,1,0,0,0,12,5ZM5.64,7.05a1,1,0,0,0,.7.29,1,1,0,0,0,.71-.29,1,1,0,0,0,0-1.41l-.71-.71A1,1,0,0,0,4.93,6.34Zm12,.29a1,1,0,0,0,.7-.29l.71-.71a1,1,0,0,0-1.41-1.41L17,5.64a1,1,0,0,0,0,1.41A1,1,0,0,0,17.66,7.34ZM21,11H20a1,1,0,0,0,0,2h1a1,1,0,0,0,0-2Zm-9,8a1,1,0,0,0-1,1v1a1,1,0,0,0,2,0V20A1,1,0,0,0,12,19ZM18.36,17A1,1,0,0,0,17,18.36l.71.71a1,1,0,0,0,1.41,0,1,1,0,0,0,0-1.41ZM12,6.5A5.5,5.5,0,1,0,17.5,12,5.51,5.51,0,0,0,12,6.5Zm0,9A3.5,3.5,0,1,1,15.5,12,3.5,3.5,0,0,1,12,15.5Z"/></svg>
        <svg class="swap-off h-5 w-5 fill-current" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M21.64,13a1,1,0,0,0-1.05-.14,8.05,8.05,0,0,1-3.37.73A8.15,8.15,0,0,1,9.08,5.49a8.59,8.59,0,0,1,.25-2A1,1,0,0,0,8,2.36,10.14,10.14,0,1,0,22,14.05,1,1,0,0,0,21.64,13Z"/></svg>
      </label>
    </div>
  </div>`;
}

function injectMenuModals() {
	if (document.getElementById('modal-html-source')) return;
	const wrap = document.createElement('div');
	wrap.id = 'navbar-modals';
	wrap.innerHTML = `
	<!-- HTML Source Inspector Modal -->
	<dialog id="modal-html-source" class="modal">
		<div class="modal-box max-w-3xl">
			<h3 class="font-bold text-base mb-2">Code HTML propre (sortie enregistrée)</h3>
			<pre id="modal-html-code" class="bg-base-200 border border-base-300 rounded-lg p-3 text-xs font-mono overflow-auto max-h-96 whitespace-pre"></pre>
			<div class="modal-action mt-3">
				<button type="button" id="modal-html-copy" class="btn btn-primary btn-sm">Copier le HTML</button>
				<form method="dialog"><button class="btn btn-ghost btn-sm">Fermer</button></form>
			</div>
		</div>
		<form method="dialog" class="modal-backdrop"><button>Fermer</button></form>
	</dialog>

	<!-- Document Statistics Modal -->
	<dialog id="modal-doc-stats" class="modal">
		<div class="modal-box max-w-sm">
			<h3 class="font-bold text-base mb-3">Statistiques du document</h3>
			<div id="modal-doc-stats-body" class="grid grid-cols-2 gap-2 text-sm"></div>
			<div class="modal-action mt-4">
				<form method="dialog"><button class="btn btn-primary btn-sm">Fermer</button></form>
			</div>
		</div>
		<form method="dialog" class="modal-backdrop"><button>Fermer</button></form>
	</dialog>`;
	document.body.appendChild(wrap);
}

/**
 * Initializes navbar menus, recent files submenu, theme, and status indicators.
 */
export function initNavbar() {
	injectMenuModals();

	const themeToggle = document.getElementById('theme-toggle');
	const html = document.documentElement;

	const savedTheme = localStorage.getItem('theme') || 'light';
	html.setAttribute('data-theme', savedTheme);
	if (themeToggle) {
		themeToggle.checked = savedTheme === 'dark';
		themeToggle.addEventListener('change', () => {
			const newTheme = themeToggle.checked ? 'dark' : 'light';
			html.setAttribute('data-theme', newTheme);
			localStorage.setItem('theme', newTheme);
		});
	}

	// ---- Desktop Menu Bar state ----
	const menubar = document.getElementById('app-menubar');
	const recentWrap = document.getElementById('recent-files-submenu-wrap');
	const recentPanel = document.getElementById('recent-files-panel');
	const recentList = document.getElementById('recent-files-list');
	const clearRecentBtn = document.getElementById('clear-recent-btn');
	const revealFolderBtn = document.getElementById('menu-reveal-folder');
	const paginationCheck = document.getElementById('menu-pagination-check');
	const checkGrammarItem = document.getElementById('menu-check-grammar');

	let openMenuName = null;
	let actionHandler = null;
	let recentFileHandler = null;

	function closeMenus() {
		openMenuName = null;
		menubar?.querySelectorAll('[data-menu-panel]').forEach(p => p.classList.add('hidden'));
		menubar?.querySelectorAll('[data-menu-trigger]').forEach(b => b.classList.remove('btn-active'));
		recentPanel?.classList.add('hidden');
	}

	function openMenu(name) {
		closeMenus();
		openMenuName = name;
		menubar?.querySelector(`[data-menu-panel="${name}"]`)?.classList.remove('hidden');
		menubar?.querySelector(`[data-menu-trigger="${name}"]`)?.classList.add('btn-active');
	}

	menubar?.querySelectorAll('[data-menu-trigger]').forEach(btn => {
		const name = btn.dataset.menuTrigger;
		btn.addEventListener('click', (e) => {
			e.stopPropagation();
			if (openMenuName === name) {
				closeMenus();
			} else {
				openMenu(name);
			}
		});
		// Seamless desktop hover switching while a menu is already open
		btn.addEventListener('mouseenter', () => {
			if (openMenuName && openMenuName !== name) {
				openMenu(name);
			}
		});
	});

	// Recent files submenu hover/click behavior
	recentWrap?.addEventListener('mouseenter', () => {
		recentPanel?.classList.remove('hidden');
	});
	recentWrap?.addEventListener('mouseleave', () => {
		recentPanel?.classList.add('hidden');
	});
	document.getElementById('recent-files-trigger')?.addEventListener('click', (e) => {
		e.stopPropagation();
		recentPanel?.classList.toggle('hidden');
	});

	// Dispatch menu actions
	menubar?.addEventListener('click', (e) => {
		const recentBtn = e.target.closest('[data-recent-path]');
		if (recentBtn) {
			const filePath = recentBtn.dataset.recentPath;
			closeMenus();
			recentFileHandler?.(filePath);
			return;
		}

		const actionBtn = e.target.closest('[data-menu-action]');
		if (actionBtn && !actionBtn.disabled) {
			const action = actionBtn.dataset.menuAction;
			closeMenus();
			actionHandler?.(action);
		}
	});

	document.addEventListener('click', (e) => {
		if (openMenuName && menubar && !menubar.contains(e.target)) {
			closeMenus();
		}
	});
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && openMenuName) {
			closeMenus();
		}
	});

	function setRecentFiles(files = []) {
		if (!recentList) return;
		if (!files || files.length === 0) {
			recentList.innerHTML = `<div class="px-3 py-2 text-xs opacity-50 italic">Aucun fichier récent</div>`;
			if (clearRecentBtn) clearRecentBtn.disabled = true;
			return;
		}

		if (clearRecentBtn) clearRecentBtn.disabled = false;
		recentList.innerHTML = files
			.map((filePath) => {
				const { name, parent } = splitFilePath(filePath);
				return `
				<button type="button" class="menu-row menu-row-recent" data-recent-path="${escapeHtml(filePath)}" title="${escapeHtml(filePath)}">
					<span class="truncate font-medium">${escapeHtml(name)}</span>
					${parent ? `<span class="truncate text-[11px] opacity-55">${escapeHtml(parent)}</span>` : ''}
				</button>`;
			})
			.join('');
	}

	setRecentFiles([]);

	// ---- Status & indicators ----
	let currentFilePath = t('newDocument');
	const filePathElement = document.getElementById('current-file-path');
	const saveStatusElement = document.getElementById('save-status');
	const languageToggleBtn = document.getElementById('language-toggle');
	const languageToggleLabel = document.getElementById('language-toggle-label');

	function setDocLanguage(lang) {
		const isRtl = lang === 'ar';
		if (languageToggleLabel) {
			languageToggleLabel.textContent = isRtl ? 'AR · RTL' : 'FR · LTR';
		}
		if (languageToggleBtn) {
			languageToggleBtn.classList.toggle('btn-primary', isRtl);
			languageToggleBtn.classList.toggle('btn-outline', !isRtl);
		}
		if (checkGrammarItem) {
			checkGrammarItem.disabled = isRtl;
		}
	}

	setDocLanguage(getDocLanguage());

	return {
		onMenuAction(fn) {
			actionHandler = fn;
		},
		onOpenRecentFile(fn) {
			recentFileHandler = fn;
		},
		setRecentFiles,
		setFilePath(name, hasRealFile = false) {
			currentFilePath = name;
			if (filePathElement) {
				filePathElement.textContent = name;
				filePathElement.title = name;
			}
			if (revealFolderBtn) {
				revealFolderBtn.disabled = !hasRealFile;
			}
		},
		getFilePath() {
			return currentFilePath;
		},
		setSaveStatus(dirty) {
			if (!saveStatusElement) return;
			if (dirty) {
				saveStatusElement.classList.remove('saved');
				saveStatusElement.classList.add('dirty');
				saveStatusElement.title = t('unsavedChanges');
			} else {
				saveStatusElement.classList.remove('dirty');
				saveStatusElement.classList.add('saved');
				saveStatusElement.title = t('noChanges');
			}
		},
		setPaginationActive(active) {
			if (paginationCheck) {
				paginationCheck.textContent = active ? '✓' : '';
			}
		},
		setDocLanguage,
		toggleTheme() {
			if (themeToggle) {
				themeToggle.checked = !themeToggle.checked;
				themeToggle.dispatchEvent(new Event('change'));
			}
		},
		showHtmlSourceModal(formattedHtml, onCopy) {
			const modal = document.getElementById('modal-html-source');
			const codeEl = document.getElementById('modal-html-code');
			const copyBtn = document.getElementById('modal-html-copy');
			if (!modal || !codeEl) return;
			codeEl.textContent = formattedHtml || '<!-- Document vide -->';
			if (copyBtn) {
				copyBtn.onclick = () => onCopy?.(formattedHtml);
			}
			modal.showModal();
		},
		showDocStatsModal(stats) {
			const modal = document.getElementById('modal-doc-stats');
			const body = document.getElementById('modal-doc-stats-body');
			if (!modal || !body) return;
			const rows = [
				['Mots', stats.words],
				['Caractères', stats.chars],
				['Caractères (sans espaces)', stats.charsNoSpaces],
				['Paragraphes / titres', stats.blocks],
				['Tableaux', stats.tables],
				['Images', stats.images],
				['Pages A4 estimées', stats.pages]
			];
			body.innerHTML = rows
				.map(([label, val]) => `
					<div class="bg-base-200 rounded-lg px-3 py-2 flex flex-col">
						<span class="text-xs opacity-65">${label}</span>
						<span class="text-lg font-bold">${val}</span>
					</div>`)
				.join('');
			modal.showModal();
		}
	};
}
