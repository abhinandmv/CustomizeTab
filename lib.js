// Pure helpers (no DOM), so they can be tested with `node --test`.

export const ENGINES = {
  google: ['Google', 'https://www.google.com/search?q='],
  duckduckgo: ['DuckDuckGo', 'https://duckduckgo.com/?q='],
  bing: ['Bing', 'https://www.bing.com/search?q='],
  brave: ['Brave', 'https://search.brave.com/search?q='],
  chatgpt: ['ChatGPT', 'https://chatgpt.com/?q='],
  claude: ['Claude', 'https://claude.ai/new?q='],
  perplexity: ['Perplexity', 'https://www.perplexity.ai/search?q='],
};

export const searchUrl = (engine, q) => (ENGINES[engine] || ENGINES.google)[1] + encodeURIComponent(q);

/** A safe http(s) URL from what the person typed, or null. Never lets javascript:/data: through. */
export function normalizeUrl(input) {
  let s = String(input || '').trim();
  if (!s || /\s/.test(s)) return null;
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try {
    const u = new URL(s);
    return u.hostname.includes('.') || u.hostname === 'localhost' ? u.href : null;
  } catch {
    return null;
  }
}

/** "https://mail.google.com/x" → "Mail" */
export function appName(url) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  const word = host.split('.')[0];
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** The app a query would open (name starts with it), or undefined. */
export const matchApp = (q, apps) => {
  const t = q.trim().toLowerCase();
  return t ? apps.find((a) => a.name.toLowerCase().startsWith(t)) : undefined;
};

/** Where Enter goes: a matching app, a typed address, or a web search. web=true skips apps. */
export function target(q, engine, apps, web = false) {
  const app = !web && matchApp(q, apps);
  if (app) return app.url;
  const url = q.includes('.') && normalizeUrl(q);
  return url || searchUrl(engine, q.trim());
}

/** Data from before modes existed → Chill (as it was) and Work (a separate copy). */
export function migrate(settings, apps) {
  return [
    { id: 'chill', name: 'Chill', settings: { ...settings }, apps: apps.map((a) => ({ ...a })) },
    { id: 'work', name: 'Work', settings: { ...settings }, apps: apps.map((a) => ({ ...a })) },
  ];
}

/* Day is 6am–6pm. dayNight = { night, auto, until }: with auto on, the clock decides,
   except a manual switch (until = the next 6am/6pm) wins until then. */
export const isNightAt = (d) => d.getHours() < 6 || d.getHours() >= 18;

export function nextSwitch(d) {
  const n = new Date(d);
  n.setMinutes(0, 0, 0);
  const h = d.getHours();
  if (h < 6) n.setHours(6);
  else if (h < 18) n.setHours(18);
  else { n.setDate(n.getDate() + 1); n.setHours(6); }
  return n.getTime();
}

export const nightNow = (dn, now) => (dn.auto && !(dn.until > now.getTime()) ? isNightAt(now) : dn.night);

export function formatTime(d, h24, seconds) {
  const pad = (n) => String(n).padStart(2, '0');
  const h = h24 ? pad(d.getHours()) : String(d.getHours() % 12 || 12);
  return `${h}:${pad(d.getMinutes())}${seconds ? ':' + pad(d.getSeconds()) : ''}`;
}
export const amPm = (d) => (d.getHours() < 12 ? 'AM' : 'PM');

/** What each "Same … in all modes" switch keeps equal across modes. The apps themselves always stay per mode. */
export const SYNC_KEYS = {
  wallpaper: ['scene', 'dim', 'blur'],
  settings: ['clock24', 'showSeconds', 'clockFront', 'clockSize', 'clockWeight', 'clockY', 'clockColor', 'followSize',
    'showAmPm', 'ampmSize', 'ampmPos', 'showDate', 'dateSize', 'showSearch', 'showDock', 'appSize'],
};
export function copyKeys(from, to, keys) {
  for (const k of keys) if (k in from) to[k] = from[k];
  return to;
}

/** Move list[from] to the gap before list[slot] (slot counts gaps in the list as it is now: 0…length). */
export function moveItem(list, from, slot) {
  const [item] = list.splice(from, 1);
  list.splice(slot > from ? slot - 1 : slot, 0, item);
  return list;
}

/** A bookmarks folder → a dock group with every web link inside it, subfolders included. */
export function folderToGroup(folder) {
  const links = [];
  (function walk(node) {
    for (const child of node.children || []) {
      if (child.children) { walk(child); continue; }
      const url = normalizeUrl(child.url); // skips bookmarklets (javascript:) and browser pages
      if (url) links.push({ url, name: child.title?.trim() || appName(url) });
    }
  })(folder);
  return { name: folder.title?.trim() || 'Bookmarks', links };
}

/** Folders worth offering from chrome.bookmarks.getTree(): those directly in the bookmarks bar,
    Other bookmarks, etc., that hold at least one web link. */
export function bookmarkFolders(tree) {
  return (tree[0]?.children || [])
    .flatMap((root) => (root.children || []).filter((n) => n.children).map((n) => ({ where: root.title, group: folderToGroup(n) })))
    .filter((f) => f.group.links.length);
}

/** The bookmark folder whose first web link is `url`, as a group, or null. When a whole folder is dragged
    out of the bookmarks bar, the browser hands the page only that first link, so this finds the folder again. */
export function folderStartingWith(tree, url) {
  const want = normalizeUrl(url);
  let found = null;
  (function walk(nodes, depth) {
    for (const n of nodes || []) {
      if (found || !n.children) continue;
      if (depth >= 2) { // depth 0 is the invisible root, 1 is "Bookmarks bar", "Other bookmarks"…
        const group = folderToGroup(n);
        if (want && group.links[0]?.url === want) { found = group; return; }
      }
      walk(n.children, depth + 1);
    }
  })(tree, 0);
  return found;
}

export const GROUP_COLORS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'];

/** Give a group one of the browser's tab-group colours, or none for anything else. */
export function setGroupColor(group, color) {
  if (GROUP_COLORS.includes(color)) group.color = color;
  else delete group.color;
  return group;
}

/** Open browser tab groups (chrome.tabGroups.query) and their tabs (chrome.tabs.query) → dock groups,
    keeping each group's name and colour. Skips browser pages and repeated links. */
export function tabGroupsToGroups(groups, tabs) {
  return groups.map((g) => {
    const links = [], seen = new Set();
    for (const tab of tabs) {
      if (tab.groupId !== g.id) continue;
      const url = normalizeUrl(tab.url);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      links.push({ url, name: shortTitle(tab.title) || appName(url) });
    }
    const color = GROUP_COLORS.includes(g.color) ? g.color : undefined;
    return { name: g.title?.trim() || 'Tab group', ...(color && { color }), links };
  }).filter((g) => g.links.length);
}

/** A page title cut to its first part: "GitHub · Change is constant…" → "GitHub", "Pricing - Vercel" → "Pricing". */
export function shortTitle(title) {
  return String(title || '').split(/\s+[|·–—-]\s+/)[0].trim().slice(0, 40);
}

/** Put `items` into `target`: a group takes them in; a plain app becomes a new group (in its place) holding
    itself and them, the way dropping one server on another makes a folder in Discord. Returns the group. */
export function putInto(list, target, items, name = 'New group') {
  if (target.links) { target.links.push(...items); return target; }
  const group = { name, links: [target, ...items] };
  list[list.indexOf(target)] = group;
  return group;
}

/** After links leave `group`: drop it if empty, or turn it back into a plain app if one link is left.
    Only that group: a one-link group someone just made on purpose stays a group. */
export function tidyGroups(list, group) {
  const i = list.indexOf(group);
  if (i < 0 || !group.links) return list;
  if (!group.links.length) list.splice(i, 1);
  else if (group.links.length === 1) list[i] = group.links[0];
  return list;
}
