// npm install --no-save --package-lock=false cn-atlas@0.1.2 cities.json@1.1.67
// Run from the project root with Node.js 24.
const fs = require("node:fs"),
  path = require("node:path");
const atlas = path.dirname(require.resolve("cn-atlas"));
const regions = Object.fromEntries(
  require(path.join(atlas, "provinces.json")).features.map((f) => [
    f.properties.id.slice(0, 2),
    f.properties.地名,
  ]),
);
const china = [];
for (const { properties: p, geometry: g } of require(
  path.join(atlas, "prefectures.json"),
).features) {
  const title = [
    ...new Set(["中国", regions[p.id.slice(0, 2)], p.地名].filter(Boolean)),
  ].join(" · ");
  for (const poly of g.type === "Polygon" ? [g.coordinates] : g.coordinates) {
    let x0 = 180,
      x1 = -180,
      y0 = 90,
      y1 = -90;
    const rings = poly.map((coords) =>
      coords.flatMap(([x, y]) => {
        x0 = Math.min(x, x0);
        x1 = Math.max(x, x1);
        y0 = Math.min(y, y0);
        y1 = Math.max(y, y1);
        return [Math.round(x * 1e5), Math.round(y * 1e5)];
      }),
    );
    china.push([title, x0, x1, y0, y1, rings]);
  }
}
const globalPlaces = {},
  provinces = Object.fromEntries(
    require("cities.json/admin1").map((r) => [r.code, r.name]),
  );
for (const r of require("cities.json")) {
  const x = +r.lng,
    y = +r.lat;
  const k = (Math.floor(y) + 90) * 360 + Math.floor(x) + 180;
  (globalPlaces[k] ??= []).push([
    Math.round(x * 1e4),
    Math.round(y * 1e4),
    r.country + "." + r.admin1,
    r.name,
  ]);
}
const output =
  "// Derived from cn-atlas and GeoNames via cities.json. See CREDITS.txt.\n" +
  "const PlaceData=" +
  JSON.stringify([china, globalPlaces, provinces]) +
  ';\nif(typeof module!=="undefined" && module.exports)module.exports=PlaceData;\n';
for (const dir of ["vendor", "mobile/Shared/vendor"])
  fs.writeFileSync(dir + "/places.js", output);
