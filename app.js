"use strict";
const $ = (q) => document.querySelector(q),
  $$ = (q) => Array.from(document.querySelectorAll(q));
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name, size = 0) =>
  name
    ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
      (size ? 'style="width:' + size + "px;height:" + size + 'px"' : "") +
      ">" +
      icons[name]
        .map(
          ([tag, attrs]) =>
            "<" +
            tag +
            " " +
            Object.entries(attrs)
              .map(([k, v]) => k + '="' + v + '"')
              .join(" ") +
            "/>",
        )
        .join("") +
      "</svg>"
    : "";
const btn = (act, ic, title, cls = "icon", text = "", val = "") =>
  `<button type="button" class="${cls}" title="${esc(title)}" aria-label="${esc(title)}" data-do="${act}" data-val="${esc(val)}">${icon(ic)}${text}</button>`;
const textbtn = (act, title, cls = "btn", val = "") =>
  btn(act, null, title, cls, esc(title), val);
const uid = () => crypto.randomUUID(),
  asset = (id) => window.embedded?.[id] || "assets/" + id + ".jpg";
const dateText = (d) => {
  if (!d) return "日期未知";
  const [y, m, day] = d.split("-").map(Number);
  return y + "年" + (m ? m + "月" : "") + (day ? day + "日" : "");
};
const dateISO = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const bytes = (n) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB";
const list = (s) => [
  ...new Set(
    s
      .split(/[,，、\n]/)
      .map((t) => t.trim())
      .filter(Boolean),
  ),
];
const thumbURLs = new Map();
const byId = (id) =>
  visible.find((p) => p.id === id) ||
  sequence.find((p) => p.id === id) ||
  items.find((p) => p.id === id);
function needsOrientation(p) {
  return !p.video && !p.demo && !p.linked && p.orientation == null &&
    /\.jpe?g$/i.test(p.name);
}
function thumb(p) {
  if (p.linked || needsOrientation(p)) return placeholder + p.id;
  return storedThumb(p);
}
function storedThumb(p) {
  if (p.demo) return asset(p.demo);
  if (typeof p.thumb === "string") return p.thumb;
  if (!thumbURLs.has(p.id)) thumbURLs.set(p.id, URL.createObjectURL(p.thumb));
  return thumbURLs.get(p.id);
}
// Sample metadata is illustrative, independent of local EXIF data.
const demoData = () =>
  samples.map(([i, date, place, folder, size, h], k) => ({
    id: "d" + i,
    demo: String(i),
    date,
    time: String(h).padStart(2, "0") + ":25",
    place,
    folder,
    size,
    name: "LUMA_" + (3200 - k) + ".jpg",
    added: 100 - k,
    tags: [
      folder,
      ...([3, 9, 0].includes(i) ? ["湖泊"] : []),
      ...([10, 1, 22, 72, 111].includes(i) ? ["山峰"] : []),
      ...([8, 13, 52].includes(i) ? ["日落"] : []),
      ...([69, 62, 66].includes(i) ? ["花卉"] : []),
    ],
    people:
      {
        105: ["小夏"],
        35: ["林林"],
        39: ["遥遥"],
        42: ["阿远"],
        72: ["小川"],
        22: ["小川"],
        110: ["小夏", "小川"],
      }[i] || [],
    fav: [3, 72, 107, 10, 25, 45, 35, 129].includes(i),
  }));
const groups = [
  ["all", "images", "全部照片"],
  ["fav", "heart", "个人收藏"],
  ["recent", "clock3", "最近添加"],
  ["videos", "video", "视频"],
  ["trash", "trash2", "回收站"],
  ["people", "usersRound", "人物"],
  ["place", "mapPin", "地点"],
  ["map", "map", "足迹地图"],
  ["tags", "tags", "标签"],
  ["folder", "folder", "文件夹"],
];
let items = [],
  albums = [],
  db,
  prefs = {
    nameMode: "system",
    theme: "light",
    gpu: "default",
    view: "flow",
    cols: 5,
    memories: true,
    demo: true,
  };
let route = { page: "all" },
  past = [],
  future = [],
  visible = [],
  filter = "all",
  sort = "desc",
  selecting = false,
  selected = new Set(),
  heroIndex = 0,
  stories = [],
  active = null,
  panel = "",
  playing = false,
  slideTimer,
  zoom = 1,
  pan = [0, 0],
  drag,
  editor,
  source,
  mediaUrl,
  viewerSeq = 0,
  importing = false;
const dialog = $("dialog"),
  query = $("#query"),
  main = $("main"),
  pop = $("#pop"),
  viewer = $("#viewer");
let toastTimer;
function notify(t) {
  let el = $("#toast");
  el.textContent = t;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3200);
}
// Store original blobs separately so opening a gallery never reads all full-size media.
function openDB() {
  return new Promise((ok, fail) => {
    let r = indexedDB.open("LumaLocal_v1", 2);
    r.onupgradeneeded = () => {
      for (let name of ["photos", "media", "config", "thumbs"])
        if (!r.result.objectStoreNames.contains(name))
          r.result.createObjectStore(name);
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
function read(store, key) {
  return new Promise((ok, fail) => {
    let s = db.transaction(store).objectStore(store),
      r = key ? s.get(key) : s.getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
function write(changes) {
  return new Promise((ok, fail) => {
    const t = db.transaction(
      [...new Set(changes.map((v) => v[0]))],
      "readwrite",
    );
    t.oncomplete = () => ok();
    t.onabort = () => fail(t.error || Error("保存失败"));
    for (let [name, key, value] of changes) {
      const s = t.objectStore(name);
      value === undefined ? s.delete(key) : s.put(value, key);
    }
  });
}
const config = () => ["config", "state", { prefs, albums }];
async function save(arr = []) {
  if (arr.some((p) => p.linked)) {
    await remote(
      "update",
      arr.filter((p) => p.linked),
    );
    displayKey = "";
    arr = arr.filter((p) => !p.linked);
  }
  return write([config(), ...arr.map((p) => ["photos", p.id, p])]);
}
function applyName() {
  const systemLanguage = window.desktop?.language || navigator.language;
  const chinese =
    prefs.nameMode === "zh" ||
    (prefs.nameMode === "system" && /^zh(?:[-_]|$)/i.test(systemLanguage));
  const label = chinese ? editionName() : editionLabel();
  document.title = label;
  const brand = $("#appName");
  brand.textContent = label;
  brand.lang = chinese ? "zh-CN" : "en";
}
function applyTheme() {
  document.documentElement.classList.toggle(
    "dark",
    prefs.theme === "dark" ||
      (prefs.theme === "system" &&
        matchMedia("(prefers-color-scheme:dark)").matches),
  );
}
function match(p, q) {
  return matches(p, q);
}
const alive = () => items.filter((p) => !p.trash && (prefs.demo || !p.demo));
function inAlbum(a, p) {
  return a.rule ? match(p, a.rule) : a.ids.includes(p.id);
}
function library() {
  if (linked) return shelf.rows || shelf.groups?.map((g) => g.cover) || [];
  let { page, key } = route,
    a = albums.find((x) => x.id === key);
  let all =
    page === "trash"
      ? items.filter((p) => p.trash && (prefs.demo || !p.demo))
      : alive();
  if (page === "fav") all = all.filter((p) => p.fav);
  if (page === "videos") all = all.filter((p) => p.video);
  if (page === "recent")
    all = all.filter((p) => p.added > Date.now() - 30 * 86400000);
  if (page === "album") all = all.filter((p) => a && inAlbum(a, p));
  if (["people", "place", "tags", "folder"].includes(page) && key)
    all = all.filter((p) =>
      Array.isArray(p[page])
        ? [
            ...p[page],
            ...(page === "people" ? p.faces || [] : p.labels || []),
          ].includes(key)
        : p[page] === key,
    );
  if (filter !== "all")
    all = all.filter((p) =>
      filter === "fav" ? p.fav : filter === "image" ? !p.video : p.video,
    );
  if (query.value.trim()) {
    const q = parseSearch(query.value);
    all = all.filter((p) => matches(p, q));
  }
  return all.sort((a, b) =>
    page === "recent"
      ? (sort === "asc" ? 1 : -1) * (a.added - b.added)
      : page === "trash"
        ? (sort === "asc" ? 1 : -1) * (a.trash - b.trash)
        : (sort === "asc" ? 1 : -1) *
          ((a.date + a.time).localeCompare(b.date + b.time) ||
            a.added - b.added),
  );
}
function go(page, key, record = true) {
  if (record) {
    past.push(route);
    future = [];
  }
  route = { page, key };
  query.value = "";
  filter = "all";
  heroIndex = 0;
  selecting = false;
  selected.clear();
  render();
  main.scrollTop = 0;
  if (innerWidth <= 760) document.body.classList.add("fold");
}
function nav() {
  const all = linked ? [] : alive(),
    section = (name, action = "") =>
      '<div class="navhead">' + name + action + "</div>";
  const link = ([page, ic, label]) =>
    btn(
      "go",
      ic,
      label,
      route.page === page ? "active" : "",
      "<span>" + label + "</span>",
      page,
    );
  $("#history").innerHTML =
    btn("fold", "panelLeft", "切换侧栏") +
    btn("back", "chevronLeft", "后退") +
    btn("forward", "chevronRight", "前进");
  $("[data-do=back]").disabled = !past.length;
  $("[data-do=forward]").disabled = !future.length;
  $("#tools").innerHTML =
    (linked ? btn("scan", "refreshCw", "增量扫描") : "") +
    btn("discover","search","智能搜索与以图搜图","aiButton","智能搜索") +
    btn("ai", "sparkles", "本地智能整理 · " + editionName(), "aiButton", "智能整理") +
    btn("import", "upload", "导入照片或文件夹", "primary", "导入");
  $("nav").innerHTML =
    section("资料库") +
    groups.slice(0, 5).map(link).join("") +
    (window.localFiles
      ? btn(
          "sources",
          "hardDrive",
          "切换或管理目录",
          linked ? "active" : "",
          "<span>" +
            (linked
              ? esc(rootName(roots.find((r) => r.id === linked)))
              : "关联目录") +
            "</span>",
        )
      : "") +
    section("探索") +
    groups.slice(5).map(link).join("") +
    section("我的相册", btn("new", "plus", "新建相册")) +
    albums
      .filter(
        (a) =>
          (linked ? !a.demo : prefs.demo || !a.demo) &&
          (a.root || 0) === linked,
      )
      .map((a) => {
        let p = all.find((p) => inAlbum(a, p));
        return btn(
          "album",
          null,
          a.name,
          "mine " + (route.key === a.id ? "active" : ""),
          (p
            ? '<img src="' + thumb(p) + '" alt="">'
            : icon(a.rule ? "sparkles" : "album")) +
            "<span>" +
            esc(a.name) +
            "</span>",
          a.id,
        );
      })
      .join("") +
    (!albums.some((a) => (prefs.demo || !a.demo) && (a.root || 0) === linked)
      ? btn("new", "plus", "新建相册", "", "新建相册")
      : "");
  $("footer").innerHTML =
    btn(
      "settings",
      "hardDrive",
      "本地图库设置",
      "storage",
      "<span>" +
        (linked ? "目录图库" : prefs.demo ? "示例图库" : "本地图库") +
        '</span><i class="dot"></i>',
    ) + btn("settings", "settings", "设置");
}
function render() {
  applyTheme();
  nav();
  $("#pages")?.remove();
  if (linked && getPage()) return;
  visible = library();
  const { page, key } = route,
    a = albums.find((x) => x.id === key);
  const category = ["people", "place", "tags", "folder"].includes(page) && !key;
  const title =
    page === "album"
      ? a?.name || "相册"
      : key || groups.find((x) => x[0] === page)[2];
  const subtitle =
    (linked ? shelf.total : visible.length) +
    (linked && category ? " 个分组" : " 个项目");
  $("#heading").innerHTML =
    '<div class="row">' +
    (key && page !== "album"
      ? btn("go", "arrowLeft", "返回", "icon", "", page)
      : "") +
    '<h1 class="truncate" style="flex-shrink:1">' +
    esc(title) +
    '</h1><span class="count">' +
    subtitle +
    '</span></div><div class="actions">' +
    (page === "trash" && (linked ? shelf.trashCount : trashCopies().length)
      ? btn("emptyTrash","trash2","清空当前图库回收站","btn danger","清空回收站") : "") +
    (page === "album" ? btn("manage", "ellipsis", "相册管理") : "") +
    (category || page === "map"
      ? ""
      : '<div class="join">' +
        btn(
          "layout",
          "galleryHorizontal",
          "保留比例",
          "icon " + (prefs.view === "flow" ? "on" : ""),
          "",
          "flow",
        ) +
        btn(
          "layout",
          "grid3X3",
          "方形网格",
          "icon " + (prefs.view === "grid" ? "on" : ""),
          "",
          "grid",
        ) +
        '</div><i class="rule"></i>' +
        btn("sort", "arrowUpDown", "排序与缩略图尺寸") +
        btn(
          "filter",
          "listFilter",
          "筛选",
          "icon " + (filter !== "all" ? "on" : ""),
        ) +
        (selecting
          ? textbtn("select", "取消", "btn on")
          : btn("select", "circleCheck", "选择项目", "btn", "选择"))) +
    "</div>";
  $("#hero").innerHTML = "";
  stories = [];
  if (
    !linked &&
    page === "all" &&
    !query.value &&
    filter === "all" &&
    prefs.memories &&
    visible.length >= 2
  )
    makeHero();
  if (page === "map") atlas();
  else if (!visible.length) empty();
  else if (category) linked ? linkedCards() : cards(page);
  else wall();
  batch();
  pager();
  observeThumbs();
}
function empty() {
  const p = route.page,
    filtered = !!query.value || filter !== "all";
  $("#wall").innerHTML =
    '<div class="empty">' +
    icon(filtered ? "search" : groups.find((x) => x[0] === p)?.[1] || "album") +
    "<h3>" +
    (filtered
      ? "没有符合条件的项目"
      : {
          fav: "还没有收藏的照片",
          trash: "回收站是空的",
          recent: "近 30 天还没有导入",
          videos: "还没有视频",
          album: "这本相册还是空的",
        }[p] || "从第一张照片开始") +
    "</h3>" +
    (filtered
      ? textbtn("reset", "清除筛选和搜索")
      : p === "album"
        ? textbtn("go", "从全部照片中选择", "btn", "all")
        : p === "trash"
          ? ""
          : p === "fav"
            ? "点击照片右上角的爱心即可收藏"
            : textbtn("import", "导入照片和视频", "primary")) +
    "</div>";
}
function makeHero() {
  const demos = [
    ["阿尔卑斯的晨光", 10, "山野漫游"],
    ["海风吹过蓝白小镇", 58, "海岛假日"],
    ["京都的春天", 45, "春日京都"],
  ];
  stories = prefs.demo
    ? demos
        .map(([name, i, folder]) => ({
          name,
          cover: visible.find((p) => +p.demo === i),
          arr: visible.filter((p) => p.folder === folder),
        }))
        .filter((s) => s.cover)
    : [];
  if (!stories.length) {
    let buckets = new Map();
    for (let p of visible.filter((p) => !p.video && p.date)) {
      let k = p.date.slice(0, 7);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(p);
    }
    stories = [...buckets.values()].slice(0, 5).map((arr) => ({
      name: arr[0].place || dateText(arr[0].date.slice(0, 7)),
      cover: arr.find((p) => p.w > p.h) || arr[0],
      arr,
    }));
  }
  if (!stories.length) return;
  heroIndex = (heroIndex + stories.length) % stories.length;
  const { name, cover, arr } = stories[heroIndex];
  $("#hero").innerHTML =
    `<img src="${thumb(cover)}" style="object-position:center ${+cover.demo === 10 ? "39%" : "50%"};filter:${renderer.filter(cover.adj)}" alt=""><button class="story" data-do="story"><small>${icon("sparkles")} 时光回忆</small><b>${esc(name)}</b><small>${cover.demo ? esc(cover.place) + "　·　" + cover.date.slice(0, 4) + "年" + Number(cover.date.slice(5, 7)) + "月" : dateText(cover.date)}　·　${arr.length} 项</small></button>` +
    (stories.length > 1
      ? '<div class="dots">' +
        stories
          .map((s, i) =>
            btn("dot", null, s.name, i === heroIndex ? "on" : "", "<i></i>", i),
          )
          .join("") +
        "</div>"
      : "") +
    btn("story", "play", "播放回忆", "play");
}
function cards(page) {
  let map = new Map();
  for (let p of visible)
    for (let v of new Set(
      [].concat(
        p[page] || [],
        page === "tags"
          ? p.labels || []
          : page === "people"
            ? p.faces || []
            : [],
      ),
    )) {
      if (!v) continue;
      if (!map.has(v)) map.set(v, []);
      map.get(v).push(p);
    }
  $("#wall").innerHTML = map.size
    ? '<div class="cards ' +
      page +
      '">' +
      [...map]
        .map(([k, arr]) =>
          btn(
            "group",
            null,
            k,
            "card",
            '<img loading="lazy" alt="" src="' +
              thumb(arr[0]) +
              '"><b>' +
              esc(k) +
              "</b><span>" +
              arr.length +
              " 个项目</span>",
            k,
          ),
        )
        .join("") +
      "</div>"
    : '<div class="empty">' +
      icon("info") +
      "打开照片，点击「信息」添加人物、地点或标签。</div>";
}
function shot(p, ratio) {
  const liked = p.fav ? " liked" : "",
    checked = selected.has(p.id);
  return `<button class="shot${checked ? " selected" : ""}" style="flex:${ratio} 1 0" data-do="open" data-val="${p.id}" title="${esc(p.name)}">${p.live ? '<span class="live">' + icon("aperture") + " 实况</span>" : ""}<img alt="${esc(p.name)}" draggable="false" loading="lazy" style="filter:${renderer.filter(p.adj)}" src="${thumb(p)}"><span data-do="pick" data-val="${p.id}" class="mark" title="选择">${icon(checked ? "circleCheck" : "circle")}</span><span class="fav${liked}" data-do="like" data-val="${p.id}" title="${liked ? "取消收藏" : "收藏"}">${icon("heart")}</span>${p.video ? '<span class="duration">' + icon("play") + (p.duration || "视频") + "</span>" : ""}</button>`;
}
function wall() {
  const wrap = $("#wall"),
    width = wrap.clientWidth,
    cols = Math.max(2, Math.min(prefs.cols, Math.floor(width / 135) || 2)),
    gap = innerWidth <= 760 ? 4 : 7;
  let days = new Map();
  for (let p of visible) {
    const d =
      route.page === "recent"
        ? dateISO(new Date(p.added))
        : route.page === "trash"
          ? dateISO(new Date(p.trash))
          : p.date;
    if (!days.has(d)) days.set(d, []);
    days.get(d).push(p);
  }
  let html = "";
  for (let [day, arr] of days) {
    const loc = [...new Set(arr.map((p) => p.place).filter(Boolean))]
      .slice(0, 2)
      .join("、");
    html +=
      '<div class="day"><div><h2>' +
      dateText(day) +
      "</h2>" +
      (loc ? "<span>" + icon("mapPin") + esc(loc) + "</span>" : "") +
      "</div>" +
      btn(
        "day",
        "circleCheck",
        "选择当天所有项目",
        "",
        arr.length + " 项",
        day,
      ) +
      '</div><div class="tiles">';
    for (let i = 0; i < arr.length; i += cols) {
      let row = arr.slice(i, i + cols);
      let ratio = row.map((p) =>
        prefs.view === "grid"
          ? 1
          : {
              3: 1.65,
              105: 1.04,
              0: 1.55,
              72: 1.18,
              62: 1.05,
              57: 1.48,
              107: 1,
              6: 1.12,
              9: 1.6,
              8: 1.28,
            }[p.demo] || Math.max(0.75, Math.min(1.85, p.w / p.h || 1.35)),
      );
      let sum = ratio.reduce((a, b) => a + b, 0),
        h = (width - gap * (row.length - 1)) / sum;
      if (row.length < cols)
        h = Math.min(
          h,
          (width - gap * (cols - 1)) /
            cols /
            (prefs.view === "grid" ? 1 : 1.21),
        );
      html +=
        '<div class="strip" style="height:' +
        h +
        "px;width:" +
        Math.min(width, h * sum + gap * (row.length - 1)) +
        'px">' +
        row.map((p, j) => shot(p, ratio[j])).join("") +
        "</div>";
    }
    html += "</div>";
  }
  wrap.innerHTML = html;
}
function batch() {
  document.body.classList.toggle("picking", selecting);
  const batch = $("#batch");
  batch.hidden = !selecting;
  if (!selecting) return;
  const a = albums.find((a) => a.id === route.key);
  const allLiked =
    selected.size &&
    visible.filter((p) => selected.has(p.id)).every((p) => p.fav);
  batch.innerHTML =
    textbtn(
      "every",
      selected.size === visible.length ? "全不选" : "全选",
      "link",
    ) +
    "<span>已选 " +
    selected.size +
    ' 项</span><i class="rule"></i>' +
    (route.page === "trash"
      ? btn("restore", "undo2", "恢复", "", "恢复") +
        textbtn("purge", linked ? "删除原件" : "删除", "danger")
      : btn("likes", "heart", "批量收藏", "", allLiked ? "取消收藏" : "收藏") +
        btn("add", "album", "添加至相册", "", "加入相册") +
        btn("tag", "tag", "批量添加标签", "", "标签") +
        (a && !a.rule ? textbtn("remove", "移出相册", "") : "") +
        btn("trash", "trash2", "移入回收站", "danger", "移入回收站")) +
    btn("select", "x", "退出选择");
}
function modal(title, content, action = "", submit = "确定") {
  pop.hidden = true;
  dialog.innerHTML =
    '<div class="modal"><div class="topline"><h2>' +
    esc(title) +
    "</h2>" +
    btn("close", "x", "关闭") +
    "</div>" +
    content +
    (action
      ? '<div class="foot">' +
        textbtn("close", "取消") +
        textbtn(action, submit, "primary") +
        "</div>"
      : "") +
    "</div>";
  if (!dialog.open) dialog.showModal();
  dialog.querySelector("input[type=text]")?.focus();
}
function popup(anchor, content) {
  if (!pop.hidden && pop.dataset.source === anchor.dataset.do) {
    pop.hidden = true;
    return;
  }
  pop.dataset.source = anchor.dataset.do;
  pop.innerHTML = content;
  pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.max(8, r.right - pop.offsetWidth) + "px";
  pop.style.top =
    Math.min(r.bottom + 7, innerHeight - pop.offsetHeight - 8) + "px";
}
function field(id, label, value = "", placeholder = "", type = "text") {
  return (
    '<label class="field">' +
    label +
    '<input id="' +
    id +
    '" type="' +
    type +
    (type === "date" ? '" max="' + CaptureTime.today() : "") +
    (type === "time" ? '" step="1' : "") +
    '" value="' +
    esc(value) +
    '" placeholder="' +
    esc(placeholder) +
    '" maxlength="240"></label>'
  );
}
function option(id, label, entries, current) {
  return (
    '<label class="field">' +
    label +
    '<select id="' +
    id +
    '">' +
    entries
      .map(
        ([v, t]) =>
          "<option " +
          (v === current ? "selected" : "") +
          ' value="' +
          v +
          '">' +
          t +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function settings() {
  let n = items.filter((p) => !p.demo);
  modal(
    "图库设置",
    '<div class="inset"><b>'+editionName()+'</b><p class="note">'+(LUMA_PRO?"COCO-SSD Lite 物体检测 · SSD MobileNet V1 人脸检测":"MobileNet 场景识别 · Tiny Face 人脸检测")+'<br>内置离线区县地图，识别与搜索在本机运行。</p></div>' +
    (window.desktop?.faceStore ? textbtn("clearMemory","清除所有加密人物特征","btn"):"")+
    '<div class="row">' +
      icon("hardDrive") +
      "<div>副本图库 · " +
      n.length +
      ' 项<p class="note">媒体副本 ' +
      bytes(n.reduce((a, p) => a + p.size + (p.clipSize || 0), 0)) +
      "，含回收站</p></div></div>" +
      '<div class="inset"><b>备份与恢复</b><p class="note">配置、相册、智能标签、人物分组及个人标注。仅导出数据，不含照片。备份含场景索引、人名、位置和备注，不含人脸向量，请仅交给可信用户。</p><div class="row">' +
      textbtn("makeBackup","导出备份","btn") + textbtn("loadBackup","恢复备份","btn") + '</div></div>' +
      (n.some((p) => !p.timeSource && !p.trash)
        ? textbtn("reviewDates", "校正旧版副本时间", "btn")
        : "") +
      option(
        "nameMode",
        "应用名称",
        [
          ["system", "跟随系统语言"],
          ["zh", editionName()],
          ["en", editionLabel()],
        ],
        prefs.nameMode,
      ) +
      '<div class="note">仅切换窗口标题和侧栏名称，界面语言保持中文。版本 1.1.0</div>' +
      option(
        "theme",
        "外观",
        [
          ["light", "浅色"],
          ["dark", "深色"],
          ["system", "跟随系统"],
        ],
        prefs.theme,
      ) +
      option(
        "gpu",
        "照片渲染",
        [
          ["default", "自动选择"],
          ["low-power", "节能优先 · 倾向集成显卡"],
          ["high-performance", "性能优先 · 倾向独立显卡"],
          ["cpu", "兼容模式 · Canvas 2D"],
        ],
        prefs.gpu,
      ) +
      '<div class="inset note" id="gpuInfo">' +
      esc(renderer.info(prefs.gpu)) +
      '</div><p class="note">显卡偏好由系统及驱动决定。兼容模式停用照片着色器。副本图库会占用额外磁盘空间。请保留原件。</p>' +
      '<label><input id="memories" type="checkbox" ' +
      (prefs.memories ? "checked" : "") +
      '> 显示时光回忆</label><label><input id="demo" type="checkbox" ' +
      (prefs.demo ? "checked" : "") +
      "> 显示示例图库</label>",
    "apply",
    "保存设置",
  );
  if (window.desktop)
    window.desktop.gpuState().then((g) => {
      if ($("#gpuInfo"))
        $("#gpuInfo").append(
          " ｜ 图形合成 " +
            g.gpu_compositing +
            " ｜ 视频解码 " +
            g.video_decode,
        );
    });
}
function importDialog() {
  modal(
    "添加照片与视频",
    (window.localFiles
      ? btn(
          "link",
          "folderInput",
          "关联目录",
          "option on",
          "<div><b>关联目录 · 不复制原件</b><small>直接浏览电脑或移动硬盘中的原文件，可增量扫描</small></div>",
        )
      : "") +
      btn(
        "files",
        "imagePlus",
        "选择照片或视频",
        "option",
        "<div><b>照片和视频 · 保存副本</b><small>可以一次选择多个文件</small></div>",
      ) +
      btn(
        "folder",
        "folderPlus",
        "导入文件夹",
        "option",
        "<div><b>整个文件夹 · 保存副本</b><small>保留子目录的相对路径</small></div>",
      ) +
      '<div class="note"><b>整理老照片</b><br>文件夹名里的有效日期优先于拍摄信息。比如“1998-10-01 秋游”里的扫描件会排到那一天。跨多天的合集请避免用单日命名。<br>关联目录的永久删除操作会在确认后删除磁盘原件。</div>',
  );
}
async function readCapture(name, file, video, modified, folder) {
  let meta = {};
  if (!video)
    try {
      meta =
        (await exifr.parse(file, {
          pick: [
            "DateTimeOriginal",
            "CreateDate",
            "Orientation",
            "Model",
            "Make",
            "latitude",
            "longitude",
            "GPSLatitude",
            "GPSLongitude",
            "GPSLatitudeRef",
            "GPSLongitudeRef",
          ],
          gps: true,
          translateValues: false,
          reviveValues: false,
        })) || {};
    } catch {}
  const movie =
    video && file.slice ? await CaptureTime.forBlob(name, file) : null;
  return {
    meta,
    captured: CaptureTime.resolve({ meta, name, movie, modified, folder }),
  };
}
// Older copied blobs have no lastModified or edit flags. Show a review
// before replacing any old date, and keep records without a reliable date.
let corrections = [];
async function reviewDates() {
  modal(
    "校正旧版副本时间",
    '<div id="reviewProgress" class="note">正在读取本地副本…</div>',
  );
  const status = $("#reviewProgress"),
    changes = [];
  const legacy = items.filter((p) => !p.demo && !p.timeSource && !p.trash);
  for (const [i, p] of legacy.entries()) {
    if (!dialog.open || !status.isConnected) return;
    status.textContent = "正在核对 " + (i + 1) + " / " + legacy.length;
    const file = await read("media", p.id);
    if (!file) continue;
    const { captured } = await readCapture(
      p.name,
      file,
      p.video,
      p.modified,
      p.folder,
    );
    if (
      captured &&
      (captured.date !== p.date || captured.time.slice(0, 5) !== p.time)
    )
      changes.push({ p, captured });
  }
  if (!dialog.open || !status.isConnected) return;
  corrections = changes;
  if (!changes.length) {
    modal(
      "校正旧版副本时间",
      '<p class="note">没有发现需要校正的副本。无法从元数据或文件名确定日期的项目已保留原记录。</p>',
    );
    return;
  }
  modal(
    "校正旧版副本时间",
    '<p class="note">旧版未记录手动改期。请勾选需要更新的项目，未选中的日期将保留。原文件不会改变。</p><label><input type="checkbox" id="allDates"> 全选（' +
      changes.length +
      ' 项）</label><div class="corrections">' +
      changes
        .map(
          ({ p, captured: c }, i) =>
            '<label><input type="checkbox" data-correction="' +
            i +
            '"> ' +
            esc(p.name) +
            '<br><span class="note">' +
            esc(p.date + " " + p.time) +
            " → " +
            esc(c.date + " " + c.time) +
            " · " +
            CaptureTime.labels[c.timeSource] +
            "</span></label>",
        )
        .join("") +
      "</div>",
    "applyDates",
    "更新所选时间",
  );
  $("#allDates").onchange = (e) =>
    $$("[data-correction]").forEach((el) => (el.checked = e.target.checked));
}
const orientationLabel = [
  "", "", "水平镜像", "旋转 180°", "垂直镜像", "沿主对角线翻转",
  "顺时针旋转 90°", "沿副对角线翻转", "逆时针旋转 90°",
];
async function photoOrientation(blob) {
  try {
    const value = await exifr.orientation(blob);
    return Number.isInteger(value) && value >= 1 && value <= 8 ? value : 1;
  } catch {
    return 1;
  }
}
async function mediaInfo(file, small = true, streamUrl = "") {
  const video = file.type.startsWith("video/") ||
    /\.(mp4|mov|webm|m4v|ogv)$/i.test(file.name);
  const preview = streamUrl ? null : await smart.preview(file, file.name, small);
  const { meta, captured } = await readCapture(
    file.name, file, video, file.lastModified,
    file.webkitRelativePath?.split("/").slice(0, -1).join("/"),
  );
  // A RAW/HEIF decoder can return a new image with its orientation baked in.
  // Never apply the original camera tag again to that preview.
  const orientation = video ? 1 : preview !== file
    ? await photoOrientation(preview)
    : orientationLabel[meta.Orientation] ? meta.Orientation : 1;
  const bitmap = await renderer.upright(preview, orientation);
  const url = streamUrl || (!bitmap && URL.createObjectURL(preview));
  const el = bitmap || (video ? document.createElement("video") : new Image());
  try {
    if (!bitmap) await new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(Error("无法解码")), 20000);
      el[video ? "onloadeddata" : "onload"] = () => {
        clearTimeout(timer);
        ok();
      };
      el.onerror = () => {
        clearTimeout(timer);
        fail(Error("格式不可用"));
      };
      if (video) {
        if (streamUrl) el.crossOrigin = "anonymous";
        el.preload = "auto";
        el.muted = true;
      }
      el.src = url;
    });
    const w = el.videoWidth || el.naturalWidth || el.width,
      h = el.videoHeight || el.naturalHeight || el.height;
    if (!w || !h) throw Error("无画面");
    const canvas = document.createElement("canvas"),
      k = Math.min(1, 650 / Math.max(w, h));
    canvas.width = Math.max(1, w * k);
    canvas.height = Math.max(1, h * k);
    canvas.getContext("2d").drawImage(el, 0, 0, canvas.width, canvas.height);
    const thumb = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.83),
    );
    if (!thumb) throw Error("缩略图生成失败");
    const seconds = Math.floor(el.duration || 0);
    return {
      id: uid(),
      name: file.name,
      size: file.size,
      folder:
        file.webkitRelativePath?.split("/").slice(0, -1).join("/") ||
        "单独导入",
      video,
      duration:
        Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0"),
      ...(captured || CaptureTime.unknown()),
      modified: file.lastModified,
      camera: [meta.Make, meta.Model].filter(Boolean).join(" "),
      place: Places.locate(meta.latitude, meta.longitude),
      autoPlace: Places.locate(meta.latitude, meta.longitude),
      lat: meta.latitude ?? null,
      lon: meta.longitude ?? null,
      added: Date.now(),
      w,
      h,
      orientation,
      thumb,
      people: [],
      tags: [],
    };
  } finally {
    bitmap?.close();
    if (url && !streamUrl) URL.revokeObjectURL(url);
    if (video) {
      el.removeAttribute("src");
      el.load();
    }
  }
}
async function importList(files) {
  if (!files.length || importing || aiBusy || busyScan) return;
  importing = true;
  let done = 0,
    bad = 0,
    i = 0,
    dupes = 0,
    failed = false;
  const progress = $("#progress");
  progress.hidden = false;
  const existing = new Set(items.map((p) => p.hash).filter(Boolean));
  try {
    const stem = (file) =>
      (file.webkitRelativePath || file.name)
        .replace(/\.[^.]+$/, "")
        .toLowerCase();
    const clips = new Map(
      files.filter((f) => /\.mov$/i.test(f.name)).map((f) => [stem(f), f]),
    );
    const paired = new Set();
    for (const file of [...files].sort(
      (a, b) => Number(/\.mov$/i.test(a.name)) - Number(/\.mov$/i.test(b.name)),
    )) {
      if (paired.has(file)) continue;
      progress.textContent = "正在导入 " + ++i + " / " + files.length;
      if (
        (!/^(image|video)\//i.test(file.type) &&
          !/\.(jpg|jpeg|png|gif|bmp|webp|avif|mov|mp4|m4v|webm|heic|heif|arw|dng|cr2|cr3|nef|nrw|orf|rw2|raf|pef|srw)$/i.test(
            file.name,
          )) ||
        /svg/i.test(file.type)
      ) {
        bad++;
        continue;
      }
      try {
        const hash =
          file.size <= 64 * 1024 * 1024
            ? Array.from(
                new Uint8Array(
                  await crypto.subtle.digest(
                    "SHA-256",
                    await file.arrayBuffer(),
                  ),
                ),
              ).join(".")
            : "";
        if (hash && existing.has(hash)) {
          dupes++;
          continue;
        }
        const p = await mediaInfo(file);
        p.hash = hash;
        const clip =
          /\.(heic|heif|jpe?g)$/i.test(file.name) && clips.get(stem(file));
        if (clip) {
          p.live = true;
          p.clipName = clip.name;
          p.clipSize = clip.size;
          paired.add(clip);
        }
        await write([
          ...(clip
            ? [
                [
                  "media",
                  p.id + ":live",
                  clip.slice(0, clip.size, clip.type || "video/quicktime"),
                ],
              ]
            : []),
          ["media", p.id, file.slice(0, file.size, file.type)],
          ["photos", p.id, p],
        ]);
        items.push(p);
        if (hash) existing.add(hash);
        done++;
      } catch (e) {
        if (e.name === "QuotaExceededError" || e.name === "AbortError") {
          failed = true;
          break;
        }
        console.warn(e);
        bad++;
      }
    }
    if (done) {
      prefs.demo = false;
      prefs.root = linked = 0;
      requestId++;
      lastQuery = displayKey = "";
      await save();
      if (active) exitViewer();
      past = [];
      future = [];
      go("all", undefined, false);
    }
  } finally {
    importing = false;
    progress.hidden = true;
    notify(
      "已导入 " +
        done +
        " 项" +
        (dupes ? "，跳过 " + dupes + " 个重复文件" : "") +
        (bad ? "，" + bad + " 项不支持或读取失败" : "") +
        (failed ? "，本地存储不可用，已中止" : ""),
    );
  }
}
let pending = [];
function newAlbum(ids = []) {
  pending = ids;
  modal(
    "新建相册",
    field("alName", "相册名称", "", "例如，海边的夏天") +
      (ids.length
        ? '<p class="note">将所选的 ' + ids.length + " 个项目加入相册。</p>"
        : field("alRule", "自动收录条件（可选）", "", "例如，京都 2026") +
          '<p class="note">多个关键词用空格隔开，全部匹配时自动收录。留空可手动添加照片。</p>'),
    "create",
    "创建",
  );
}
function chooseAlbum(ids) {
  pending = ids;
  const opts = albums.filter(
    (a) => !a.rule && (prefs.demo || !a.demo) && (a.root || 0) === linked,
  );
  modal(
    "加入相册",
    btn("newWith", "plus", "创建相册", "option", "新建相册") +
      opts
        .map((a) =>
          btn(
            "toAlbum",
            "album",
            a.name,
            "option",
            '<span class="truncate">' + esc(a.name) + "</span>",
            a.id,
          ),
        )
        .join(""),
  );
}
function selection(id) {
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
}
function finish() {
  selected.clear();
  selecting = false;
  render();
}
function slide(on) {
  playing = on;
  clearTimeout(slideTimer);
  if (on) slideTimer = setTimeout(() => advance(1), 3600);
}
let sequence = [];
function dateSourceCard(p) {
  const source=p.timeSource || (p.demo ? "demo" : "legacy");
  let label=CaptureTime.labels[source] || "旧版记录";
  const date=p.date || "";
  const precision=date.length===4?"仅年份":date.length===7?"仅年月":!p.time&&date.length===10?"仅日期":"";
  let hint=({
    folder:"目录日期优先于照片或视频中的时间。",
    filename:"从文件名推算，建议核对拍摄日期。",
    modified:"复制或编辑可能改变修改时间，请核对。",
    created:"文件创建时间可能晚于实际拍摄时间。",
    manual:"此日期由你手动设置，仅保存在图库中。",
    unknown:"缺少可靠日期，可在上方手动补充。",
    movie:"读取自视频的创建时间。",
    DateTimeOriginal:"读取自拍摄设备记录的时间。",
    CreateDate:"采用照片元数据里的创建时间。"
  })[source];
  if (source==="folder" && p.folder) {
    const nearest=String(p.folder).split(/[\\/]/).reverse().find(x=>CaptureTime.folderDate(x));
    if(nearest && CaptureTime.folderDate(nearest).date===date)
      hint="采用目录「"+nearest+"」中的日期，优先于拍摄信息。";
  }
  return '<div id="timeOrigin" class="dateHint"><b>时间来源 · '+esc(label)+(precision?" · "+precision:"")+'</b>'+
    (hint?'<div>'+esc(hint)+'</div>':'')+
    '<details><summary>日期是怎么确定的？</summary><div>从当前文件夹向上查找，采用最近的有效日期目录。其次看拍摄信息，再看文件名，最后参考修改时间和创建时间。自动识别跳过未来日期和早于 1960 年的设备时间。只知道年份或年月时，不会补上具体日期。</div></details></div>';
}
function openViewer(id, arr = visible, auto = false) {
  sequence = arr.slice();
  slide(auto);
  show(id, "");
}
function advance(dir) {
  if (!active) return;
  const i = sequence.findIndex((p) => p.id === active.id);
  show(
    sequence[(i + dir + sequence.length) % sequence.length].id,
    panel === "info" ? "info" : "",
  );
}
function release() {
  viewerSeq++;
  renderer.release();
  if (mediaUrl) URL.revokeObjectURL(mediaUrl);
  mediaUrl = null;
  source?.close?.();
  source = null;
}
function exitViewer() {
  slide(false);
  release();
  active = null;
  sequence = [];
  viewer.hidden = true;
  viewer.innerHTML = "";
  render();
}
function transform() {
  const el = $("#screen .media");
  if (el) {
    el.style.transform =
      "translate(" + pan[0] + "px," + pan[1] + "px) scale(" + zoom + ")";
    el.style.cursor = zoom > 1 ? "grab" : "zoom-in";
  }
  if ($("#zoom")) $("#zoom").textContent = Math.round(zoom * 100) + "%";
}
function setZoom(v) {
  zoom = Math.min(8, Math.max(1, v));
  if (zoom === 1) pan = [0, 0];
  transform();
}
function paint() {
  if (!source) return;
  const out = renderer.draw(source, editor, prefs.gpu);
  out.className = "media";
  $("#screen .media")?.remove();
  $("#screen").prepend(out);
  if ($("#driver")) $("#driver").textContent = renderer.actual(out);
  transform();
}
async function show(id, side = "") {
  release();
  const seq = viewerSeq;
  const p = (active = byId(id));
  if (!p) {
    exitViewer();
    return;
  }
  panel = side;
  zoom = 1;
  pan = [0, 0];
  editor = p.adj?.slice() || [0, 0, 0];
  slide(playing);
  const idx = sequence.findIndex((o) => o.id === id);
  viewer.hidden = false;
  const left = Math.max(0, Math.min(sequence.length - 9, idx - 4));
  viewer.innerHTML =
    '<div class="viewbar"><div class="row">' +
    btn("exit", "x", "关闭大图") +
    (p.live
      ? btn(
          "motion",
          "aperture",
          side === "live" ? "返回照片" : "播放实况",
          "btn",
          side === "live" ? "返回照片" : "实况",
        )
      : "") +
    '<span class="truncate">' +
    (idx + 1) +
    " / " +
    sequence.length +
    '</span></div><div class="row">' +
    (!p.video
      ? btn("minus", "zoomOut", "缩小") +
        '<button data-do="fit" id="zoom">100%</button>' +
        btn("plus", "zoomIn", "放大")
      : "") +
    btn("slide", playing ? "pause" : "play", playing ? "暂停" : "幻灯片播放") +
    btn("like", "heart", "收藏", "icon " + (p.fav ? "liked" : ""), "", id) +
    (!p.video
      ? btn(
          "edit",
          "slidersHorizontal",
          "调整照片",
          "icon " + (side === "edit" ? "on" : ""),
        )
      : "") +
    (!p.video && !p.trash ? btn("similar","search","查找相似照片") : "") +
    btn("details", "info", "信息", "icon " + (side === "info" ? "on" : "")) +
    btn("download", "download", "导出原件") +
    (p.trash
      ? btn("restore", "undo2", "恢复") + btn("purge","trash2",linked ? "删除原件" : "删除","icon danger")
      : btn("add", "album", "加入相册") +
        btn("trash", "trash2", "移入回收站")) +
    "</div></div>" +
    '<div class="stage"><div id="screen"><span id="loading">正在打开…</span>' +
    (sequence.length > 1
      ? btn("prev", "chevronLeft", "上一张") +
        btn("next", "chevronRight", "下一张")
      : "") +
    "</div>" +
    (side && side !== "live" ? '<div class="panel"></div>' : "") +
    '</div><div class="film">' +
    sequence
      .slice(left, left + 9)
      .map((x) =>
        btn(
          "film",
          null,
          x.name,
          x.id === id ? "on" : "",
          '<img src="' + thumb(x) + '" alt="">',
          x.id,
        ),
      )
      .join("") +
    "</div>";
  observeThumbs();
  if (side === "info")
    $(".panel").innerHTML =
      "<h3>" +
      esc(p.name) +
      '</h3><div class="note">' +
      esc(p.folder) +
      " · " +
      bytes(p.size) +
      '<br><span id="dims"></span> ' +
      esc(p.camera) +
      "</div>" +
      field(
        "date",
        "拍摄日期" + (p.date?.length === 10 ? "" : " · " + dateText(p.date)),
        p.date?.length === 10 ? p.date : "",
        "",
        "date",
      ) +
      field("clock", "拍摄时刻", p.time || "", "", "time") +
      dateSourceCard(p) +
      field("location", "地点", p.place) +
      "<details><summary>查看或修改坐标</summary>" +
      field(
        "gps",
        "经纬度 · 纬度在前",
        coord(p)?.join(", ") || "",
        "例如 31.23, 121.47",
      ) +
      "</details>" +
      field("people", "人物", p.people.join("，"), "多人用逗号分隔") +
      field("tags", "标签", p.tags.join("，"), "多个标签用逗号分隔") +
      (p.analyzed
        ? field("autoTags", "自动标签", p.labels?.join("，") || "") +
          field("autoFaces", "人脸分组", p.faces?.join("，") || "")
        : "") +
      field("note", "描述", p.note) +
      textbtn("metadata", "保存信息", "primary");
  if (side === "edit")
    $(".panel").innerHTML =
      "<h3>调整照片</h3>" +
      ["亮度", "对比度", "饱和度"]
        .map(
          (t, i) =>
            '<label class="field">' +
            t +
            '<output id="n' +
            i +
            '">' +
            editor[i] +
            '</output><input type="range" min="-100" max="100" value="' +
            editor[i] +
            '" data-adj="' +
            i +
            '"></label>',
        )
        .join("") +
      '<p id="driver" class="note"></p>' +
      textbtn("original", "重置调整") +
      textbtn("saveEdit", "保存调整", "primary") +
      textbtn("export", "导出调整后的 PNG") +
      '<p class="note">仅保存调整参数，原件保持不变。切换照片前请保存。</p>';
  try {
    const motion = side === "live";
    const stream = p.linked && (p.video || motion);
    const blob = p.demo || stream ? null : await original(p, motion);
    const preview =
      blob && !p.video && !motion ? await smart.preview(blob, p.name) : blob;
    if (seq !== viewerSeq) return;
    const orientation = preview && !p.video && !motion
      ? await photoOrientation(preview) : 1;
    if (seq !== viewerSeq) return;
    const editing = side === "edit" || p.adj;
    const keepNative = !editing && (/\.(gif|webp|avif|png)$/i.test(p.name) ||
      p.w * p.h > 16000000);
    let bitmap = keepNative ? null : await renderer.upright(preview, orientation);
    if (bitmap && !editing && bitmap.width * bitmap.height > 16000000) {
      bitmap.close();
      bitmap = null;
    }
    if (seq !== viewerSeq) {
      bitmap?.close();
      return;
    }
    const url = bitmap ? null : p.demo
      ? asset(p.demo)
      : stream
        ? sourceUrl(p, motion)
        : (mediaUrl = URL.createObjectURL(preview));
    if (p.video || motion) {
      const video = document.createElement("video");
      video.controls = true;
      video.onerror = () => notify("当前解码器无法播放此视频");
      video.src = url;
      $("#screen").prepend(video);
      $("#loading").remove();
      video.play().catch(() => {});
    } else {
      const img = bitmap || new Image();
      if (!bitmap) {
        img.src = url;
        await img.decode();
        if (seq !== viewerSeq) return;
      }
      source = img;
      $("#loading").remove();
      if (
        bitmap ||
        editing ||
        (!/\.(gif|webp|avif|png)$/i.test(p.name) &&
          img.naturalWidth * img.naturalHeight <= 16000000 &&
          renderer.hardware(prefs.gpu))
      )
        paint();
      else {
        img.className = "media";
        $("#screen").prepend(img);
        transform();
      }
    }
    if ($("#dims")) {
      const w = source?.naturalWidth || source?.width || p.w;
      const h = source?.naturalHeight || source?.height || p.h;
      $("#dims").textContent = (w && h ? w + " × " + h : "") +
        (orientationLabel[orientation] ? " · EXIF " + orientationLabel[orientation] : "");
    }
  } catch (e) {
    if (seq === viewerSeq && $("#loading"))
      $("#loading").textContent = "无法加载此文件";
    console.warn(e);
  }
}
function download(url, name) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
dialog.addEventListener("cancel", e => {
  if (deletingTrash) e.preventDefault();
});
async function action(el) {
  if (deletingTrash) return;
  const act = el.dataset.do,
    v = el.dataset.val,
    a = albums.find((a) => a.id === route.key);
  const ids = active ? [active.id] : [...selected],
    arr = active ? [active] : visible.filter((p) => selected.has(p.id));
  const entry = (name, title, value, current) =>
    btn(
      name,
      value === current ? "check" : null,
      title,
      value === current ? "on" : "",
      title,
      value,
    );
  if (!["sort", "filter", "manage"].includes(act)) pop.hidden = true;
  if (
    ["likes", "add", "trash", "tag", "purge", "restore", "remove"].includes(
      act,
    ) &&
    !arr.length
  ) {
    notify("请先选择照片");
    return;
  }
  if (act === "backgroundAI" && aiBusy) return backgroundAI();
  if (
    aiBusy &&
    [
      "ai",
      "analyze","clearMemory","confirmMemory","apply",
      "link",
      "unlink",
      "unlinkYes",
      "scan",
      "import",
      "trash",
      "purge",
      "emptyTrash",
      "restore",
      "refresh",
      "authorize",
      "metadata",
      "forget",
      "readGPS",
    ].includes(act)
  )
    return notify("整理中，可继续浏览和搜索，或先停止整理");
  if (aiBusy && !aiBackground && act !== "stopAI") {
    notify("请等待智能整理结束，或点击停止");
    return;
  }
  if (
    [
      "library",
      "sources",
      "link",
      "scan",
      "cancelScan",
      "unlink",
      "unlinkYes",
      "gotoPage",
    ].includes(act)
  )
    return folderAction(act, v);
  switch (act) {
    case "copyFiles":
      return copyFiles(copyItems, v);
    case "clearMemory":
      return modal("清除加密人物特征？","所有图库已保存的比对特征都会删除，已有分组和照片将保留。","confirmMemory","清除");
    case "confirmMemory":
      await window.desktop.faceStore("clear","copy");
      dialog.close();
      return notify("加密人物特征已清除");
    case "discover": return discoveryDialog();
    case "findVisual": return findVisual();
    case "similar": slide(false); return findVisual(active);
    case "viewVisual":
      dialog.close();
      return openViewer(discovered[Number(v)].id,discovered);
    case "ai":
      if (busyScan || importing) {
        notify("请等待导入或扫描完成");
        break;
      }
      if (visible.length && $(".shot")) aiDialog();
      else notify("请先打开包含照片的视图");
      break;
    case "analyze":
      return analyze();
    case "stopAI":
      stopAI = true;
      break;
    case "forget":
      modal(
        "清除当前视图的自动结果？",
        "手动添加的人物、标签及原件不会改变。",
        "confirmForget",
        "清除",
      );
      break;
    case "confirmForget":
      return analyze(true);
    case "fold":
      document.body.classList.toggle("fold");
      setTimeout(render);
      break;
    case "go":
      go(v);
      break;
    case "group":
      go(route.page, v);
      break;
    case "album":
      go("album", v);
      break;
    case "back":
    case "forward": {
      const stack = act === "back" ? past : future;
      if (!stack.length) return;
      (act === "back" ? future : past).push(route);
      const r = stack.pop();
      go(r.page, r.key, false);
      break;
    }
    case "reset":
      query.value = "";
      filter = "all";
      render();
      break;
    case "layout":
      prefs.view = v;
      render();
      await save();
      break;
    case "sort":
      popup(
        el,
        "<strong>" +
          ({ recent: "添加日期", trash: "移入日期" }[route.page] ||
            "拍摄日期") +
          "</strong>" +
          entry("order", "最新在前", "desc", sort) +
          entry("order", "最早在前", "asc", sort) +
          "<hr><strong>缩略图</strong>" +
          [
            [4, "大"],
            [5, "中"],
            [7, "小"],
          ]
            .map(([k, t]) => entry("size", t, k, prefs.cols))
            .join(""),
      );
      break;
    case "filter":
      popup(
        el,
        "<strong>显示项目</strong>" +
          [
            ["all", "全部"],
            ["image", "仅照片"],
            ["video", "仅视频"],
            ["fav", "已收藏"],
          ]
            .map(([k, t]) => entry("type", t, k, filter))
            .join(""),
      );
      break;
    case "type":
      filter = v;
      finish();
      break;
    case "order":
      sort = v;
      render();
      break;
    case "size":
      prefs.cols = Number(v);
      render();
      await save();
      break;
    case "dot":
      heroIndex = +v;
      makeHero();
      break;
    case "story": {
      const { cover, arr } = stories[heroIndex];
      openViewer(cover.id, [cover, ...arr.filter((p) => p !== cover)], true);
      break;
    }
    case "reviewDates":
      await reviewDates();
      break;
    case "applyDates": {
      const chosen = Array.from(
        $$("[data-correction]:checked"),
        (el) => corrections[Number(el.dataset.correction)],
      );
      if (!chosen.length) {
        notify("请先勾选要更新的副本");
        return;
      }
      await save(chosen.map(({ p, captured }) => ({ ...p, ...captured })));
      chosen.forEach(({ p, captured }) => Object.assign(p, captured));
      corrections = [];
      dialog.close();
      render();
      notify("已校正 " + chosen.length + " 项");
      break;
    }
    case "makeBackup":
    case "loadBackup":
      return userBackup.start(act);
    case "settings":
      settings();
      break;
    case "apply": {
      const demo = $("#demo").checked;
      Object.assign(prefs, {
        nameMode: $("#nameMode").value,
        gpu: $("#gpu").value,
        theme: $("#theme").value,
        memories: $("#memories").checked,
        demo,
      });
      await save();
      dialog.close();
      applyName();
      renderer.info(prefs.gpu);
      go("all");
      break;
    }
    case "import":
      importDialog();
      break;
    case "files":
    case "folder":
      dialog.close();
      $("#" + act).click();
      break;
    case "close":
      dialog.close();
      break;
    case "select":
      selecting = !selecting;
      selected.clear();
      render();
      break;
    case "every":
      selected =
        selected.size === visible.length
          ? new Set()
          : new Set(visible.map((p) => p.id));
      render();
      break;
    case "day": {
      const dayItems = [
        ...el.closest(".day").nextElementSibling.querySelectorAll(".shot"),
      ].map((n) => n.dataset.val);
      const key = dayItems.every((id) => selected.has(id)) ? "delete" : "add";
      dayItems.forEach((id) => selected[key](id));
      selecting = true;
      render();
      break;
    }
    case "open":
      if (!selecting) {
        openViewer(v);
        break;
      }
    case "pick":
      selecting = true;
      selection(v);
      render();
      break;
    case "like": {
      const p = byId(v);
      p.fav = !p.fav;
      await save([p]);
      if (active) el.classList.toggle("liked", p.fav);
      else {
        if ((route.page === "fav" || filter === "fav") && !p.fav)
          selected.delete(p.id);
        render();
      }
      break;
    }
    case "likes": {
      const val = !arr.every((p) => p.fav);
      arr.forEach((p) => (p.fav = val));
      await save(arr);
      finish();
      notify(val ? "已收藏" : "已取消收藏");
      break;
    }
    case "trash":
    case "restore": {
      arr.forEach((p) => (p.trash = act === "trash" ? Date.now() : 0));
      await save(arr);
      if (active) exitViewer();
      finish();
      notify(act === "trash" ? "已移入回收站，可随时恢复" : "已恢复");
      break;
    }
    case "purge":
      return requestRemoval(arr);
    case "emptyTrash":
      return requestRemoval([],true);
    case "tag":
      modal(
        "为 " + ids.length + " 项添加标签",
        field("newTag", "标签", "", "多个标签用逗号分隔"),
        "saveTag",
        "添加",
      );
      break;
    case "saveTag": {
      let tags = list($("#newTag").value);
      if (!tags.length) return;
      arr.forEach((p) => (p.tags = [...new Set([...p.tags, ...tags])]));
      await save(arr);
      dialog.close();
      finish();
      break;
    }
    case "new":
      newAlbum();
      break;
    case "newWith":
      newAlbum(pending);
      break;
    case "create": {
      let name = $("#alName").value.trim();
      if (!name) {
        $("#alName").focus();
        return;
      }
      const album = {
        id: uid(),
        root: linked,
        name,
        rule: $("#alRule")?.value.trim() || "",
        ids: pending,
      };
      albums.unshift(album);
      await save();
      dialog.close();
      if (active) exitViewer();
      go("album", album.id);
      break;
    }
    case "add":
      chooseAlbum(ids);
      break;
    case "toAlbum": {
      let album = albums.find((a) => a.id === v);
      album.ids = [...new Set([...album.ids, ...pending])];
      await save();
      dialog.close();
      if (!active) finish();
      notify("已加入「" + album.name + "」");
      break;
    }
    case "manage":
      popup(
        el,
        btn("rename", "pencil", "编辑相册", "", "编辑相册") +
          btn("delAlbum", "trash2", "删除相册", "danger", "删除相册"),
      );
      break;
    case "rename":
      modal(
        "编辑相册",
        field("alName", "相册名称", a.name) +
          (a.rule ? field("alRule", "收录条件", a.rule) : ""),
        "saveAlbum",
        "保存",
      );
      break;
    case "saveAlbum":
      if (!$("#alName").value.trim() || (a.rule && !$("#alRule").value.trim()))
        return;
      a.name = $("#alName").value.trim();
      if (a.rule) a.rule = $("#alRule").value.trim();
      await save();
      dialog.close();
      render();
      break;
    case "delAlbum":
      modal("删除相册？", "照片将保留在图库中。", "deleteAlbum", "删除相册");
      break;
    case "deleteAlbum":
      albums = albums.filter((x) => x !== a);
      past = past.filter((r) => r.key !== a.id);
      future = [];
      await save();
      dialog.close();
      go("all", undefined, false);
      break;
    case "remove":
      a.ids = a.ids.filter((id) => !selected.has(id));
      await save();
      finish();
      break;
    case "exit":
      exitViewer();
      break;
    case "prev":
    case "next":
      advance(act === "prev" ? -1 : 1);
      break;
    case "film":
      show(v);
      break;
    case "slide":
      slide(!playing);
      show(active.id);
      break;
    case "plus":
    case "minus":
    case "fit":
      setZoom(act === "fit" ? 1 : zoom * (act === "plus" ? 1.4 : 1 / 1.4));
      break;
    case "edit":
    case "details": {
      const s = act === "edit" ? "edit" : "info";
      slide(false);
      show(active.id, panel === s ? "" : s);
      break;
    }
    case "metadata": {
      const chosenDate =
        $("#date").value ||
        (active.date?.length === 10 ? null : active.date || "");
      if (
        chosenDate === null ||
        CaptureTime.future(chosenDate) ||
        !$("#date").reportValidity() ||
        !$("#clock").reportValidity()
      )
        return notify("请填写有效日期，不能晚于今天");
      if (chosenDate.length !== 10 && $("#clock").value)
        return notify("请先补全拍摄日期");
      const raw = $("#gps").value.trim(),
        c = raw.split(/[,，]/).map(Number);
      if (
        raw &&
        (c.length !== 2 ||
          !Number.isFinite(c[0] + c[1]) ||
          Math.abs(c[0]) > 90 ||
          Math.abs(c[1]) > 180)
      ) {
        notify("请填写有效的纬度和经度");
        return;
      }
      const place = Places.edit(
        active,
        $("#location").value.trim(),
        raw ? c[0] : null,
        raw ? c[1] : null,
      );
      active.lat = raw ? c[0] : null;
      active.lon = raw ? c[1] : null;
      active.manualPlace = !!place && place!==Places.locate(active.lat,active.lon);
      active.autoPlace = active.manualPlace ? "" : place;
      if ($("#autoTags")) {
        if (JSON.stringify(active.labels||[])!==JSON.stringify(list($("#autoTags").value))) active.fixedLabels=true;
        if (JSON.stringify(active.faces||[])!==JSON.stringify(list($("#autoFaces").value))) active.fixedFaces=true;
        active.labels = list($("#autoTags").value);
        active.faces = list($("#autoFaces").value);
      }

      const clock = $("#clock").value;
      const normalized = (t) => (t?.length === 5 ? t + ":00" : t || "");
      if (
        chosenDate !== active.date ||
        normalized(clock) !== normalized(active.time)
      ) {
        active.timeSource = "manual";
        active.time = normalized(clock);
      }
      Object.assign(active, {
        date: chosenDate,
        place,
        people: list($("#people").value),
        tags: list($("#tags").value),
        note: $("#note").value.trim(),
      });
      await save([active]);
      notify("信息已保存");
      if (active === arr[0]) show(active.id);
      break;
    }
    case "original":
      editor = [0, 0, 0];
      $$("[data-adj]").forEach((el, i) => {
        el.value = 0;
        $("#n" + i).value = 0;
      });
      paint();
      break;
    case "saveEdit":
      active.adj = editor.some(Boolean) ? editor.slice() : null;
      await save([active]);
      if (active === arr[0]) show(active.id);
      notify("已保存调整");
      break;
    case "motion":
      slide(false);
      show(active.id, panel === "live" ? "" : "live");
      break;
    case "download": {
      const p = active,
        motion = panel === "live";
      if (p.demo) download(asset(p.demo), p.name);
      else {
        const u = URL.createObjectURL(await original(p, motion));
        download(
          u,
          motion ? p.clipName || p.name.replace(/\.[^.]+$/, ".MOV") : p.name,
        );
        setTimeout(() => URL.revokeObjectURL(u), 60000);
      }
      break;
    }
    case "export": {
      const name =
        active.name.replace(/\.[^.]+$/, "") + "-" + document.title + ".png";
      $("#screen canvas")?.toBlob((blob) => {
        if (!blob) return notify("导出失败");
        const url = URL.createObjectURL(blob);
        download(url, name);
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }, "image/png");
      break;
    }
  }
}
document.addEventListener("click", (e) => {
  if (
    aiBusy &&
    !aiBackground &&
    !e.target.closest('[data-do="stopAI"],[data-do="backgroundAI"]')
  )
    return;
  const el = e.target.closest("[data-do]");
  if (
    innerWidth <= 760 &&
    !document.body.classList.contains("fold") &&
    !e.target.closest("aside,dialog")
  ) {
    document.body.classList.add("fold");
    return;
  }
  if (!el) {
    if (!pop.contains(e.target)) pop.hidden = true;
    return;
  }
  if (el.dataset.do === "open" && (e.ctrlKey || e.metaKey || e.shiftKey)) {
    selecting = true;
    const anchor = [...selected].at(-1);
    if (e.shiftKey && anchor) {
      const x = visible.findIndex((p) => p.id === anchor),
        y = visible.findIndex((p) => p.id === el.dataset.val);
      visible
        .slice(Math.min(x, y), Math.max(x, y) + 1)
        .forEach((p) => selected.add(p.id));
    } else selection(el.dataset.val);
    render();
    return;
  }
  if (active && playing && ["trash", "add"].includes(el.dataset.do))
    slide(false);
  action(el).catch((err) => {
    console.error(err);
    notify("操作未完成，请检查本地存储空间");
  });
});
document.addEventListener("input", (e) => {
  let i = e.target.dataset.adj;
  if (i !== undefined) {
    editor[+i] = +e.target.value;
    $("#n" + i).value = e.target.value;
    paint();
  }
});
let searchTimer;
query.addEventListener("input", () => {
  if (linked) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      finish();
      main.scrollTop = 0;
    }, 280);
    return;
  }
  selected.clear();
  selecting = false;
  render();
  main.scrollTop = 0;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "pageNum") {
    jumpPage(e.target.value);
    return;
  }
  if (dialog.open) {
    if (e.key === "Enter" && e.target.tagName === "INPUT")
      dialog.querySelector(".primary")?.click();
    return;
  }
  if (aiBusy && !aiBackground) {
    if (e.key === "Escape") stopAI = true;
    return;
  }
  if (e.key === "Escape") {
    if (!pop.hidden) pop.hidden = true;
    else if (active) exitViewer();
    else if (selecting) finish();
    else if (query.value) {
      query.value = "";
      render();
    } else query.blur();
    return;
  }
  if (e.target.matches("input,textarea,select")) return;
  if (active) {
    if (e.key === "ArrowLeft") advance(-1);
    if (e.key === "ArrowRight") advance(1);
    if (e.key.toLowerCase() === "f") $("#viewer [data-do=like]").click();
    if (e.key === " " && !active.video) {
      e.preventDefault();
      $("[data-do=slide]").click();
    }
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    query.focus();
  } else if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "a" &&
    $(".shot")
  ) {
    e.preventDefault();
    selecting = true;
    selected = new Set(visible.map((p) => p.id));
    render();
  }
});
viewer.addEventListener(
  "wheel",
  (e) => {
    if (e.target.closest("#screen") && !active.video) {
      e.preventDefault();
      setZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    }
  },
  { passive: false },
);
viewer.addEventListener("pointerdown", (e) => {
  if (e.target.matches("img.media,canvas.media")) {
    e.preventDefault();
    e.target.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, ...pan];
  }
});
viewer.addEventListener("pointermove", (e) => {
  if (drag && zoom > 1) {
    pan = [drag[2] + e.clientX - drag[0], drag[3] + e.clientY - drag[1]];
    transform();
  }
});
viewer.addEventListener("pointerup", (e) => {
  if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4)
    setZoom(zoom === 1 ? 2 : 1);
  drag = null;
});
viewer.addEventListener("pointercancel", () => (drag = null));
for (let q of ["#files", "#folder"])
  $(q).onchange = (e) => {
    importList([...e.target.files]);
    e.target.value = "";
  };
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => {
  e.preventDefault();
  if (!active && !dialog.open) importList([...e.dataTransfer.files]);
});
main.onscroll = () => (pop.hidden = true);
let resizeTimer;
window.onresize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (db) render();
  }, 100);
};
matchMedia("(prefers-color-scheme:dark)").onchange = applyTheme;
async function start() {
  listenEdges();
  if (innerWidth <= 760) document.body.classList.add("fold");
  if (/Mac/.test(navigator.platform)) $("kbd").textContent = "⌘ K";
  $("#mag").innerHTML = icon("search");
  db = await openDB();
  try { await window.localFiles?.run("setMaps",{}); } catch(e) { console.warn(e);notify("地点索引更新失败"); }
  const state = await read("config", "state");
  if (state) {
    Object.assign(prefs, state.prefs);
    albums = state.albums;
    items = await read("photos");
    const repaired = [];
    for (const p of items) {
      if (p.demo) continue;
      const bad = CaptureTime.future(p.date) || CaptureTime.invalidDeviceDate(p);
      // Unmarked legacy dates may be manual. They still use reviewDates().
      const folder = (bad || (p.timeSource && p.timeSource !== "manual" &&
        p.timeSource !== "folder")) && CaptureTime.folderDate(p.folder);
      if (folder) {
        Object.assign(p, folder);
        repaired.push(p);
      } else if (bad) {
        const file = await read("media", p.id);
        const fresh = file
          ? (await readCapture(p.name, file, p.video, p.modified, p.folder))
              .captured
          : CaptureTime.resolve({
              name: p.name,
              folder: p.folder,
              modified: p.modified,
            });
        Object.assign(p, fresh || CaptureTime.unknown());
        repaired.push(p);
      }
      if (Places.refresh(p)) repaired.push(p);
    }
    if (repaired.length) await save([...new Set(repaired)]);
  } else {
    items = demoData();
    albums = ["山野漫游", "海岛假日", "春日京都"].map((name) => ({
      id: uid(),
      demo: true,
      name,
      ids: items.filter((p) => p.folder === name).map((p) => p.id),
    }));
    await save(items);
  }
  applyName();
  try {
    await refreshRoots();
    linked = roots.some((r) => r.id === prefs.root) ? prefs.root : 0;
  } catch (e) {
    console.warn(e);
  }
  render();

}
start().catch((e) => {
  console.error(e);
  $("#wall").textContent = "无法打开本地图库，请允许本地存储后重新启动应用。";
});
