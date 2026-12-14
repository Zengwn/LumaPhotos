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
// Count photos in a 25 km neighbourhood, independent of viewport and zoom.
// Unit-sphere coordinates avoid a discontinuity at the date line.
const wrapLon = a => ((a + 540) % 360 + 360) % 360 - 180;
let atlasView;
function photoFocus(marks, w, h, base) {
  const rad=Math.PI/180, radius=2*Math.sin(25/12742);
  const bins=new Map();
  const points=marks.map(m=>{
    const lat=m.y*rad, lon=m.x*rad, c=Math.cos(lat);
    const xyz=[c*Math.cos(lon),c*Math.sin(lon),Math.sin(lat)];
    const cell=xyz.map(t=>Math.floor(t/radius));
    const key=cell.join();
    if(!bins.has(key))bins.set(key,[]);
    const p={m,xyz,cell};
    bins.get(key).push(p);
    return p;
  });
  let best=0, winner, neighbours;
  const sampled=new Set();
  for(const p of points){
    // Bound the number of centres tested in very large mobile libraries.
    if(points.length>2000){
      const key=p.xyz.map(t=>Math.round(t*10/radius)).join();
      if(sampled.has(key))continue;
      sampled.add(key);
    }
    const [i,j,k]=p.cell, [a,b,c]=p.xyz;
    let total=0;
    const near=[];
    for(let x=i-1;x<=i+1;x++)for(let y=j-1;y<=j+1;y++)for(let z=k-1;z<=k+1;z++){
      const group=bins.get([x,y,z].join());
      if(!group)continue;
      for(const q of group){
        const [u,v,t]=q.xyz;
        if((a-u)**2+(b-v)**2+(c-t)**2<=radius**2){
          near.push(q.m);
          total+=q.m.arr.length;
        }
      }
    }
    if(total>best || (total===best && p.m.arr.length>winner.arr.length)){
      best=total; winner=p.m; neighbours=near;
    }
  }
  let x=0,y=0,dx=0,dy=0;
  for(const m of neighbours){
    x+=wrapLon(m.x-winner.x)*m.arr.length;
    y+=m.y*m.arr.length;
  }
  x=wrapLon(winner.x+x/best); y/=best;
  for(const m of neighbours){
    dx=Math.max(dx,Math.abs(wrapLon(m.x-x)));
    dy=Math.max(dy,Math.abs(m.y-y));
  }
  const s=Math.max(base,Math.min(base*(neighbours.length===1?16:32),
    w*.32/(dx||.0001),h*.34/(dy||.0001)));
  return {x,y,s};
}
function atlas() {
  visible = visible.filter(coord);
  $("#heading .count").textContent =
    visible.length + " 项有坐标" + (linked ? " · 本页" : "");
  if (!visible.length) {
    atlasView = null;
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
    btn("mapFocus", "mapPin", "聚焦照片最密集处") +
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
            esc(arr[0].place || Places.locate(y,x) || "未识别地点") +
            "</b><span>" +
            arr.length +
            " 项</span>",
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
  const home = photoFocus(marks,w,h,base);
  const signature=marks.map(m=>[m.x,m.y,m.arr.length].join()).join(";");
  const saved=atlasView?.route===route && atlasView.signature===signature;
  let x=saved?atlasView.x:home.x, y=saved?atlasView.y:home.y,
    s=saved?atlasView.zoom*base:home.s, drag;
  const land = new Path2D();
  for (const poly of coast) {
    for (let j = 0; j < poly.length; j++) {
      const pt = poly[j];
      land[j ? "lineTo" : "moveTo"](pt[0] / 100 - 180, pt[1] / 100 - 90);
    }
    land.closePath();
  }
  function draw() {
    x=wrapLon(x);
    atlasView={route,signature,x,y,zoom:s/base};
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

    ctx.strokeStyle = "#8aaed176";
    for (const shift of (s===base?[0]:[-360,0,360])) {
      ctx.save();
      ctx.translate(shift,0);
      ctx.fill(land,"evenodd");
      ctx.stroke(land);
      ctx.restore();
    }
    ctx.restore();
    box.querySelectorAll(".marker").forEach((n) => n.remove());
    const sets = [];
    marks.forEach((m, i) => {
      const a = w / 2 + (s===base ? m.x : wrapLon(m.x - x)) * s,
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
      x = s===base ? 0 : wrapLon(drag[2] - (e.clientX - drag[0]) / s);
      y = Math.max(-90, Math.min(90, drag[3] + (e.clientY - drag[1]) / s));
      draw();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
  $("[data-do=mapPlus]").onclick = () => zoom(1.6);
  $("[data-do=mapMinus]").onclick = () => zoom(0.625);
  $("[data-do=mapFocus]").onclick = () => {
    ({x,y,s}=home);
    draw();
  };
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
