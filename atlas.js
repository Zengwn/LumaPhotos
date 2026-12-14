const sampleCoords = {
  "2026-09-18": [46.69, 12.08],
  "2026-09-16": [46.54, 7.98],
  "2026-07-22": [36.4, 25.46],
  "2026-04-06": [35.01, 135.76],
  "2026-04-01": [35.68, 139.65],
  "2025-12-26": [68.2, 13.59],
  "2025-10-01": [44.13, 9.71],
  "2025-06-03": [30.25, 120.15],
  "2024-08-12": [38.55, -109.51],
};
function coord(p) {
  let c = p.demo ? sampleCoords[p.date] : null;
  if (Number.isFinite(p.lat) && Number.isFinite(p.lon)) c = [p.lat, p.lon];
  if (!c && /^-?[\d.]+,\s*-?[\d.]+$/.test(p.place || ""))
    c = p.place.split(",").map(Number);
  return c && Math.abs(c[0]) <= 90 && Math.abs(c[1]) <= 180 ? c : null;
}
function atlas() {
  visible = visible.filter(coord);
  $("#heading .count").textContent =
    visible.length + " 项有坐标" + (linked ? " · 本页" : "");
  if (!visible.length) {
    $("#wall").innerHTML =
      '<div class="empty">' +
      icon("map") +
      "<h3>还没有定位信息</h3>打开照片信息并填写经纬度，或导入带 GPS 坐标的照片。</div>";
    return;
  }
  const groups = new Map();
  for (const p of visible) {
    const [lat, lon] = coord(p),
      key = lat.toFixed(3) + "," + lon.toFixed(3);
    if (!groups.has(key)) groups.set(key, { x: lon, y: lat, arr: [] });
    groups.get(key).arr.push(p);
  }
  const marks = [...groups.values()];
  $("#wall").innerHTML =
    '<section id="atlas"><canvas></canvas><div class="zoomers">' +
    btn("mapPlus", "plus", "放大地图") +
    btn("mapMinus", "minus", "缩小地图") +
    btn("mapReset", "maximize", "世界全图") +
    '</div><span>离线海岸线 · Natural Earth</span></section><div class="day"><h2>拍摄足迹</h2><span>' +
    marks.length +
    ' 个地点</span></div><div class="cards">' +
    marks
      .map(({ x, y, arr }, i) =>
        btn(
          "pin",
          null,
          arr[0].place || "查看位置",
          "card",
          '<img loading="lazy" alt="" src="' +
            thumb(arr[0]) +
            '"><b>' +
            esc(arr[0].place || y.toFixed(3) + ", " + x.toFixed(3)) +
            "</b><span>" +
            arr.length +
            " 项　" +
            y.toFixed(2) +
            "°, " +
            x.toFixed(2) +
            "°</span>",
          i,
        ),
      )
      .join("") +
    "</div>";
  const box = $("#atlas"),
    canvas = $("#atlas canvas"),
    w = box.clientWidth,
    h = box.clientHeight,
    ctx = canvas.getContext("2d"),
    dpr = devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const base = Math.min(w / 360, h / 180);
  let x = 0,
    y = 0,
    s = base,
    drag;
  const land = new Path2D();
  for (const poly of coast) {
    for (let j = 0; j < poly.length; j++) {
      const pt = poly[j];
      land[j ? "lineTo" : "moveTo"](pt[0] / 100 - 180, pt[1] / 100 - 90);
    }
    land.closePath();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2 - x * s, h / 2 + y * s);
    ctx.scale(s, s);
    ctx.strokeStyle = "rgba(93,144,183,.14)";
    ctx.lineWidth = 0.65 / s;
    for (let i = -180; i <= 180; i += 30) {
      ctx.beginPath();
      ctx.moveTo(i, -90);
      ctx.lineTo(i, 90);
      ctx.stroke();
    }
    for (let i = -60; i <= 60; i += 30) {
      ctx.beginPath();
      ctx.moveTo(-180, i);
      ctx.lineTo(180, i);
      ctx.stroke();
    }
    ctx.fillStyle = document.documentElement.classList.contains("dark")
      ? "#485c70"
      : "#f8fbfd";
    ctx.fill(land, "evenodd");
    ctx.strokeStyle = "#8aaed176";
    ctx.stroke(land);
    ctx.restore();
    box.querySelectorAll(".marker").forEach((n) => n.remove());
    const sets = [];
    marks.forEach((m, i) => {
      const a = w / 2 + (m.x - x) * s,
        b = h / 2 + (y - m.y) * s;
      if (a < 0 || b < 0 || a > w || b > h) return;
      let group = sets.find((g) => Math.hypot(g.a - a, g.b - b) < 43);
      if (!group) {
        group = { a, b, count: 0, idx: [] };
        sets.push(group);
      }
      group.idx.push(i);
      group.count += m.arr.length;
    });
    for (const { a, b, count, idx } of sets) {
      const n = document.createElement("button");
      n.className = "marker";
      n.style.left = a + "px";
      n.style.top = b + "px";
      n.textContent = count;
      n.title = idx.map((i) => marks[i].arr[0].place || "未命名").join("、");
      n.onclick = () => {
        if (idx.length > 1 && s < base * 64) {
          x = marks[idx[0]].x;
          y = marks[idx[0]].y;
          s = Math.min(s * 3, base * 64);
          draw();
        } else {
          const arr = idx.flatMap((i) => marks[i].arr);
          openViewer(arr[0].id, arr);
        }
      };
      box.append(n);
    }
  }
  function zoom(k, mx = w / 2, my = h / 2) {
    let z = Math.max(base, Math.min(base * 64, s * k));
    x += (mx - w / 2) * (1 / s - 1 / z);
    y -= (my - h / 2) * (1 / s - 1 / z);
    s = z;
    if (s === base) x = y = 0;
    draw();
  }
  box.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const r = box.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.35 : 0.74, e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, x, y];
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      x = Math.max(-180, Math.min(180, drag[2] - (e.clientX - drag[0]) / s));
      y = Math.max(-90, Math.min(90, drag[3] + (e.clientY - drag[1]) / s));
      draw();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
  $("[data-do=mapPlus]").onclick = () => zoom(1.6);
  $("[data-do=mapMinus]").onclick = () => zoom(0.625);
  $("[data-do=mapReset]").onclick = () => zoom(0);
  $$("[data-do=pin]").forEach(
    (el) =>
      (el.onclick = () => {
        const m = marks[+el.dataset.val];
        openViewer(m.arr[0].id, m.arr);
      }),
  );
  draw();
}
