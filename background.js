// Toolbar icon: open a new tab with the Customize panel already open.
// The flag lives in session storage (memory only), and newtab.js clears it after one use.
chrome.action.onClicked.addListener(async () => {
  await chrome.storage.session.set({ openSettings: true });
  await chrome.tabs.create({}); // no url = the normal new tab, so the address bar stays empty
});
