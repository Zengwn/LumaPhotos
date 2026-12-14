"use strict";
let modelPromise;
function loadModels() {
  const load = (src) =>
    new Promise((ok, fail) => {
      const el = document.createElement("script");
      el.src = src;
      el.onload = ok;
      el.onerror = fail;
      document.head.append(el);
    });
  return (modelPromise ??= Promise.all([
    load("vendor/face.js"),
    load("weights.js"),
  ]));
}
function mobileTabs() {
  $("#tabs").innerHTML = [
    ["all", "images", "照片"],
    ["fav", "heart", "收藏"],
    ["albums", "album", "相册"],
    ["more", "grid3X3", "更多"],
  ]
    .map(([page, ic, label]) => {
      const hit =
        page === route.page ||
        (page === "albums" && route.page === "album") ||
        (page === "more" &&
          !["all", "fav", "albums", "album"].includes(route.page));
      return btn(
        page === "more" ? "fold" : "go",
        ic,
        label,
        hit ? "tab current" : "tab",
        "<span>" + label + "</span>",
        page,
      );
    })
    .join("");
}
function albumHome() {
  $("#hero").innerHTML = "";
  $("#heading").innerHTML =
    "<h1>我的相册</h1>" + btn("new", "plus", "新建相册", "btn on", "新建");
  const all = alive(),
    q = query.value.trim().toLowerCase();
  const cards = albums
    .filter((a) => a.name.toLowerCase().includes(q))
    .map((a) => {
      const arr = all.filter((p) => inAlbum(a, p));
      const cover = arr.length
        ? '<img alt="" src="' + thumb(arr[0]) + '">'
        : '<div class="noCover">' + icon("album", 36) + "</div>";
      return btn(
        "album",
        null,
        a.name,
        "card",
        cover +
          "<b>" +
          esc(a.name) +
          "</b><span>" +
          arr.length +
          " 个项目</span>",
        a.id,
      );
    });
  const system = new Map();
  for (const photo of all)
    for (const folder of photo.folders) {
      if (!folder.toLowerCase().includes(q)) continue;
      if (!system.has(folder)) system.set(folder, []);
      system.get(folder).push(photo);
    }
  const tiles = [...system]
    .map(([folder, list]) =>
      btn(
        "systemAlbum",
        null,
        folder,
        "card",
        '<img loading="lazy" src="' +
          thumb(list[0]) +
          '" alt=""><b>' +
          esc(folder) +
          "</b><span>" +
          list.length +
          " 个项目</span>",
        folder,
      ),
    )
    .join("");
  $("#wall").innerHTML =
    (tiles
      ? '<h2 class="sectionLabel">系统相册</h2><div class="cards">' +
        tiles +
        "</div>"
      : "") +
    (cards.length
      ? '<h2 class="sectionLabel">光屿相册</h2><div class="cards">' +
        cards.join("") +
        "</div>"
      : "") +
    (!tiles && !cards.length
      ? '<div class="empty">' +
        icon("album") +
        "<h3>" +
        (q ? "没有匹配的相册" : "还没有相册") +
        "</h3>" +
        textbtn("new", "新建相册", "primary") +
        "</div>"
      : "");
  batch();
}
function mobileBack() {
  if (dialog.open) {
    dialog.close();
    return true;
  }
  if (aiBusy && !aiBackground) {
    stopAI = true;
    return true;
  }
  if (!pop.hidden) {
    pop.hidden = true;
    return true;
  }
  if (active) {
    if (panel) show(active.id);
    else exitViewer();
    return true;
  }
  if (!document.body.classList.contains("fold")) {
    document.body.classList.add("fold");
    return true;
  }
  if (selecting) {
    finish();
    return true;
  }
  if (query.value) {
    query.value = "";
    query.blur();
    render();
    return true;
  }
  if (route.page !== "all") {
    if (past.length) action({ dataset: { do: "back" } });
    else go("all");
    return true;
  }
  return false;
}
function installGestures(el) {
  const pts = new Map();
  let origin,
    pinch,
    prevTap = 0,
    ignoreTap = false;
  const distance = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  el.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#screen") || e.target.closest("button,video"))
      return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      origin = [e.clientX, e.clientY, ...pan];
      ignoreTap = false;
    }
    if (pts.size === 2) {
      pinch = [Math.max(1, distance()), zoom];
      ignoreTap = true;
    }
  });
  el.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      setZoom((pinch[1] * distance()) / pinch[0]);
      return;
    }
    if (pts.size === 1 && zoom > 1 && !ignoreTap) {
      const rect = $("#screen").getBoundingClientRect();
      pan = [rect.width, rect.height].map((n, i) => {
        const max = (n * (zoom - 1)) / 2;
        return Math.max(
          -max,
          Math.min(
            max,
            origin[i + 2] + (i ? e.clientY : e.clientX) - origin[i],
          ),
        );
      });
      transform();
    }
  });
  const end = (e) => {
    if (
      !pts.delete(e.pointerId) ||
      pts.size ||
      ignoreTap ||
      e.type !== "pointerup" ||
      !active
    )
      return;
    const dx = e.clientX - origin[0],
      dy = e.clientY - origin[1],
      now = Date.now();
    if (Math.hypot(dx, dy) < 12) {
      if (now - prevTap < 320) {
        setZoom(zoom === 1 ? 2 : 1);
        prevTap = 0;
      } else prevTap = now;
    } else if (
      zoom === 1 &&
      Math.abs(dx) > 42 &&
      Math.abs(dx) > Math.abs(dy) * 1.3
    ) {
      slide(false);
      advance(dx > 0 ? -1 : 1);
    } else if (zoom === 1 && dy > 90 && dy > Math.abs(dx) * 1.5) exitViewer();
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}
