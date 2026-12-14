// Directory catalog: a worker owns SQLite and never opens an original for writing.
const { DatabaseSync } = require("node:sqlite"),
  fs = require("node:fs"),
  path = require("node:path");
const exif = require("./vendor/exifr.js");
const { parentPort, workerData } = require("node:worker_threads");
const video = /\.(mov|mp4|m4v|webm|ogv)$/i,
  image =
    /\.(jpe?g|png|gif|webp|bmp|avif|heic|heif|dng|arw|cr2|cr3|nef|nrw|orf|raf|rw2|pef|srw)$/i;
function catalog(file, send = () => {}) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;PRAGMA busy_timeout=8000;PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS roots(id INTEGER PRIMARY KEY AUTOINCREMENT,dir TEXT NOT NULL UNIQUE);
 CREATE TABLE IF NOT EXISTS media(
 id INTEGER PRIMARY KEY AUTOINCREMENT,root INTEGER REFERENCES roots ON DELETE CASCADE,
 relative TEXT NOT NULL,mtime REAL,size INTEGER,stamp TEXT,added INTEGER,vid INTEGER,live TEXT,
 present INTEGER DEFAULT 1,trash INTEGER DEFAULT 0,fav INTEGER DEFAULT 0,lat REAL,lon REAL,
 meta TEXT,terms TEXT, UNIQUE(root,relative));
 CREATE INDEX IF NOT EXISTS timeline ON media(root,present,trash,stamp,id);
 CREATE INDEX IF NOT EXISTS added_idx ON media(root,present,trash,added,id);
 CREATE INDEX IF NOT EXISTS gps_idx ON media(root,present,trash,lat,lon) WHERE lat IS NOT NULL;
 CREATE TEMP TABLE IF NOT EXISTS seen(relative TEXT PRIMARY KEY) WITHOUT ROWID;`);
  const stmt = (q) => db.prepare(q),
    rowById = stmt("SELECT * FROM media WHERE id=?"),
    getRoot = (id) => stmt("SELECT dir FROM roots WHERE id=?").get(id)?.dir;
  const roots = () => stmt("SELECT id,dir FROM roots ORDER BY id DESC").all();
  const key = (id) => {
    if (!/^r\d+$/.test(id)) throw Error("Invalid media id");
    return Number(id.slice(1));
  };
  const data = (r) => ({
    ...JSON.parse(r.meta),
    linked: true,
    id: "r" + r.id,
    mtime: r.mtime,
    root: r.root,
    size: r.size,
    added: r.added,
    video: !!r.vid,
    live: !!r.live,
    trash: r.trash,
    fav: !!r.fav,
    lat: r.lat,
    lon: r.lon,
  });
  const terms = (p) =>
    [
      p.name,
      p.folder,
      p.place,
      p.camera,
      p.note,
      p.date,
      ...p.tags,
      ...p.people,
      ...(p.labels || []),
      ...(p.faces || []),
    ]
      .join(" ")
      .toLowerCase();
  const iso = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  function add(dir) {
    let base = fs.realpathSync(dir);
    if (!fs.statSync(base).isDirectory()) throw Error("目录不可用");
    stmt("INSERT OR IGNORE INTO roots(dir) VALUES(?)").run(base);
    return stmt("SELECT id FROM roots WHERE dir=?").get(base).id;
  }
  function resolve(id, motion = false) {
    const row = rowById.get(key(id));
    if (!row?.present) throw Error("文件已离线");
    const root = getRoot(row.root),
      rel = motion ? row.live : row.relative;
    if (!rel) throw Error("无动态文件");
    const abs = path.resolve(root, rel),
      real = fs.realpathSync(abs);
    if (
      real !== abs ||
      path.relative(root, real).split(path.sep)[0] === ".." ||
      path.isAbsolute(path.relative(root, real))
    )
      throw Error("目录已改变");
    return real;
  }
  let scanning = false,
    cancelled = false;
  async function scan(root) {
    if (scanning) throw Error("已有扫描任务");
    const base = getRoot(root);
    if (!base || fs.realpathSync(base) !== base) throw Error("目录离线");
    scanning = true;
    cancelled = false;
    const counts = {
      root,
      total: 0,
      created: 0,
      changed: 0,
      missing: 0,
      skipped: 0,
      errors: 0,
    };
    const old = stmt(
      "SELECT id,mtime,size,live,present,meta FROM media WHERE root=? AND relative=?",
    );
    const upsert =
      stmt(`INSERT INTO media(root,relative,mtime,size,stamp,added,vid,live,lat,lon,meta,terms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
   ON CONFLICT(root,relative) DO UPDATE SET present=1,mtime=excluded.mtime,size=excluded.size,stamp=excluded.stamp,vid=excluded.vid,live=excluded.live,lat=excluded.lat,lon=excluded.lon,meta=excluded.meta,terms=excluded.terms`);
    const seen = stmt("INSERT OR IGNORE INTO seen VALUES(?)"),
      revive = stmt("UPDATE media SET present=1 WHERE id=?");
    let pending = [];
    function flush() {
      db.exec("BEGIN");
      try {
        for (const { rel, params, revived } of pending) {
          seen.run(rel);
          if (params) upsert.run(...params);
          if (revived) revive.run(revived);
        }
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      pending = [];
      send({ ...counts });
    }
    try {
      db.exec("DELETE FROM seen");
      const dirs = [""];
      while (dirs.length && !cancelled) {
        const dir = dirs.pop(),
          folder = path.join(base, dir);
        let entries;
        try {
          entries = fs
            .readdirSync(folder, { withFileTypes: true })
            .filter((e) => !e.name.startsWith(".") && !e.isSymbolicLink());
        } catch {
          counts.errors++;
          continue;
        }
        const moves = new Map(
          entries
            .filter((e) => e.isFile() && /\.mov$/i.test(e.name))
            .map((e) => [path.parse(e.name).name.toLowerCase(), e.name]),
        );
        const pairs = new Map();
        for (const e of entries)
          if (e.isFile() && /\.(heic|heif|jpe?g)$/i.test(e.name)) {
            const mov = moves.get(path.parse(e.name).name.toLowerCase());
            if (mov) pairs.set(e.name, mov);
          }
        const paired = new Set(pairs.values());
        for (const e of entries) {
          if (cancelled) break;
          const name = e.name,
            rel = path.join(dir, name);
          if (e.isDirectory()) {
            dirs.push(rel);
            continue;
          }
          if (
            !e.isFile() ||
            (!image.test(name) && !video.test(name)) ||
            paired.has(name)
          )
            continue;
          counts.total++;
          try {
            const file = path.join(base, rel),
              stat = fs.statSync(file),
              prev = old.get(root, rel),
              live = pairs.has(name) ? path.join(dir, pairs.get(name)) : null;
            if (
              prev &&
              prev.mtime === stat.mtimeMs &&
              prev.size === stat.size &&
              prev.live === live
            ) {
              pending.push({ rel, revived: !prev.present && prev.id });
              counts.skipped++;
            } else {
              let meta = {};
              if (!video.test(name)) {
                const fd = fs.openSync(file, "r");
                try {
                  let head = Buffer.alloc(Math.min(160 * 1024, stat.size));
                  fs.readSync(fd, head);
                  meta =
                    (await exif.parse(head, {
                      gps: true,
                      pick: [
                        "DateTimeOriginal",
                        "CreateDate",
                        "Make",
                        "Model",
                        "GPSLatitude",
                        "GPSLatitudeRef",
                        "GPSLongitude",
                        "GPSLongitudeRef",
                      ],
                    })) || {};
                } catch {
                } finally {
                  fs.closeSync(fd);
                }
              }
              let date = meta.DateTimeOriginal || meta.CreateDate;
              if (!(date instanceof Date) || !Number.isFinite(+date))
                date = stat.mtime;
              let lat = meta.latitude ?? null,
                lon = meta.longitude ?? null;
              const previous = prev ? JSON.parse(prev.meta) : {};
              const p = {
                name,
                folder: dir || path.basename(base),
                date: iso(date),
                time: date.toTimeString().slice(0, 5),
                tags: previous.tags || [],
                people: previous.people || [],
                note: previous.note || "",
                place:
                  previous.place ||
                  (lat != null && lon != null
                    ? lat.toFixed(3) + ", " + lon.toFixed(3)
                    : ""),
                camera: [meta.Make, meta.Model].filter(Boolean).join(" "),
              };
              pending.push({
                rel,
                params: [
                  root,
                  rel,
                  stat.mtimeMs,
                  stat.size,
                  p.date + p.time,
                  Date.now(),
                  Number(video.test(name)),
                  live,
                  lat,
                  lon,
                  JSON.stringify(p),
                  terms(p),
                ],
              });
              counts[prev ? "changed" : "created"]++;
            }
          } catch {
            counts.errors++;
          }
          if (pending.length >= 250) {
            flush();
            await new Promise((ok) => setImmediate(ok));
          }
        }
      }
      flush();
      if (!counts.errors && !cancelled && fs.existsSync(base)) {
        counts.missing = stmt(
          "UPDATE media SET present=0 WHERE root=? AND present=1 AND NOT EXISTS(SELECT 1 FROM seen WHERE seen.relative=media.relative)",
        ).run(root).changes;
      }
      return { ...counts, cancelled };
    } finally {
      scanning = false;
      db.exec("DELETE FROM seen");
    }
  }
  function update(items) {
    const amend = stmt(
      "UPDATE media SET stamp=?,meta=?,terms=?,fav=?,trash=?,lat=?,lon=? WHERE id=?",
    );
    db.exec("BEGIN");
    try {
      for (const p of items) {
        const row = rowById.get(key(p.id));
        if (!row || row.mtime !== p.mtime) throw Error("照片已变化，请刷新");
        const m = JSON.parse(row.meta);
        for (const k of [
          "tags",
          "people",
          "date",
          "place",
          "note",
          "labels",
          "faces",
          "adj",
          "analyzed",
        ])
          m[k] = p[k];
        amend.run(
          m.date + m.time,
          JSON.stringify(m),
          terms(m),
          Number(!!p.fav),
          Number(p.trash || 0),
          p.lat ?? null,
          p.lon ?? null,
          row.id,
        );
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function page({
    root,
    page = "all",
    key: group,
    filter,
    sort,
    query = {},
    ids,
    offset = 0,
    limit = 100,
    mode,
  }) {
    const args = [root],
      where = ["root=?", "present=1", page === "trash" ? "trash>0" : "trash=0"];
    if (page === "fav" || filter === "fav" || query.fav) where.push("fav=1");
    if (page === "recent") {
      where.push("added>?");
      args.push(Date.now() - 2592000000);
    }
    if (page === "videos" || filter === "video" || query.video)
      where.push("vid=1");
    if (filter === "image" || query.image) where.push("vid=0");
    if (query.live) where.push("live IS NOT NULL");
    if (query.year) {
      where.push("stamp BETWEEN ? AND ?");
      args.push(query.year + "-01", query.year + "-13");
    }
    if (query.months?.length) {
      where.push(
        "CAST(substr(stamp,6,2) AS INTEGER) IN (SELECT value FROM json_each(?))",
      );
      args.push(JSON.stringify(query.months));
    }
    if (query.person)
      where.push(
        "(json_array_length(meta,'$.people')>0 OR coalesce(json_array_length(meta,'$.faces'),0)>0)",
      );
    for (const term of query.terms || []) {
      where.push("instr(terms,?)>0");
      args.push(term);
    }
    if (ids) {
      where.push(
        "id IN (SELECT CAST(substr(value,2) AS INT) FROM json_each(?) WHERE substr(value,1,1)='r')",
      );
      args.push(JSON.stringify(ids));
    }

    if (mode === "map") where.push("lat IS NOT NULL AND lon IS NOT NULL");
    let fields = {
      people: ["people", "faces"],
      tags: ["tags", "labels"],
      place: ["place"],
      folder: ["folder"],
    }[page];
    if (fields && group) {
      where.push(
        "(" +
          fields
            .map((k) => {
              args.push(group);
              return ["place", "folder"].includes(k)
                ? "json_extract(meta,'$." + k + "')=?"
                : "EXISTS(SELECT 1 FROM json_each(media.meta,'$." +
                    k +
                    "') WHERE value=?)";
            })
            .join(" OR ") +
          ")",
      );
    }
    let test = where.join(" AND "),
      order =
        page === "recent" ? "added" : page === "trash" ? "trash" : "stamp",
      dir = sort === "asc" ? "ASC" : "DESC";
    if (fields && !group) {
      const expr = fields
        .map((k) =>
          ["folder", "place"].includes(k)
            ? "SELECT id,json_extract(meta,'$." + k + "') value FROM base"
            : "SELECT base.id,j.value FROM base,json_each(base.meta,'$." +
              k +
              "') j",
        )
        .join(" UNION ");
      const rows = stmt(
        "WITH base AS (SELECT id,meta FROM media WHERE " +
          test +
          "), labels AS (" +
          expr +
          ") SELECT value label,MAX(id) id,COUNT(*) n,COUNT(*) OVER() total FROM labels WHERE value IS NOT NULL AND length(value)>0 GROUP BY value ORDER BY n DESC,label LIMIT ? OFFSET ?",
      ).all(...args, limit, offset);
      return {
        total: rows[0]?.total || 0,
        groups: rows.map((r) => ({
          label: r.label,
          count: r.n,
          cover: data(rowById.get(r.id)),
        })),
      };
    }
    const total = stmt("SELECT count(*) n FROM media WHERE " + test).get(
      ...args,
    ).n;
    const rows = stmt(
      "SELECT * FROM media WHERE " +
        test +
        " ORDER BY " +
        order +
        " " +
        dir +
        ",id " +
        dir +
        " LIMIT ? OFFSET ?",
    ).all(...args, limit, offset);
    return { total, rows: rows.map(data) };
  }
  function remove(root) {
    if (scanning) throw Error("扫描中");
    stmt("DELETE FROM roots WHERE id=?").run(root);
  }
  return {
    db,
    add,
    roots,
    scan,
    update,
    page,
    resolve,
    remove,
    cancel() {
      cancelled = true;
    },
  };
}
module.exports = catalog;
if (parentPort) {
  const store = catalog(workerData, (m) =>
    parentPort.postMessage({ progress: m }),
  );
  parentPort.on("message", async ({ id, op, args }) => {
    try {
      parentPort.postMessage({ id, value: await store[op](...args) });
    } catch (e) {
      parentPort.postMessage({ id, error: e.message });
    }
  });
}
