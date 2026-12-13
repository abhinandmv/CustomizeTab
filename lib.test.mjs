import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, appName, target, formatTime, matchApp, migrate, isNightAt, nextSwitch, nightNow } from './lib.js';

test('day/night: 6am–6pm is day, and a manual switch holds until the next 6am/6pm', () => {
  const at = (h, m = 0) => new Date(2026, 5, 10, h, m);
  assert.equal(isNightAt(at(5, 59)), true);
  assert.equal(isNightAt(at(6)), false);
  assert.equal(isNightAt(at(17, 59)), false);
  assert.equal(isNightAt(at(18)), true);
  assert.equal(nextSwitch(at(3)), at(6).getTime());
  assert.equal(nextSwitch(at(12, 30)), at(18).getTime());
  assert.equal(nextSwitch(at(22)), new Date(2026, 5, 11, 6).getTime());

  assert.equal(nightNow({ night: true, auto: false }, at(12)), true);          // manual only
  assert.equal(nightNow({ night: true, auto: true, until: 0 }, at(12)), false); // auto: noon is day
  const override = { night: true, auto: true, until: nextSwitch(at(12)) };      // switched to night at noon
  assert.equal(nightNow(override, at(17)), true);   // still night until 6pm
  assert.equal(nightNow({ ...override, night: false }, at(19)), true); // after 6pm the clock decides again
});

test('migrate keeps the old setup as Chill and gives Work its own copy', () => {
  const apps = [{ name: 'Gmail', url: 'https://mail.google.com/' }];
  const [chill, work] = migrate({ scene: 'night' }, apps);
  assert.deepEqual([chill.name, work.name], ['Chill', 'Work']);
  assert.equal(chill.settings.scene, 'night');
  assert.deepEqual(work.apps, apps);
  work.apps[0].name = 'Mail';
  work.settings.scene = 'fog';
  assert.equal(chill.apps[0].name, 'Gmail');
  assert.equal(chill.settings.scene, 'night');
});

test('normalizeUrl accepts sites and rejects unsafe or junk input', () => {
  assert.equal(normalizeUrl('github.com'), 'https://github.com/');
  assert.equal(normalizeUrl('http://localhost:3000/x'), 'http://localhost:3000/x');
  assert.equal(normalizeUrl('javascript:alert(1)'), null);
  assert.equal(normalizeUrl('data:text/html,hi'), null);
  assert.equal(normalizeUrl('hello world'), null);
  assert.equal(normalizeUrl('hello'), null);
  assert.equal(normalizeUrl(''), null);
});

test('appName', () => {
  assert.equal(appName('https://www.youtube.com/'), 'Youtube');
  assert.equal(appName('https://mail.google.com/mail'), 'Mail');
});

test('target: app, then address, then search', () => {
  const apps = [{ name: 'Gmail', url: 'https://mail.google.com/' }];
  assert.equal(target('gm', 'google', apps), 'https://mail.google.com/');
  assert.equal(target('gm', 'google', apps, true), 'https://www.google.com/search?q=gm');
  assert.equal(target('example.com', 'google', apps), 'https://example.com/');
  assert.equal(target('cats & dogs', 'duckduckgo', apps), 'https://duckduckgo.com/?q=cats%20%26%20dogs');
  assert.equal(matchApp('  ', apps), undefined);
});

test('formatTime', () => {
  const d = new Date(2026, 0, 1, 0, 5, 9);
  assert.equal(formatTime(d, false, false), '12:05');
  assert.equal(formatTime(d, true, true), '00:05:09');
  assert.equal(formatTime(new Date(2026, 0, 1, 15, 30), false, false), '3:30');
});

test('amPm', async () => {
  const { amPm } = await import('./lib.js');
  assert.equal(amPm(new Date(2026, 0, 1, 0, 5)), 'AM');
  assert.equal(amPm(new Date(2026, 0, 1, 11, 59)), 'AM');
  assert.equal(amPm(new Date(2026, 0, 1, 12, 0)), 'PM');
});

test('copyKeys copies only the synced group', async () => {
  const { copyKeys, SYNC_KEYS } = await import('./lib.js');
  const from = { scene: 'photo', dim: 0.3, clockSize: 30, showAmPm: true, appSize: 70, engine: 'google' };
  const wall = copyKeys(from, { scene: 'hills', dim: 0, clockSize: 26, appSize: 52 }, SYNC_KEYS.wallpaper);
  assert.deepEqual(wall, { scene: 'photo', dim: 0.3, clockSize: 26, appSize: 52 });
  const set = copyKeys(from, { scene: 'hills', dim: 0, clockSize: 26, appSize: 52 }, SYNC_KEYS.settings);
  assert.deepEqual(set, { scene: 'hills', dim: 0, clockSize: 30, showAmPm: true, appSize: 70 });
  // No key in both groups, so the two switches never fight.
  assert.equal(SYNC_KEYS.wallpaper.filter((k) => SYNC_KEYS.settings.includes(k)).length, 0);
});

test('moveItem drops an item into the gap it was dragged to', async () => {
  const { moveItem } = await import('./lib.js');
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 0, 3), ['b', 'c', 'a', 'd']); // forward: after c
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']); // back to the start
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 1, 4), ['a', 'c', 'd', 'b']); // to the end
  assert.deepEqual(moveItem(['a', 'b', 'c'], 1, 1), ['a', 'b', 'c']);           // its own gap: no change
  assert.deepEqual(moveItem(['a', 'b', 'c'], 1, 2), ['a', 'b', 'c']);           // the gap just after it: no change
});

test('bookmark folders become groups, keeping only web links', async () => {
  const { bookmarkFolders } = await import('./lib.js');
  const tree = [{ children: [
    { title: 'Bookmarks bar', children: [
      { title: 'Loose link', url: 'https://example.com/' },
      { title: 'Study', children: [
        { title: 'LeetCode', url: 'https://leetcode.com/problemset/' },
        { title: '', url: 'https://www.notion.so/' },
        { title: 'Bookmarklet', url: 'javascript:alert(1)' },
        { title: 'Settings', url: 'chrome://settings/' },
        { title: 'Old', children: [{ title: 'MDN', url: 'https://developer.mozilla.org/' }] },
      ] },
      { title: 'Only bad links', children: [{ title: 'x', url: 'javascript:void 0' }] },
      { title: 'Empty', children: [] },
    ] },
    { title: 'Other bookmarks', children: [{ title: ' Reading ', children: [{ title: 'Blog', url: 'http://blog.example.org/' }] }] },
  ] }];
  assert.deepEqual(bookmarkFolders(tree), [
    { where: 'Bookmarks bar', group: { name: 'Study', links: [
      { url: 'https://leetcode.com/problemset/', name: 'LeetCode' },
      { url: 'https://www.notion.so/', name: 'Notion' },
      { url: 'https://developer.mozilla.org/', name: 'MDN' },
    ] } },
    { where: 'Other bookmarks', group: { name: 'Reading', links: [{ url: 'http://blog.example.org/', name: 'Blog' }] } },
  ]);
  assert.deepEqual(bookmarkFolders([]), []);
});

test('a dropped first link finds its bookmark folder again', async () => {
  const { folderStartingWith } = await import('./lib.js');
  const tree = [{ children: [
    { title: 'Bookmarks bar', children: [
      { title: 'YouTube', url: 'https://www.youtube.com/' },
      { title: 'Study', children: [
        { title: 'Old', children: [{ title: 'MDN', url: 'https://developer.mozilla.org/' }] },
        { title: 'LeetCode', url: 'https://leetcode.com/' },
      ] },
    ] },
    { title: 'Other bookmarks', children: [] },
  ] }];
  // the folder's first link (subfolders count, in order)
  assert.equal(folderStartingWith(tree, 'https://developer.mozilla.org/').name, 'Study');
  assert.equal(folderStartingWith(tree, 'https://developer.mozilla.org').links.length, 2); // same link, written differently
  // a link that is in a folder but not first, or loose in the bar, is just a link
  assert.equal(folderStartingWith(tree, 'https://leetcode.com/'), null);
  assert.equal(folderStartingWith(tree, 'https://www.youtube.com/'), null);
  assert.equal(folderStartingWith(tree, 'not a url'), null);
});

test('open tab groups become coloured dock groups', async () => {
  const { tabGroupsToGroups } = await import('./lib.js');
  const groups = [{ id: 7, title: 'Project', color: 'yellow' }, { id: 8, title: '', color: 'nope' }, { id: 9, title: 'Empty', color: 'blue' }];
  const tabs = [
    { groupId: 7, url: 'https://github.com/x', title: 'Repo · GitHub' },
    { groupId: -1, url: 'https://example.com/', title: 'Not in a group' },
    { groupId: 7, url: 'brave://settings/', title: 'Settings' },
    { groupId: 7, url: 'https://github.com/x', title: 'Repo again' },
    { groupId: 8, url: 'https://www.notion.so/', title: '' },
    { groupId: 9, url: 'chrome://newtab/', title: 'New Tab' },
  ];
  assert.deepEqual(tabGroupsToGroups(groups, tabs), [
    { name: 'Project', color: 'yellow', links: [{ url: 'https://github.com/x', name: 'Repo' }] },
    { name: 'Tab group', links: [{ url: 'https://www.notion.so/', name: 'Notion' }] },
  ]);
});

test('shortTitle keeps the first part of a page title', async () => {
  const { shortTitle } = await import('./lib.js');
  assert.equal(shortTitle('GitHub · Change is constant. GitHub keeps you ahead. · GitHub'), 'GitHub');
  assert.equal(shortTitle('Agentic Infrastructure - Vercel'), 'Agentic Infrastructure');
  assert.equal(shortTitle('Pull requests | GitLab'), 'Pull requests');
  assert.equal(shortTitle('Wi-Fi settings'), 'Wi-Fi settings'); // a hyphen inside a word stays
  assert.equal(shortTitle(''), '');
  assert.equal(shortTitle(undefined), '');
});

test('putInto merges two apps into a new group in the target\'s place, or adds to a group', async () => {
  const { putInto } = await import('./lib.js');
  const a = { name: 'A', url: 'https://a.com/' }, b = { name: 'B', url: 'https://b.com/' }, c = { name: 'C', url: 'https://c.com/' };
  const list = [a, b, c];
  list.splice(2, 1); // c is dragged off the dock first
  const g = putInto(list, a, [c]);
  assert.deepEqual(list, [{ name: 'New group', links: [a, c] }, b]);
  assert.equal(list[0], g);
  assert.equal(putInto(list, g, [b]), g);
  assert.deepEqual(g.links, [a, c, b]);
});

test('tidyGroups removes or unwraps only the group a link left', async () => {
  const { tidyGroups } = await import('./lib.js');
  const a = { name: 'A', url: 'https://a.com/' }, b = { name: 'B', url: 'https://b.com/' };
  const empty = { name: 'E', links: [] }, one = { name: 'One', links: [a] }, made = { name: 'New group', links: [b] };
  assert.deepEqual(tidyGroups([empty, made], empty), [made]);
  assert.deepEqual(tidyGroups([one, made], one), [a, made]); // the other one-link group is left alone
  assert.deepEqual(tidyGroups([made], undefined), [made]);
});

test('setGroupColor keeps only the browser\'s tab-group colours', async () => {
  const { setGroupColor } = await import('./lib.js');
  assert.deepEqual(setGroupColor({ name: 'G', links: [] }, 'pink'), { name: 'G', links: [], color: 'pink' });
  assert.deepEqual(setGroupColor({ name: 'G', links: [], color: 'blue' }, ''), { name: 'G', links: [] });
  assert.deepEqual(setGroupColor({ name: 'G', links: [], color: 'blue' }, 'red; x: y'), { name: 'G', links: [] });
});
