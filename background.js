// Toolbar icon: open a new tab with the Customize panel already open.
// The flag lives in session storage (memory only), and newtab.js clears it after one use.
chrome.action.onClicked.addListener(async () => {
  await chrome.storage.session.set({ openSettings: true });
  await chrome.tabs.create({}); // no url = the normal new tab, so the address bar stays empty
});

// While this extension reloads or updates, Brave swaps our open new tabs for its own new tab page.
// Each of our pages checks in here ('tab:<id>'); a tab is crossed off as soon as it loads anything
// else or closes. After a reload or update, the tabs still on the list are sent back to our page.
// Messages and tab events reach this worker in order, so a page's check-in always lands after its own load.
const tabKey = (id) => 'tab:' + id;
const listed = async () => Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith('tab:'));
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg === 'newtab-open' && sender.tab) chrome.storage.local.set({ [tabKey(sender.tab.id)]: true });
});
chrome.tabs.onUpdated.addListener((id, info) => { if (info.status === 'loading') chrome.storage.local.remove(tabKey(id)); });
chrome.tabs.onRemoved.addListener((id) => chrome.storage.local.remove(tabKey(id)));
chrome.runtime.onInstalled.addListener(async () => {
  const keys = await listed();
  await chrome.storage.local.remove(keys);
  // Not tabs.reload: a reload keeps Brave's page. Opening the new tab address again picks our page.
  for (const k of keys) chrome.tabs.update(+k.slice(4), { url: 'chrome://newtab/' }).catch(() => {}); // the tab may be gone
});
// Tab numbers start over in a new browser session: forget the old ones.
chrome.runtime.onStartup.addListener(async () => chrome.storage.local.remove(await listed()));
