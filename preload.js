const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
	openFile: () => ipcRenderer.send('open-file'),
	openFilePath: (filePath) => ipcRenderer.send('open-file-path', filePath),
	newFileReset: () => ipcRenderer.send('new-file-reset'),
	revealInFolder: (filePath) => ipcRenderer.send('reveal-in-folder', filePath),
	getRecentFiles: () => ipcRenderer.invoke('get-recent-files'),
	clearRecentFiles: () => ipcRenderer.invoke('clear-recent-files'),
	saveFile: (content) => ipcRenderer.send('save-file', content),
	saveFileAs: (content) => ipcRenderer.send('save-file-as', content),
	exportPdfDirect: (data) => ipcRenderer.invoke('export-pdf-direct', data),
	notifyPrintReady: () => ipcRenderer.send('print-ready'),
	closeWindow: () => ipcRenderer.send('close-window'),
	cancelClose: () => ipcRenderer.send('cancel-close'),

	onFileOpened: (callback) => {
		ipcRenderer.on('file-opened', (event, data) => callback(data));
	},
	onFileSaved: (callback) => {
		ipcRenderer.on('file-saved', (event, data) => callback(data));
	},
	onRecentFilesUpdated: (callback) => {
		ipcRenderer.on('recent-files-updated', (event, files) => callback(files));
	},
	onShortcutNewFile: (callback) => {
		ipcRenderer.on('shortcut-new-file', () => callback());
	},
	onCheckUnsaved: (callback) => {
		ipcRenderer.on('check-unsaved', () => callback());
	},
	onPrintContent: (callback) => {
		ipcRenderer.on('print-content', (event, data) => callback(data));
	},

	grammalecteStart: () => ipcRenderer.invoke('grammalecte-start'),
	grammalecteStop: () => ipcRenderer.invoke('grammalecte-stop'),
	grammalecteCheck: (text, options) => ipcRenderer.invoke('grammalecte-check', text, options),
	grammalecteSuggest: (word) => ipcRenderer.invoke('grammalecte-suggest', word),
	grammalecteGetOptions: () => ipcRenderer.invoke('grammalecte-get-options'),
	grammalecteSetOptions: (options) => ipcRenderer.invoke('grammalecte-set-options', options)
});