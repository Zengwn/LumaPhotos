const { strict: assert } = require("node:assert");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const catalog = require("../catalog.cjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "luma-regression-"));
const lib = catalog(":memory:");
function put(file, bytes) {
  fs.writeFileSync(path.join(dir, file), bytes);
}
(async () => {
  const root = lib.add(dir);
  put("one.jpg", "sample");
  put("one.MOV", "clip");
  put("two.HEIC", "sample2");
  put("other.txt", "ignored");
  const result = await lib.scan(root);
  assert.equal(result.total, 2);
  assert.equal(result.created, 2);
  assert.equal((await lib.scan(root)).skipped, 2);
  const p = lib.page({ root, query: { live: true } }).rows[0];
  assert.equal(p.name, "one.jpg");
  assert.equal(lib.resolve(p.id, true), path.join(dir, "one.MOV"));
  p.date = "2024-07-11";
  p.people = ["甲"];
  p.labels = ["海边"];
  p.faces = ["人物 01"];
  p.tags = ["夏日"];
  p.lat = 30;
  p.lon = 121;
  p.fav = true;
  lib.update([p]);
  assert.equal(
    lib.page({
      root,
      query: { year: "2024", months: [7], fav: true, terms: ["海边"] },
    }).total,
    1,
  );
  assert.equal(lib.page({ root, page: "people" }).total, 2);
  assert.equal(lib.page({ root, page: "people", key: "人物 01" }).total, 1);
  assert.equal(lib.page({ root, page: "tags" }).total, 2);
  assert.equal(lib.page({ root, page: "tags", key: "海边" }).total, 1);
  assert.equal(lib.page({ root, page: "folder" }).groups[0].count, 2);
  assert.equal(lib.page({ root, mode: "map" }).rows.length, 1);
  assert.equal(lib.page({ root, ids: [p.id] }).total, 1);
  p.trash = Date.now();
  lib.update([p]);
  assert.equal(lib.page({ root, page: "trash" }).total, 1);
  assert.equal(fs.readFileSync(path.join(dir, "one.jpg"), "utf8"), "sample");
  p.trash = 0;
  lib.update([p]);
  put("two.HEIC", "changed file");
  put("three.avif", "new file");
  const delta = await lib.scan(root);
  assert.equal(delta.changed, 1);
  assert.equal(delta.created, 1);
  assert.equal(delta.skipped, 1);
  fs.renameSync(path.join(dir, "two.HEIC"), path.join(dir, "offline"));
  assert.equal((await lib.scan(root)).missing, 1);
  assert.equal(lib.page({ root, page: "all" }).total, 2);
  fs.renameSync(path.join(dir, "offline"), path.join(dir, "two.HEIC"));
  await lib.scan(root);
  assert.equal(lib.page({ root }).total, 3);
  lib.remove(root);
  assert.equal(lib.roots().length, 0);
  assert.throws(() => lib.resolve(p.id));
  assert.equal(fs.readFileSync(path.join(dir, "one.jpg"), "utf8"), "sample");
  console.log("Directory catalog regression passed.");
})().finally(() => {
  lib.db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
