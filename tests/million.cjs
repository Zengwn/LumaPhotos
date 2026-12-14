const os = require("node:os"),
  fs = require("node:fs"),
  path = require("node:path");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "luma-benchmark-"));
const cat = require("../catalog.cjs")(path.join(temp, "bench.sqlite"));
try {
  let s = cat.add(temp);
  const sql = cat.db;
  sql.exec("BEGIN");
  const put = sql.prepare(
    "INSERT INTO media(root,relative,stamp,meta,terms,size,mtime,added,vid) VALUES(?,?,?,?,?,12345,1,1,0)",
  );
  console.time("build");
  for (let i = 0; i < 1000000; i++) {
    const d = "2025-" + ("0" + ((i % 12) + 1)).slice(-2) + "-21",
      name = "IMG_" + i + ".jpg",
      meta = { name, date: d, folder: "trip", tags: [], people: [] };
    put.run(
      s,
      name,
      d + "12:45",
      JSON.stringify(meta),
      name.toLowerCase() + " " + d,
    );
  }
  sql.exec("COMMIT");
  console.timeEnd("build");
  for (let offset of [0, 500000, 999900]) {
    console.time("page" + offset);
    const p = cat.page({ root: s, offset });
    console.log(p.total, p.rows.length, p.rows[0].id);
    console.timeEnd("page" + offset);
  }
  console.time("search");
  console.log(cat.page({ root: s, query: { terms: ["img_99999"] } }).total);
  console.timeEnd("search");
  console.log("RSS MiB", process.memoryUsage().rss / 1024 / 1024);
} finally {
  cat.db.close();
  fs.rmSync(temp, { recursive: true, force: true });
}
