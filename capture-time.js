// One implementation for the directory worker and the browser. Camera times
// and filenames are wall times. Do not round-trip them through the UTC zone.
const CaptureTime = (() => {
  const firstDeviceYear = 1960;
  const pad = (n) => String(n).padStart(2, "0");
  const labels = {
    DateTimeOriginal: "拍摄元数据 · EXIF",
    CreateDate: "创建元数据 · EXIF",
    movie: "视频创建时间",
    filename: "文件名",
    folder: "文件夹名称",
    system: "系统相册拍摄时间",
    unknown: "日期未知",
    modified: "文件最后修改时间",
    created: "文件创建时间",
    manual: "手动设置",
    legacy: "旧版记录",
    demo: "示例数据",
  };
  const today = () => {
    const now = new Date();
    return [
      now.getFullYear(),
      pad(now.getMonth() + 1),
      pad(now.getDate()),
    ].join("-");
  };
  const future = (value) =>
    !!value &&
    (Number(String(value).split("-")[0]) > new Date().getFullYear() ||
      String(value) > today());
  const unknown = () => ({ date: "", time: "", timeSource: "unknown" });
  const parts = (y, m, d, h, mi, s, source) => {
    if (
      !Number.isInteger(y) ||
      y < 1000 ||
      y > 9999 ||
      !Number.isInteger(m) ||
      m < 1 ||
      m > 12 ||
      !Number.isInteger(d) ||
      d < 1 ||
      d > new Date(Date.UTC(y, m, 0)).getUTCDate()
    )
      return null;
    if (future([y, pad(m), pad(d)].join("-"))) return null;
    const onlyDate = h == null;
    if (
      !onlyDate &&
      (![h, mi, s].every(Number.isInteger) ||
        h < 0 ||
        h > 23 ||
        mi < 0 ||
        mi > 59 ||
        s < 0 ||
        s > 59)
    )
      return null;
    return {
      date: [y, pad(m), pad(d)].join("-"),
      time: onlyDate ? "" : [h, mi, s].map(pad).join(":"),
      timeSource: source,
    };
  };
  function local(value, source) {
    if (value == null || value === "" || typeof value === "boolean")
      return null;
    const d = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(+d)) return null;
    return parts(
      d.getFullYear(),
      d.getMonth() + 1,
      d.getDate(),
      d.getHours(),
      d.getMinutes(),
      d.getSeconds(),
      source,
    );
  }
  function metaTime(value, source) {
    if (value instanceof Date) return local(value, source);
    if (typeof value !== "string") return null;
    const m = value
      .trim()
      .match(
        /^(\d{4})[:.-](\d\d)[:.-](\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?)?$/,
      );
    if (!m) return null;
    return parts(
      +m[1],
      +m[2],
      +m[3],
      m[4] == null ? null : +m[4],
      +m[5],
      +(m[6] || 0),
      source,
    );
  }
  function filename(name) {
    const stem = String(name || "")
      .split(/[\\/]/)
      .pop()
      .replace(/\.[a-z][a-z0-9]{0,9}$/i, "")
      .normalize("NFKC");
    // Never infer dates from a parent directory or inside a longer serial.
    const dates =
      /(?<!\d)((?:18|19|20|21)\d{2})(?:(\d{2})(\d{2})|([-_. 年])(\d{1,2})[-_. 月](\d{1,2})日?)/g;
    let partial = null;
    for (const a of stem.matchAll(dates)) {
      const rest = stem.slice(a.index + a[0].length);
      const clock = rest.match(
        /^(?:[Tt]|[ _.-]+)?(?:(\d{2})(\d{2})(\d{2})(?:\d{3})?|(\d{1,2})[:时点._-](\d{2})(?:[:分._-](\d{2})秒?)?分?|(\d{2})(\d{2}))(?!\d)/,
      );
      let h = null,
        mi = 0,
        s = 0;
      if (clock) {
        h = +(clock[1] ?? clock[4] ?? clock[7]);
        mi = +(clock[2] ?? clock[5] ?? clock[8]);
        s = +(clock[3] ?? clock[6] ?? 0);
      } else if (/^\d/.test(rest)) continue;
      const r = parts(
        +a[1],
        +(a[2] ?? a[5]),
        +(a[3] ?? a[6]),
        h,
        mi,
        s,
        "filename",
      );
      if (!r) continue;
      if (r.time) return r;
      partial ??= r;
    }
    if (partial) return partial;
    const epoch = stem.match(
      /^(?:(?:mmexport|wx_camera|image|img|vid|screenshot|video|photo)[ _-]?)?(\d{10}|\d{13})(?:\s*\(\d+\))?$/i,
    );
    if (
      epoch &&
      !/^(?:19|20|21)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])/.test(
        epoch[1],
      )
    ) {
      const ms = +epoch[1] * (epoch[1].length === 10 ? 1000 : 1);
      if (ms <= Date.now() + 86400000)
        return local(ms, "filename");
    }
    return null;
  }
  // Parent names are considered independently, nearest first. A year or
  // month remains partial so it never implies an invented day or clock.
  function folderDate(folder) {
    for (const dir of String(folder || "")
      .split(/[\\/]/)
      .reverse()) {
      const name = dir.trim().normalize("NFKC");
      if (!name) continue;
      const full = filename(name);
      if (full) return { ...full, timeSource: "folder" };
      const partial = name.match(
        /^((?:18|19|20|21)\d\d)(?:年|(?:[-_. 年]?)(0?[1-9]|1[0-2])月?)?$/,
      );
      if (partial) {
        const date = partial[1] + (partial[2] ? "-" + pad(partial[2]) : "");
        if (!future(date)) return { date, time: "", timeSource: "folder" };
      }
    }
    return null;
  }
  // The cutoff applies to device clocks, not to dated archives or user edits.
  function invalidDeviceDate(record) {
    return !!record?.date &&
      ["DateTimeOriginal", "CreateDate", "movie", "system"].includes(record.timeSource) &&
      Number(record.date.slice(0, 4)) < firstDeviceYear;
  }
  const deviceTime = (record) => invalidDeviceDate(record) ? null : record;
  // Only for detecting unmarked manual edits in old indexes. A date from a
  // misconfigured camera used to count as an automatic value in those indexes.
  function legacyAutoDate(meta, modified) {
    return (metaTime(meta.DateTimeOriginal, "DateTimeOriginal") ||
      metaTime(meta.CreateDate, "CreateDate") ||
      local(modified, "modified"))?.date;
  }
  function resolve({ meta = {}, name, folder, modified, created, movie }) {
    return (
      folderDate(folder) ||
      deviceTime(metaTime(meta.DateTimeOriginal, "DateTimeOriginal")) ||
      deviceTime(metaTime(meta.CreateDate, "CreateDate")) ||
      deviceTime(local(movie, "movie")) ||
      filename(name) ||
      local(modified, "modified") ||
      local(created, "created") ||
      null
    );
  }
  // Read only ISO BMFF box headers, including files where moov follows mdat.
  async function movieDate(name, size, read) {
    if (!/\.(mov|mp4|m4v)$/i.test(name)) return null;
    let remaining = 256;
    async function find(start, end, target) {
      while (start + 8 <= end && remaining-- > 0) {
        const bytes = await read(start, Math.min(32, end - start));
        if (bytes.length < 8) return null;
        const v = new DataView(
          bytes.buffer,
          bytes.byteOffset,
          bytes.byteLength,
        );
        let len = v.getUint32(0),
          header = 8;
        if (len === 1) {
          len = Number(v.getBigUint64(8));
          header = 16;
        } else if (!len) len = end - start;
        if (!Number.isSafeInteger(len) || len < header || len > end - start)
          return null;
        if (String.fromCharCode(...bytes.subarray(4, 8)) === target) {
          if (target === "moov")
            return find(start + header, start + len, "mvhd");
          const version = v.getUint8(header);
          if (version > 1 || len < header + (version ? 12 : 8)) return null;
          const seconds = version
            ? Number(v.getBigUint64(header + 4))
            : v.getUint32(header + 4);
          if (!seconds) return null;
          const d = new Date((seconds - 2082844800) * 1000);
          return d.getFullYear() >= firstDeviceYear && d.getFullYear() < 2200
            ? d
            : null;
        }
        start += len;
      }
      return null;
    }
    try {
      return await find(0, size, "moov");
    } catch {
      return null;
    }
  }
  const forBlob = (name, file) =>
    movieDate(
      name,
      file.size,
      async (offset, n) =>
        new Uint8Array(await file.slice(offset, offset + n).arrayBuffer()),
    );
  return {
    resolve,
    invalidDeviceDate,
    legacyAutoDate,
    filename,
    folderDate,
    today,
    future,
    unknown,
    movieDate,
    forBlob,
    labels,
  };
})();
if (typeof module !== "undefined" && module.exports)
  module.exports = CaptureTime;
