const { app, BrowserWindow, ipcMain, dialog, globalShortcut, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const { grammalecteWrapper } = require('./grammalecte-wrapper');

let mainWindow;
let currentFilePath = null;
const APP_ICON = path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 800,
    icon: APP_ICON,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      spellcheck: true
    },
    backgroundColor: '#ffffff',
    autoHideMenuBar: true
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile('index.html');
  }

  mainWindow.on('close', (e) => {
    mainWindow.webContents.send('check-unsaved');
    e.preventDefault();
  });
}

app.whenReady().then(async () => {
  // Load persisted state
  store.loadState();
  currentFilePath = store.get('lastFilePath');
  
  // Initialize Grammalecte wrapper automatically
  try {
    await grammalecteWrapper.load();
  } catch (err) {
    console.error('[Main] Failed to initialize Grammalecte:', err);
  }
  
  createWindow();
  
  // Set spell check languages (French and English)
  const { session } = require('electron');
  session.defaultSession.setSpellCheckerLanguages(['fr', 'en-US']);
  
  // Register global shortcuts (prevent Electron defaults)
  globalShortcut.register('CommandOrControl+N', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('shortcut-new-file');
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Clean up when app is quitting
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

function notifyRecentFilesUpdated() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('recent-files-updated', store.getRecentFiles());
  }
}

function openFileByPath(sender, filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    store.removeRecentFile(filePath);
    notifyRecentFilesUpdated();
    sender.send('file-opened', {
      success: false,
      error: `Fichier introuvable : ${filePath}`
    });
    return;
  }

  fs.readFile(filePath, 'utf8', (err, data) => {
    if (err) {
      sender.send('file-opened', { success: false, error: err.message });
      return;
    }
    currentFilePath = filePath;
    store.set('lastFilePath', filePath);
    store.addRecentFile(filePath);
    notifyRecentFilesUpdated();
    sender.send('file-opened', { success: true, content: data, filePath });
  });
}

// IPC handlers for file operations
ipcMain.on('open-file', (event) => {
  const defaultPath = store.getLastFileDir() || undefined;
  dialog.showOpenDialog(mainWindow, {
    defaultPath,
    properties: ['openFile'],
    filters: [
      { name: 'HTML Files', extensions: ['html', 'htm'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  }).then(result => {
    if (!result.canceled && result.filePaths.length > 0) {
      openFileByPath(event.sender, result.filePaths[0]);
    }
  });
});

ipcMain.on('open-file-path', (event, filePath) => {
  openFileByPath(event.sender, filePath);
});

ipcMain.handle('get-recent-files', () => store.getRecentFiles());

ipcMain.handle('clear-recent-files', () => {
  const updated = store.clearRecentFiles();
  notifyRecentFilesUpdated();
  return updated;
});

ipcMain.on('reveal-in-folder', (_event, filePath) => {
  const target = filePath || currentFilePath;
  if (target && fs.existsSync(target)) {
    shell.showItemInFolder(target);
  }
});

ipcMain.on('new-file-reset', () => {
  currentFilePath = null;
});

ipcMain.on('save-file', (event, content) => {
  if (currentFilePath) {
    fs.writeFile(currentFilePath, content, 'utf8', (err) => {
      if (err) {
        event.sender.send('file-saved', { success: false, error: err.message });
        return;
      }
      store.set('lastFilePath', currentFilePath);
      store.addRecentFile(currentFilePath);
      notifyRecentFilesUpdated();
      event.sender.send('file-saved', { success: true, filePath: currentFilePath });
    });
  } else {
    const defaultPath = store.getLastFileDir() || undefined;
    dialog.showSaveDialog(mainWindow, {
      defaultPath,
      filters: [
        { name: 'HTML Files', extensions: ['html', 'htm'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    }).then(result => {
      if (!result.canceled && result.filePath) {
        currentFilePath = result.filePath;
        fs.writeFile(result.filePath, content, 'utf8', (err) => {
          if (err) {
            event.sender.send('file-saved', { success: false, error: err.message });
            return;
          }
          store.set('lastFilePath', result.filePath);
          store.addRecentFile(result.filePath);
          notifyRecentFilesUpdated();
          event.sender.send('file-saved', { success: true, filePath: result.filePath });
        });
      }
    });
  }
});

ipcMain.on('save-file-as', (event, content) => {
  const defaultPath = store.getLastFileDir() || undefined;
  dialog.showSaveDialog(mainWindow, {
    defaultPath,
    filters: [
      { name: 'HTML Files', extensions: ['html', 'htm'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  }).then(result => {
    if (!result.canceled && result.filePath) {
      currentFilePath = result.filePath;
      fs.writeFile(result.filePath, content, 'utf8', (err) => {
        if (err) {
          event.sender.send('file-saved', { success: false, error: err.message });
          return;
        }
        store.set('lastFilePath', result.filePath);
        store.addRecentFile(result.filePath);
        notifyRecentFilesUpdated();
        event.sender.send('file-saved', { success: true, filePath: result.filePath });
      });
    }
  });
});

// Close window after confirming unsaved changes
ipcMain.on('close-window', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.removeListener('close', () => {});
    mainWindow.destroy();
  }
});

// Cancel close (user declined)
ipcMain.on('cancel-close', () => {
  // Window stays open, close was already prevented
});

// Direct PDF export (hidden offscreen BrowserWindow, no preview popup)
ipcMain.handle('export-pdf-direct', async (event, data) => {
  const defaultDir = store.getLastFileDir() || undefined;
  const baseName = currentFilePath
    ? `${path.basename(currentFilePath, path.extname(currentFilePath))}.pdf`
    : 'document.pdf';
  const defaultPath = defaultDir ? path.join(defaultDir, baseName) : baseName;

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Enregistrer en PDF',
    defaultPath,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });

  if (canceled || !filePath) {
    return { success: false, canceled: true };
  }

  let printWindow = null;
  try {
    printWindow = new BrowserWindow({
      show: false,
      width: 794,
      height: 1123,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      }
    });

    const readyPromise = new Promise((resolve) => {
      const timeout = setTimeout(resolve, 6000);
      const onReady = (evt) => {
        if (printWindow && !printWindow.isDestroyed() && evt.sender === printWindow.webContents) {
          clearTimeout(timeout);
          ipcMain.removeListener('print-ready', onReady);
          resolve();
        }
      };
      ipcMain.on('print-ready', onReady);
    });

    await printWindow.loadFile('print.html');

    printWindow.webContents.send('print-content', {
      content: data.content,
      styles: data.styles,
      margins: data.margins,
      dir: data.dir,
      lang: data.lang
    });

    await readyPromise;

    const pdfData = await printWindow.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true
    });

    fs.writeFileSync(filePath, pdfData);
    return { success: true, filePath };
  } catch (err) {
    console.error('[Main] Direct PDF export error:', err);
    return { success: false, error: err.message };
  } finally {
    if (printWindow && !printWindow.isDestroyed()) {
      printWindow.destroy();
    }
  }
});

// ============================================
// Grammalecte Grammar Checker IPC Handlers
// ============================================

ipcMain.handle('grammalecte-start', async (event) => {
  try {
    await grammalecteWrapper.load();
    return { success: true };
  } catch (err) {
    console.error('[Main] Failed to initialize Grammalecte:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('grammalecte-stop', async (event) => {
  try {
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('grammalecte-check', async (event, text, options) => {
  try {
    const result = await grammalecteWrapper.checkGrammar(text, options);
    return result;
  } catch (err) {
    console.error('[Main] Grammalecte check failed:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('grammalecte-suggest', async (event, word) => {
  try {
    const result = await grammalecteWrapper.getSuggestions(word);
    return result;
  } catch (err) {
    console.error('[Grammalecte] Suggestion failed:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('grammalecte-get-options', async (event) => {
  try {
    const result = await grammalecteWrapper.getOptions();
    return result;
  } catch (err) {
    console.error('[Grammalecte] Get options failed:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('grammalecte-set-options', async (event, options) => {
  try {
    const result = await grammalecteWrapper.setOptions(options);
    return result;
  } catch (err) {
    console.error('[Grammalecte] Set options failed:', err);
    return { success: false, error: err.message };
  }
});