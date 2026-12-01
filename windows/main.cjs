const { app, BrowserWindow, Menu, dialog, net } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('node:path');

const GAME_URL = 'https://threepurple.github.io/fortress-cave/';
const OFFLINE_GAME = () => path.join(process.resourcesPath, 'game', 'index.html');
let mainWindow = null;
let manualUpdateCheck = false;

function showMessage(title, message, type = 'info') {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  dialog.showMessageBox(mainWindow, { type, title, message, buttons: ['OK'], defaultId: 0 });
}

async function openGame() {
  const offlinePath = OFFLINE_GAME();
  try {
    const response = await net.fetch(GAME_URL, { signal: AbortSignal.timeout(9000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    await mainWindow.loadURL(GAME_URL);
  } catch (_) {
    await mainWindow.loadFile(offlinePath);
    mainWindow.webContents.once('did-finish-load', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      mainWindow.setTitle('Fortress Cave — modo offline');
    });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 560,
    show: false,
    backgroundColor: '#090c0e',
    title: 'Fortress Cave',
    icon: path.join(__dirname, 'assets', 'app.ico'),
    autoHideMenuBar: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(GAME_URL) || url.startsWith('file://')) return;
    event.preventDefault();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  openGame().catch(() => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.loadFile(OFFLINE_GAME());
  });
}

function checkForUpdates(manual = false) {
  if (!app.isPackaged) {
    if (manual) showMessage('Atualizações', 'A verificação automática fica disponível na versão instalada.');
    return;
  }
  manualUpdateCheck = manual;
  autoUpdater.checkForUpdates().catch((error) => {
    if (manualUpdateCheck) showMessage('Atualizações', `Não consegui verificar agora. Confere a internet e tenta de novo.\n\n${error.message}`, 'warning');
    manualUpdateCheck = false;
  });
}

function setupUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = true;

  autoUpdater.on('update-available', (info) => {
    showMessage('Atualização encontrada', `A versão ${info.version} está baixando em segundo plano. Quando terminar, vou te avisar.`);
  });
  autoUpdater.on('update-not-available', () => {
    if (manualUpdateCheck) showMessage('Atualizações', 'Tu já está com a versão mais recente.');
    manualUpdateCheck = false;
  });
  autoUpdater.on('error', (error) => {
    if (manualUpdateCheck) showMessage('Atualizações', `A verificação falhou. Tenta de novo quando a internet estiver estável.\n\n${error.message}`, 'warning');
    manualUpdateCheck = false;
  });
  autoUpdater.on('update-downloaded', async (info) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Atualização pronta',
      message: `A versão ${info.version} já foi baixada. Reiniciar agora para atualizar?`,
      buttons: ['Reiniciar e atualizar', 'Depois'],
      defaultId: 0,
      cancelId: 1
    });
    if (result.response === 0) autoUpdater.quitAndInstall();
  });
}

app.whenReady().then(() => {
  const template = [
    {
      label: 'Jogo',
      submenu: [
        { label: 'Abrir jogo', click: () => { if (!mainWindow) createWindow(); else mainWindow.focus(); } },
        { type: 'separator' },
        { label: 'Verificar atualizações…', click: () => checkForUpdates(true) },
        { type: 'separator' },
        { role: 'quit', label: 'Sair' }
      ]
    },
    { label: 'Exibir', submenu: [{ role: 'reload', label: 'Recarregar jogo' }, { role: 'togglefullscreen', label: 'Tela cheia' }] },
    { label: 'Ajuda', submenu: [{ label: 'Sobre o Fortress Cave', click: () => showMessage('Fortress Cave', `Three Purple\nVersão ${app.getVersion()}\n\nO jogo abre a versão online quando há internet e usa a cópia incluída no instalador se estiver offline. O aplicativo verifica atualizações automaticamente.`) }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  createWindow();
  setupUpdater();
  setTimeout(() => checkForUpdates(false), 12000);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
