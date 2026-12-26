// WGS84 county polygons first, then prefectures and settlement estimates.
// Elsewhere show the nearest indexed settlement explicitly as an approximation.
const Places = (() => {
  const [polygons, towns, regions] =
    typeof module !== "undefined" && module.exports
      ? require("./vendor/places.js")
      : PlaceData;
  const node=typeof module!=="undefined"&&module.exports;
  const districts=node?require("./vendor/counties.js"):DistrictData;
  const [names,provinces]=node?require("./vendor/localnames.js"):LocalNames;
  const countries = new Intl.DisplayNames(["zh-Hans"], { type: "region" });
  const numeric = /^\s*-?[\d.]+\s*[,，]\s*-?[\d.]+\s*$/;
  const grid = new Map();
  for (const poly of polygons) {
    for (let y = Math.floor(poly[3]); y <= Math.floor(poly[4]); y++) {
      const key = y;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(poly);
    }
  }
  function inside(x, y, ring) {
    let hit = false;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const a = ring[i + 1],
        b = ring[j + 1];
      if (
        a > y !== b > y &&
        x < ((ring[j] - ring[i]) * (y - a)) / (b - a) + ring[i]
      )
        hit = !hit;
    }
    return hit;
  }
  function baseName(lat, lon) {
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 ||
      (!lat && !lon)
    )
      return "";
    for (const [title, left, right, bottom, top, rings] of grid.get(
      Math.floor(lat),
    ) || []) {
      if (lon < left || lon > right || lat < bottom || lat > top) continue;
      if (
        rings.reduce((odd, r) => odd !== inside(lon * 1e5, lat * 1e5, r), false)
      )
        return title;
    }
    const cos = Math.cos((lat * Math.PI) / 180),
      span = Math.min(179, Math.ceil(0.23 / Math.max(0.001, cos)));
    let distance = 25,
      found;
    for (let y = Math.floor(lat) - 1; y <= Math.floor(lat) + 1; y++) {
      for (let x = Math.floor(lon) - span; x <= Math.floor(lon) + span; x++) {
        const bucket = towns[(y + 90) * 360 + ((x + 540) % 360)];
        if (!bucket) continue;
        for (const point of bucket) {
          const dx = Math.abs(point[0] / 1e4 - lon);
          const km =
            111.195 *
            Math.hypot(Math.min(dx, 360 - dx) * cos, point[1] / 1e4 - lat);
          if (km < distance) {
            distance = km;
            found = point;
          }
        }
      }
    }
    if (!found) return "";
    const code = found[2].slice(0, 2);
    const parts = [countries.of(code), regions[found[2]], found[3]].filter(
      Boolean,
    );
    return [...new Set(parts)].join(" · ") + "附近";
  }
  const cells=new Map();
  for(const area of districts){
    for(let j=Math.floor(area[2]);j<=Math.floor(area[4]);j++){
      for(let i=Math.floor(area[1]);i<=Math.floor(area[3]);i++){
        const key=j*360+i;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(area);
      }
    }
  }
  function district(lat,lon){
    for(const area of cells.get(Math.floor(lat)*360+Math.floor(lon))||[]){
      if(lon<area[1]||lat<area[2]||lon>area[3]||lat>area[4])continue;
      if(area[7].reduce((odd,r)=>odd!==inside(lon*1e5,lat*1e5,r),false))return area;
    }
  }
  function localized(lat,lon){
    const cos=Math.max(.03,Math.cos(lat*Math.PI/180));
    let distance=16,found;
    for(let j=Math.floor(lat)-1;j<=Math.floor(lat)+1;j++){
      const span=Math.ceil(.15/cos);
      for(let i=Math.floor(lon)-span;i<=Math.floor(lon)+span;i++){
        for(const t of names[(j+90)*360+((i+540)%360)]||[]){
          const dx=Math.abs(t[0]/1e4-lon);
          const km=111.195*Math.hypot(Math.min(dx,360-dx)*cos,t[1]/1e4-lat);
          if(km<distance){distance=km;found=t}
        }
      }
    }
    if(!found)return "";
    const parts=[countries.of(found[2].slice(0,2)),provinces[found[2]],found[3]].filter(Boolean);
    return [...new Set(parts)].join(" · ")+"附近";
  }
  function locate(lat,lon){
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||(!lat&&!lon))return "";
    const d=district(lat,lon);
    if(d)return d[0];
    const base=baseName(lat,lon);
    if(base.startsWith("中国 · ")){
      if(!/[a-z]/i.test(base))return base;
      return base.split(" · ").filter(t=>/[\u3400-\u9fff]/.test(t)).join(" · ");
    }
    return localized(lat,lon)||base;
  }
  function refresh(p) {
    if (p.manualPlace || (p.place && !numeric.test(p.place) && p.place!==p.autoPlace && p.place!==baseName(p.lat,p.lon))) return false;
    if (numeric.test(p.place) && !Number.isFinite(p.lat))
      [p.lat, p.lon] = p.place.split(/[,，]/).map(Number);
    const name = locate(p.lat, p.lon);
    if (name === (p.place || "")) return false;
    p.autoPlace = p.place = name;
    return true;
  }
  function edit(p, text, lat, lon) {
    if (
      text &&
      !numeric.test(text) &&
      (text !== p.place || text !== locate(p.lat, p.lon))
    )
      return text;
    return locate(lat, lon);
  }
  return { locate, refresh, edit, district };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Places;
