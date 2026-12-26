"use strict";
// The system is the only media library. IndexedDB contains only user decisions.
const marks = new Map(),
  requests = new Map();
let ticket = 0,
  busyScan = false,
  accessState = "loading",
  wallLimit = 180,
  epoch = 0,
  byAsset = new Map();
function openDB() {
  return new Promise((ok, fail) => {
    const req = indexedDB.open("LumaDirect", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("config");
      req.result.createObjectStore("annotations");
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}
function read(store, key) {
  return new Promise((ok, fail) => {
    const table = db.transaction(store).objectStore(store);
    const req = key ? table.get(key) : table.getAll();
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}
function annotation(p) {
  const a = { id: p.id };
  for (const key of [
    "manualPlace","autoPlace",
    "fav",
    "trash",
    "tags",
    "people",
    "labels",
    "faces",
    "analyzed", "sceneVersion","faceVersion","visual","fixedFaces","fixedLabels","stampAI",
    "adj",
    "note",
  ])
    if (p[key] != null) a[key] = p[key];
  if (p.place && (p.customLocation || p.place !== Places.locate(p.lat, p.lon)))
    a.place = p.place;
  if (p.customLocation)
    Object.assign(a, { customLocation: true, lat: p.lat, lon: p.lon });
  if (p.timeSource === "manual")
    Object.assign(a, { timeSource: "manual", date: p.date, time: p.time });
  return a;
}
async function save(changed = []) {
  const entries = changed.map(annotation);
  await new Promise((ok, fail) => {
    const tx = db.transaction(["config", "annotations"], "readwrite");
    tx.oncomplete = ok;
    tx.onabort = () => fail(tx.error);
    tx.objectStore("config").put({ prefs, albums }, "state");
    for (const a of entries) tx.objectStore("annotations").put(a, a.id);
  });
  for (const a of entries) marks.set(a.id, a);
}
window.albumReply = (n, value) => {
  const cb = requests.get(n);
  if (cb) {
    requests.delete(n);
    cb(value);
  }
};
function nativeCall(op, id = "") {
  if (window.webkit?.messageHandlers?.library)
    return window.webkit.messageHandlers.library.postMessage({
      op,
      id: String(id),
    });
  if (!window.LocalAlbum) return Promise.reject(Error("请从移动客户端打开"));
  return new Promise((ok, fail) => {
    const n = ++ticket,
      timer = setTimeout(() => {
        requests.delete(n);
        fail(Error("操作超时"));
      }, 120000);
    requests.set(n, (value) => {
      clearTimeout(timer);
      ok(value);
    });
    window.LocalAlbum.call(n, op, String(id));
  });
}
function entryFromAsset(raw) {
  const {
    id,
    name,
    taken,
    modified,
    added,
    folder,
    w,
    h,
    size,
    video,
    seconds,
  } = raw;
  const folders = raw.folders?.length ? raw.folders : [folder || "本机相册"];
  // The bridges use zero for missing values. Dates in 1960–1969 are negative.
  const meta = Number.isFinite(taken) && taken !== 0 ? { DateTimeOriginal: new Date(taken) } : {};
  const time = CaptureTime.resolve({
    meta,
    name,
    folder: [raw.path, ...folders].find((f) => CaptureTime.folderDate(f)),
    modified: modified > 0 ? modified : null,
    created: added > 0 ? added : null,
  }) || { date: "", time: "", timeSource: "unknown" };
  if (time.timeSource === "DateTimeOriginal") time.timeSource = "system";
  const saved = marks.get(id);
  const stampAI=[size,modified,w,h].join("-");
  if(saved?.stampAI && saved.stampAI!==stampAI){
    delete saved.visual; delete saved.sceneVersion; delete saved.faceVersion;
    if(!saved.fixedLabels) delete saved.labels;
    if(!saved.fixedFaces) delete saved.faces;
    saved.analyzed=false;
  }
  if (saved && CaptureTime.future(saved.date)) {
    delete saved.date;
    delete saved.time;
    delete saved.timeSource;
  }
  const sec = Math.floor(seconds || 0);
  const item = {
    id,
    name,
    folders,
    folder: folders[0],
    w,
    h,
    video: !!video,
    size,
    added: added || taken || modified || 0,
    duration: sec
      ? Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0")
      : "",
    people: [],
    tags: [],
    place: "",
    camera: "",
    fav: !!raw.favorite,
    lat: window.LocalAlbum && !prefs.locate ? undefined : raw.lat,
    lon: window.LocalAlbum && !prefs.locate ? undefined : raw.lon,
    ...time,
    ...marks.get(id),stampAI,
  };
  Places.refresh(item);
  return item;
}
function manageAccess() {
  modal(
    "照片访问权限",
    '<p class="note">只浏览系统授权的照片和视频。光屿不保存照片、视频或缩略图文件，不会删除或修改系统原件。</p>' +
      (accessState === "full"
        ? ""
        : textbtn("authorize", "选择允许访问的项目", "primary")) +
      textbtn("osSettings", "打开系统权限设置", "btn") +
      textbtn("refresh", "重新读取相册", "btn"),
  );
}
function accessPage() {
  visible = [];
  stories = [];
  $("#hero").innerHTML = "";
  $("#heading").innerHTML = "<h1>本机相册</h1>";
  const waiting = busyScan || accessState === "loading";
  $("#wall").innerHTML =
    '<div class="access"><img src="assets/icon.svg" alt=""><h2>' +
    (waiting
      ? "正在读取系统相册"
      : accessState === "error"
        ? "暂时无法读取相册"
        : accessState === "limited"
          ? "尚未选中可访问的项目"
          : "打开本机照片") +
    "</h2><p>直接浏览手机中的照片和视频。原件保留在系统相册，光屿仅保存整理信息。</p>" +
    (waiting
      ? ""
      : (accessState === "error"
          ? textbtn("refresh", "重试", "primary")
          : textbtn("authorize", "允许访问照片", "primary")) +
        textbtn("osSettings", "系统设置", "link")) +
    "</div>";
  batch();
}
function addAccessNote() {
  if (accessState === "limited" && route.page === "all")
    $("#heading").insertAdjacentHTML(
      "beforeend",
      '<button data-do="manageAccess" class="accessHint">仅显示已授权项目　·　管理权限</button>',
    );
}
async function refreshLibrary(
  authorize = false,
  manual = false,
  first = false,
) {
  if (busyScan || aiBusy) return;
  busyScan = true;
  if (dialog.open && manual) dialog.close();
  if (!items.length) render();
  let current = active?.id;
  try {
    const asked = first && (await read("config", "asked"));
    if (authorize || (first && !asked)) {
      await nativeCall("authorize");
      await new Promise((ok, fail) => {
        const tx = db.transaction("config", "readwrite");
        tx.objectStore("config").put(true, "asked");
        tx.oncomplete = ok;
        tx.onabort = fail;
      });
    }
    const info = await nativeCall("scan");
    if (!info || !Number.isInteger(info.total)) throw Error("扫描失败");
    const next = [];
    while (next.length < info.total) {
      const rows = await nativeCall("page", next.length);
      if (!rows?.length) throw Error("目录变化");
      for (const raw of rows) next.push(entryFromAsset(raw));
    }
    items = next;
    accessState = info.access;
    if (window.LocalAlbum && info.canLocate && prefs.locate)
      setTimeout(() => locateMedia(epoch), 0);
  } catch (err) {
    console.warn(err);
    items = [];
    accessState = "error";
  } finally {
    busyScan = false;
  }
  epoch++;
  byAsset = new Map(items.map((x) => [x.id, x]));
  selected.clear();
  selecting = false;
  wallLimit = 180;
  if (active) {
    release();
    slide(false);
    viewer.hidden = true;
    viewer.innerHTML = "";
    active = null;
    sequence = [];
  }
  if (!items.length) {
    route = { page: "all" };
    query.value = "";
    filter = "all";
  }
  render();
  if (current && visible.some((p) => p.id === current)) openViewer(current);
  if (manual && accessState !== "error")
    notify("已读取 " + items.length + " 项");
}
let wakeTimer;
window.libraryForeground = () => {
  clearTimeout(wakeTimer);
  wakeTimer = setTimeout(() => {
    if (!db || busyScan) return;
    if (aiBusy) {
      stopAI = true;
      window.libraryForeground();
      return;
    }
    refreshLibrary();
  }, 300);
};
// Image requests are limited to visible cells. Drop the image when its cell leaves the viewport.
const placeholder =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12'%3E%3C/svg%3E#";
function thumb(p) {
  return placeholder + encodeURIComponent(p.id);
}
async function imageSource(p, large) {
  if (window.LocalAlbum)
    return (large ? "full/" : "preview/") + encodeURIComponent(p.id);
  const result = await nativeCall(large ? "full" : "preview", p.id);
  if (typeof result !== "string" || !result) throw Error("本机原件不可用");
  return "data:image/jpeg;base64," + result;
}
const waiting = new Set();
let running = 0;
const observer = new IntersectionObserver(
  (entries) => {
    for (const { target: el, isIntersecting } of entries) {
      if (isIntersecting) {
        if (!el.dataset.loaded) waiting.add(el);
      } else {
        waiting.delete(el);
        if (el.dataset.loaded) {
          delete el.dataset.loaded;
          el.src = placeholder + el.dataset.key;
        }
      }
    }
    pump();
  },
  { rootMargin: "220px" },
);
function pump() {
  while (running < 3 && waiting.size) {
    const img = waiting.values().next().value;
    waiting.delete(img);
    if (!img.isConnected || img.dataset.loaded) continue;
    const p = byAsset.get(decodeURIComponent(img.dataset.key));
    if (!p) continue;
    const generation = epoch;
    img.dataset.loaded = "1";
    running++;
    (async () => {
      try {
        const url = await imageSource(p, false);
        if (!img.isConnected || !img.dataset.loaded || generation !== epoch)
          return;
        img.src = url;
        await img.decode();
      } catch {
        if (img.dataset.loaded && generation === epoch) {
          img.src = placeholder + img.dataset.key;
          img.alt = "原件不可用";
        }
      } finally {
        running--;
        pump();
      }
    })();
  }
}
function observeThumbs() {
  observer.disconnect();
  waiting.clear();
  for (const img of $$("img")) {
    const src = img.getAttribute("src") || "";
    if (!img.dataset.key && src.startsWith(placeholder))
      img.dataset.key = src.slice(placeholder.length);
    if (img.dataset.key) observer.observe(img);
  }
}

let readingGPS = false;
async function locateMedia(generation) {
  if (readingGPS || busyScan || generation !== epoch) return;
  readingGPS = true;
  const todo = items.filter(
    (p) => !p.customLocation && !Number.isFinite(p.lat),
  );
  let count = 0;
  try {
    for (
      let i = 0;
      i < todo.length && epoch === generation && !busyScan && prefs.locate;
      i += 12
    ) {
      const points = await nativeCall(
        "positions",
        JSON.stringify(todo.slice(i, i + 12).map((p) => p.id)),
      );
      if (epoch !== generation || busyScan || !prefs.locate) return;
      for (const [id, point] of Object.entries(points || {})) {
        const p = byAsset.get(id);
        if (!p || p.customLocation) continue;
        p.lat = point.lat;
        p.lon = point.lon;
        Places.refresh(p);
        count++;
      }
      await new Promise((r) => setTimeout(r, 16));
    }
    if (epoch === generation && !busyScan) {
      if (count) render();
      if (todo.length && count) notify("已读取 " + count + " 项拍摄位置");
    }
  } catch (e) {
    console.warn(e);
  } finally {
    readingGPS = false;
    if (epoch !== generation && !busyScan && prefs.locate) locateMedia(epoch);
  }
}
