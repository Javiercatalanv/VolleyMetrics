// VolleyMetrics for macOS and Windows: the app's web build (`npx expo export -p web`)
// in a native window, with the computer doing what the phone's share sheet, file
// picker, alerts and PDF printer do there. The bridge the app sees is in preload.js.

const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  nativeTheme,
  net,
  protocol,
  screen,
  session,
  shell,
} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { buildMenu } = require('./menu');

const WINDOWS = process.platform === 'win32';

const SCHEME = 'app';
const ORIGIN = `${SCHEME}://volleymetrics`;

// The exported web app: next to the code in development, in Resources once packaged.
const WEB_ROOT = app.isPackaged
  ? path.join(process.resourcesPath, 'web')
  : path.join(__dirname, '..', 'dist');

// A standard, secure scheme gives the app a stable origin, so localStorage (where
// the roster lives) persists between launches exactly as AsyncStorage does on a phone.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

// The only things the app reaches outside itself: YouTube thumbnails, and
// YouTube's oEmbed for a video's title.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self' https://www.youtube.com",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

/** Serves the web build; any path that isn't a file is a route, so it gets index.html. */
function serveWebApp() {
  protocol.handle(SCHEME, async (request) => {
    const { pathname } = new URL(request.url);
    const file = path.normalize(path.join(WEB_ROOT, decodeURIComponent(pathname)));
    const inside = file.startsWith(WEB_ROOT + path.sep);
    const target = inside && fs.existsSync(file) && fs.statSync(file).isFile()
      ? file
      : path.join(WEB_ROOT, 'index.html');
    const response = await net.fetch(pathToFileURL(target).toString());
    // Audio and video ask for byte ranges, and won't play from a plain 200.
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
    if (range && response.ok) {
      const body = Buffer.from(await response.arrayBuffer());
      const start = range[1] ? Number(range[1]) : Math.max(0, body.length - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
      if (start > end) return new Response(null, { status: 416 });
      return new Response(body.subarray(start, end + 1), {
        status: 206,
        headers: {
          'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream',
          'Content-Range': `bytes ${start}-${end}/${body.length}`,
          'Content-Length': String(end - start + 1),
          'Accept-Ranges': 'bytes',
        },
      });
    }
    if (!target.endsWith('.html')) return response;
    const headers = new Headers(response.headers);
    headers.set('Content-Security-Policy', CSP);
    return new Response(response.body, { status: response.status, headers });
  });
}

// ── Window ────────────────────────────────────────────────────────────────────

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadWindowState() {
  try {
    const state = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    // A window last seen on a display that is gone reopens centred instead of off screen.
    const { workArea } = screen.getDisplayMatching(state);
    const visible =
      state.x < workArea.x + workArea.width &&
      state.x + state.width > workArea.x &&
      state.y < workArea.y + workArea.height &&
      state.y + state.height > workArea.y;
    return visible ? state : { width: state.width, height: state.height };
  } catch {
    return {};
  }
}

let mainWindow = null;

function createWindow() {
  const saved = loadWindowState();
  const win = new BrowserWindow({
    width: saved.width ?? 1360,
    height: saved.height ?? 860,
    x: saved.x,
    y: saved.y,
    // A phone's width is the narrowest the layout is designed for; below 760 the
    // app switches from the sidebar to the phone's dock.
    minWidth: 380,
    minHeight: 560,
    title: 'VolleyMetrics',
    // The opening animation starts on black, as the phone's splash does.
    backgroundColor: '#000000',
    show: false,
    // Windows: the menu bar stays out of the way until Alt is pressed, as in
    // today's Windows apps; its shortcuts work either way. The sidebar is the navigation.
    autoHideMenuBar: WINDOWS,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  if (saved.maximized) win.maximize();

  win.once('ready-to-show', () => win.show());

  // Windows' own scrollbars are wide grey bars; thin ones match the Mac's and the design.
  if (WINDOWS) {
    win.webContents.on('dom-ready', () =>
      win.webContents.insertCSS(`
        ::-webkit-scrollbar { width: 12px; height: 12px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb {
          background: rgba(128, 128, 128, 0.45);
          border: 3px solid transparent;
          border-radius: 6px;
          background-clip: content-box;
        }
        ::-webkit-scrollbar-thumb:hover { background-color: rgba(128, 128, 128, 0.7); }
      `),
    );
  }

  const saveState = () => {
    if (win.isDestroyed() || win.isFullScreen() || win.isMinimized()) return;
    const state = { ...win.getNormalBounds(), maximized: win.isMaximized() };
    try {
      fs.writeFileSync(stateFile(), JSON.stringify(state));
    } catch {
      // Remembering the window is a nicety; never let it get in the way.
    }
  };
  win.on('resized', saveState);
  win.on('moved', saveState);
  win.on('close', saveState);
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  // YouTube and any other outside link opens in the default browser, never in here.
  const openOutside = (url) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
  };
  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(ORIGIN)) {
      event.preventDefault();
      openOutside(url);
    }
  });

  win.loadURL(`${ORIGIN}/`);
  mainWindow = win;
  return win;
}

const windowFor = (event) => BrowserWindow.fromWebContents(event.sender) ?? mainWindow;

// ── What the phone's native modules do, done the Mac's way ───────────────────

/** Alert.alert → a native alert sheet on the window. */
ipcMain.handle('dialog:message', async (event, options) => {
  const { response } = await dialog.showMessageBox(windowFor(event), {
    type: options.destructive ? 'warning' : 'question',
    message: String(options.title ?? ''),
    detail: options.message ? String(options.message) : undefined,
    buttons: options.buttons.map(String),
    cancelId: options.cancelId,
    defaultId: options.defaultId,
    noLink: true,
  });
  return response;
});

const FILTERS = {
  json: { name: 'VolleyMetrics', extensions: ['json'] },
  png: { name: 'PNG', extensions: ['png'] },
  pdf: { name: 'PDF', extensions: ['pdf'] },
};

/** The share sheet → the Save panel, starting in Documents. */
ipcMain.handle('file:save', async (event, { fileName, data, base64, extension }) => {
  const filter = FILTERS[extension];
  if (!filter || typeof data !== 'string') throw new Error('Unsupported file');
  const { canceled, filePath } = await dialog.showSaveDialog(windowFor(event), {
    defaultPath: path.join(app.getPath('documents'), path.basename(String(fileName))),
    filters: [filter],
  });
  if (canceled || !filePath) return 'cancelled';
  await fs.promises.writeFile(filePath, base64 ? Buffer.from(data, 'base64') : data);
  return 'saved';
});

/** The document picker → the Open panel. Backups are text, and never this big. */
const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
ipcMain.handle('file:open', async (event) => {
  const { canceled, filePaths } = await dialog.showOpenDialog(windowFor(event), {
    properties: ['openFile'],
    // Chat apps relabel JSON, so anything can be picked; the app checks the content.
    filters: [FILTERS.json, { name: '*', extensions: ['*'] }],
  });
  if (canceled || !filePaths[0]) return null;
  const { size } = await fs.promises.stat(filePaths[0]);
  if (size > MAX_IMPORT_BYTES) throw new Error('File too large');
  return fs.promises.readFile(filePaths[0], 'utf8');
});

/** expo-print → Chromium's own PDF printer, in a hidden window with scripts off. */
ipcMain.handle('pdf:print', async (_event, html) => {
  const printer = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, javascript: false, contextIsolation: true },
  });
  try {
    await printer.loadURL(`data:text/html;charset=utf-8;base64,${Buffer.from(String(html)).toString('base64')}`);
    // The report sets its own A4 page and margins in CSS.
    const pdf = await printer.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
    });
    return pdf.toString('base64');
  } finally {
    printer.destroy();
  }
});

/** react-native-view-shot → the window's own pixels, at the screen's sharpness. */
ipcMain.handle('window:capture', async (event, rect) => {
  const area = {
    x: Math.floor(rect.x),
    y: Math.floor(rect.y),
    width: Math.ceil(rect.width),
    height: Math.ceil(rect.height),
  };
  const image = await event.sender.capturePage(area);
  return image.toDataURL();
});

// ── Menu bar ──────────────────────────────────────────────────────────────────

let menuLanguage = app.getPreferredSystemLanguages()[0]?.startsWith('en') ? 'en' : 'es';

const sendCommand = (command) => {
  const win = BrowserWindow.getFocusedWindow() ?? mainWindow;
  if (win) win.webContents.send('menu:command', command);
  else createWindow();
};

const ABOUT = { name: 'VolleyMetrics', copyright: '© Javier Catalán' };

/** Windows has no standard About panel, so Help → About is a plain dialog. */
const showAbout = () =>
  dialog.showMessageBox(BrowserWindow.getFocusedWindow() ?? mainWindow, {
    type: 'info',
    title: ABOUT.name,
    message: `${ABOUT.name} ${app.getVersion()}`,
    detail: ABOUT.copyright,
    noLink: true,
  });

const applyMenu = () =>
  Menu.setApplicationMenu(
    buildMenu({
      language: menuLanguage,
      send: sendCommand,
      about: showAbout,
      dev: !app.isPackaged,
      platform: process.platform,
    }),
  );

ipcMain.on('menu:language', (_event, language) => {
  const next = language === 'en' ? 'en' : 'es';
  if (next === menuLanguage) return;
  menuLanguage = next;
  applyMenu();
});

// ── Lifecycle ─────────────────────────────────────────────────────────────────

// One copy at a time: two windows writing the same roster would overwrite each other.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return createWindow();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.setAboutPanelOptions({
    applicationName: ABOUT.name,
    applicationVersion: app.getVersion(),
    copyright: ABOUT.copyright,
  });
  // Groups the windows under the app's own taskbar icon, and names it, on Windows.
  if (WINDOWS) app.setAppUserModelId('com.volleymetrics.app');

  app.whenReady().then(() => {
    nativeTheme.themeSource = 'system';
    // The app needs nothing beyond keeping the screen awake during live scoring:
    // never the microphone or camera, so the page can't even ask about them.
    const allowed = new Set(['screen-wake-lock', 'fullscreen']);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, done) =>
      done(allowed.has(permission)),
    );
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));
    serveWebApp();
    applyMenu();
    createWindow();

    // The Mac way: closing the window leaves the app in the Dock; clicking it reopens.
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
