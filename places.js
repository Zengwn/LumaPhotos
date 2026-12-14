// All lookups run on device. Only claim a prefecture for a polygon hit.
// Elsewhere show the nearest indexed settlement explicitly as an approximation.
const Places = (() => {
  const [polygons, towns, regions] =
    typeof module !== "undefined" && module.exports
      ? require("./vendor/places.js")
      : PlaceData;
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
  function locate(lat, lon) {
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
  function refresh(p) {
    if (p.place && !numeric.test(p.place)) return false;
    if (numeric.test(p.place) && !Number.isFinite(p.lat))
      [p.lat, p.lon] = p.place.split(/[,，]/).map(Number);
    const name = locate(p.lat, p.lon);
    if (name === (p.place || "")) return false;
    p.place = name;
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
  return { locate, refresh, edit };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Places;
