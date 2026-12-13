<p align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="CustomizeTab icon: a sun setting behind purple hills">
</p>

<h1 align="center">CustomizeTab</h1>

<p align="center">
  <b>A calm, private new tab for Chrome, Brave and other Chromium browsers.</b><br>
  A big clock tucked behind the hills, skies that turn from day to night, your own photos in 3D,<br>
  and a dock of the few apps you actually use.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Manifest-V3-4285F4" alt="Manifest V3">
  <img src="https://img.shields.io/badge/permissions-2%20%2B%203%20optional-success" alt="2 permissions, plus 3 optional">
  <img src="https://img.shields.io/badge/network%20requests-none-success" alt="No network requests">
  <img src="https://img.shields.io/badge/dependencies-none-success" alt="No dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/day.png" width="49%" alt="CustomizeTab by day: a large clock with a small PM beside it, behind lilac hills under a golden-hour sky with the sun, a short search bar and a dock of apps with two coloured link groups">
  <img src="docs/night.png" width="49%" alt="CustomizeTab at night: the same clock and hills under a starry violet sky with the moon">
</p>

---

## Why

You open a new tab dozens of times a day, usually for a second on the way somewhere else. That second sets the mood. CustomizeTab tries to make it feel like looking out of a window instead of at a dashboard: one picture, the time, and only the things you reach for. Nothing blinks, nothing asks for attention, and nothing leaves your browser.

## Features

**The scene**
- A large clock that sits *behind* the hills, so it feels part of the landscape (or in front, if you prefer)
- Five scenes, each with a day and a night version: **Hills**, **Meadow**, **Mist**, **Desert** and **Ocean**
- A ☀︎/☾ button that sets the sun behind the hills and raises the moon, with the sky fading over and stars appearing
- Optional **day & night by the clock** (day 6am–6pm), and a manual switch still works

**Your own photos, in 3D**
- Upload any photo and make it 3D: the sky stays behind the clock, and the land comes in front
- It works out the sky by itself, and you can fine-tune with **Sky reach**, **Soft edge** and a brush to bring things forward or push them back
- No AI model, no download: it's a few hundred lines of plain JavaScript running in your browser

**Modes**
- **Chill** and **Work** (add as many as you like), each with its own wallpaper, clock style and apps
- Switch with the pills in the top-left corner; the settings panel always shows which mode you're editing
- **Same wallpaper in all modes** and **Same settings in all modes**: two separate switches, so modes can share the clock, date, search bar and dock settings but keep their own wallpaper (or the other way round); each mode always keeps its own apps

**Search and apps**
- A short search bar that widens while you type; start typing anywhere on the page
- Searches Google, DuckDuckGo, Bing, Brave, ChatGPT, Claude or Perplexity
- Typing an app's name and pressing Enter opens that app
- A dock of your own apps with adjustable size; icons come from the browser's own icon cache
- Link groups: one dock tile that opens a dropdown of saved links; make them by hand, or copy your open tab groups (with their colours) or bookmark folders
- Drag and drop to reorder the dock, put apps into groups, or drop in a link from the address bar or a page
- Folders like Discord's: drop one app on another to make a group; tiles glide into place as you move them
- Right-click menu: rename in place, move an app into a group, start a new group, add links, take a link out, or remove
- Group colours: the same 9 colours as browser tab groups, picked when you make a group or any time later

<p align="center">
  <img src="docs/groups.png" width="70%" alt="A link group opened from the dock: a blue Study group showing Notion, LeetCode, Coursera and Wikipedia above a dock with a blue and a purple group tile">
</p>

**Make it yours**
- Clock size, weight, colour, height on screen, 12/24-hour time, seconds
- AM/PM beside the time (the time stays centred), with its own size and position: top, middle or bottom
- Date on or off, with its own size
- **Follow size**: AM/PM and the date grow and shrink with the clock
- Wallpaper dim and blur, show or hide the search bar and dock
- The toolbar icon opens a new tab with the settings panel already open

## Privacy and permissions

CustomizeTab is built so you don't have to trust it: it asks for almost nothing, and everything it saves stays in your browser.

### Permissions it asks for

| Permission | Why |
|---|---|
| `storage` | To save your settings, modes and apps in this browser. |
| `favicon` | To show app icons from the browser's **own** icon cache, without contacting any website. |
| `bookmarks` *(optional)* | Only if you use **+ → Group of links → Bookmarks** or **Allow whole folders**. The browser asks you first, and CustomizeTab only **reads** your bookmark folders to copy them into groups; it never changes them. Not requested at install. You can take it back any time on the extension's details page. |
| `tabGroups` and `tabs` *(optional)* | Only if you use **+ → Group of links → Tab groups**. They let CustomizeTab read your **open** tab groups' names and colours and the addresses of the tabs inside them. The browser words `tabs` as "Read your browsing history" because it could see any open tab's address; CustomizeTab reads only tabs inside tab groups, only when you click, and keeps just the groups you tick. Not requested at install. |

**It does not ask for** access to the websites you visit (`host_permissions`), history, cookies, downloads or location, and it only asks about bookmarks or tabs if you choose to import from them. It injects nothing into other pages (no content scripts) and loads no remote code.

### What it stores, and where

| What | Where | Leaves your browser? |
|---|---|---|
| Modes: names, look settings, apps and link groups (including any copied from bookmarks) | `chrome.storage.local` (`modes`, `activeMode`) | No |
| Day/night setting | `chrome.storage.local` (`dayNight`) | No |
| Your photos and their 3D cut-outs | IndexedDB, database `customizetab` | No |
| A one-time "open settings" note when you click the toolbar icon | `chrome.storage.session` (memory only, cleared when the browser closes) | No |

There is **no account, no server, no analytics and no tracking**. Nothing is synced between devices.

### Network

The extension makes **no network requests**. You leave the page only when you choose to: pressing Enter in the search bar goes to the search engine you picked, and clicking an app opens it.

You can check this yourself. This finds every way a page can talk to the network, and only search-engine and app links show up:

```bash
grep -nE "fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?://" *.js manifest.json newtab.html
```

### Deleting your data

Remove the extension from your browser's extensions page, and everything it saved is deleted with it. To delete just a photo, use **Remove photo** in the settings panel.

## Install

CustomizeTab isn't in an extension store, so you load it yourself. It takes about a minute.

1. **Get the code.** Either clone it:
   ```bash
   git clone https://github.com/abhinandmv/CustomizeTab.git
   ```
   or click **Code → Download ZIP** on this page and unzip it. Keep the folder somewhere it can stay, because the browser loads the extension from it.
2. **Open your browser's extensions page:**

   | Browser | Address |
   |---|---|
   | Chrome, Arc | `chrome://extensions` |
   | Brave | `brave://extensions` |
   | Edge | `edge://extensions` |
   | Opera | `opera://extensions` |
   | Vivaldi | `vivaldi://extensions` |

3. **Turn on Developer mode** (a switch in the top-right corner; bottom-left in Edge).
4. Click **Load unpacked** and choose the folder that contains `manifest.json`.
5. **Open a new tab.** If the browser asks whether to keep the changed new tab page, choose **Keep it**.
6. Optional: pin the icon from the puzzle-piece menu. Clicking it opens the settings panel.

**Updating:** run `git pull` (or download the ZIP again over the old folder), then press **↻ reload** on the CustomizeTab card in the extensions page. Your settings, modes and photos are kept, because they live in the browser, not in the folder. New tabs you already had open switch back to CustomizeTab on their own after the reload.

**Removed another new-tab extension?** The browser may show its own new tab page in tabs that were already open. Reload those tabs once (or open a new one) and CustomizeTab is back.

Firefox and Safari aren't supported.

## Using it

| To… | Do this |
|---|---|
| Search | Start typing anywhere, or press `/` |
| Open the top matching app | `Enter` |
| Search the web instead | `Shift` + `Enter` |
| Clear the search, close a panel | `Esc` |
| Switch mode | Click **Chill**, **Work** or your own mode in the top-left corner |
| Add a mode | **+** next to the modes (copies the current one) |
| Switch day and night | The ☀︎/☾ button next to the settings gear |
| Add an app | **+** in the dock, then paste a link |
| Remove an app | Right-click it → **Remove**, or use the list in settings |
| Move an app into a group | Right-click it → **Move to group**, or drag it onto the middle of the group |
| Make a group of links | **+** in the dock → **Group of links** → **Type links**, one box per link |
| Open a link in a group | Click the group, then the link |
| Reorder apps | Drag a tile to the left or right edge of another tile; a bar shows where it lands |
| Make a group from two apps | Drag one app onto the middle of another, then type a name (or right-click an app → **New group**) |
| Rename an app or group | Right-click it and click its name at the top of the menu, or click a group's name at the top of its dropdown |
| Change a group's colour | Right-click it → **Edit**, or click the colour dot next to its name in the dropdown |
| Add several links to a group | Right-click it → **＋ Add links**, one box per link |
| Take a link out of a group | Drag it from the dropdown onto the dock, or right-click it → **Take out of group**. A group left with one link turns back into an app. |
| Add a link from anywhere | Drag it from the address bar, a bookmark or a page onto a group or the dock |
| Turn bookmark folders into groups | **+** → **Group of links** → **Bookmarks** and tick the folders, or drag a folder from the bookmarks bar onto the dock or a group. The browser passes only a folder's first link, so CustomizeTab asks whether you meant the whole folder (this needs the optional bookmarks access). |
| Turn tab groups into groups | Click the groups in the browser's bar so they open, then **+** → **Group of links** → **Tab groups** and tick them. Closed saved groups can't be read by extensions. |
| Rename or reorder apps | Settings → Apps |

### Making a photo 3D

1. Open settings (the gear) → **Wallpaper** → **Upload photo**.
2. The **Make it 3D** editor opens, and the clock should already sit behind the land.
3. If bits of sky still cover the clock, raise **Sky reach**. If the sky swallows hills, lower it.
4. Use **Soft edge** to blend the outline.
5. To fix the rest, pick **Bring forward** or **Push back** and paint on the photo. **Show what's in front** tints the front part so you can see what you're doing.
6. **Save**. You can reopen it any time with **Make it 3D** in settings.

Photos with a clear sky above land (mountains, hills, a city skyline) work best. Trees reaching the top edge, or a hazy horizon, usually need a little brushing.

## Build on it with an AI coding agent

CustomizeTab is small, has no build step and no dependencies, so it's a good fit for AI coding agents such as Claude Code, Cursor or GitHub Copilot. Some prompts to start from:

**Install it**
> Clone https://github.com/abhinandmv/CustomizeTab and walk me through loading it as an unpacked extension in my browser.

**Add a scene**
> In CustomizeTab, add a new scene called "Snow" with a day and a night look, following how the other scenes are defined in the `SCENES` table in `newtab.js`. Check it in both day and night.

**Change a default**
> In CustomizeTab, make 24-hour time the default and change the default apps in the dock to the ones I use.

**Add a feature, safely**
> Add a small to-do list to CustomizeTab. Keep it fully local, don't add any permissions, and add tests for any new logic.

### Notes for agents

- **No build step.** The browser runs the files as they are. Reload the extension to see changes.
- **Where things live:**
  - scenes and their day/night looks: the `SCENES` table in `newtab.js`
  - default settings: `DEFAULTS` in `newtab.js`
  - pure logic: `lib.js` (URLs, search, time, modes) and `cutout.js` (3D photos), both tested
  - storage: `store.js`
- **Keep it private:** don't add `host_permissions`, content scripts, remote scripts, analytics or network requests, and don't widen `permissions` in `manifest.json` without a clear reason in the pull request.
- **Test:** run `node --test` before and after a change, and add a test for new logic.
- **Saved data:** old saved data must keep loading. Saved data has migrations in `newtab.js` (older scene names, photos moved from `chrome.storage` to IndexedDB). Follow the same pattern if you change what's stored.

## Project structure

```
CustomizeTab/
├── manifest.json        Extension manifest (Manifest V3): new tab override, 2 permissions + 3 optional
├── background.js        Toolbar icon → opens a new tab with settings open
├── newtab.html          The page: scene layers, clock, search, dock, settings, 3D editor
├── newtab.css           All styles
├── newtab.js            Scenes, modes, day/night, settings, apps, 3D editor
├── lib.js               Pure helpers: URLs, search targets, time, day/night rules, migrations
├── cutout.js            Pure 3D-photo logic: sky fill, land, soft edge, brush
├── store.js             Storage: chrome.storage for settings, IndexedDB for photos
├── lib.test.mjs         Tests for lib.js
├── cutout.test.mjs      Tests for cutout.js
├── icons/               Extension icons (icon.svg is the source)
└── docs/                Screenshots for this README
```

## Development

You need [Node.js](https://nodejs.org) 18 or newer, but only to run the tests: nothing gets installed.

```bash
node --test
```

To try a change, edit the files and press **↻ reload** on CustomizeTab in your browser's extensions page, then open a new tab.

## Contributing

Issues and pull requests are welcome. A few principles keep CustomizeTab what it is:

- **Calm first:** new things should stay quiet until they're needed.
- **Private by design:** everything stays in the browser, with no new permissions unless there's no other way.
- **Small and readable:** plain HTML, CSS and JavaScript with no framework and no build step.

## License

[MIT](LICENSE)
