// Directory and copy libraries share the UI but never share original files.
let linked = 0,
  roots = [],
  shelf = {},
  pageOffset = 0,
  lastQuery = "",
  requestId = 0,
  displayKey = "",
  busyScan = false;
const pageSize = 100,
  remote = (op, arg) => window.localFiles.run(op, arg);
const sourceUrl = (p, motion = false) =>
  "luma-media://library/" + p.id + (motion ? "?live" : "");
const rootName = (r) =>
  r?.dir.split(/[\\/]/).filter(Boolean).at(-1) || "关联目录";
const placeholder =
  "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22%3E%3Crect width=%2264%22 height=%2264%22 fill=%22%23dbe2ef%22/%3E%3C/svg%3E#";
let previews = new Map(),
  queue = [],
  running = 0;
const cacheKey = (p) => (p.video ? "" : "exif1-") + p.id + "-" + p.mtime + "-" + p.size;
async function original(p, motion = false) {
  if (p.linked && !motion && !p.video) {
    const ext = p.name.split(".").pop().toLowerCase();
    return new Blob([await remote("bytes", p.id)], {
      type: "image/" + (ext === "jpg" ? "jpeg" : ext),
    });
  }
  if (p.linked) {
    const r = await fetch(sourceUrl(p, motion));
    if (!r.ok) throw Error("原文件离线");
    return r.blob();
  }
  return read("media", p.id + (motion ? ":live" : ""));
}
// Only inspect legacy copies as they enter the viewport. Merge thumbnail-only
// changes with the latest record so a concurrent edit or deletion wins.
const checkingCopies = new WeakMap();
async function refreshCopy(p) {
  try {
    const file = await original(p);
    if (!file) return storedThumb(p);
    const patch = { orientation: await photoOrientation(file) };
    if (patch.orientation !== 1) {
      const { thumb, w, h } = await mediaInfo(new File([file], p.name, {type:"image/jpeg"}));
      Object.assign(patch, { thumb, w, h });
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction("photos", "readwrite");
      const store = tx.objectStore("photos");
      const req = store.get(p.id);
      req.onsuccess = () => {
        if (req.result) store.put({ ...req.result, ...patch }, p.id);
      };
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
    if (patch.thumb && thumbURLs.has(p.id)) {
      URL.revokeObjectURL(thumbURLs.get(p.id));
      thumbURLs.delete(p.id);
    }
    Object.assign(p, patch);
  } catch (error) {
    console.warn("保留已有缩略图", error);
  } finally {
    checkingCopies.delete(p);
  }
  return storedThumb(p);
}
async function getPreview(p) {
  if (!p.linked) {
    if (!needsOrientation(p)) return storedThumb(p);
    if (!checkingCopies.has(p)) checkingCopies.set(p, refreshCopy(p));
    return checkingCopies.get(p);
  }
  const k = cacheKey(p);
  if (previews.has(k)) return previews.get(k);
  const task = (async () => {
    let cached = await read("thumbs", p.id);
    if (cached?.k !== k) {
      const file = p.video
        ? { name: p.name, type: "video/mp4" }
        : new File([await original(p)], p.name, { type: "image/jpeg" });
      const info = await mediaInfo(file, true, p.video ? sourceUrl(p) : "");
      cached = {
        k,
        thumb: info.thumb,
        w: info.w,
        h: info.h,
        duration: info.duration,
        root: p.root,
      };
      await write([["thumbs", p.id, cached]]).catch(() => {});
    }
    Object.assign(p, { w: cached.w, h: cached.h, duration: cached.duration });
    return URL.createObjectURL(cached.thumb);
  })();
  previews.set(k, task);
  try {
    return await task;
  } catch (e) {
    previews.delete(k);
    throw e;
  }
}
const observer = new IntersectionObserver(
  (entries) => {
    for (const e of entries)
      if (e.isIntersecting) {
        observer.unobserve(e.target);
        queue.push(e.target);
      }
    pump();
  },
  { rootMargin: "320px" },
);
async function pump() {
  while (running < 2 && queue.length) {
    const img = queue.shift();
    if (!img.isConnected) continue;
    const p = byId(img.getAttribute("src")?.split("#").at(-1));
    if (!p) continue;
    running++;
    getPreview(p)
      .then((url) => {
        if (!img.isConnected) return;
        img.src = url;
        const d = img.parentNode.querySelector(".duration");
        if (d && p.video) d.innerHTML = icon("play") + (p.duration || "视频");
      })
      .catch((e) => {
        console.warn("Thumbnail failed", p.name, e.message);
        img.classList.add("missing");
        img.parentNode.title = "原件离线或无法解码 · " + p.name;
      })
      .finally(() => {
        running--;
        pump();
      });
  }
}
function observeThumbs() {
  observer.disconnect();
  queue = [];
  const keep = new Set(
    [...visible, ...sequence].filter((p) => p.linked).map(cacheKey),
  );
  for (const [k, task] of previews)
    if (!keep.has(k)) {
      previews.delete(k);
      task.then((u) => URL.revokeObjectURL(u)).catch(() => {});
    }
  for (const img of $$('img[src^="data:image/svg+xml,"]'))
    if (img.getAttribute("src").startsWith(placeholder))
      observer.observe(img);
}
async function refreshRoots() {
  if (window.localFiles) {
    roots = await remote("roots");
    if (linked && !roots.some((r) => r.id === linked)) linked = 0;
  }
}
async function switchLibrary(id) {
  linked = Number(id);
  prefs.root = linked;
  shelf = {};
  displayKey = lastQuery = "";
  pageOffset = 0;
  requestId++;
  past = [];
  future = [];
  if (dialog.open) dialog.close();
  go("all", null, false);
  await save();
}
async function sources() {
  await refreshRoots();
  modal(
    "切换图库",
    btn(
      "library",
      "images",
      "内置图库",
      "option",
      "副本图库" + (!linked ? "　✓" : ""),
      0,
    ) +
      roots
        .map(
          (r) =>
            '<div class="row">' +
            btn(
              "library",
              "folder",
              r.dir,
              "option",
              '<div class="truncate"><b>' +
                esc(rootName(r)) +
                (r.id === linked ? "　✓" : "") +
                "</b><small>" +
                esc(r.dir) +
                "</small></div>",
              r.id,
            ) +
            btn("scan", "refreshCw", "增量扫描", "icon", "", r.id) +
            btn("unlink", "x", "解除关联", "icon", "", r.id) +
            "</div>",
        )
        .join("") +
      btn("link", "folderPlus", "关联目录", "option on", "关联本机目录") +
      '<p class="note">关联目录会建立本地索引并按需缓存缩略图。点击刷新图标扫描新增、修改及移走的文件。只有在回收站确认永久删除后，才会删除磁盘原件。</p>',
  );
}
window.localFiles?.progress((s) => {
  if ($("#scanNum"))
    $("#scanNum").textContent =
      "扫描中 · " + s.total + " 项，跳过 " + s.skipped + " 项";
});
async function scanRoot(id) {
  if (importing || busyScan || aiBusy) return notify("请等待当前任务结束");
  busyScan = true;
  if (dialog.open) dialog.close();
  const el = $("#progress");
  el.hidden = false;
  el.innerHTML =
    '<span id="scanNum">正在检查目录…</span> ' +
    textbtn("cancelScan", "停止", "stop");
  try {
    const s = await remote("scan", Number(id));
    await refreshRoots();
    if (active) exitViewer();
    await switchLibrary(id);
    notify(
      (s.cancelled ? "已停止 · " : "扫描完成 · ") +
        "新增 " +
        s.created +
        " · 更新 " +
        s.changed +
        " · 离线 " +
        s.missing +
        " · 跳过 " +
        s.skipped +
        (s.errors ? " · 读取失败 " + s.errors : ""),
    );
  } catch (e) {
    notify("目录离线或不可读，原索引已保留");
    console.warn(e);
  } finally {
    el.hidden = true;
    el.innerHTML = "";
    busyScan = false;
  }
}
function getPage() {
  const a = albums.find((a) => route.page === "album" && route.key === a.id);
  let q = {
    root: linked,
    ...route,
    sort,
    filter,
    query: parseSearch((a?.rule || "") + " " + query.value),
    ids: a && !a.rule ? a.ids : undefined,
    limit: pageSize,
    mode: route.page === "map" ? "map" : undefined,
  };
  const signature = JSON.stringify(q);
  if (lastQuery !== signature) {
    lastQuery = signature;
    pageLanding = null;
    restoreScroll = null;
    pageOffset = 0;
  }
  const key = signature + ":" + pageOffset;
  if (displayKey === key) return false;
  const serial = ++requestId;
  displayKey = "";
  visible = [];
  $("#hero").innerHTML = "";
  $("#wall").innerHTML = '<div class="empty">正在读取目录…</div>';
  $("#heading").innerHTML = "";
  $("#batch").hidden = true;
  remote("page", { ...q, offset: pageOffset })
    .then((result) => {
      if (serial !== requestId || !linked) return;
      if (pageOffset && pageOffset >= result.total) {
        pageOffset = 0;
        return render();
      }
      shelf = result;
      displayKey = key;
      render();
      if (pageLanding || restoreScroll !== null) {
        edgeLock = performance.now() + 440;
        main.scrollTop =
          pageLanding === "end" ? main.scrollHeight : restoreScroll || 0;
        lastY = main.scrollTop;
        pageLanding = null;
        restoreScroll = null;
      }
    })
    .catch((e) => {
      console.error(e);
      if (serial === requestId)
        $("#wall").textContent = "无法读取索引，请重新扫描目录。";
    });
  return true;
}
function pager() {
  $("#pages")?.remove();
  if (!linked || shelf.total <= pageSize) return;
  const n = Math.ceil(shelf.total / pageSize),
    i = pageOffset / pageSize + 1;
  const box = document.createElement("div");
  box.id = "pages";
  box.className = "row";
  box.innerHTML =
    btn("gotoPage", "chevronLeft", "上一页", "icon", "", i - 1) +
    '<span>第 <input id="pageNum" type="number" min="1" max="' +
    n +
    '" value="' +
    i +
    '"> / ' +
    n +
    " 页</span>" +
    btn("gotoPage", "chevronRight", "下一页", "icon", "", i + 1) +
    textbtn("gotoPage", "跳转", "btn");
  box.firstElementChild.disabled = i === 1;
  box.children[2].disabled = i === n;
  $("#heading").after(box);
}
function jumpPage(page) {
  const n = Math.max(
    1,
    Math.min(Math.ceil(shelf.total / pageSize), Math.floor(+page) || 1),
  );
  pageOffset = (n - 1) * pageSize;
  finish();
  main.scrollTop = 0;
}
function linkedCards() {
  $("#wall").innerHTML =
    '<div class="cards ' +
    route.page +
    '">' +
    shelf.groups
      .map(({ cover, label, count }) =>
        btn(
          "group",
          null,
          label,
          "card",
          '<img src="' +
            thumb(cover) +
            '" alt=""><b>' +
            esc(label) +
            "</b><span>" +
            count +
            " 个项目</span>",
          label,
        ),
      )
      .join("") +
    "</div>";
}
function clearCache(root) {
  return new Promise((ok, fail) => {
    const t = db.transaction("thumbs", "readwrite"),
      r = t.objectStore("thumbs").openCursor();
    r.onsuccess = () => {
      const cur = r.result;
      if (!cur) return;
      if (cur.value.root === root) cur.delete();
      cur.continue();
    };
    t.oncomplete = ok;
    t.onabort = () => fail(t.error);
  });
}
async function folderAction(act, v) {
  switch (act) {
    case "gotoPage":
      jumpPage(v || $("#pageNum").value);
      break;
    case "sources":
      await sources();
      break;
    case "library":
      await switchLibrary(v);
      break;
    case "link": {
      if (busyScan || importing) break;
      const id = await remote("choose");
      if (id) await scanRoot(id);
      break;
    }
    case "scan":
      await scanRoot(v || linked);
      break;
    case "cancelScan":
      await remote("cancel");
      break;
    case "unlink":
      modal(
        "解除目录关联？",
        "<p>将移除该目录的索引、缩略图及本地整理信息。原文件保留在原处。</p>" +
          textbtn("unlinkYes", "解除关联", "btn danger", v),
      );
      break;
    case "unlinkYes":
      await remote("remove", +v);
      await clearCache(+v);
      albums = albums.filter((a) => a.root !== +v);
      await refreshRoots();
      await switchLibrary(linked);
      break;
    default:
      return false;
  }
  return true;
}

// Move only in the direction of the user's scroll. Ignore the scroll events
// created by swapping the wall and positioning the previous page at its end.
let edgeLock = 0,
  lastY = 0,
  restoreScroll = null,
  pageLanding = null;
function turnEdge(direction) {
  if (
    !linked ||
    !displayKey ||
    !direction ||
    active ||
    dialog.open ||
    !pop.hidden ||
    selecting ||
    selected.size ||
    (aiBusy && !aiBackground) ||
    route.page === "map" ||
    !$("#pages") ||
    performance.now() < edgeLock
  )
    return;
  const atBoundary =
    direction < 0
      ? main.scrollTop <= 1
      : main.scrollHeight - main.clientHeight - main.scrollTop <= 1;
  if (
    !atBoundary ||
    (direction < 0 ? pageOffset === 0 : pageOffset + pageSize >= shelf.total)
  )
    return;
  edgeLock = performance.now() + 440;
  pageLanding = direction < 0 ? "end" : "start";
  jumpPage(pageOffset / pageSize + 1 + direction);
}
function listenEdges() {
  main.addEventListener(
    "scroll",
    () => {
      const y = main.scrollTop,
        delta = y - lastY;
      lastY = y;
      if (delta) turnEdge(Math.sign(delta));
    },
    { passive: true },
  );
  main.addEventListener(
    "wheel",
    (e) => {
      if (
        !e.ctrlKey &&
        !e.target.closest("input,#atlas") &&
        Math.abs(e.deltaY) > Math.abs(e.deltaX)
      )
        turnEdge(Math.sign(e.deltaY));
    },
    { passive: true },
  );
}

let copying = false,
  copyItems = [];
async function copyFiles(rows, mode) {
  if (copying || !rows.length) return;
  copying = true;
  const send = window.localFiles.copy;
  let count = 0,
    started = false;
  try {
    started = await send("begin", mode);
    if (!started) return;
    for (const p of rows) {
      try {
        if (!p.linked) {
          for (const motion of p.live ? [false, true] : [false]) {
            const blob = p.demo
              ? await (await fetch(asset(p.demo))).blob()
              : await original(p, motion);
            if (!blob) throw Error("原件不可用");
            await send("open", motion ? p.clipName : p.name);
            const step = 4 * 1024 * 1024;
            for (let i = 0; i < blob.size; i += step)
              await send("chunk", await blob.slice(i, i + step).arrayBuffer());
          }
        }
        await send("commit", p.linked ? { id: p.id, live: p.live } : null);
        count++;
      } catch (error) {
        console.warn(error);
        await send("reset");
      }
    }
    await send("finish");
    started = false;
    notify(
      (mode === "to" ? "已复制到目标文件夹 " : "已复制到剪贴板 ") +
        count +
        " 项" +
        (rows.length > count ? " · 失败 " + (rows.length - count) + " 项" : ""),
    );
  } catch (e) {
    console.warn(e);
    notify("复制失败，请检查权限或选择「复制到…」");
  } finally {
    if (started) await send("abort").catch(() => {});
    copying = false;
  }
}
document.addEventListener("contextmenu", (e) => {
  if (!window.localFiles?.copy || dialog.open || (aiBusy && !aiBackground))
    return;
  const cell = e.target.closest(".shot");
  const item =
    active && e.target.closest("#screen")
      ? active
      : cell
        ? byId(cell.dataset.val)
        : null;
  if (!item) return;
  e.preventDefault();
  if (active) slide(false);
  copyItems =
    !active && selected.has(item.id)
      ? visible.filter((p) => selected.has(p.id))
      : [item];
  pop.innerHTML =
    "<strong>" +
    copyItems.length +
    " 个项目 · 原件</strong>" +
    btn("copyFiles", null, "复制", "", "复制", "clipboard") +
    btn("copyFiles", null, "复制到…", "", "复制到…", "to");
  pop.hidden = false;
  pop.style.left =
    Math.max(8, Math.min(e.clientX, innerWidth - pop.offsetWidth - 8)) + "px";
  pop.style.top =
    Math.max(8, Math.min(e.clientY, innerHeight - pop.offsetHeight - 8)) + "px";
});
document.addEventListener("keydown", (e) => {
  if (
    !window.localFiles?.copy ||
    dialog.open ||
    e.target.closest("input,textarea,[contenteditable]") ||
    !(e.ctrlKey || e.metaKey) ||
    e.key.toLowerCase() !== "c" ||
    (aiBusy && !aiBackground)
  )
    return;
  const rows = active ? [active] : visible.filter((p) => selected.has(p.id));
  if (rows.length) {
    e.preventDefault();
    pop.hidden = true;
    copyFiles(rows, "clipboard");
  }
});
