const { app, BrowserWindow, Menu, dialog, net, shell, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const extract = require('extract-zip');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { Readable, Transform } = require('node:stream');

// Keep the previous Windows userData folder so existing Fortress Cave saves remain in place.
app.setName('Fortress Cave');

const REPO = 'https://api.github.com/repos/threepurple/fortress-cave';
const GAME_HOME = path.join(app.getPath('userData'), 'game');
const VERSION_FILE = path.join(GAME_HOME, '.game-version');
let libraryWindow = null;
let gameWindow = null;
let manualUpdateCheck = false;
let busy = false;

function setStatus(message, percent = -1) {
  if (!libraryWindow || libraryWindow.isDestroyed()) return;
  libraryWindow.setProgressBar(percent < 0 ? -1 : Math.max(0, Math.min(1, percent / 100)));
  if (libraryWindow.webContents.isLoading()) libraryWindow.webContents.once('did-finish-load', () => setStatus(message, percent));
  else libraryWindow.webContents.send('launcher:status', message, percent);
}

function imageData(name) {
  try {
    const p = path.join(__dirname, 'assets', name);
    const ext = path.extname(p).toLowerCase();
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
    return `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
  } catch (_) { return ''; }
}

function libraryHtml() {
  const fortressArt = imageData('fortress-cover.png');
  const battleArt = imageData('battle-draw-cover.jpg');
  const logoArt = imageData('threepurple-logo.png');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Three Purple · Biblioteca</title><style>
*{box-sizing:border-box}body{margin:0;background:#101316;color:#e9e8e1;font:14px/1.45 system-ui,Segoe UI,sans-serif}.app{min-height:100vh;display:grid;grid-template-columns:205px 1fr}.side{background:#171a1e;border-right:1px solid #ffffff0c;padding:22px 13px}.brand{display:flex;align-items:center;gap:10px;margin:0 8px 34px;color:#f2d081;font:800 15px monospace;letter-spacing:.09em}.logo{width:33px;height:33px;object-fit:cover;border-radius:7px;border:1px solid #f2d08166}.nav{display:grid;gap:5px}.nav button{color:#adb3b1;background:none;border:0;text-align:left;border-radius:5px;padding:11px 12px;font:600 13px system-ui;cursor:pointer}.nav button.active,.nav button:hover{background:#292f34;color:#fff}.side small{display:block;margin:26px 10px;color:#737d80;font-size:11px}.main{padding:27px 4vw 38px;max-width:1440px;width:100%;margin:auto}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:26px}.top h1{margin:0;font:700 25px system-ui}.profile{color:#bac0bd;font-size:12px}.profile b{display:inline-grid;place-items:center;width:25px;height:25px;border-radius:50%;background:#426b59;color:white;margin-right:7px}.hero{height:240px;border-radius:10px;overflow:hidden;position:relative;background:linear-gradient(90deg,#0d1013 0%,#141719aa 45%,#12141422),url('${fortressArt}') 68% 38%/cover;border:1px solid #ffffff17;display:flex;align-items:flex-end;padding:25px 28px;margin-bottom:30px}.hero h2{font:800 30px monospace;margin:4px 0}.eyebrow{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#d8b96c}.hero p{margin:0;color:#ccd1c9}.hero button,.play{background:#d7a754;color:#191613;border:0;border-radius:5px;padding:10px 16px;font:800 12px monospace;cursor:pointer}.hero button:hover,.play:hover{filter:brightness(1.15)}.hero .play{margin-top:15px}.section-head{display:flex;align-items:baseline;justify-content:space-between;margin:0 0 13px}.section-head h2{margin:0;font-size:17px}.section-head span{color:#868e90;font-size:11px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}.game{overflow:hidden;border-radius:8px;background:#1a1e22;border:1px solid #ffffff12;transition:transform .16s,border-color .16s;cursor:pointer}.game:hover{transform:translateY(-3px);border-color:#dab8669c}.cover{height:154px;background-size:cover;background-position:center;position:relative}.cover:after{content:'';position:absolute;inset:40% 0 0;background:linear-gradient(transparent,#171a1e)}.cover.fortress{background-image:linear-gradient(90deg,#10171955,transparent),url('${fortressArt}')}.cover.battle{background-image:linear-gradient(90deg,#13171a33,transparent),url('${battleArt}')}.gamebody{padding:13px 14px 15px}.gamebody h3{font-size:15px;margin:0 0 4px}.gamebody p{color:#9ba4a2;font-size:12px;margin:0 0 13px;min-height:34px}.row{display:flex;justify-content:space-between;align-items:center}.tag{font:10px monospace;color:#a8d8bc;border:1px solid #5ba57a66;border-radius:4px;padding:4px 7px}.tag.soon{color:#ffcf80;border-color:#daae6466}.tile-btn{border:0;background:none;color:#e7c36f;font-size:20px;cursor:pointer}.status{height:30px;margin-top:19px;color:#a3b2ac;font-size:12px}.progress{height:3px;background:#29312e;border-radius:3px;overflow:hidden}.progress>i{display:block;height:100%;background:#74dca0;width:0;transition:width .18s}.detail{display:none;max-width:900px}.detail .back{background:#262d31;color:#e4e6df;border:1px solid #ffffff1c;padding:8px 12px;border-radius:5px;cursor:pointer}.detail .poster{margin-top:18px;border-radius:9px;height:290px;background:linear-gradient(90deg,#121518 0%,#111518aa 48%,#11151822),url('${battleArt}') center 45%/cover;border:1px solid #ffffff18}.detail h2{font:800 30px monospace;margin:20px 0 4px;color:#f0d080}.detail .soonword{color:#ffd18a;font:800 12px monospace;letter-spacing:.18em}.detail p{max-width:700px;color:#b7c0bd;line-height:1.7}.detail .facts{display:flex;gap:8px;flex-wrap:wrap;margin-top:17px}.fact{background:#21272a;border:1px solid #ffffff12;padding:7px 10px;border-radius:4px;color:#d7d8cf;font-size:11px}@media(max-width:720px){.app{grid-template-columns:65px 1fr}.side{padding:15px 7px}.brand{font-size:0;margin:0 7px 26px}.brand .logo{width:40px;height:40px}.nav button{font-size:0;text-align:center;padding:12px 4px}.nav button:before{font-size:16px}.nav button[data-page="library"]:before{content:'▦'}.nav button[data-page="news"]:before{content:'◷'}.side small{display:none}.hero{height:190px;padding:18px}.main{padding:18px 4vw}.hero h2{font-size:22px}.hero p{font-size:12px}.detail .poster{height:205px}}
</style></head><body><div class="app"><aside class="side"><div class="brand"><img class="logo" src="${logoArt}"><span>THREE PURPLE</span></div><nav class="nav"><button class="active" data-page="library">Biblioteca</button><button data-page="news">Atualizações</button></nav><small>SEUS JOGOS</small></aside><main class="main"><div class="top"><h1>Biblioteca</h1><div class="profile"><b>TP</b>Three Purple</div></div><section id="library"><div class="hero"><div><div class="eyebrow">DESTAQUE · CAMPANHA SOLO</div><h2>FORTRESS CAVE</h2><p>Sobrevive, fortalece o posto e segue o sinal.</p><button class="play" id="playFortress">▶ &nbsp; JOGAR</button></div></div><div class="section-head"><h2>Todos os jogos</h2><span>2 jogos na biblioteca</span></div><div class="grid"><article class="game" id="fortressTile" role="button" tabindex="0"><div class="cover fortress"></div><div class="gamebody"><h3>Fortress Cave</h3><p>FPS retrô · exploração · campanha solo</p><div class="row"><span class="tag">DISPONÍVEL</span><button class="tile-btn" aria-label="Jogar Fortress Cave">▶</button></div></div></article><article class="game" id="battleTile" role="button" tabindex="0"><div class="cover battle"></div><div class="gamebody"><h3>Battle draw: ww2</h3><p>Fuga pelos telhados de Berlim em um mundo cartoon.</p><div class="row"><span class="tag soon">EM BREVE · COMING SOON</span><button class="tile-btn" aria-label="Ver Battle draw: ww2">›</button></div></div></article></div><div class="status" id="status">Escolhe um jogo da biblioteca.</div><div class="progress"><i id="progress"></i></div></section><section class="detail" id="battleDetail"><button class="back" id="backLibrary">← Voltar à biblioteca</button><div class="poster"></div><div class="eyebrow">THREE PURPLE · NOVO PROJETO</div><h2>Battle draw: ww2</h2><div class="soonword">EM BREVE · COMING SOON</div><p>Uma aventura 2D lateral na Berlim da Segunda Guerra, num mundo cartoon. Escapa da casa, corta pelo beco e foge pelos telhados enquanto os guardas descobrem a perseguição. Pula de prédio em prédio e abre caminho com socos, dash e uppercut.</p><p>O jogo está em desenvolvimento. Os sprites finais vão ser desenhados por Misael e integrados depois.</p><div class="facts"><span class="fact">2D lateral</span><span class="fact">Run · Dash · Punch · Uppercut</span><span class="fact">Arte em desenvolvimento</span></div></section><section class="detail" id="news"><button class="back" id="backNews">← Biblioteca</button><div class="eyebrow" style="margin-top:25px">THREE PURPLE</div><h2>Atualizações</h2><p>O Fortress Cave e o launcher têm atualizações separadas. Ao abrir o Fortress Cave, o launcher procura um pacote novo do jogo e baixa só os arquivos que mudaram. Ele também verifica a própria versão e avisa quando pode reiniciar.</p><p>Battle draw: ww2 aparece na biblioteca como “Em breve / Coming soon”.</p><div class="facts"><button class="play" id="checkGame">VERIFICAR / ABRIR FORTRESS CAVE</button><button class="back" id="checkLauncher">VERIFICAR ATUALIZAÇÃO DA BIBLIOTECA</button></div></section></main></div><script>
const status=document.querySelector('#status'),bar=document.querySelector('#progress');function setStatus(m,p=-1){status.textContent=m;if(p<0)bar.style.width='0%';else bar.style.width=Math.max(0,Math.min(100,p))+'%'}
window.launcher.onStatus((m,p)=>setStatus(m,p));function show(view){document.querySelector('#library').style.display=view==='library'?'block':'none';document.querySelector('#battleDetail').style.display=view==='battle'?'block':'none';document.querySelector('#news').style.display=view==='news'?'block':'none';document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===view))}function battle(){show('battle')}function play(){setStatus('Conferindo atualização do Fortress Cave…');window.launcher.launchFortress()}document.querySelector('#battleTile').addEventListener('click',battle);document.querySelector('#battleTile').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();battle()}});document.querySelector('#fortressTile').addEventListener('click',play);document.querySelector('#fortressTile').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();play()}});document.querySelector('#playFortress').addEventListener('click',play);document.querySelector('#backLibrary').addEventListener('click',()=>show('library'));document.querySelector('#backNews').addEventListener('click',()=>show('library'));document.querySelector('#checkGame').addEventListener('click',()=>{setStatus('Conferindo atualização do Fortress Cave…');window.launcher.checkGame()});document.querySelector('#checkLauncher').addEventListener('click',()=>window.launcher.checkLauncher());document.querySelectorAll('.nav button').forEach(b=>b.addEventListener('click',()=>show(b.dataset.page==='news'?'news':'library')));
</script></body></html>`;
}

async function makeLibraryWindow() {
  libraryWindow = new BrowserWindow({ width: 1160, height: 780, minWidth: 760, minHeight: 560, show: false,
    title: 'Three Purple · Biblioteca', backgroundColor: '#101316', autoHideMenuBar: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  libraryWindow.once('ready-to-show', () => libraryWindow && libraryWindow.show());
  libraryWindow.on('closed', () => { libraryWindow = null; });
  const page = path.join(app.getPath('userData'), 'library.html');
  await fsp.writeFile(page, libraryHtml(), 'utf8');
  await libraryWindow.loadFile(page);
  return libraryWindow;
}

function compareVersions(a, b) {
  const aa=String(a).split('.').map(Number),bb=String(b).split('.').map(Number);
  for(let i=0;i<Math.max(aa.length,bb.length);i++){const d=(aa[i]||0)-(bb[i]||0);if(d)return d;}return 0;
}
async function readInstalledVersion(){try{return(await fsp.readFile(VERSION_FILE,'utf8')).trim()}catch(_){return''}}
async function fetchLatestGamePackage(){
  const response=await net.fetch(`${REPO}/releases?per_page=50`,{headers:{Accept:'application/vnd.github+json','User-Agent':'Three-Purple-Launcher'},signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error(`GitHub respondeu HTTP ${response.status}`);
  const releases=await response.json(),candidates=[];
  for(const r of releases){const m=/^windows-v(\d+\.\d+\.\d+)-test$/.exec(r.tag_name||'');if(!m||r.draft)continue;const a=(r.assets||[]).find(x=>x.name===`Fortress-Cave-Game-${m[1]}.zip`&&x.state==='uploaded');if(a)candidates.push({version:m[1],url:a.browser_download_url,size:a.size})}
  candidates.sort((a,b)=>compareVersions(b.version,a.version));if(!candidates.length)throw new Error('Não encontrei um pacote de jogo Windows publicado.');return candidates[0];
}
async function downloadGamePackage(info){
  const dataDir=app.getPath('userData'),tempDir=path.join(dataDir,'updates'),zipPath=path.join(tempDir,`Fortress-Cave-Game-${info.version}.zip`),stage=path.join(dataDir,'game-staging'),previous=path.join(dataDir,'game-previous');
  await fsp.mkdir(tempDir,{recursive:true});await fsp.rm(zipPath,{force:true});await fsp.rm(stage,{recursive:true,force:true});await fsp.mkdir(stage,{recursive:true});setStatus(`Baixando Fortress Cave ${info.version}…`,0);
  const response=await net.fetch(info.url,{headers:{'User-Agent':'Three-Purple-Launcher'},signal:AbortSignal.timeout(180000)});if(!response.ok||!response.body)throw new Error(`Não consegui baixar o jogo (HTTP ${response.status}).`);
  const total=Number(response.headers.get('content-length'))||info.size||0;let received=0;
  const progress=new Transform({transform(chunk,_enc,cb){received+=chunk.length;if(total){const p=Math.min(100,Math.floor(received*100/total));setStatus(`Baixando Fortress Cave ${info.version}… ${p}%`,p)}cb(null,chunk)}});
  try{await pipeline(Readable.fromWeb(response.body),progress,fs.createWriteStream(zipPath));if(total&&received!==total)throw new Error('O download do jogo ficou incompleto.');setStatus('Preparando os arquivos do jogo…',100);await extract(zipPath,{dir:stage});await fsp.access(path.join(stage,'index.html'));await fsp.access(path.join(stage,'assets'));await fsp.writeFile(path.join(stage,'.game-version'),info.version,'utf8');await fsp.rm(previous,{recursive:true,force:true});try{await fsp.rename(GAME_HOME,previous)}catch(_){}try{await fsp.rename(stage,GAME_HOME)}catch(e){try{await fsp.rename(previous,GAME_HOME)}catch(_){}throw e}await fsp.rm(previous,{recursive:true,force:true});await fsp.rm(zipPath,{force:true})}
  catch(e){await fsp.rm(stage,{recursive:true,force:true});await fsp.rm(zipPath,{force:true});throw e}
}
async function ensureGameIsCurrent(){
  if(busy){setStatus('Já estou conferindo o jogo…');return false}busy=true;const installed=await readInstalledVersion();
  try{setStatus('Procurando uma versão nova do jogo…');const latest=await fetchLatestGamePackage();if(!installed||compareVersions(latest.version,installed)>0){await downloadGamePackage(latest);setStatus(`Fortress Cave ${latest.version} pronto. Abrindo…`,100)}else setStatus(`Fortress Cave ${installed} já está atualizado. Abrindo…`,100);busy=false;return true}
  catch(e){busy=false;const usable=installed&&await fsp.access(path.join(GAME_HOME,'index.html')).then(()=>true).catch(()=>false);if(usable){setStatus(`Sem conexão com o atualizador. Abrindo a versão local ${installed}.`);return true}
    const parent=libraryWindow&&!libraryWindow.isDestroyed()?libraryWindow:undefined;const result=await dialog.showMessageBox(parent,{type:'warning',title:'Primeiro download do jogo',message:'O launcher precisa baixar os arquivos do Fortress Cave. Conecta à internet e tenta novamente.',detail:e.message,buttons:['Tentar de novo','Abrir versão web','Fechar'],defaultId:0,cancelId:2});if(result.response===0)return ensureGameIsCurrent();if(result.response===1){await shell.openExternal('https://threepurple.github.io/fortress-cave/');return false}return false
  }
}
async function openGameWindow(){if(gameWindow&&!gameWindow.isDestroyed()){gameWindow.focus();return true}const ok=await ensureGameIsCurrent();if(!ok)return false;gameWindow=new BrowserWindow({width:1280,height:800,minWidth:900,minHeight:560,show:false,backgroundColor:'#090c0e',title:'Fortress Cave',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});gameWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));gameWindow.webContents.on('will-navigate',(event,url)=>{if(url.startsWith('file://'))return;event.preventDefault()});gameWindow.once('ready-to-show',()=>gameWindow.show());gameWindow.on('closed',()=>{gameWindow=null});await gameWindow.loadFile(path.join(GAME_HOME,'index.html'));return true}
function showMessage(title,message,type='info'){const parent=gameWindow&&!gameWindow.isDestroyed()?gameWindow:libraryWindow;if(parent&&!parent.isDestroyed())dialog.showMessageBox(parent,{type,title,message,buttons:['OK'],defaultId:0})}
function checkLauncherUpdates(manual=false){if(!app.isPackaged){if(manual)showMessage('Launcher','A atualização automática do launcher fica ativa na versão instalada.');return}manualUpdateCheck=manual;autoUpdater.checkForUpdates().catch(e=>{if(manualUpdateCheck)showMessage('Atualizações do launcher',`Não consegui verificar agora.\n\n${e.message}`,'warning');manualUpdateCheck=false})}
function setupUpdater(){autoUpdater.autoDownload=true;autoUpdater.autoInstallOnAppQuit=true;autoUpdater.allowPrerelease=true;autoUpdater.on('update-available',i=>showMessage('Atualização encontrada',`A versão ${i.version} da biblioteca Three Purple está baixando em segundo plano.`));autoUpdater.on('update-not-available',()=>{if(manualUpdateCheck)showMessage('Launcher','A biblioteca já está na versão mais recente.');manualUpdateCheck=false});autoUpdater.on('error',e=>{if(manualUpdateCheck)showMessage('Atualização do launcher',`Não consegui verificar agora.\n\n${e.message}`,'warning');manualUpdateCheck=false});autoUpdater.on('update-downloaded',async i=>{const parent=gameWindow&&!gameWindow.isDestroyed()?gameWindow:libraryWindow;if(!parent||parent.isDestroyed())return;const r=await dialog.showMessageBox(parent,{type:'info',title:'Atualização pronta',message:`A biblioteca Three Purple ${i.version} já baixou. Reiniciar para atualizar?`,buttons:['Reiniciar','Depois'],defaultId:0,cancelId:1});if(r.response===0)autoUpdater.quitAndInstall()})}

app.whenReady().then(()=>{
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'Biblioteca',submenu:[{label:'Abrir biblioteca',click:()=>{if(libraryWindow)libraryWindow.focus();else makeLibraryWindow()}},{label:'Jogar Fortress Cave',click:()=>openGameWindow()},{type:'separator'},{label:'Verificar atualização do jogo',click:async()=>{if(gameWindow&&!gameWindow.isDestroyed()){gameWindow.close();gameWindow=null}await openGameWindow()}},{label:'Verificar atualização da biblioteca',click:()=>checkLauncherUpdates(true)},{type:'separator'},{role:'quit',label:'Sair'}]},
    {label:'Exibir',submenu:[{role:'reload',label:'Recarregar tela'},{role:'togglefullscreen',label:'Tela cheia'}]},
    {label:'Ajuda',submenu:[{label:'Sobre a Three Purple',click:()=>showMessage('Three Purple · Biblioteca',`Launcher ${app.getVersion()}\nFortress Cave: disponível\nBattle draw: ww2: em breve / coming soon`) }]}
  ]));
  ipcMain.handle('launcher:launch-fortress',async()=>openGameWindow());ipcMain.handle('launcher:check-game',async()=>{if(gameWindow&&!gameWindow.isDestroyed()){gameWindow.close();gameWindow=null}return openGameWindow()});ipcMain.handle('launcher:check-launcher',async()=>checkLauncherUpdates(true));
  makeLibraryWindow();setupUpdater();setTimeout(()=>checkLauncherUpdates(false),15000);
  app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)makeLibraryWindow()});
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
