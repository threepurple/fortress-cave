const { app, BrowserWindow, Menu, dialog, net, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const extract = require('extract-zip');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { Readable } = require('node:stream');

const REPO = 'https://api.github.com/repos/threepurple/fortress-cave';
const GAME_HOME = path.join(app.getPath('userData'), 'game');
const VERSION_FILE = path.join(GAME_HOME, '.game-version');
let launcherWindow = null;
let gameWindow = null;
let manualUpdateCheck = false;
let busy = false;

function setStatus(message, percent = -1) {
  if (launcherWindow && !launcherWindow.isDestroyed()) {
    launcherWindow.setProgressBar(percent < 0 ? -1 : Math.max(0, Math.min(1, percent / 100)));
    if (launcherWindow.webContents.isLoading()) {
      launcherWindow.webContents.once('did-finish-load', () => setStatus(message, percent));
    } else {
      launcherWindow.webContents.send('launcher:status', message, percent);
    }
  }
}

function makeLauncherWindow() {
  launcherWindow = new BrowserWindow({
    width: 590,
    height: 330,
    resizable: false,
    show: false,
    title: 'Fortress Cave Launcher',
    backgroundColor: '#090c0e',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });
  const page = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fortress Cave Launcher</title><style>*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -20%,#283b37,#0b1011 65%);color:#e9e5cf;font:15px system-ui,Segoe UI,sans-serif;display:grid;place-items:center;height:100vh}.box{width:84%;text-align:center}h1{font:26px monospace;letter-spacing:.04em;color:#f0cf76;margin:0 0 12px}p{min-height:42px;color:#ccd3c8;line-height:1.5}progress{width:100%;height:12px;accent-color:#68dfa3}small{display:block;margin-top:17px;color:#8b9991}</style><main class="box"><h1>FORTRESS CAVE</h1><p id="status">Preparando o launcher…</p><progress id="bar" max="100" value="0"></progress><small>O launcher atualiza o jogo separadamente.</small></main><script>window.launcher.onStatus((m,p)=>{document.querySelector('#status').textContent=m;const b=document.querySelector('#bar');if(p<0){b.removeAttribute('value')}else b.value=p})</script></html>`;
  launcherWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page)}`);
  launcherWindow.once('ready-to-show', () => launcherWindow.show());
  launcherWindow.on('closed', () => { launcherWindow = null; });
  return launcherWindow;
}

function compareVersions(a, b) {
  const aa = String(a).split('.').map(Number);
  const bb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
    const d = (aa[i] || 0) - (bb[i] || 0);
    if (d) return d;
  }
  return 0;
}

async function readInstalledVersion() {
  try { return (await fsp.readFile(VERSION_FILE, 'utf8')).trim(); }
  catch (_) { return ''; }
}

async function fetchLatestGamePackage() {
  const response = await net.fetch(`${REPO}/releases?per_page=30`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Fortress-Cave-Launcher' },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`GitHub respondeu HTTP ${response.status}`);
  const releases = await response.json();
  const candidates = [];
  for (const release of releases) {
    const match = /^windows-v(\d+\.\d+\.\d+)-test$/.exec(release.tag_name || '');
    if (!match || release.draft) continue;
    const asset = (release.assets || []).find(a => a.name === `Fortress-Cave-Game-${match[1]}.zip`);
    if (asset && asset.state === 'uploaded') candidates.push({ version: match[1], url: asset.browser_download_url, size: asset.size });
  }
  candidates.sort((a, b) => compareVersions(b.version, a.version));
  if (!candidates.length) throw new Error('Ainda não encontrei um pacote do jogo publicado.');
  return candidates[0];
}

async function downloadGamePackage(info) {
  const userData = app.getPath('userData');
  const tempDir = path.join(userData, 'updates');
  const zipPath = path.join(tempDir, `Fortress-Cave-Game-${info.version}.zip`);
  const stage = path.join(userData, 'game-staging');
  const previous = path.join(userData, 'game-previous');
  await fsp.mkdir(tempDir, { recursive: true });
  await fsp.rm(zipPath, { force: true });
  await fsp.rm(stage, { recursive: true, force: true });
  await fsp.mkdir(stage, { recursive: true });

  setStatus(`Baixando os arquivos do jogo (${info.version})…`, 0);
  const response = await net.fetch(info.url, { headers: { 'User-Agent': 'Fortress-Cave-Launcher' }, signal: AbortSignal.timeout(120000) });
  if (!response.ok || !response.body) throw new Error(`Não consegui baixar o jogo (HTTP ${response.status}).`);
  const total = Number(response.headers.get('content-length')) || info.size || 0;
  let received = 0;
  const progress = new (require('node:stream').Transform)({
    transform(chunk, _encoding, callback) {
      received += chunk.length;
      if (total) setStatus(`Baixando os arquivos do jogo (${info.version})… ${Math.min(100, Math.floor(received * 100 / total))}%`, Math.min(100, Math.floor(received * 100 / total)));
      callback(null, chunk);
    }
  });
  try {
    await pipeline(Readable.fromWeb(response.body), progress, fs.createWriteStream(zipPath));
    if (total && received !== total) throw new Error('O download ficou incompleto.');
    setStatus('Instalando os arquivos do jogo…', 100);
    await extract(zipPath, { dir: stage });
    await fsp.access(path.join(stage, 'index.html'));
    await fsp.access(path.join(stage, 'assets'));
    await fsp.writeFile(path.join(stage, '.game-version'), info.version, 'utf8');
    await fsp.rm(previous, { recursive: true, force: true });
    try { await fsp.rename(GAME_HOME, previous); } catch (_) { /* first install */ }
    try {
      await fsp.rename(stage, GAME_HOME);
    } catch (error) {
      try { await fsp.rename(previous, GAME_HOME); } catch (_) { /* no prior install */ }
      throw error;
    }
    await fsp.rm(previous, { recursive: true, force: true });
    await fsp.rm(zipPath, { force: true });
  } catch (error) {
    await fsp.rm(stage, { recursive: true, force: true });
    await fsp.rm(zipPath, { force: true });
    throw error;
  }
}

async function ensureGameIsCurrent() {
  if (busy) return false;
  busy = true;
  const priorVersion = await readInstalledVersion();
  try {
    setStatus('Procurando atualizações do jogo…');
    const latest = await fetchLatestGamePackage();
    if (!priorVersion || compareVersions(latest.version, priorVersion) > 0) {
      await downloadGamePackage(latest);
      setStatus(`Jogo atualizado para ${latest.version}. Abrindo…`, 100);
    } else {
      setStatus(`Fortress Cave ${priorVersion} está atualizado. Abrindo…`, 100);
    }
    busy = false;
    return true;
  } catch (error) {
    busy = false;
    if (priorVersion && await fsp.access(path.join(GAME_HOME, 'index.html')).then(() => true).catch(() => false)) {
      setStatus('Sem conexão com o atualizador. Abrindo a versão já instalada…');
      return true;
    }
    const result = await dialog.showMessageBox(launcherWindow, {
      type: 'warning',
      title: 'Não consegui baixar o jogo',
      message: 'O launcher foi instalado, mas ainda precisa baixar os arquivos do Fortress Cave. Conecta à internet e tenta novamente.',
      detail: error.message,
      buttons: ['Tentar de novo', 'Abrir versão web', 'Sair'],
      defaultId: 0,
      cancelId: 2
    });
    if (result.response === 0) return ensureGameIsCurrent();
    if (result.response === 1) { await shell.openExternal('https://threepurple.github.io/fortress-cave/'); app.quit(); }
    else app.quit();
    return false;
  }
}

async function openGameWindow() {
  const ok = await ensureGameIsCurrent();
  if (!ok || !launcherWindow) return;
  const gamePath = path.join(GAME_HOME, 'index.html');
  gameWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 560,
    show: false,
    backgroundColor: '#090c0e',
    title: 'Fortress Cave',
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  gameWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  gameWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://')) return;
    event.preventDefault();
  });
  gameWindow.once('ready-to-show', () => {
    gameWindow.show();
    if (launcherWindow && !launcherWindow.isDestroyed()) launcherWindow.close();
  });
  gameWindow.on('closed', () => { gameWindow = null; });
  gameWindow.loadFile(gamePath);
}

function showMessage(title, message, type = 'info') {
  if (!gameWindow || gameWindow.isDestroyed()) return;
  dialog.showMessageBox(gameWindow, { type, title, message, buttons: ['OK'], defaultId: 0 });
}

function checkLauncherUpdates(manual = false) {
  if (!app.isPackaged) {
    if (manual) showMessage('Launcher', 'As atualizações do launcher ficam ativas na versão instalada.');
    return;
  }
  manualUpdateCheck = manual;
  autoUpdater.checkForUpdates().catch((error) => {
    if (manualUpdateCheck) showMessage('Atualizações do launcher', `Não consegui verificar agora.\n\n${error.message}`, 'warning');
    manualUpdateCheck = false;
  });
}

function setupUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = true;
  autoUpdater.on('update-available', (info) => showMessage('Launcher: atualização encontrada', `A versão ${info.version} do launcher está baixando em segundo plano. O jogo é atualizado separadamente.`));
  autoUpdater.on('update-not-available', () => {
    if (manualUpdateCheck) showMessage('Launcher', 'O launcher já está na versão mais recente.');
    manualUpdateCheck = false;
  });
  autoUpdater.on('error', (error) => {
    if (manualUpdateCheck) showMessage('Atualizações do launcher', `A verificação falhou.\n\n${error.message}`, 'warning');
    manualUpdateCheck = false;
  });
  autoUpdater.on('update-downloaded', async (info) => {
    if (!gameWindow || gameWindow.isDestroyed()) return;
    const result = await dialog.showMessageBox(gameWindow, {
      type: 'info',
      title: 'Launcher atualizado',
      message: `A versão ${info.version} do launcher foi baixada. Reiniciar para atualizar o launcher?`,
      detail: 'Isso não altera os saves locais. O pacote do jogo continua sendo atualizado separadamente.',
      buttons: ['Reiniciar agora', 'Depois'],
      defaultId: 0,
      cancelId: 1
    });
    if (result.response === 0) autoUpdater.quitAndInstall();
  });
}

app.whenReady().then(() => {
  const template = [
    { label: 'Launcher', submenu: [
      { label: 'Verificar atualização do jogo', click: async () => {
        makeLauncherWindow();
        if (gameWindow && !gameWindow.isDestroyed()) { gameWindow.close(); gameWindow = null; }
        await openGameWindow();
      } },
      { label: 'Verificar atualizações do launcher', click: () => checkLauncherUpdates(true) },
      { type: 'separator' }, { role: 'quit', label: 'Sair' }
    ] },
    { label: 'Exibir', submenu: [{ role: 'reload', label: 'Recarregar jogo' }, { role: 'togglefullscreen', label: 'Tela cheia' }] },
    { label: 'Ajuda', submenu: [{ label: 'Sobre o Fortress Cave Launcher', click: () => showMessage('Fortress Cave Launcher', `Three Purple\nLauncher ${app.getVersion()}\n\nO launcher verifica e instala as atualizações do jogo separadamente. Os arquivos e saves do jogo ficam na pasta de dados local deste usuário.`) }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  makeLauncherWindow();
  setupUpdater();
  openGameWindow().catch(async (error) => {
    if (launcherWindow && !launcherWindow.isDestroyed()) {
      await dialog.showMessageBox(launcherWindow, { type: 'error', title: 'Erro ao abrir o jogo', message: error.message, buttons: ['OK'] });
    }
  });
  setTimeout(() => checkLauncherUpdates(false), 15000);
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) { makeLauncherWindow(); openGameWindow(); }
  });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
