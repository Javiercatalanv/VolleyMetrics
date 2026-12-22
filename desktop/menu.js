// The menu bar, in the app's language: the Mac's at the top of the screen, or
// Windows' File/Edit/View/Help in the window. Commands that move around the app
// are sent to the page (see src/hooks/use-desktop.ts); the rest are system roles.

const { Menu } = require('electron');

const LABELS = {
  es: {
    about: 'Acerca de VolleyMetrics',
    settings: 'Ajustes…',
    services: 'Servicios',
    hide: 'Ocultar VolleyMetrics',
    hideOthers: 'Ocultar otros',
    showAll: 'Mostrar todo',
    quit: 'Salir de VolleyMetrics',
    file: 'Archivo',
    newMatch: 'Nuevo partido en vivo',
    addMatch: 'Registrar partido',
    newPlayer: 'Nuevo jugador',
    close: 'Cerrar ventana',
    edit: 'Edición',
    undo: 'Deshacer',
    redo: 'Rehacer',
    cut: 'Cortar',
    copy: 'Copiar',
    paste: 'Pegar',
    selectAll: 'Seleccionar todo',
    view: 'Ver',
    home: 'Inicio',
    matches: 'Partidos',
    team: 'Equipo',
    stats: 'Estadísticas',
    videos: 'Videos',
    search: 'Buscar…',
    back: 'Atrás',
    reload: 'Recargar',
    devTools: 'Herramientas de desarrollo',
    actualSize: 'Tamaño real',
    zoomIn: 'Ampliar',
    zoomOut: 'Reducir',
    fullScreen: 'Pantalla completa',
    window: 'Ventana',
    minimize: 'Minimizar',
    zoom: 'Zoom',
    front: 'Traer todo al frente',
    exit: 'Salir',
    help: 'Ayuda',
  },
  en: {
    about: 'About VolleyMetrics',
    settings: 'Settings…',
    services: 'Services',
    hide: 'Hide VolleyMetrics',
    hideOthers: 'Hide Others',
    showAll: 'Show All',
    quit: 'Quit VolleyMetrics',
    file: 'File',
    newMatch: 'New Live Match',
    addMatch: 'Enter Match',
    newPlayer: 'New Player',
    close: 'Close Window',
    edit: 'Edit',
    undo: 'Undo',
    redo: 'Redo',
    cut: 'Cut',
    copy: 'Copy',
    paste: 'Paste',
    selectAll: 'Select All',
    view: 'View',
    home: 'Home',
    matches: 'Matches',
    team: 'Team',
    stats: 'Statistics',
    videos: 'Videos',
    search: 'Search…',
    back: 'Back',
    reload: 'Reload',
    devTools: 'Developer Tools',
    actualSize: 'Actual Size',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    fullScreen: 'Enter Full Screen',
    window: 'Window',
    minimize: 'Minimize',
    zoom: 'Zoom',
    front: 'Bring All to Front',
    exit: 'Exit',
    help: 'Help',
  },
};

/**
 * @param {{
 *   language: 'es' | 'en',
 *   send: (command: string) => void,
 *   about: () => void,
 *   dev: boolean,
 *   platform: NodeJS.Platform,
 * }} options
 */
function buildMenu({ language, send, about, dev, platform }) {
  const l = LABELS[language] ?? LABELS.es;
  const mac = platform === 'darwin';
  const go = (label, path, accelerator) => ({
    label,
    accelerator,
    click: () => send(`navigate:${path}`),
  });

  const appMenu = {
    label: 'VolleyMetrics',
    submenu: [
      { role: 'about', label: l.about },
      { type: 'separator' },
      go(l.settings, '/settings', 'CmdOrCtrl+,'),
      { type: 'separator' },
      { role: 'services', label: l.services },
      { type: 'separator' },
      { role: 'hide', label: l.hide },
      { role: 'hideOthers', label: l.hideOthers },
      { role: 'unhide', label: l.showAll },
      { type: 'separator' },
      { role: 'quit', label: l.quit },
    ],
  };

  const newItems = [
    go(l.newMatch, '/match/live-setup', 'CmdOrCtrl+N'),
    go(l.addMatch, '/match/edit', 'CmdOrCtrl+Shift+N'),
    go(l.newPlayer, '/player/edit', 'CmdOrCtrl+Alt+N'),
    { type: 'separator' },
  ];

  return Menu.buildFromTemplate([
    ...(mac ? [appMenu] : []),
    {
      label: l.file,
      submenu: mac
        ? [...newItems, { role: 'close', label: l.close }]
        : // Windows keeps Settings and Exit under File, where people look for them.
          [
            ...newItems,
            go(l.settings, '/settings', 'Ctrl+,'),
            { type: 'separator' },
            { role: 'quit', label: l.exit },
          ],
    },
    {
      label: l.edit,
      submenu: [
        { role: 'undo', label: l.undo },
        { role: 'redo', label: l.redo },
        { type: 'separator' },
        { role: 'cut', label: l.cut },
        { role: 'copy', label: l.copy },
        { role: 'paste', label: l.paste },
        { role: 'selectAll', label: l.selectAll },
      ],
    },
    {
      label: l.view,
      submenu: [
        // In the sidebar's order, top to bottom.
        go(l.home, '/', 'CmdOrCtrl+1'),
        go(l.matches, '/matches', 'CmdOrCtrl+2'),
        go(l.team, '/team', 'CmdOrCtrl+3'),
        go(l.stats, '/stats', 'CmdOrCtrl+4'),
        go(l.videos, '/videos', 'CmdOrCtrl+5'),
        { type: 'separator' },
        { label: l.search, accelerator: 'CmdOrCtrl+K', click: () => send('search') },
        // Each platform's own "back": ⌘[ on the Mac, Alt+← on Windows.
        { label: l.back, accelerator: mac ? 'Cmd+[' : 'Alt+Left', click: () => send('back') },
        { type: 'separator' },
        ...(dev
          ? [
              { role: 'reload', label: l.reload },
              { role: 'toggleDevTools', label: l.devTools },
              { type: 'separator' },
            ]
          : []),
        { role: 'resetZoom', label: l.actualSize },
        { role: 'zoomIn', label: l.zoomIn },
        { role: 'zoomOut', label: l.zoomOut },
        { type: 'separator' },
        { role: 'togglefullscreen', label: l.fullScreen },
      ],
    },
    mac
      ? {
          label: l.window,
          role: 'windowMenu',
          submenu: [
            { role: 'minimize', label: l.minimize },
            { role: 'zoom', label: l.zoom },
            { type: 'separator' },
            { role: 'front', label: l.front },
          ],
        }
      : { label: l.help, submenu: [{ label: l.about, click: about }] },
  ]);
}

module.exports = { buildMenu };
