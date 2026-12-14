const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { copyGroup, safeName } = require("../file-copy.cjs");
const places = require("../places.js");
const catalog = require("../catalog.cjs");
async function test() {
  assert.match(places.locate(31.23, 121.47), /上海市/);
  assert.match(places.locate(30.25, 120.15), /浙江省 · 杭州市/);
  assert.match(places.locate(48.85, 2.35), /Paris附近/);
  assert.equal(places.locate(null, null), "");
  const custom = { lat: 31.23, lon: 121.47, place: "老家" };
  assert.equal(places.refresh(custom), false);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "luma-check-")),
    db = catalog(":memory:");
  try {
    const folder = path.join(temp, "2019-07-16"),
      child = path.join(folder, "相机");
    const name = "20210202.jpg",
      file = path.join(child, name),
      movie = path.join(child, "20210202.MOV");
    fs.mkdirSync(child, { recursive: true });
    fs.writeFileSync(file, "original");
    fs.writeFileSync(movie, "motion");
    const root = db.add(folder);
    await db.scan(root);
    const one = () => db.page({ root }).rows[0];
    assert.equal(one().date, "2019-07-16");
    const row = db.db.prepare("SELECT * FROM media").get();
    const old = {
      ...JSON.parse(row.meta),
      place: "31.230, 121.470",
      date: "2099-01-01",
      timeSource: "filename",
    };
    delete old.rules;
    db.db
      .prepare("UPDATE media SET meta=?, lat=31.23,lon=121.47")
      .run(JSON.stringify(old));
    assert.equal((await db.scan(root)).changed, 1);
    assert.equal(one().date, "2019-07-16");
    assert.equal(one().timeSource, "folder");
    assert.match(one().place, /上海市/);
    assert.equal(db.page({ root, query: { terms: ["上海"] } }).total, 1);
    assert.equal((await db.scan(root)).skipped, 1);
    db.update([{ ...one(), fav: true, place: "旅行", date: "2022-03-03" }]);
    db.analysis({
      id: one().id,
      mtime: one().mtime,
      labels: ["山"],
      analyzed: true,
    });
    assert.equal(one().date, "2022-03-03");
    assert.equal(one().fav, true);
    assert.equal(one().place, "旅行");
    // A cached v2 camera date must yield to the root folder on refresh.
    const reset = db.db.prepare("UPDATE media SET meta=?");
    reset.run(JSON.stringify({ ...JSON.parse(row.meta), rules: 2,
      timeSource: "DateTimeOriginal", date: "2023-05-05", tags: ["旧标签"] }));
    assert.equal((await db.scan(root)).changed, 1);
    assert.equal(one().date, "2019-07-16");
    assert.equal(one().timeSource, "folder");
    assert.deepEqual(one().tags, ["旧标签"]);
    assert.equal((await db.scan(root)).skipped, 1);
    db.update([{ ...one(), date: "1996-03-02" }]);
    const manual = JSON.parse(db.db.prepare("SELECT meta FROM media").get().meta);
    reset.run(JSON.stringify({ ...manual, rules: 2 }));
    await db.scan(root);
    assert.equal(one().date, "1996-03-02");
    assert.equal(one().timeSource, "manual");
    const out = path.join(temp, "out");
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out, "20210202.MOV"), "existing");
    const files = await copyGroup([file, movie], out);
    assert.deepEqual(
      files.map((f) => path.basename(f)),
      ["20210202 (1).jpg", "20210202 (1).MOV"],
    );
    assert.equal(
      fs.readFileSync(path.join(out, "20210202.MOV"), "utf8"),
      "existing",
    );
    assert.equal(fs.readFileSync(file, "utf8"), "original");
    assert.throws(() => safeName("../photo.jpg"));
    console.log(
      "Folder hierarchy, migration, place lookup, analysis merge and paired copy passed",
    );
  } finally {
    db.db.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
