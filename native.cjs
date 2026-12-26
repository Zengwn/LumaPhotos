const { app, protocol, ipcMain, dialog, BrowserWindow } = require("electron");
const { Worker } = require("node:worker_threads"),
  { Readable } = require("node:stream"),
  path = require("node:path"),
  fs = require("node:fs");
protocol.registerSchemesAsPrivileged([
  {
    scheme: "luma-media",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);
function init() {
  const worker = new Worker(path.join(__dirname, "catalog.cjs"), {
    workerData: path.join(app.getPath("userData"), "directory-v1.sqlite"),
  });
  let seq = 0,
    requests = new Map(),
    failure;
  worker.on("message", ({ id, value, error, progress }) => {
    if (progress) {
      for (const win of BrowserWindow.getAllWindows())
        win.webContents.send("scan", progress);
      return;
    }
    const r = requests.get(id);
    requests.delete(id);
    if (r) error ? r.reject(Error(error)) : r.resolve(value);
  });
  worker.on("error", (e) => {
    failure = e;
    for (const r of requests.values()) r.reject(e);
    requests.clear();
  });
  const invoke = (op, ...args) =>
    new Promise((resolve, reject) => {
      if (failure) return reject(failure);
      requests.set(++seq, { resolve, reject });
      worker.postMessage({ id: seq, op, args });
    });
  require("./trash.cjs").register(require("electron"),invoke);
  require("./file-copy.cjs").register(require("electron"), invoke);
  ipcMain.handle("catalog", async (e, op, arg) => {
    if (op === "bytes") {
      const file = await invoke("resolve", arg);
      if ((await fs.promises.stat(file)).size > 220 * 1024 * 1024)
        throw Error("单张照片超过 220 MiB");
      const bytes = await fs.promises.readFile(file);
      return bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      );
    }
    if (op === "choose") {
      const pick = await dialog.showOpenDialog(
        BrowserWindow.fromWebContents(e.sender),
        { properties: ["openDirectory"], title: "关联本机照片目录" },
      );
      return pick.canceled ? null : invoke("add", pick.filePaths[0]);
    }
    if (
      [
        "visualPage","setMaps",
        "backupPage",
        "roots",
        "page",
        "analysis",
        "update",
        "remove",
        "scan",
        "cancel",
      ].includes(op)
    )
      return invoke(op, arg);
    throw Error("未知操作");
  });
  ipcMain.handle(
    "raw",
    (_, source, small) =>
      new Promise((resolve, reject) => {
        if (
          !(source instanceof ArrayBuffer) ||
          source.byteLength > 220 * 1024 * 1024
        )
          return reject(Error("RAW 文件超过限制"));
        const job = new Worker(path.join(__dirname, "decode.cjs"), {
          workerData: { source, small: !!small },
        });
        const timeout = setTimeout(() => finish(Error("RAW 超时")), 60000);
        function finish(err, result) {
          clearTimeout(timeout);
          job.terminate();
          err ? reject(err) : resolve(result);
        }
        job.once("message", (r) => finish(r.error && Error(r.error), r));
        job.once("error", finish);
      }),
  );
  protocol.handle("luma-media", async (req) => {
    try {
      const u = new URL(req.url);
      if (u.hostname !== "library" || !/^\/r\d+$/.test(u.pathname))
        return new Response(null, { status: 403 });
      const file = await invoke(
        "resolve",
        u.pathname.slice(1),
        u.searchParams.has("live"),
      );
      const size = fs.statSync(file).size,
        ext = path.extname(file).toLowerCase().slice(1);
      const type =
        {
          mp4: "video/mp4",
          m4v: "video/mp4",
          mov: "video/quicktime",
          webm: "video/webm",
          ogv: "video/ogg",
          jpg: "image/jpeg",
          jpeg: "image/jpeg",
          gif: "image/gif",
          png: "image/png",
          webp: "image/webp",
          avif: "image/avif",
        }[ext] || "application/octet-stream";
      const headers = {
        "Content-Type": type,
        "Access-Control-Allow-Origin": "*",
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      };
      let start = 0,
        end = size - 1,
        status = 200;
      const range = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
      if (range) {
        status = 206;
        start = range[1]
          ? Number(range[1])
          : Math.max(0, size - Number(range[2]));
        if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
        headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size;
      }
      if (end < start) return new Response(null, { status: 416 });
      headers["Content-Length"] = String(end - start + 1);
      const fileStream = fs.createReadStream(file, { start, end });
      req.signal.addEventListener("abort", () => fileStream.destroy(), {
        once: true,
      });
      return new Response(Readable.toWeb(fileStream), { headers, status });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
}
module.exports = init;
