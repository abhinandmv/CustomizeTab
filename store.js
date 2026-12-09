// Everything is saved only in this browser (chrome.storage.local).
// shortcut: localStorage fallback exists only so the page can be previewed outside the extension.
const area = globalThis.chrome?.storage?.local;

export async function load(key, fallback) {
  if (area) return (await area.get(key))[key] ?? fallback;
  const v = localStorage.getItem(key);
  return v == null ? fallback : JSON.parse(v);
}

export async function save(key, value) {
  if (area) return area.set({ [key]: value });
  localStorage.setItem(key, JSON.stringify(value));
}

/* Photos are big binary images, so they live in IndexedDB as Blobs (chrome.storage only keeps
   JSON text, about a third bigger, capped at 10 MB). Key: the mode's id.
   Record: { bg: Blob (JPEG), mask: Blob|null (PNG cut-out), edits: Blob|null (brush), light, tol, soft } */
let dbp;
const db = () => (dbp ??= new Promise((resolve, reject) => {
  const r = indexedDB.open('customizetab', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos');
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
}));
async function photos(mode, fn) {
  const t = (await db()).transaction('photos', mode);
  const r = fn(t.objectStore('photos'));
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
  });
}
export const getPhoto = (id) => photos('readonly', (s) => s.get(id)).then((p) => p ?? null);
export const putPhoto = (id, p) => photos('readwrite', (s) => s.put(p, id));
export const deletePhoto = (id) => photos('readwrite', (s) => s.delete(id));

/** "data:image/jpeg;base64,…" (how photos were saved before) → Blob */
export function dataUrlToBlob(url) {
  const [head, b64] = url.split(',');
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) });
}
