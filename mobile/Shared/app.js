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
const uid = () =>
  crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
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

const byId = (id) =>
  visible.find((p) => p.id === id) ||
  sequence.find((p) => p.id === id) ||
  items.find((p) => p.id === id);
const groups = [
  ["all", "images", "全部照片"],
  ["fav", "heart", "个人收藏"],
  ["recent", "clock3", "最近添加"],
  ["videos", "video", "视频"],
  ["trash", "eyeOff", "已隐藏"],
  ["people", "usersRound", "人物"],
  ["place", "mapPin", "地点"],
  ["map", "map", "足迹地图"],
  ["tags", "tags", "标签"],
  ["folder", "folder", "系统相册"],
];
let items = [],
  albums = [],
  db,
  prefs = {
    nameMode: "system",
    theme: "system",
    gpu: "default",
    view: "grid",
    cols: 3,
    memories: true,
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
  viewerSeq = 0;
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
const alive = () => items.filter((p) => !p.trash);
function inAlbum(a, p) {
  return a.rule ? match(p, a.rule) : a.ids.includes(p.id);
}
function library() {
  let { page, key } = route,
    a = albums.find((x) => x.id === key);
  let all = page === "trash" ? items.filter((p) => p.trash) : alive();
  if (page === "folder" && key)
    all = all.filter((p) => p.folders.includes(key));
  if (page === "fav") all = all.filter((p) => p.fav);
  if (page === "videos") all = all.filter((p) => p.video);
  if (page === "recent")
    all = all.filter((p) => p.added > Date.now() - 30 * 86400000);
  if (page === "album") all = all.filter((p) => a && inAlbum(a, p));
  if (["people", "place", "tags"].includes(page) && key)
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
  wallLimit = 180;
  route = { page, key };
  query.value = "";
  filter = "all";
  heroIndex = 0;
  selecting = false;
  selected.clear();
  render();
  main.scrollTop = 0;
  document.body.classList.add("fold");
}
function nav() {
  const all = alive(),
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
    btn("fold", "panelLeft", "展开菜单") +
    btn("back", "chevronLeft", "后退") +
    btn("forward", "chevronRight", "前进");
  $("[data-do=back]").disabled = !past.length;
  $("[data-do=forward]").disabled = !future.length;
  $("#tools").innerHTML =
    btn("discover","search","智能搜索","aiButton","智能搜索") +
    btn("ai", "sparkles", "本地智能整理", "aiButton", "智能整理") +
    btn("refresh", "refreshCw", "刷新本机相册", "icon");
  $("nav").innerHTML =
    section("资料库") +
    groups.slice(0, 5).map(link).join("") +
    section("探索") +
    groups.slice(5).map(link).join("") +
    section("我的相册", btn("new", "plus", "新建相册")) +
    albums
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
    (!albums.length ? btn("new", "plus", "新建相册", "", "新建相册") : "");
  $("footer").innerHTML =
    btn(
      "settings",
      "hardDrive",
      "本地图库设置",
      "storage",
      "<span>" + "本机直读" + '</span><i class="dot"></i>',
    ) + btn("settings", "settings", "设置");
}
function render() {
  applyTheme();
  nav();
  mobileTabs();
  $("#pages")?.remove();

  if (!items.length && (accessState !== "full" || busyScan)) {
    accessPage();
    return;
  }
  visible = library();
  const { page, key } = route,
    a = albums.find((x) => x.id === key);
  const category = ["people", "place", "tags", "folder"].includes(page) && !key;
  if (page === "albums") {
    albumHome();
    observeThumbs();
    return;
  }
  const title =
    page === "album"
      ? a?.name || "相册"
      : key || groups.find((x) => x[0] === page)[2];
  const subtitle = visible.length + " 个项目";
  $("#heading").innerHTML =
    '<div class="row">' +
    (page === "album"
      ? btn("go", "arrowLeft", "返回相册", "icon", "", "albums")
      : "") +
    (key && page !== "album"
      ? btn("go", "arrowLeft", "返回", "icon", "", page)
      : "") +
    '<h1 class="truncate" style="flex-shrink:1">' +
    esc(title) +
    '</h1><span class="count">' +
    subtitle +
    '</span></div><div class="actions">' +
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
    page === "all" &&
    !query.value &&
    filter === "all" &&
    prefs.memories &&
    visible.length >= 2
  )
    makeHero();
  if (page === "map") atlas();
  else if (!visible.length) empty();
  else if (category) cards(page);
  else wall();
  batch();
  addAccessNote();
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
          trash: "没有已隐藏的项目",
          recent: "近 30 天还没有新增项目",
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
            ? "打开照片，点击爱心即可收藏"
            : textbtn("refresh", "刷新本机相册", "primary")) +
    "</div>";
}
function makeHero() {
  stories = [];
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
    `<img src="${thumb(cover)}" style="object-position:center;filter:${renderer.filter(cover.adj)}" alt=""><button class="story" data-do="story"><small>${icon("sparkles")} 时光回忆</small><b>${esc(name)}</b><small>${dateText(cover.date)}　·　${arr.length} 项</small></button>` +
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
        (page === "folder" ? p.folders : p[page]) || [],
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
    cols = Math.max(2, Math.min(prefs.cols, Math.floor(width / 70) || 2)),
    gap = innerWidth <= 760 ? 4 : 7;
  let days = new Map();
  for (let p of visible.slice(0, wallLimit)) {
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
          : Math.max(0.75, Math.min(1.85, p.w / p.h || 1.35)),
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
  wrap.innerHTML =
    html +
    (visible.length > wallLimit
      ? textbtn(
          "moreItems",
          "加载更多 · 还有 " + (visible.length - wallLimit) + " 项",
          "btn loadMore",
        )
      : "");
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
      selected.size === visible.length
        ? "全不选"
        : "全选 " + visible.length + " 项",
      "link",
    ) +
    "<span>已选 " +
    selected.size +
    ' 项</span><i class="rule"></i>' +
    (route.page === "trash"
      ? btn("restore", "undo2", "恢复", "", "恢复") + ""
      : btn("likes", "heart", "批量收藏", "", allLiked ? "取消收藏" : "收藏") +
        btn("add", "album", "添加至相册", "", "加入相册") +
        btn("tag", "tag", "批量添加标签", "", "标签") +
        (a && !a.rule ? textbtn("remove", "移出相册", "") : "") +
        btn("trash", "eyeOff", "在光屿中隐藏", "danger", "隐藏")) +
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
  modal(
    "图库设置 · "+editionName(),
    '<div class="row">' +
      icon("hardDrive") +
      "<div>系统相册 · " +
      items.length +
      ' 项<p class="note">原件始终保留在系统相册。收藏、标签和隐藏状态仅在光屿生效。</p></div></div>' +
      textbtn("manageAccess", "管理照片访问权限", "btn") +
      (window.LocalAlbum
        ? textbtn(
            "readGPS",
            prefs.locate ? "停止读取拍摄位置" : "读取照片和视频中的拍摄位置",
            "btn",
          ) +
          '<p class="note">仅在本机解析媒体中记录的地点，不获取设备实时位置。</p>'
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
          ["low-power", "节能优先"],
          ["high-performance", "性能优先"],
          ["cpu", "兼容模式 · Canvas 2D"],
        ],
        prefs.gpu,
      ) +
      '<div class="inset note" id="gpuInfo">' +
      esc(renderer.info(prefs.gpu)) +
      '</div><p class="note">显卡偏好由系统及驱动决定。兼容模式停用照片着色器。</p>' +
      '<label><input id="memories" type="checkbox" ' +
      (prefs.memories ? "checked" : "") +
      "> 显示时光回忆</label>",
    "apply",
    "保存设置",
  );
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
  const opts = albums.filter((a) => !a.rule);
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
    (!p.video && !p.trash ? btn("similar","search","相似照片"):"") +
    btn("details", "info", "信息", "icon " + (side === "info" ? "on" : "")) +
    (p.trash
      ? btn("restore", "undo2", "恢复")
      : btn("add", "album", "加入相册") +
        btn("trash", "eyeOff", "在光屿中隐藏")) +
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
      esc(p.folders.join(" · ")) +
      (p.size ? " · " + bytes(p.size) : "") +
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
      '<div class="note" id="timeOrigin">时间来源 · ' +
      esc(CaptureTime.labels[p.timeSource] || "日期未知") +
      (p.time ? "" : " · 仅日期") +
      "</div>" +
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
      '<p class="note">仅保存调整参数，原件保持不变。切换照片前请保存。</p>';
  try {
    const url = await imageSource(p, true);
    if (seq !== viewerSeq) return;
    if (p.video) {
      $("#screen").insertAdjacentHTML(
        "afterbegin",
        '<img class="media" alt="" src="' + url + '">',
      );
      $("#loading").outerHTML = btn(
        "playVideo",
        "play",
        "播放本机视频",
        "moviePlay",
      );
    } else {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (seq !== viewerSeq) return;
      // Native decoders may already have rotated the preview. Use its pixels,
      // not a second rotation from the system catalog.
      const useCanvas = side === "edit" || p.adj ||
        (!/\.(gif|webp|avif|png)$/i.test(p.name) &&
          img.naturalWidth * img.naturalHeight <= 16000000 &&
          renderer.hardware(prefs.gpu));
      const bitmap = useCanvas ? await renderer.upright(img) : null;
      if (seq !== viewerSeq) {
        bitmap?.close();
        return;
      }
      source = bitmap || img;
      $("#loading").remove();
      if (useCanvas) paint();
      else {
        img.className = "media";
        $("#screen").prepend(img);
        transform();
      }
    }
    if ($("#dims")) {
      const w = source?.naturalWidth || source?.width, h = source?.naturalHeight || source?.height;
      const swap = p.w && p.h && (p.w - p.h) * (w - h) < 0;
      $("#dims").textContent = swap ? p.h + " × " + p.w : (p.w || w) + " × " + (p.h || h);
    }
  } catch (e) {
    if (seq === viewerSeq && $("#loading"))
      $("#loading").textContent = "本机未找到可用图像，请检查权限或原件";
    console.warn(e);
  }
}
async function action(el) {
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
      "analyze",
      "link",
      "unlink",
      "unlinkYes",
      "scan",
      "import",
      "trash",
      "destroy",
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
  switch (act) {
    case "readGPS":
      dialog.close();
      if (!prefs.locate && !(await nativeCall("locationAccess")))
        return notify("未获得媒体位置授权");
      prefs.locate = !prefs.locate;
      await save();
      await refreshLibrary();
      notify(prefs.locate ? "正在本机识别拍摄地点" : "已停止读取拍摄地点");
      break;
    case "authorize":
      dialog.close();
      await refreshLibrary(true);
      break;
    case "manageAccess":
      dialog.close();
      manageAccess();
      break;
    case "osSettings":
      dialog.close();
      await nativeCall("settings");
      break;
    case "refresh":
      await refreshLibrary(false, true);
      break;
    case "moreItems":
      wallLimit += 180;
      wall();
      observeThumbs();
      break;
    case "playVideo":
      slide(false);
      if (!(await nativeCall("play", active.id)))
        notify("视频原件在本机不可用");
      break;

    case "discover": return discoveryDialog();
    case "findVisual": return findVisual();
    case "similar": slide(false); return findVisual(active);
    case "viewVisual":
      dialog.close();
      return openViewer(discovered[Number(v)].id,discovered);
    case "ai":
      if (busyScan) {
        notify("请等待读取完成");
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
    case "systemAlbum":
      go("folder", v);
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
          ({ recent: "添加日期", trash: "隐藏日期" }[route.page] ||
            "拍摄日期") +
          "</strong>" +
          entry("order", "最新在前", "desc", sort) +
          entry("order", "最早在前", "asc", sort) +
          "<hr><strong>缩略图</strong>" +
          [
            [2, "大"],
            [3, "中"],
            [4, "小"],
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
      observeThumbs();
      break;
    case "story": {
      const { cover, arr } = stories[heroIndex];
      openViewer(cover.id, [cover, ...arr.filter((p) => p !== cover)], true);
      break;
    }
    case "settings":
      document.body.classList.add("fold");
      settings();
      break;
    case "apply": {
      Object.assign(prefs, {
        nameMode: $("#nameMode").value,
        gpu: $("#gpu").value,
        theme: $("#theme").value,
        memories: $("#memories").checked,
      });
      await save();
      dialog.close();
      applyName();
      renderer.info(prefs.gpu);
      go("all");
      break;
    }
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
      notify(act === "trash" ? "已隐藏，系统原件不变" : "已恢复");
      break;
    }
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
      if (raw !== (coord(active)?.join(", ") || ""))
        active.customLocation = true;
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
  if (el.closest("aside") && el.dataset.do === "new")
    document.body.classList.add("fold");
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

query.addEventListener("input", () => {
  wallLimit = 180;
  selected.clear();
  selecting = false;
  render();
  main.scrollTop = 0;
});
document.addEventListener("keydown", (e) => {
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
installGestures(viewer);
main.onscroll = () => {
  pop.hidden = true;
  if (
    !active &&
    !dialog.open &&
    $(".loadMore") &&
    visible.length > wallLimit &&
    main.scrollTop > 0 &&
    main.scrollHeight - main.clientHeight - main.scrollTop < 48
  ) {
    const top = main.scrollTop;
    wallLimit += 180;
    wall();
    observeThumbs();
    main.scrollTop = top;
  }
};
let resizeTimer;
window.onresize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (db) render();
  }, 100);
};
matchMedia("(prefers-color-scheme:dark)").onchange = applyTheme;
async function start() {
  document.body.classList.add("fold");
  if (/Mac/.test(navigator.platform)) $("kbd").textContent = "⌘ K";
  $("#mag").innerHTML = icon("search");
  db = await openDB();
  const state = await read("config", "state");
  if (state) {
    Object.assign(prefs, state.prefs);
    albums = state.albums || [];
  }
  for (const note of await read("annotations")) marks.set(note.id, note);
  applyName();
  await refreshLibrary(false, false, true);
}
start().catch((e) => {
  console.error(e);
  $("#wall").textContent = "无法打开本地图库，请允许本地存储后重新启动应用。";
});
