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
      title = p.place || Places.locate(lat,lon),
      key = title || lat.toFixed(2) + "," + lon.toFixed(2);
    if (!groups.has(key)) groups.set(key, { title, x: lon, y: lat, arr: [] });
    groups.get(key).arr.push(p);
  }
  const marks = [...groups.values()].sort((a,b)=>b.arr.length-a.arr.length);
  for(const m of marks){
    const area=Places.district(m.y,m.x);
    if(area&&area[0]===m.title){m.x=area[5];m.y=area[6]}
  }
  $("#wall").innerHTML =
    '<section id="atlas"><canvas></canvas><div class="zoomers">' +
    btn("mapPlus", "plus", "放大地图") +
    btn("mapMinus", "minus", "缩小地图") +
    btn("mapFocus", "mapPin", "聚焦照片最密集处") +
    btn("mapReset", "maximize", "世界全图") +
    '</div><span>© OpenStreetMap contributors · geoBoundaries<br>Natural Earth · GeoNames</span></section><div class="day"><h2>拍摄足迹</h2><span>' +
    marks.length +
    ' 个地点</span></div><div class="cards">' +
    marks
      .map(({ x, y, arr, title }, i) =>
        btn(
          "pin",
          null,
          title || "查看位置",
          "card",
          '<img loading="lazy" alt="" src="' +
            thumb(arr[0]) +
            '"><b>' +
            esc(title || "未识别地点") +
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
  const bounds=marks.filter(m=>Math.abs(wrapLon(m.x-home.x))<.32&&Math.abs(m.y-home.y)<.25);
  const featured=Places.district(home.y,home.x);
  const cap=featured?Math.min(1750,Math.max(920,Math.min(w*.76/(featured[3]-featured[1]),h*.72/(featured[4]-featured[2])))):320;
  if(bounds.length)home.s=Math.max(home.s,bounds.reduce((z,m)=>Math.min(z,w*.35/(Math.abs(wrapLon(m.x-home.x))||.0001),h*.33/(Math.abs(m.y-home.y)||.0001)),cap));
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
  const maxScale=3100;
  const ratio=(z,lat)=>1-(1-Math.max(.12,Math.cos(lat*Math.PI/180)))*Math.min(1,Math.max(0,(z-80)/260));
  const projectX=lon=>w/2+(s===base?lon:wrapLon(lon-x))*s*ratio(s,y);
  const projectY=lat=>h/2+(y-lat)*s;
  function lettering(sets){
    const dark=document.documentElement.classList.contains("dark");
    const occupied=sets.map(g=>[g.a-22,g.b-22,g.a+22,g.b+22]);
    occupied.push([w-64,0,w,188],[0,h-46,w,h],[0,0,115,48]);
    ctx.save();ctx.textBaseline="middle";ctx.textAlign="center";ctx.lineJoin=ctx.lineCap="round";
    function label(name,u,v,size,color,bold=false){
      if(!name||v<11||v>h-10||u<0||u>w)return false;
      ctx.font=(bold?"650 ":"500 ")+size+"px system-ui,sans-serif";
      const d=ctx.measureText(name).width/2+5,r=size/2+4;
      if(u-d<2||u+d>w-2||occupied.some(([a,b,c,e])=>u+d>a&&u-d<c&&v+r>b&&v-r<e))return false;
      occupied.push([u-d,v-r,u+d,v+r]);
      ctx.lineWidth=3.6;ctx.strokeStyle=dark?"#223246":"#fcfdfd";
      ctx.strokeText(name,u,v);ctx.fillStyle=color;ctx.fillText(name,u,v);
      return true;
    }
    const used=new Set(),labelColor=dark?"#d8e6ef":"#415871";
    for(const {a,b,idx} of sets){
      const m=marks[idx[0]],parts=m.title.split(" · ");
      const name=(s<110&&parts.length>1?parts[1]:parts.at(-1)).replace(/附近$/,"");
      if(idx.length>1||!name||used.has(name))continue;
      if([[a,b-35],[a,b+35],[a+27+name.length*7,b],[a-27-name.length*7,b]].some(([u,v])=>label(name,u,v,14,dark?"#a8efff":"#13468a",true)))used.add(name);
    }
    if(s>=225){
      for(const area of activeAreas){
        const name=area[0].split(" · ").at(-1);
        if(used.has(name)||(area[3]-area[1])*s<50)continue;
        if(label(name,projectX(area[5]),projectY(area[6]),12,labelColor))used.add(name);
      }
    }
    for(const [lon,lat,title,code,pop,cap] of MapCities){
      if(!/[\u3400-\u9fff]/.test(title)||/[a-z]/i.test(title)||used.has(title))continue;
      if((s<10&&!cap&&pop<4000000)||(s>470&&code==="CN"))continue;
      if(label(title,projectX(lon),projectY(lat),cap||pop>4000000?13:11,labelColor,!!cap))used.add(title);
    }
    if(s>95){
      const dx=w/(2*s*ratio(s,y)),dy=h/(2*s);
      for(let j=Math.floor(y-dy);j<=Math.floor(y+dy);j++)for(let i=Math.floor(x-dx);i<=Math.floor(x+dx);i++){
        for(const [lon,lat,code,title,pop] of LocalNames[0][(j+90)*360+((i+540)%360)]||[]){
          if(used.has(title)||pop<2500000/s||Places.district(lat/1e4,lon/1e4))continue;
          if(label(title,projectX(lon/1e4),projectY(lat/1e4),12,labelColor))used.add(title);
        }
      }
    }
    const length=80*111195/s,unit=10**Math.floor(Math.log10(length));
    const meters=unit*(length/unit>=5?5:length/unit>=2?2:1),bar=meters*s/111195;
    ctx.fillStyle=dark?"#1e3045ee":"#ffffffed";ctx.fillRect(10,10,100,34);
    ctx.fillStyle=labelColor;ctx.font="600 11px system-ui";ctx.fillText(meters>=1000?meters/1000+" km":meters+" m",60,22);
    ctx.fillRect(60-bar/2,34,bar,2);ctx.fillRect(60-bar/2,30,2,5);ctx.fillRect(59+bar/2,30,2,5);
    ctx.restore();
  }
  let activeAreas=[];
  const visited=new Set(marks.map(m=>m.title)),cache=new WeakMap();
  function shapeOf(area){
    if(cache.has(area))return cache.get(area);
    const path=new Path2D();
    for(const ring of area[7]){
      for(let i=0;i<ring.length;i+=2)path[i?"lineTo":"moveTo"](ring[i]/1e5,-ring[i+1]/1e5);
      path.closePath();
    }
    cache.set(area,path);return path;
  }
  function geography(){
    const dark=document.documentElement.classList.contains("dark");
    const dx=w/(2*s*ratio(s,y)),dy=h/(2*s);
    const hit=a=>a[0]<x+dx&&a[2]>x-dx&&a[1]<y+dy&&a[3]>y-dy;
    activeAreas=[];
    if(s>=55&&x+dx>=73&&x-dx<136&&y+dy>=17&&y-dy<55){
      const fills=dark?["#284752","#364c60","#345459","#32475b"]:["#e3eee6","#eef0e7","#e8eee8","#e3eced"];
      ctx.lineWidth=.95/s;
      for(const area of DistrictData){
        if(area[1]>x+dx||area[3]<x-dx||area[2]>y+dy||area[4]<y-dy)continue;
        const marked=visited.has(area[0]);
        const path=shapeOf(area);activeAreas.push(area);
        ctx.fillStyle=marked?(dark?"#265989":"#ccdfff"):fills[Math.abs(Math.round(area[5]*100))%4];
        ctx.fill(path,"evenodd");
        ctx.strokeStyle=dark?"#5b727e":"#fff";
        ctx.stroke(path);
      }
    }
    if(s>=18){
      ctx.lineCap="round";
      for(const a of Rivers){
        if(!hit(a)||a[4]>s/14+2)continue;
        ctx.strokeStyle=dark?"#547f9c":"#a9cee6";
        ctx.lineWidth=Math.min(4,Math.max(.7,s*.004))/(s*(a[4]>5?1.8:1));
        const line=a[5];ctx.beginPath();
        for(let i=0;i<line.length;i+=2)ctx[i?"lineTo":"moveTo"](line[i]/1e4,-line[i+1]/1e4);
        ctx.stroke();
      }
    }
    for(const area of activeAreas)if(visited.has(area[0])){
      ctx.lineWidth=1.45/s;ctx.strokeStyle=dark?"#76baff":"#759fee";ctx.stroke(shapeOf(area));
    }
  }
  function draw() {
    x=wrapLon(x);y=Math.min(90,Math.max(-90,y));s=Math.min(maxScale,Math.max(base,s));
    atlasView={route,signature,x,y,zoom:s/base};
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2 - x * s * ratio(s,y), h / 2 + y * s);
    ctx.scale(s * ratio(s,y), s);
    ctx.strokeStyle = "rgba(93,144,183,.14)";
    ctx.lineWidth = 0.65 / s;
    if(s<8)for (let i = -180; i <= 180; i += 30) {
      ctx.beginPath();
      ctx.moveTo(i, -90);
      ctx.lineTo(i, 90);
      ctx.stroke();
    }
    if(s<8)for (let i = -60; i <= 60; i += 30) {
      ctx.beginPath();
      ctx.moveTo(-180, i);
      ctx.lineTo(180, i);
      ctx.stroke();
    }
    ctx.fillStyle = document.documentElement.classList.contains("dark")
      ? "#485c70"
      : "#ecf2eb";

    ctx.strokeStyle = "#8aaed176";
    for (const shift of (s===base?[0]:[-360,0,360])) {
      ctx.save();
      ctx.translate(shift,0);
      ctx.fill(land,"evenodd");
      ctx.stroke(land);
      ctx.restore();
    }
    geography();
    ctx.restore();
    box.querySelectorAll(".marker").forEach((n) => n.remove());
    const sets = [];
    marks.forEach((m, i) => {
      const a = projectX(m.x),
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
    lettering(sets);
    for (const { a, b, count, idx } of sets) {
      const n = document.createElement("button");
      n.className = "marker";
      n.style.left = a + "px";
      n.style.top = b + "px";
      n.textContent = count;
      n.title = idx.map((i) => marks[i].title || "未命名").join("、");
      n.onclick = () => {
        if (idx.length > 1 && s < maxScale) {
          x = marks[idx[0]].x;
          y = marks[idx[0]].y;
          s = Math.min(s * 3, maxScale);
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
    let z = Math.max(base, Math.min(maxScale, s * k));
    const anchor=x+(mx-w/2)/(s*ratio(s,y));
    y -= (my - h / 2) * (1 / s - 1 / z);
    x=anchor-(mx-w/2)/(z*ratio(z,y));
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
  const touches=new Map();
  let distance=0;
  function gap(){
    const [a,b]=touches.values();
    return Math.hypot(a[0]-b[0],a[1]-b[1]);
  }
  canvas.onpointerdown = (e) => {
    touches.set(e.pointerId,[e.clientX,e.clientY]);
    canvas.setPointerCapture(e.pointerId);
    if(touches.size>=2){drag=null;distance=gap();return}
    drag = [e.clientX, e.clientY, x, y];
  };
  canvas.onpointermove = (e) => {
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,[e.clientX,e.clientY]);
    if(touches.size===2){
      const next=gap(),[a,b]=touches.values(),r=canvas.getBoundingClientRect();
      if(distance&&next)zoom(next/distance,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top);
      distance=next;return;
    }
    if (drag) {
      x = s===base ? 0 : wrapLon(drag[2] - (e.clientX - drag[0]) / (s*ratio(s,drag[3])));
      y = Math.max(-90, Math.min(90, drag[3] + (e.clientY - drag[1]) / s));
      draw();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = e => {
    touches.delete(e.pointerId);
    drag=touches.size===1?[...touches.values().next().value,x,y]:null;
  };
  $("[data-do=mapPlus]").onclick = () => zoom(2);
  $("[data-do=mapMinus]").onclick = () => zoom(.5);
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
