import { ENGINES, normalizeUrl, appName, matchApp, target, formatTime, amPm, copyKeys, SYNC_KEYS, migrate, nightNow, nextSwitch, moveItem, putInto, tidyGroups, GROUP_COLORS, setGroupColor, bookmarkFolders, folderStartingWith, tabGroupsToGroups } from './lib.js';
import { load, save, getPhoto, putPhoto, deletePhoto, dataUrlToBlob } from './store.js';
import { cutout } from './cutout.js';

const $ = (s) => document.querySelector(s);

// Built-in scenes, each with a day and a night look: sky, three land colours (far → near)
// and clock colour. Day also sets the sun (colour, glow, haze) and where it sits.
const SCENES = {
  hills: { label: 'Hills',
    day: { sky: 'linear-gradient(#5b6fb0 0%, #a98bb8 42%, #f0b48c 76%, #ffd9a6 100%)', hills: ['#a07ca8', '#6e5084', '#3b2a55'], ink: '#fff',
      sun: ['#fff3d6', 'rgba(255,210,150,.6)', 'rgba(255,190,130,.28)'], sunX: '74%' },
    night: { sky: 'linear-gradient(#04050f 0%, #171339 55%, #34275a 100%)', hills: ['#2c2346', '#1d1733', '#100c1e'], ink: '#ece8ff' } },
  meadow: { label: 'Meadow',
    day: { sky: 'linear-gradient(#3d8bd6 0%, #86c2ee 55%, #d8eff0 100%)', hills: ['#86b86f', '#55904c', '#2f5e36'], ink: '#13304a', light: true,
      sun: ['#fffbe8', 'rgba(255,250,215,.7)', 'rgba(255,255,230,.3)'], sunX: '28%' },
    night: { sky: 'linear-gradient(#030b1a 0%, #0e2340 60%, #1d3b52 100%)', hills: ['#1e3b33', '#142b25', '#0a1814'], ink: '#e6f0ff' } },
  mist: { label: 'Mist',
    day: { sky: 'linear-gradient(#c8d0d5 0%, #e7e9e4 68%, #f4f1ea 100%)', hills: ['#b3bcbd', '#8a9697', '#56625f'], ink: '#2a3134', light: true,
      sun: ['#fffdf4', 'rgba(255,255,245,.55)', 'rgba(255,255,240,.25)'], sunX: '68%' },
    night: { sky: 'linear-gradient(#161c24 0%, #27313b 60%, #3a4550 100%)', hills: ['#36414a', '#28323a', '#192026'], ink: '#dfe6ea' } },
  desert: { label: 'Desert',
    day: { sky: 'linear-gradient(#5c9bd6 0%, #b5d4ea 55%, #f5e2c2 100%)', hills: ['#e9bd80', '#d39a5a', '#a8693a'], ink: '#3a2414', light: true,
      sun: ['#ffffff', 'rgba(255,250,230,.75)', 'rgba(255,240,200,.35)'], sunX: '72%' },
    night: { sky: 'linear-gradient(#070a22 0%, #1a1d4a 60%, #3a2f5c 100%)', hills: ['#4a3552', '#33253d', '#1e1626'], ink: '#f1e9ff' } },
  ocean: { label: 'Ocean', waves: true,
    day: { sky: 'linear-gradient(#2f7fd1 0%, #8cc4ef 60%, #e6f3fb 100%)', hills: ['#4aa3d8', '#2a7cb8', '#155a8a'], ink: '#0f2f4a', light: true,
      sun: ['#fffbea', 'rgba(255,250,220,.7)', 'rgba(255,255,235,.3)'], sunX: '30%' },
    night: { sky: 'linear-gradient(#02060f 0%, #0b1a33 60%, #16304f 100%)', hills: ['#14365a', '#0d2742', '#06172b'], ink: '#e3eeff' } },
};
const LEGACY = { sunset: 'hills', dawn: 'hills', night: 'hills', forest: 'meadow', fog: 'mist' }; // older saved names
const hillPaths = [...document.querySelectorAll('.hill path')]; // far, mid, near
const HILLS = hillPaths.map((p) => p.getAttribute('d'));
const WAVES = [
  'M0 560C120 548 240 548 360 560S600 572 720 560 960 548 1080 560 1320 572 1440 560V900H0Z',
  'M0 630C100 610 200 610 300 630S500 650 600 630 800 610 900 630 1100 650 1200 630 1400 610 1440 618V900H0Z',
  'M0 735C90 712 180 712 270 735S450 758 540 735 720 712 810 735 990 758 1080 735 1260 712 1350 735 1440 760 1440 750V900H0Z',
];

// Stars: a fixed (seeded) pattern, so they sit in the same places on every tab.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
$('#stars').innerHTML = Array.from({ length: 140 }, () =>
  `<circle cx="${(rnd() * 1440).toFixed(0)}" cy="${(rnd() * 560).toFixed(0)}" r="${(0.6 + rnd() * 1.4).toFixed(1)}" opacity="${(0.35 + rnd() * 0.65).toFixed(2)}"/>`).join('');

// clockY is the distance from the top (15–70); the slider shows 85 − clockY so dragging right raises the clock.
const flipY = (v) => 85 - v;
// With "Follow size" on, AM/PM and the date are these shares of the clock size (the default look).
const AMPM_SHARE = 7 / 26, DATE_SHARE = 1.5 / 26;
const DEFAULTS = {
  scene: 'hills', dim: 0, blur: 0,
  clock24: false, showAmPm: false, ampmSize: 7, ampmPos: 'top', followSize: true, showSeconds: false, showDate: true, dateSize: 1.5,
  clockSize: 26, clockWeight: 200, clockY: 50, clockColor: '', clockFront: false,
  showSearch: true, engine: 'google', showDock: true, appSize: 52,
};
const svg = (body) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const MODE_ICONS = {
  chill: svg('<path d="M4 9h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 4v2M12 4v2"/>'),
  work: svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'),
  other: svg('<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'),
};
const DN_ICONS = {
  night: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  day: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
};
const DEFAULT_APPS = [
  { name: 'Gmail', url: 'https://mail.google.com/' },
  { name: 'YouTube', url: 'https://www.youtube.com/' },
  { name: 'GitHub', url: 'https://github.com/' },
  { name: 'Calendar', url: 'https://calendar.google.com/' },
];

// Modes (Chill, Work, …): each has its own look, apps and photo. The search engine is shared.
let modes = await load('modes', null);
if (!modes) { // first run, or data saved before modes existed
  modes = migrate(await load('settings', {}), await load('apps', DEFAULT_APPS));
  const oldPhoto = await load('photo', null);
  for (const m of modes) await save('photo:' + m.id, oldPhoto);
  await save('modes', modes);
  await save('photo', null);
}

// Photos used to be data URLs in chrome.storage ('photo:<mode id>'); move them to IndexedDB once.
for (const m of modes) {
  const old = await load('photo:' + m.id, null);
  if (!old?.data) continue;
  try {
    await putPhoto(m.id, { bg: dataUrlToBlob(old.data), mask: null, edits: null, light: !!old.light });
    await save('photo:' + m.id, null);
  } catch { /* keep the old copy; try again next time */ }
}

// The photo in memory = its stored record plus object URLs for showing it.
let photoUrls = [];
async function loadPhoto(id) {
  for (const u of photoUrls) URL.revokeObjectURL(u);
  photoUrls = [];
  const p = await getPhoto(id).catch(() => null);
  if (!p) return null;
  const url = (b) => { const u = URL.createObjectURL(b); photoUrls.push(u); return u; };
  return { ...p, bgUrl: url(p.bg), maskUrl: p.mask ? url(p.mask) : null };
}
const stored = ({ bgUrl, maskUrl, ...p }) => p;

function followSize() {
  if (!s.followSize) return;
  s.ampmSize = Math.round(s.clockSize * AMPM_SHARE * 2) / 2;
  s.dateSize = Math.round(s.clockSize * DATE_SHARE * 10) / 10;
}
let mode, s, apps, photo; // the active mode, its settings, its apps, its photo (see loadPhoto)
async function useMode(id) {
  mode = modes.find((m) => m.id === id) || modes[0];
  const old = mode.settings; // 1.2.0 called it "AM/PM follows clock size"
  if ('ampmSync' in old) { old.followSize ??= old.ampmSync; delete old.ampmSync; }
  s = mode.settings = { ...DEFAULTS, ...old };
  followSize();
  if (s.scene !== 'photo' && !SCENES[s.scene]) s.scene = LEGACY[s.scene] || DEFAULTS.scene;
  apps = mode.apps;
  photo = await loadPhoto(mode.id);
  await save('activeMode', mode.id);
}
await useMode(await load('activeMode', ''));

// Day or night: one switch for all modes ({ night, auto, until }, see nightNow in lib.js).
let dn = { night: false, auto: false, until: 0, ...(await load('dayNight', {})) };
let shownNight = false;

// "Same wallpaper / settings in all modes": every save copies the synced groups to the other modes.
// 1.2.x had one switch for both ('syncLook'); it turns on both.
const oldSync = await load('syncLook', false);
const sync = { wallpaper: oldSync, settings: oldSync, ...(await load('sync', {})) };
const photoIds = () => (sync.wallpaper ? modes.map((m) => m.id) : [mode.id]);
const saveSettings = () => {
  for (const [group, keys] of Object.entries(SYNC_KEYS)) if (sync[group]) for (const m of modes) copyKeys(s, m.settings, keys);
  return save('modes', modes);
};
/** Every link, with groups opened up: search and Enter reach links inside groups too. */
const allLinks = () => apps.flatMap((a) => a.links || [a]);
const saveApps = saveSettings;

/* ---------- render ---------- */
function render() {
  const scene = s.scene === 'photo' && photo ? null : SCENES[s.scene] || SCENES.hills;
  shownNight = nightNow(dn, new Date());
  const look = scene && scene[shownNight ? 'night' : 'day'];
  const body = document.body, css = body.style;
  // Day sky underneath, night sky on top: switching just fades the night layer in or out.
  $('#sky').style.background = scene ? scene.day.sky : `center / cover no-repeat url("${photo.bgUrl}")`;
  // 3D photo: the same photo again in front of the clock, cut to the mask (land only).
  const fg = $('#photoFg'), has3d = !scene && !!photo.maskUrl;
  body.classList.toggle('has-fg', has3d);
  if (has3d) {
    const tint = cut?.tint ? 'linear-gradient(rgba(255,70,110,.55), rgba(255,70,110,.55)), ' : '';
    fg.style.backgroundImage = `${tint}url("${photo.bgUrl}")`;
    fg.style.maskImage = fg.style.webkitMaskImage = `url("${photo.maskUrl}")`;
  }
  if (scene) $('#skyNight').style.background = scene.night.sky;
  body.classList.toggle('photo', !scene);
  body.classList.toggle('night', shownNight);
  body.classList.toggle('clock-front', s.clockFront);
  body.classList.toggle('light', look ? !!look.light : photo.light);
  if (scene) {
    look.hills.forEach((c, i) => css.setProperty(`--h${i + 1}`, c));
    const [sun, glow, haze] = scene.day.sun;
    css.setProperty('--sun', sun);
    css.setProperty('--sun-glow', glow);
    css.setProperty('--sun-haze', haze);
    css.setProperty('--sun-x', scene.day.sunX);
    hillPaths.forEach((p, i) => p.setAttribute('d', (scene.waves ? WAVES : HILLS)[i]));
  }
  css.setProperty('--ink', s.clockColor || (look ? look.ink : photo.light ? '#1d1d1f' : '#fff'));
  css.setProperty('--clock-size', s.clockSize + 'vw');
  css.setProperty('--ampm-size', s.ampmSize + 'vw');
  css.setProperty('--date-size', s.dateSize + 'vw');
  css.setProperty('--ampm-lift', { top: 0.7, middle: 0.35, bottom: 0 }[s.ampmPos] ?? 0.7); // share of the height difference
  css.setProperty('--clock-weight', s.clockWeight);
  css.setProperty('--clock-y', s.clockY + '%');
  css.setProperty('--dim', s.dim);
  css.setProperty('--blur', s.blur + 'px');
  css.setProperty('--app', s.appSize + 'px');
  $('#date').classList.toggle('hidden', !s.showDate);
  $('#search').classList.toggle('hidden', !s.showSearch);
  $('#dock').classList.toggle('hidden', !s.showDock);
  tick();
  renderDock();
  renderModes();
  renderDayNightButton();
}

function tick() {
  const d = new Date();
  if (nightNow(dn, d) !== shownNight) return render(); // 6am/6pm passed with "by the clock" on
  $('#clock').textContent = formatTime(d, s.clock24, s.showSeconds);
  if (s.showAmPm && !s.clock24) {
    const m = document.createElement('span');
    m.className = 'ampm';
    m.textContent = amPm(d);
    $('#clock').append(m);
  }
  $('#date').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}
setInterval(tick, 1000);

/** The site's icon from Chrome's own favicon cache (no network); a letter outside the extension. */
function icon(app) {
  if (app.links) {
    const grid = document.createElement('span');
    grid.className = 'mini';
    grid.append(...app.links.slice(0, 4).map(icon));
    return grid;
  }
  if (globalThis.chrome?.runtime?.id) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = chrome.runtime.getURL('/_favicon/') + '?size=64&pageUrl=' + encodeURIComponent(app.url);
    return img;
  }
  const span = document.createElement('span');
  span.className = 'letter';
  span.textContent = (app.name || '?')[0].toUpperCase();
  return span;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const pop = $('#groupPop');
let popFor = null; // the dock tile whose dropdown is open
function renderDock() {
  const before = new Map([...$('#dock').children].map((el) => [el.app, { el, r: el.getBoundingClientRect(), links: el.links }]));
  const q = $('#q').value.trim().toLowerCase();
  const hit = matchApp(q, allLinks());
  const els = apps.map((app, i) => {
    const has = app === hit || app.links?.includes(hit);
    const a = document.createElement(app.links ? 'button' : 'a');
    a.className = 'app' + (app.links ? ' group' : '') + (q ? (has ? ' match' : ' faded') : '');
    if (app.color) a.dataset.color = app.color;
    if (app.links) {
      a.type = 'button';
      a.setAttribute('aria-haspopup', 'true');
      a.addEventListener('click', () => openGroup(app, a));
    } else a.href = app.url;
    a.dataset.name = app.name;
    a.setAttribute('aria-label', app.name);
    a.append(icon(app));
    a.draggable = true;
    a.dataset.i = i;
    a.app = app;
    a.links = app.links?.slice(); // as drawn: tells the next redraw which group an app came out of
    a.addEventListener('contextmenu', (e) => { e.preventDefault(); openMenu(app, a, e); });
    return a;
  });
  const add = document.createElement('button');
  add.className = 'app add';
  add.dataset.name = 'Add app';
  add.setAttribute('aria-label', 'Add app');
  add.textContent = '+';
  add.addEventListener('click', openAdd);
  add.app = 'add';
  $('#dock').replaceChildren(...els, add);
  glide(before, [...els, add]);
  if (popFor && !popFor.isConnected) { // its tile was redrawn: update the dropdown in place, or fade it out
    const g = popFor.app;
    if (apps.includes(g)) openGroup(g, tileOf(g), false, true); else closeGroup();
  }
  $('#hint').textContent = hit ? `↵ ${hit.name} · ⇧↵ web` : '';
}

/** Tiles slide from where they were to where they are now; new ones pop in, removed ones shrink away. */
function glide(before, els) {
  if (calm.matches || !document.body.classList.contains('ready') || !before.size) return;
  const swap = !els.some((el) => el.app !== 'add' && before.has(el.app)); // a different mode: no slides, just pop in
  const ease = 'cubic-bezier(.2, .8, .2, 1)', used = new Set();
  const gone = (app) => !els.some((n) => n.app === app);
  const from = (el, old, scale = 1) => { // slide (and grow) from where `old` was
    const r = el.getBoundingClientRect(), dx = old.r.left - r.left, dy = old.r.top - r.top;
    if (dx || dy || scale !== 1) el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }], { duration: 300, easing: ease });
  };
  els.forEach((el, n) => {
    if (swap) return el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 280, delay: n * 18, easing: 'cubic-bezier(.3, 1.4, .5, 1)', fill: 'backwards' });
    const old = before.get(el.app);
    if (old) return from(el, old);
    // out of a group (dragged out, taken out, or the group dissolved around it): it comes out of the group's tile
    const group = [...before].find(([a, o]) => o.links?.includes(el.app));
    if (group) { if (gone(group[0])) used.add(group[0]); return from(el, group[1], .5); }
    // a new group made from an app that was here: it grows from that app
    const seed = el.app.links?.find((l) => before.has(l) && gone(l));
    if (seed) { used.add(seed); return from(el, before.get(seed), .9); }
    el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  });
  if (swap) return;
  for (const [app, { el, r }] of before) { // gone from the dock: a copy flies into the group it joined, or shrinks away
    if (!gone(app) || used.has(app)) continue;
    const into = els.find((n) => n.app.links?.includes(app));
    const ghost = el.cloneNode(true);
    ghost.classList.remove('dragging', 'drop-into', 'drop-before', 'drop-after');
    Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', margin: 0, pointerEvents: 'none', zIndex: 9 });
    document.body.append(ghost);
    const t = into?.getBoundingClientRect();
    const end = t ? `translate(${t.left - r.left + (t.width - r.width) / 2}px, ${t.top - r.top + (t.height - r.height) / 2}px) scale(.3)` : 'scale(.4)';
    ghost.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: 0 }], { duration: t ? 300 : 200, easing: t ? ease : 'ease-in' }).onfinish = () => ghost.remove();
  }
}
const tileOf = (app) => [...$('#dock').children].find((el) => el.app === app);

/* ---------- group colours: the browser's 9 tab-group colours, or none ---------- */
/** A row of colour swatches; `pick(color)` runs with the chosen name ('' for none). */
function swatches(current, pick) {
  const row = document.createElement('div');
  row.className = 'swatches';
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', 'Group colour');
  for (const c of ['', ...GROUP_COLORS]) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'sw', title: c ? c[0].toUpperCase() + c.slice(1) : 'No colour' });
    if (c) b.dataset.color = c;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String((current || '') === c));
    b.addEventListener('click', () => {
      row.querySelectorAll('.sw').forEach((s) => s.setAttribute('aria-checked', String(s === b)));
      pick(c);
    });
    row.append(b);
  }
  return row;
}
function recolor(group, c) { setGroupColor(group, c); saveApps(); renderDock(); renderAppList(); }

/* ---------- right-click menu on a tile ---------- */
const menu = $('#tileMenu');
function openMenu(app, tile, e, from = null) { // from: the group a link sits in
  if (!from) closeGroup();
  const takeOut = () => from ? from.links.splice(from.links.indexOf(app), 1) : apps.splice(apps.indexOf(app), 1);
  const item = (label, fn, cls = '') => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'mi ' + cls, textContent: label });
    b.setAttribute('role', 'menuitem');
    b.addEventListener('click', () => { closeMenu(); fn(); });
    return b;
  };
  // The name at the top can be edited in place: click it and type.
  const head = Object.assign(document.createElement('input'), { className: 'mh', value: app.name, maxLength: 40, title: 'Click to rename' });
  head.setAttribute('aria-label', app.links ? 'Group name' : 'App name');
  head.addEventListener('change', () => {
    app.name = head.value.trim() || (app.links ? 'Group' : appName(app.url));
    saveApps(); renderDock(); renderAppList();
  });
  head.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); head.blur(); closeMenu(); } });
  const items = [head];
  if (app.links) {
    items.push(item('＋ Add links', () => openGroupDialog(app, 'links')),
      item('Edit', () => openGroupDialog(app, 'edit')),
      Object.assign(document.createElement('hr')),
      item('Remove group', () => {
        if (!confirm(`Remove ${app.name} and its ${app.links.length} links from the dock?`)) return;
        apps.splice(apps.indexOf(app), 1); saveApps(); renderDock(); renderAppList();
      }, 'danger'));
  } else {
    if (from) items.push(item('Take out of group', () => { takeOut(); apps.splice(apps.indexOf(from) + 1, 0, app); groupChanged(from); }));
    const others = apps.filter((a) => a.links && a !== from);
    if (others.length) items.push(Object.assign(document.createElement('div'), { className: 'ml', textContent: 'Move to group' }));
    for (const g of others) {
      const b = item(g.name, () => { takeOut(); g.links.push(app); groupChanged(from); });
      b.prepend(Object.assign(document.createElement('i'), { className: 'dot' }));
      if (g.color) b.dataset.color = g.color;
      items.push(b);
    }
    items.push(item('＋ New group', () => {
      const g = { name: 'New group', links: [app] };
      if (from) { takeOut(); apps.splice(apps.indexOf(from) + 1, 0, g); } else apps[apps.indexOf(app)] = g;
      groupChanged(from);
      openGroup(g, tileOf(g), true);
    }), Object.assign(document.createElement('hr')), item('Remove', () => {
      if (from) return collapse(tile, () => { takeOut(); groupChanged(from); });
      takeOut(); groupChanged();
    }, 'danger'));
  }
  menu.replaceChildren(...items);
  menu.hidden = false;
  const r = tile.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top; // the ContextMenu key has no pointer position
  menu.style.left = Math.min(Math.max(8, x), innerWidth - w - 8) + 'px';
  menu.style.top = Math.max(8, Math.min(y, innerHeight - h - 8)) + 'px';
  menu.querySelector('.mi')?.focus();
}
function closeMenu() { if (menu.hidden) return false; menu.hidden = true; return true; }
document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) closeMenu(); }, true);
addEventListener('resize', closeMenu);
addEventListener('blur', closeMenu);
menu.addEventListener('keydown', (e) => { // arrow keys move between menu items
  const all = [...menu.querySelectorAll('.mi')], i = all.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length].focus(); }
});

/* ---------- search ---------- */
const q = $('#q');
q.addEventListener('input', renderDock);
$('#search').addEventListener('submit', (e) => e.preventDefault());
q.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && q.value.trim()) location.href = target(q.value, s.engine, allLinks(), e.shiftKey);
  if (e.key === 'Escape') { q.value = ''; q.blur(); renderDock(); }
});
// Start typing anywhere (or press /) to search.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && closeMenu()) return;
  if (e.key === 'Escape' && popFor) { const tile = popFor; closeGroup(); return tile.focus(); }
  if (e.target.closest('input, select, textarea, dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') return cut ? $('#cCancel').click() : closeSettings();
  if (!s.showSearch || cut || $('#settings').classList.contains('open')) return;
  if (e.key === '/') { e.preventDefault(); q.focus(); } else if (e.key.length === 1) q.focus();
});

/* ---------- add an app ---------- */
const dlg = $('#addDialog');
let addColor = ''; // colour picked for a typed group
function openAdd() {
  $('#addForm').reset();
  $('#addLinkRows').replaceChildren(linkRow($('#addLinkRows'), 0), linkRow($('#addLinkRows'), 1));
  addColor = '';
  $('#addColor').replaceChildren(swatches('', (c) => { addColor = c; }));
  $('#bmList').replaceChildren(); $('#tgList').replaceChildren();
  $('#bmLoad').hidden = $('#tgLoad').hidden = false;
  showKind();
  $('#addError').textContent = '';
  dlg.showModal();
}
$('#addCancel').addEventListener('click', () => dlg.close());
$('#addFromSettings').addEventListener('click', openAdd);
$('#addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const kind = addKind();
  if (kind in picks) {
    const list = $(kind === 'bookmarks' ? '#bmList' : '#tgList');
    const picked = [...list.querySelectorAll('input:checked')].map((c) => picks[kind][+c.value].group);
    if (!picked.length) {
      $('#addError').textContent = picks[kind].length ? 'Tick at least one' : `Click “${(kind === 'bookmarks' ? $('#bmLoad') : $('#tgLoad')).textContent}” first`;
      return;
    }
    apps.push(...picked.map((g) => ({ ...g, links: g.links.map((l) => ({ ...l })) })));
    saveApps(); renderDock(); renderAppList(); dlg.close();
    return;
  }
  if (kind === 'group') {
    const { links, error } = readLinks($('#addLinkRows'));
    if (error) { $('#addError').textContent = error; return; }
    apps.push(setGroupColor({ name: $('#addGroupName').value.trim() || 'Group', links }, addColor));
    saveApps(); renderDock(); renderAppList(); dlg.close();
    return;
  }
  const url = normalizeUrl($('#addUrl').value);
  if (!url) { $('#addError').textContent = 'That doesn’t look like a web address, e.g. github.com'; return; }
  apps.push({ url, name: $('#addName').value.trim() || appName(url) });
  saveApps();
  renderDock();
  renderAppList();
  dlg.close();
});

/* ---------- settings panel ---------- */
const panel = $('#settings'), prefs = $('#prefs');
const openSettings = () => { fillForm(); renderAppList(); panel.classList.add('open'); };
function closeSettings() { panel.classList.remove('open'); }
$('#gear').addEventListener('click', () => (panel.classList.contains('open') ? closeSettings() : openSettings()));
$('#closeSettings').addEventListener('click', closeSettings);
document.addEventListener('pointerdown', (e) => {
  if (panel.classList.contains('open') && !e.target.closest('#settings, #topright, #modes, dialog')) closeSettings();
});

// Scene swatches and engine options, generated from the tables above.
$('#scenes').replaceChildren(...[...Object.entries(SCENES), ['photo', { label: 'Your photo' }]].map(([key, sc]) => {
  const label = document.createElement('label');
  label.className = 'scene';
  label.innerHTML = `<input type="radio" name="scene" value="${key}"><span></span>`;
  label.append(sc.label);
  return label;
}));
$('#engine').replaceChildren(...Object.entries(ENGINES).map(([k, [name]]) => new Option(name, k)));

function fillForm() {
  for (const el of prefs.elements) {
    if (!(el.name in s)) continue;
    if (el.type === 'checkbox') el.checked = s[el.name];
    else if (el.type === 'radio') el.checked = el.value === s[el.name];
    else el.value = s[el.name];
  }
  // Swatches preview the scenes as they look right now (day or night).
  for (const [key, sc] of Object.entries(SCENES)) {
    prefs.querySelector(`input[value=${key}] + span`).style.background = sc[shownNight ? 'night' : 'day'].sky;
  }
  $('#autoDayNight').checked = dn.auto;
  const photoSwatch = prefs.querySelector('input[value=photo]').parentElement;
  photoSwatch.classList.toggle('hidden', !photo);
  if (photo) photoSwatch.querySelector('span').style.background = `center / cover url("${photo.bgUrl}")`;
  $('#removePhoto').classList.toggle('hidden', !photo);
  $('#editCutout').classList.toggle('hidden', !photo);
  $('#clockColor').value = s.clockColor || '#ffffff';
  prefs.elements.clockY.value = flipY(s.clockY);
  prefs.elements.showAmPm.disabled = s.clock24;
  for (const n of ['ampmSize', 'ampmPos']) prefs.elements[n].disabled = s.clock24 || !s.showAmPm;
  $('#syncWallpaper').checked = sync.wallpaper;
  $('#syncSettings').checked = sync.settings;
}

prefs.addEventListener('input', (e) => {
  const el = e.target;
  if (!(el.name in s)) return;
  s[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
  if (el.name === 'clockY') s.clockY = flipY(s.clockY);
  // "Follow size": AM/PM and the date keep their share of the clock. Moving either of their sliders turns it off.
  if (el.name === 'ampmSize' || el.name === 'dateSize') s.followSize = prefs.elements.followSize.checked = false;
  followSize();
  prefs.elements.ampmSize.value = s.ampmSize;
  prefs.elements.dateSize.value = s.dateSize;
  if (el.name === 'engine') for (const m of modes) m.settings.engine = el.value; // shared by all modes
  saveSettings();
  render();
  if (el.name === 'clock24' || el.name === 'showAmPm') fillForm();
});
for (const [group, id, what] of [['wallpaper', '#syncWallpaper', 'wallpaper (their own photos are replaced)'], ['settings', '#syncSettings', 'clock, date, search bar and dock settings']]) {
  $(id).addEventListener('change', async (e) => {
    if (e.target.checked && modes.length > 1 && !confirm(`Give every mode the ${what} of ${mode.name}?`)) {
      e.target.checked = false;
      return;
    }
    sync[group] = e.target.checked;
    await save('sync', sync);
    if (!sync[group]) return;
    if (group === 'wallpaper') for (const m of modes) {
      if (m === mode) continue;
      if (photo) await putPhoto(m.id, stored(photo));
      else await deletePhoto(m.id).catch(() => {});
    }
    saveSettings();
  });
}
$('#clockColor').addEventListener('input', (e) => { s.clockColor = e.target.value; saveSettings(); render(); });
$('#autoColor').addEventListener('click', () => { s.clockColor = ''; saveSettings(); render(); fillForm(); });
$('#reset').addEventListener('click', () => {
  const where = sync.wallpaper || sync.settings ? `${mode.name} (and the synced parts of every mode)` : mode.name;
  if (!confirm(`Reset the look of ${where}? Apps and photos are kept.`)) return;
  s = mode.settings = { ...DEFAULTS, engine: s.engine };
  saveSettings(); render(); fillForm();
});

/* ---------- your photo ---------- */
$('#upload').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const bmp = await createImageBitmap(file);
    // Shrink big photos (a 4K screen needs no more than 2560 px).
    const scale = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    // Is the top half (where the clock is) light? Then the clock goes dark.
    const t = document.createElement('canvas');
    t.width = t.height = 16;
    t.getContext('2d').drawImage(bmp, 0, 0, bmp.width, bmp.height / 2, 0, 0, 16, 16);
    const px = t.getContext('2d').getImageData(0, 0, 16, 16).data;
    let lum = 0;
    for (let i = 0; i < px.length; i += 4) lum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    const bg = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
    const rec = { bg, mask: null, edits: null, light: lum / 256 / 255 > 0.6 };
    for (const id of photoIds()) await putPhoto(id, rec);
    photo = await loadPhoto(mode.id);
    s.scene = 'photo';
    saveSettings(); render(); fillForm();
    openCutout(); // straight into "make it 3D"
  } catch (err) {
    alert('Couldn’t use that picture: ' + err.message);
  }
});
$('#removePhoto').addEventListener('click', async () => {
  for (const id of photoIds()) await deletePhoto(id).catch(() => {});
  photo = await loadPhoto(mode.id); // null, and frees the old image URLs
  if (s.scene === 'photo') s.scene = DEFAULTS.scene;
  saveSettings(); render(); fillForm();
});

/* ---------- 3D photo editor: sky reach, soft edge, brush ---------- */
// Works on a small copy (MASK_W wide); the mask is stretched over the photo like the photo itself.
const MASK_W = 768;
let cut = null; // while editing: { px, w, h, edits (canvas), mask (canvas), tol, soft, tint, before }
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const toBlob = (c) => new Promise((r) => c.toBlob(r, 'image/png'));

async function openCutout() {
  if (!photo) return;
  const bmp = await createImageBitmap(photo.bg);
  const w = MASK_W, h = Math.round((bmp.height * w) / bmp.width);
  const small = canvas(w, h).getContext('2d', { willReadFrequently: true });
  small.drawImage(bmp, 0, 0, w, h);
  const edits = canvas(w, h), eg = edits.getContext('2d', { willReadFrequently: true });
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, w, h);
  if (photo.edits) eg.drawImage(await createImageBitmap(photo.edits), 0, 0, w, h);
  cut = {
    px: small.getImageData(0, 0, w, h).data, w, h, edits, mask: canvas(w, h),
    tol: photo.tol ?? 10, soft: photo.soft ?? 3, tint: false, before: { ...photo },
  };
  $('#cTol').value = cut.tol;
  $('#cSoft').value = cut.soft;
  $('#cTint').checked = false;
  setBrush('off');
  closeSettings();
  document.body.classList.add('editing');
  $('#cutout').hidden = false;
  updateCutout();
}

let cutRaf = 0;
function updateCutout() {
  cancelAnimationFrame(cutRaf);
  cutRaf = requestAnimationFrame(() => {
    if (!cut) return;
    const { w, h } = cut;
    const edits = cut.edits.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const a = cutout(cut.px, w, h, cut.tol, cut.soft, edits);
    const g = cut.mask.getContext('2d'), img = g.createImageData(w, h);
    for (let i = 0, d = img.data; i < a.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = a[i]; }
    g.putImageData(img, 0, 0);
    photo.maskUrl = cut.mask.toDataURL(); // a preview; saved as a Blob on Save
    render();
  });
}

function closeCutout() {
  cut = null;
  document.body.classList.remove('editing');
  $('#cutout').hidden = true;
  setBrush('off');
}
async function finishCutout(flat) {
  const rec = stored(photo);
  if (flat) Object.assign(rec, { mask: null, edits: null });
  else Object.assign(rec, { mask: await toBlob(cut.mask), edits: await toBlob(cut.edits), tol: cut.tol, soft: cut.soft });
  closeCutout();
  for (const id of photoIds()) await putPhoto(id, rec);
  photo = await loadPhoto(mode.id);
  render();
}
$('#cSave').addEventListener('click', () => finishCutout(false));
$('#cFlat').addEventListener('click', () => finishCutout(true));
$('#cCancel').addEventListener('click', () => { photo = cut.before; closeCutout(); render(); });
$('#cTol').addEventListener('input', (e) => { cut.tol = +e.target.value; updateCutout(); });
$('#cSoft').addEventListener('input', (e) => { cut.soft = +e.target.value; updateCutout(); });
$('#cTint').addEventListener('change', (e) => { cut.tint = e.target.checked; render(); });
$('#cClear').addEventListener('click', () => {
  const g = cut.edits.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, cut.w, cut.h);
  updateCutout();
});
$('#editCutout').addEventListener('click', openCutout);

// Brush: paint straight on the page. Red = bring forward, green = push back.
let brush = 'off', painting = false;
const pad = $('#brushPad');
function setBrush(b) {
  brush = b;
  for (const r of document.querySelectorAll('input[name=brush]')) r.checked = r.value === b;
  pad.hidden = b === 'off';
  if (b !== 'off' && cut && !cut.tint) { cut.tint = $('#cTint').checked = true; render(); } // show what you paint
}
for (const r of document.querySelectorAll('input[name=brush]')) r.addEventListener('change', () => setBrush(r.value));
let last = null; // previous brush point, so fast strokes stay continuous
function dab(e) {
  // Screen point → mask pixel, using the same "cover, centred" fit as the photo.
  const r = $('#photoFg').getBoundingClientRect(), k = Math.max(r.width / cut.w, r.height / cut.h);
  const x = (e.clientX - r.left - (r.width - cut.w * k) / 2) / k;
  const y = (e.clientY - r.top - (r.height - cut.h * k) / 2) / k;
  const rad = +$('#cSize').value / 2 / k;
  const g = cut.edits.getContext('2d'), col = brush === 'add' ? '255,0,0' : '0,255,0';
  const from = last || { x, y }, steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (rad * 0.4)));
  for (let i = 1; i <= steps; i++) {
    const px = from.x + ((x - from.x) * i) / steps, py = from.y + ((y - from.y) * i) / steps;
    const grad = g.createRadialGradient(px, py, 0, px, py, rad);
    grad.addColorStop(0, `rgba(${col},1)`);
    grad.addColorStop(0.6, `rgba(${col},1)`);
    grad.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grad;
    g.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  last = { x, y };
  updateCutout();
}
pad.addEventListener('pointerdown', (e) => { painting = true; last = null; pad.setPointerCapture(e.pointerId); dab(e); });
pad.addEventListener('pointermove', (e) => { if (painting) dab(e); });
pad.addEventListener('pointerup', () => { painting = false; last = null; });

/* ---------- modes: pills on the page, list in settings ---------- */
async function switchMode(id) {
  await useMode(id);
  render();
  if (panel.classList.contains('open')) { fillForm(); renderAppList(); }
}

async function addMode() {
  const copy = { id: 'm' + Date.now().toString(36), name: 'New mode', settings: { ...s }, apps: apps.map((a) => ({ ...a, ...(a.links && { links: a.links.map((l) => ({ ...l })) }) })) };
  modes.push(copy);
  if (photo) await putPhoto(copy.id, stored(photo));
  await saveSettings();
  await switchMode(copy.id);
  openSettings();
  $('#modelist li:last-child input').select();
}
$('#dupMode').addEventListener('click', addMode);

function renderModes() {
  const pills = modes.map((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill';
    b.innerHTML = MODE_ICONS[m.id] || MODE_ICONS.other; // fixed SVG; the name goes in as text below
    b.append(m.name);
    b.setAttribute('aria-pressed', m === mode);
    b.addEventListener('click', () => switchMode(m.id));
    return b;
  });
  const add = document.createElement('button');
  Object.assign(add, { type: 'button', className: 'pill add', textContent: '+', title: 'New mode (copy of this one)' });
  add.setAttribute('aria-label', 'New mode');
  add.addEventListener('click', addMode);
  $('#modes').replaceChildren(...pills, add);
  $('#editingName').textContent = mode.name;
  $('#dupMode').textContent = `Duplicate ${mode.name}`;

  $('#modelist').replaceChildren(...modes.map((m) => {
    const li = document.createElement('li');
    const name = document.createElement('input');
    Object.assign(name, { type: 'text', value: m.name, maxLength: 20 });
    name.setAttribute('aria-label', 'Mode name');
    name.addEventListener('change', () => { m.name = name.value.trim() || m.name; saveSettings(); renderModes(); });
    const del = document.createElement('button');
    Object.assign(del, { type: 'button', className: 'icon-btn', textContent: '✕', title: 'Delete mode', disabled: modes.length === 1 });
    del.setAttribute('aria-label', `Delete ${m.name}`);
    del.addEventListener('click', async () => {
      if (!confirm(`Delete the ${m.name} mode and its apps?`)) return;
      modes.splice(modes.indexOf(m), 1);
      await deletePhoto(m.id).catch(() => {});
      await saveSettings();
      if (m === mode) await switchMode(modes[0].id); else renderModes();
    });
    // The mode being edited is tagged; the others get a Switch button.
    let side;
    if (m === mode) {
      li.className = 'current';
      li.setAttribute('aria-current', 'true');
      side = Object.assign(document.createElement('span'), { className: 'tag', textContent: 'Editing' });
    } else {
      side = Object.assign(document.createElement('button'), { type: 'button', className: 'btn small', textContent: 'Switch' });
      side.setAttribute('aria-label', `Switch to ${m.name}`);
      side.addEventListener('click', () => switchMode(m.id));
    }
    li.append(name, side, del);
    return li;
  }));
}

/* ---------- app list in settings: rename, reorder, remove ---------- */
function renderAppList() {
  $('#applist').replaceChildren(...apps.map((app, i) => {
    const li = document.createElement('li');
    const name = document.createElement('input');
    name.type = 'text';
    name.value = app.name;
    name.setAttribute('aria-label', app.links ? `Name for the ${app.name} group` : `Name for ${app.url}`);
    name.addEventListener('change', () => { app.name = name.value.trim() || (app.links ? 'Group' : appName(app.url)); saveApps(); renderDock(); });
    const btn = (text, label, fn) => {
      const b = document.createElement('button');
      Object.assign(b, { type: 'button', className: 'icon-btn', textContent: text, title: label });
      b.setAttribute('aria-label', `${label} ${app.name}`);
      b.addEventListener('click', () => { fn(); saveApps(); renderDock(); renderAppList(); });
      return b;
    };
    li.append(icon(app), name,
      btn('↑', 'Move up', () => i && apps.splice(i - 1, 0, apps.splice(i, 1)[0])),
      btn('✕', 'Remove', () => apps.splice(i, 1)));
    return li;
  }));
}

/* ---------- day / night: the ☀︎/☾ button and "by the clock" ---------- */
function renderDayNightButton() {
  const btn = $('#themeBtn');
  btn.innerHTML = DN_ICONS[shownNight ? 'night' : 'day'];
  btn.title = `Switch to ${shownNight ? 'day' : 'night'}`;
  btn.setAttribute('aria-label', btn.title);
}
const afterDayNightChange = () => {
  save('dayNight', dn);
  render();
  if (panel.classList.contains('open')) fillForm();
};
$('#themeBtn').addEventListener('click', () => {
  const now = new Date();
  dn.night = !nightNow(dn, now);
  dn.until = dn.auto ? nextSwitch(now) : 0; // with "by the clock" on, this holds until the next 6am/6pm
  afterDayNightChange();
});
$('#autoDayNight').addEventListener('change', (e) => {
  dn.night = shownNight; // turning it off keeps what's on screen
  dn.auto = e.target.checked;
  dn.until = 0;
  afterDayNightChange();
});

render();
// Animate only real switches, not the first paint.
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));

// Tell background.js this tab shows our page, so it can bring it back after the extension reloads.
globalThis.chrome?.runtime?.sendMessage?.('newtab-open')?.catch(() => {});

// Opened from the toolbar icon (background.js): show the panel this once.
const session = globalThis.chrome?.storage?.session;
if (session && (await session.get('openSettings')).openSettings) {
  await session.remove('openSettings');
  openSettings();
}

/* ---------- groups: a dock tile that opens a dropdown of links ---------- */
function showKind() {
  const kind = addKind();
  $('#fillSeg').hidden = kind === 'app';
  $('#addTitle').textContent = { app: 'Add an app', group: 'Add a group', bookmarks: 'Add groups from bookmarks', tabgroups: 'Add groups from tab groups' }[kind];
  for (const el of $('#addDialog').querySelectorAll('[data-kind]')) el.hidden = el.dataset.kind !== kind;
  $('#addUrl').required = kind === 'app';
  $('#addError').textContent = '';
}

/* ---------- import bookmark folders as groups (optional "bookmarks" permission) ---------- */
const picks = { bookmarks: [], tabgroups: [] }; // what "Show my …" found, by dialog kind
const hasBookmarks = async () => !!globalThis.chrome?.permissions && chrome.permissions.contains({ permissions: ['bookmarks'] });
/** Ask for optional permissions (must run straight from a click). Throws a message fit to show the person. */
async function allow(permissions, what) {
  if (!globalThis.chrome?.permissions) throw new Error('This works in the installed extension.');
  const declared = chrome.runtime.getManifest().optional_permissions || [];
  if (!permissions.every((x) => declared.includes(x))) // an old copy of the extension is still loaded
    throw new Error('Reload CustomizeTab on your extensions page (brave://extensions or chrome://extensions, the ↻ button), then try again.');
  let granted;
  try { granted = await chrome.permissions.request({ permissions }); } // resolves at once if already allowed
  catch (err) { throw new Error('The browser refused: ' + err.message); }
  if (!granted) throw new Error(`Access to ${what} wasn’t allowed, so nothing was read.`);
}
const allowBookmarks = () => allow(['bookmarks'], 'bookmarks');

/** Fill a "tick the ones you want" list from [{ group, sub }]. */
function showPicks(kind, items, empty) {
  picks[kind] = items;
  const list = $(kind === 'bookmarks' ? '#bmList' : '#tgList');
  $(kind === 'bookmarks' ? '#bmLoad' : '#tgLoad').hidden = true;
  if (!items.length) { $('#addError').textContent = empty; return; }
  list.replaceChildren(...items.map((f, i) => {
    const li = document.createElement('li');
    const label = document.createElement('label');
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', value: i });
    const dot = Object.assign(document.createElement('span'), { className: 'dot' });
    if (f.group.color) dot.dataset.color = f.group.color;
    const n = f.group.links.length;
    label.append(box, dot, f.group.name, Object.assign(document.createElement('small'), { textContent: ` · ${n} link${n === 1 ? '' : 's'}${f.sub ? ' · ' + f.sub : ''}` }));
    li.append(label);
    return li;
  }));
}
$('#bmLoad').addEventListener('click', async () => {
  $('#addError').textContent = '';
  let tree;
  try { await allowBookmarks(); tree = await chrome.bookmarks.getTree(); }
  catch (err) { $('#addError').textContent = err.message; return; }
  showPicks('bookmarks', bookmarkFolders(tree).map((f) => ({ group: f.group, sub: f.where })),
    'No bookmark folders with links were found.');
});
$('#tgLoad').addEventListener('click', async () => {
  $('#addError').textContent = '';
  let groups, tabs;
  try {
    await allow(['tabGroups', 'tabs'], 'tab groups');
    groups = await chrome.tabGroups.query({});
    tabs = (await Promise.all(groups.map((g) => chrome.tabs.query({ groupId: g.id })))).flat(); // only tabs inside groups
  } catch (err) { $('#addError').textContent = err.message; return; }
  showPicks('tabgroups', tabGroupsToGroups(groups, tabs).map((group) => ({ group })),
    'No open tab groups with web pages were found. Click a group in the bar so it opens, then try again.');
});
/** app, group (typed links), tabgroups or bookmarks: "Group of links" has a switch for how to fill it. */
const addKind = () => $('#addForm').kind.value === 'app' ? 'app' : $('#addForm').fill.value;
for (const r of document.querySelectorAll('#addForm [name=kind], #addForm [name=fill]')) r.addEventListener('change', showKind);

/** After a group's links change: save and redraw (the dropdown updates in place). */
function groupChanged(left) { tidyGroups(apps, left); saveApps(); renderDock(); renderAppList(); } // left: the group a link just left
/** A row folds away before it is removed. */
function collapse(li, done) {
  if (li.dataset.going) return; // already folding away: a second click must not remove another link
  li.dataset.going = '1';
  if (calm.matches) return done();
  li.style.overflow = 'hidden';
  li.animate([{ height: li.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 180, easing: 'ease-in' }).onfinish = done;
}
function openGroup(group, tile, rename = false, keep = false) { // keep: refresh an open dropdown without re-opening it
  if (popFor === tile && !rename && !keep) return closeGroup();
  if (!keep) closeGroup(true);
  popFor = tile;
  const head = document.createElement('div');
  head.className = 'pop-head';
  head.innerHTML = '<button type="button" class="pop-color" aria-label="Group colour" aria-expanded="false"></button><input class="pop-name" aria-label="Group name" maxlength="40"><span></span>';
  const dot = head.querySelector('.pop-color');
  dot.addEventListener('click', () => {
    const open = head.nextElementSibling?.classList.contains('swatches');
    if (open) { head.nextElementSibling.remove(); dot.setAttribute('aria-expanded', 'false'); return; }
    head.after(swatches(group.color, (c) => { recolor(group, c); pop.querySelector('.pop-color')?.click(); })); // reopen after the redraw
    dot.setAttribute('aria-expanded', 'true');
  });
  if (group.color) head.dataset.color = group.color;
  const nameBox = head.querySelector('input');
  nameBox.value = group.name;
  const setName = () => {
    group.name = nameBox.value.trim() || 'Group';
    tile.dataset.name = group.name; tile.setAttribute('aria-label', group.name);
    saveApps(); renderAppList();
  };
  nameBox.addEventListener('change', setName);
  nameBox.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameBox.blur(); } });
  head.querySelector('span').textContent = `${group.links.length} link${group.links.length === 1 ? '' : 's'}`;
  const list = document.createElement('ul');
  list.append(...group.links.map((link, i) => {
    const li = document.createElement('li');
    li.draggable = true;
    li.addEventListener('contextmenu', (e) => { e.preventDefault(); openMenu(link, li, e, group); });
    const a = document.createElement('a');
    a.className = 'glink';
    a.draggable = false;
    a.href = link.url;
    a.append(icon(link), Object.assign(document.createElement('span'), { textContent: link.name }),
      Object.assign(document.createElement('small'), { textContent: new URL(link.url).hostname.replace(/^www\./, '') }));
    const del = Object.assign(document.createElement('button'), { type: 'button', className: 'icon-btn', textContent: '✕', title: `Remove ${link.name}` });
    del.addEventListener('click', () => collapse(li, () => { group.links.splice(group.links.indexOf(link), 1); groupChanged(group); }));
    li.append(a, del);
    return li;
  }));
  const add = document.createElement('form');
  add.className = 'pop-add';
  add.innerHTML = '<input type="text" placeholder="Add a link, e.g. figma.com" aria-label="Add a link to this group"><button class="btn small">Add</button>';
  add.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = normalizeUrl(add.firstChild.value);
    if (!url) { add.firstChild.select(); add.firstChild.setCustomValidity('Not a web address'); add.firstChild.reportValidity(); return; }
    group.links.push({ url, name: appName(url) });
    groupChanged();
    pop.querySelector('.pop-add input')?.focus();
  });
  add.firstChild.addEventListener('input', () => add.firstChild.setCustomValidity(''));
  pop.getAnimations().forEach((an) => an.cancel()); // stop a closing fade still running
  pop.replaceChildren(head, list, add);
  pop.hidden = false;
  placeGroup();
  tile.setAttribute('aria-expanded', 'true');
  if (rename) { nameBox.focus(); nameBox.select(); } else if (!keep) list.querySelector('a')?.focus();
}
function closeGroup(now = false) {
  if (!popFor) return false;
  popFor.setAttribute('aria-expanded', 'false');
  popFor = null;
  if (now || calm.matches) pop.hidden = true;
  else pop.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(6px) scale(.98)' }], { duration: 130, easing: 'ease-in' })
    .onfinish = () => { if (!popFor) pop.hidden = true; }; // not run if reopened (the fade is cancelled)
  return true;
}
document.addEventListener('pointerdown', (e) => { if (popFor && !pop.contains(e.target) && !popFor.contains(e.target) && !menu.contains(e.target)) closeGroup(); });
function placeGroup() { // above its tile, kept on screen
  const r = popFor.getBoundingClientRect(), w = pop.offsetWidth;
  pop.style.left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8) + 'px';
  pop.style.bottom = innerHeight - r.top + 12 + 'px';
}
addEventListener('resize', () => popFor && placeGroup());

/* ---------- one box per link in "Add a group" ---------- */
const PLACEHOLDERS = ['notion.so', 'leetcode.com', 'coursera.org', 'wikipedia.org'];
function linkRow(list, n = list.children.length) { // n: its position, for the example text
  const li = document.createElement('li');
  const input = Object.assign(document.createElement('input'), { type: 'text', placeholder: PLACEHOLDERS[n % 4] });
  input.setAttribute('aria-label', `Link ${n + 1}`);
  input.addEventListener('keydown', (e) => { // Enter in the last box adds another box
    if (e.key === 'Enter' && li === li.parentNode.lastChild && input.value.trim()) { e.preventDefault(); addRow(li.parentNode); }
  });
  const del = Object.assign(document.createElement('button'), { type: 'button', className: 'icon-btn', textContent: '✕', title: 'Remove this link' });
  del.addEventListener('click', () => { if (li.parentNode.children.length > 1) li.remove(); else input.value = ''; });
  li.append(input, del);
  return li;
}
function addRow(list) { const row = linkRow(list); list.append(row); row.firstChild.focus(); }
$('#addLinkRow').addEventListener('click', () => addRow($('#addLinkRows')));
$('#groupLinkRow').addEventListener('click', () => addRow($('#groupLinkRows')));
/** The web addresses typed in a list of link boxes, or an error message. */
function readLinks(list) {
  const lines = [...list.querySelectorAll('input')].map((i) => i.value.trim()).filter(Boolean);
  const urls = lines.map(normalizeUrl);
  const bad = lines.find((l, i) => !urls[i]);
  if (bad) return { error: `“${bad}” doesn’t look like a web address` };
  if (!urls.length) return { error: 'Add at least one link' };
  return { links: urls.map((url) => ({ url, name: appName(url) })) };
}

/* ---------- edit a group (name and colour) or add links to it ---------- */
const groupDlg = $('#groupDialog');
let editing = null, editColor = '';
function openGroupDialog(group, part) { // part: 'edit' or 'links'
  editing = group;
  groupDlg.dataset.part = part;
  $('#groupTitle').textContent = part === 'edit' ? 'Edit group' : `Add links to ${group.name}`;
  $('#groupSave').textContent = part === 'edit' ? 'Save' : 'Add';
  groupDlg.querySelectorAll('[data-part]').forEach((el) => { el.hidden = el.dataset.part !== part; });
  $('#groupName').value = group.name;
  editColor = group.color || '';
  $('#groupColor').replaceChildren(swatches(editColor, (c) => { editColor = c; }));
  $('#groupLinkRows').replaceChildren(linkRow($('#groupLinkRows'), 0), linkRow($('#groupLinkRows'), 1));
  $('#groupError').textContent = '';
  groupDlg.showModal();
  (part === 'edit' ? $('#groupName') : $('#groupLinkRows input')).focus();
  if (part === 'edit') $('#groupName').select();
}
$('#groupCancel').addEventListener('click', () => groupDlg.close());
$('#groupForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (groupDlg.dataset.part === 'edit') {
    editing.name = $('#groupName').value.trim() || 'Group';
    setGroupColor(editing, editColor);
  } else {
    const { links, error } = readLinks($('#groupLinkRows'));
    if (error) { $('#groupError').textContent = error; return; }
    editing.links.push(...links);
  }
  saveApps(); renderDock(); renderAppList(); groupDlg.close();
});

/* ---------- drag and drop ----------
   Dock: drag a tile left/right to reorder; drop an app on a group to put it inside.
   Group dropdown: drag a link up/down to reorder; drag it onto the dock to take it out of the group.
   A link dragged in from outside (address bar, bookmark, a page) can be dropped on the dock, a group or an open dropdown. */
let drag = null; // { from: 'dock', i } or { from: 'group', group, i }
const dock = $('#dock');
const isOutside = (e) => !drag && ['text/uri-list', 'text/plain'].some((t) => e.dataTransfer.types.includes(t));
function droppedLink(e) { // the link dragged in from outside, or null if it isn't a web address
  const raw = e.dataTransfer.getData('text/uri-list').split('\n').find((l) => l && !l.startsWith('#'))
    || e.dataTransfer.getData('text/plain');
  const url = normalizeUrl((raw || '').trim());
  return url && { url, name: appName(url) };
}
const clearMarks = () => document.querySelectorAll('.drop-into, .drop-before, .drop-after, .dragging')
  .forEach((el) => el.classList.remove('drop-into', 'drop-before', 'drop-after', 'dragging'));
const dragDone = () => { drag = null; clearMarks(); document.body.classList.remove('dragging-on'); };

dock.addEventListener('dragstart', (e) => {
  const tile = e.target.closest('.app[draggable=true]');
  if (!tile) return;
  closeGroup(true); closeMenu();
  drag = { from: 'dock', i: +tile.dataset.i };
  document.body.classList.add('dragging-on');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', apps[drag.i].url || apps[drag.i].name);
  requestAnimationFrame(() => tile.classList.add('dragging'));
});
function dockSpot(e) { // where a drop over the dock would land
  let tile = e.target.closest('.app[draggable=true]');
  if (!tile) { // in a gap between tiles or at the dock's edge: beside the nearest tile
    let best = Infinity;
    for (const t of dock.querySelectorAll('.app[draggable=true]')) {
      const r = t.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      if (d < best) { best = d; tile = t; }
    }
    if (!tile) return { at: apps.length };
    const i = +tile.dataset.i, r = tile.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? { at: i, tile, side: 'before' } : { at: i + 1, tile, side: 'after' };
  }
  const i = +tile.dataset.i, r = tile.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
  const item = !drag ? {} : drag.from === 'dock' ? apps[drag.i] : drag.group.links[drag.i];
  if (!item.links && apps[i] !== item && apps[i] !== drag?.group && x > .25 && x < .75) return { into: apps[i], tile }; // group, or app → new group
  return x < .5 ? { at: i, tile, side: 'before' } : { at: i + 1, tile, side: 'after' };
}
dock.addEventListener('dragover', (e) => {
  if (!drag && !isOutside(e)) return;
  e.preventDefault();
  clearMarks();
  const spot = dockSpot(e);
  spot.tile?.classList.add(spot.into ? 'drop-into' : 'drop-' + spot.side);
});
dock.addEventListener('dragleave', (e) => { if (!dock.contains(e.relatedTarget)) clearMarks(); });
dock.addEventListener('drop', async (e) => {
  if (!drag && !isOutside(e)) return;
  e.preventDefault();
  clearMarks();
  const spot = dockSpot(e);
  const d = drag;
  dragDone(); // the dragged tile is about to be redrawn, so its dragend never reaches us
  let made = null; // a group made by dropping onto a plain app
  const into = (items) => { if (!spot.into.links) made = putInto(apps, spot.into, items); else putInto(apps, spot.into, items); };
  if (!d) { // a link from outside the page
    const link = droppedLink(e);
    if (!link) return;
    const add = await linkOrFolder(link);
    if (!add) return;
    if (spot.into) into(add.links || [add]);
    else apps.splice(spot.at, 0, add);
  } else if (d.from === 'dock') {
    if (spot.into) into(apps.splice(d.i, 1));
    else moveItem(apps, d.i, spot.at);
  } else { // a link dragged out of a group onto the dock
    const [item] = d.group.links.splice(d.i, 1);
    if (spot.into) into([item]);
    else apps.splice(spot.at, 0, item);
  }
  groupChanged(d?.from === 'group' ? d.group : undefined);
  if (made) openGroup(made, tileOf(made), true); // name the new group
});
addEventListener('dragend', dragDone);

pop.addEventListener('dragstart', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  const group = apps[+popFor.dataset.i];
  drag = { from: 'group', group, i: [...li.parentNode.children].indexOf(li) };
  document.body.classList.add('dragging-on');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', group.links[drag.i].url);
  requestAnimationFrame(() => li.classList.add('dragging'));
});
pop.addEventListener('dragover', (e) => {
  const li = e.target.closest('li');
  if (!(drag?.from === 'group' && li) && !isOutside(e)) return;
  e.preventDefault();
  clearMarks();
  if (!li) return pop.classList.add('drop-into');
  const r = li.getBoundingClientRect();
  li.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
});
pop.addEventListener('dragleave', (e) => { if (!pop.contains(e.relatedTarget)) clearMarks(); });
pop.addEventListener('drop', async (e) => {
  const li = e.target.closest('li');
  if (!(drag?.from === 'group' && li) && !isOutside(e)) return;
  e.preventDefault();
  clearMarks();
  const d = drag;
  dragDone(); // see the dock's drop handler
  const group = apps[+popFor.dataset.i], r = li?.getBoundingClientRect();
  const at = li ? [...li.parentNode.children].indexOf(li) + (e.clientY < r.top + r.height / 2 ? 0 : 1) : group.links.length;
  if (d) moveItem(group.links, d.i, at);
  else {
    const link = droppedLink(e);
    if (!link) return;
    const add = await linkOrFolder(link);
    if (!add) return;
    group.links.splice(at, 0, ...(add.links || [add]));
  }
  groupChanged();
});

/* ---------- a dropped link that starts a bookmark folder: the whole folder, or just the link? ---------- */
const folderDlg = $('#folderDialog');
/** What to add for a link dropped from outside: the link, a folder group, or null if cancelled. */
async function linkOrFolder(link) {
  let folder = null;
  if (await hasBookmarks().catch(() => false)) folder = folderStartingWith(await chrome.bookmarks.getTree(), link.url);
  else showFolderTip();
  if (!folder) return link;
  link = { ...link, name: folder.links[0].name }; // the bookmark's own title
  const n = folder.links.length;
  $('#folderTitle').textContent = `Add the whole “${folder.name}” folder?`;
  $('#folderText').textContent = `${link.name} is the first link in your “${folder.name}” bookmarks folder (${n} link${n === 1 ? '' : 's'}). `
    + 'When a whole folder is dragged, the browser only passes along its first link.';
  folderDlg.returnValue = 'cancel';
  folderDlg.showModal();
  $('#folderYes').focus();
  await new Promise((r) => folderDlg.addEventListener('close', r, { once: true }));
  return { folder, link, cancel: null }[folderDlg.returnValue];
}

// Without bookmarks access a dragged folder arrives as one link: say so once, with a way to allow it.
async function showFolderTip() {
  if (!globalThis.chrome?.permissions || (await load('folderTipSeen', false))) return;
  $('#folderTip').hidden = false;
}
async function hideFolderTip() { $('#folderTip').hidden = true; await save('folderTipSeen', true); }
$('#folderTipClose').addEventListener('click', hideFolderTip);
$('#folderTipAllow').addEventListener('click', async () => {
  try { await allowBookmarks(); hideFolderTip(); }
  catch (err) { $('#folderTip span').textContent = err.message; }
});
