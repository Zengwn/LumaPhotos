const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { filename, resolve, movieDate, forBlob } = require("../capture-time.js");
const catalog = require("../catalog.cjs");
const modified = new Date(2021, 1, 3, 10, 12, 34);
const name = "IMG_20240229_123456.jpg";
const example = { name, modified, created: new Date(2020, 11, 3) };
const meta = {
  DateTimeOriginal: "2018:01:03 22:33:44",
  CreateDate: "2018:01:04 01:01:59",
};
assert.deepEqual(resolve({ ...example, meta }), {
  date: "2018-01-03",
  time: "22:33:44",
  timeSource: "DateTimeOriginal",
});
assert.equal(
  resolve({
    ...example,
    meta: { ...meta, DateTimeOriginal: "0000:00:00 00:00:00" },
  }).timeSource,
  "CreateDate",
);
assert.equal(
  resolve({ ...example, meta: { CreateDate: "2018:02:29 13:23:00" } })
    .timeSource,
  "filename",
);
assert.equal(resolve({ ...example, movie: modified }).timeSource, "movie");
for (const n of [
  name,
  "Screenshot_2024-02-29-12-34-56.png",
  "2024.2.29 12.34.56.jpg",
  "微信图片_20240229123456.jpg",
  "20240229123456123.jpg",
  "2024年2月29日12时34分56秒.png",
  "PXL_20240229_123456789.MP4",
]) {
  assert.deepEqual(
    filename(n),
    { date: "2024-02-29", time: "12:34:56", timeSource: "filename" },
    n,
  );
}
assert.equal(filename("旅行 2024年2月29日.jpg").time, "");
assert.equal(filename("2024-02-29T12:34:56.jpg").time, "12:34:56");
assert.equal(
  filename("mmexport1704067200000.jpg").date,
  resolve({ modified: 1704067200000 }).date,
);
for (const n of [
  "IMG_20230229.jpg",
  "2024-04-31.jpg",
  "20191201_276060.jpg",
  "20240229/foo.png",
  "123456202402291234567890.jpg",
  "no-date.png",
]) {
  assert.equal(filename(n), null, n);
  assert.deepEqual(resolve({ ...example, name: n }), {
    date: "2021-02-03",
    time: "10:12:34",
    timeSource: "modified",
  });
}
assert.equal(
  resolve({ modified: NaN, created: modified }).timeSource,
  "created",
);
assert.equal(resolve({}), null);
function box(id, payload) {
  const bytes = Buffer.alloc(8 + payload.length);
  bytes.writeUInt32BE(bytes.length);
  bytes.write(id, 4);
  payload.copy(bytes, 8);
  return bytes;
}
async function movieTests() {
  for (const y of [1959, 1960, 1969, 1999]) {
    const d = new Date(y, 0, 1);
    const payload = Buffer.alloc(24);
    payload.writeUInt32BE(d.getTime()/1000 + 2082844800, 4);
    const file = new Blob([box("moov", box("mvhd", payload))]);
    const value = await forBlob("clip.mov", file);
    assert.equal(value?.getTime(), y < 1960 ? undefined : +d);
  }
  const ms = Date.UTC(2024, 1, 29, 5, 8, 10);
  for (const v of [0, 1]) {
    const mvhd = Buffer.alloc(24);
    mvhd[0] = v;
    mvhd.writeUIntBE(ms / 1000 + 2082844800, v ? 8 : 4, 4);
    const stream = Buffer.concat([
      box("mdat", Buffer.alloc(100000)),
      box("moov", box("mvhd", mvhd)),
    ]);
    const dt = await movieDate("clip.MOV", stream.length, (start, n) => {
      assert(n <= 32);
      return stream.subarray(start, start + n);
    });
    assert.equal(dt.getTime(), ms);
    assert.equal(+(await forBlob("clip.mp4", new Blob([stream]))), ms);
  }
  assert.equal(
    await forBlob("invalid.mp4", new Blob([Buffer.alloc(20)])),
    null,
  );
}
async function upgrade() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "luma-legacy-"));
  const lib = catalog(":memory:");
  try {
    const root = lib.add(dir);
    for (const n of [name, "20140325.jpg"]) {
      const p = path.join(dir, n);
      fs.writeFileSync(p, "test");
      fs.utimesSync(p, modified, modified);
    }
    await lib.scan(root);
    const db = lib.db;
    for (const r of db.prepare("SELECT * FROM media").all()) {
      const p = JSON.parse(r.meta);
      delete p.timeSource;
      p.time = "10:12";
      p.date = p.name === name ? "2021-02-03" : "2001-09-08";
      p.labels = ["海边"];
      db.prepare(
        "UPDATE media SET meta=?,stamp=?,lat=12,lon=99 WHERE id=?",
      ).run(JSON.stringify(p), p.date + p.time, r.id);
    }
    assert.equal((await lib.scan(root)).changed, 2);
    assert.equal((await lib.scan(root)).skipped, 2);
    const read = (n) => lib.page({ root }).rows.find((r) => r.name === n);
    const item = read(name);
    assert.equal(item.timeSource, "filename");
    assert.equal(item.date, "2024-02-29");
    assert.equal(item.lat, 12);
    assert.deepEqual(item.labels, ["海边"]);
    assert.equal(read("20140325.jpg").date, "2001-09-08");
    assert.equal(read("20140325.jpg").timeSource, "manual");
    item.date = "2002-10-03";
    item.time = "19:30:15";
    lib.update([item]);
    fs.appendFileSync(path.join(dir, name), "more");
    await lib.scan(root);
    assert.equal(read(name).timeSource, "manual");
    assert.equal(read(name).date, item.date);
    assert.equal(read(name).time, item.time);
  } finally {
    lib.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
movieTests()
  .then(upgrade)
  .then(() => console.log("Capture times and legacy refresh passed"));

for (const mod of ["../capture-time.js", "../mobile/Shared/capture-time.js"]) {
  const times = require(mod);
  const y = new Date().getFullYear() + 1;
  const input = {
    name: "IMG_20240229_123456.jpg",
    folder: "2018-03-01/2020年5月6日 旅行/相机",
    modified,
  };
  assert.deepEqual(times.resolve(input), {
    date: "2020-05-06",
    time: "",
    timeSource: "folder",
  });
  const old = "1959:12:31 23:59:59";
  assert.equal(times.resolve({ ...example, meta: { DateTimeOriginal: "1999:12:31 23:59:59" } }).date, "1999-12-31");
  const oldMeta = { DateTimeOriginal: old, CreateDate: old };
  assert.deepEqual(times.resolve({ ...input, meta, movie: modified }), times.resolve(input));
  assert.equal(times.resolve({ ...input, meta, folder: "1958年" }).date, "1958");
  assert.equal(times.resolve({ ...input, meta, folder: "2001-02-29" }).timeSource, "DateTimeOriginal");
  assert.equal(times.resolve({ ...example, meta: oldMeta }).timeSource, "filename");
  assert.equal(times.resolve({ ...example, meta: { ...meta, DateTimeOriginal: old } }).timeSource, "CreateDate");
  assert.equal(times.resolve({ ...example, meta: { DateTimeOriginal: "1960:01:01 00:00:00" } }).date, "1960-01-01");
  assert.equal(times.resolve({ ...example, movie: new Date(1959, 11, 31) }).timeSource, "filename");
  assert.equal(times.resolve({ ...example, meta: { DateTimeOriginal: new Date(1959, 11, 31) } }).timeSource, "filename");
  assert.equal(times.resolve({ meta: oldMeta, modified }).timeSource, "modified");
  assert.equal(times.resolve({ meta: oldMeta, created: modified }).timeSource, "created");
  assert.equal(times.resolve({ meta: oldMeta }), null);
  assert.equal(times.resolve({ name: "19570811.jpg", meta: oldMeta }).date, "1957-08-11");
  assert.equal(times.legacyAutoDate(oldMeta, modified), "1959-12-31");
  assert.equal(times.invalidDeviceDate({date:"1958-02-01",timeSource:"manual"}),false);
  assert.equal(
    times.resolve({ ...input, folder: "2019-12-31\\20230229\\Camera" }).date,
    "2019-12-31",
  );
  assert.equal(
    times.resolve({ ...input, folder: "20230229" }).timeSource,
    "filename",
  );
  assert.equal(times.resolve({ ...input, folder: "2023-05" }).date, "2023-05");
  assert.equal(times.resolve({ ...input, folder: "2020" }).date, "2020");
  assert.equal(
    times.resolve({ ...input, folder: "20210512_071100" }).time,
    "07:11:00",
  );
  assert.equal(
    times.resolve({
      ...input,
      folder: y + "0101",
      meta: { DateTimeOriginal: y + ":01:01 12:02:00" },
      movie: new Date(y, 0, 1),
    }).timeSource,
    "filename",
  );
  assert.equal(
    times.resolve({ name: y + "0101.jpg", modified }).timeSource,
    "modified",
  );
  assert.equal(times.resolve({ modified: new Date(y, 0, 1) }), null);
}
