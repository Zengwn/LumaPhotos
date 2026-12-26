// Renderer supplies catalog IDs or media bytes, never host paths.
const fs = require("node:fs"),
  io = fs.promises,
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
function safeName(name) {
  if (
    typeof name !== "string" ||
    /[\\/:*?"<>|\x00-\x1f]/.test(name) ||
    /^\.+$|^(?:aux|con|nul|prn|com\d|lpt\d)\./i.test(name) ||
    !/\.(?:jpe?g|heic|heif|avif|webp|png|bmp|gif|tiff?|cr[23]|dng|nef|nrw|arw|orf|raf|rw2|pef|srw|mp4|m4v|mov|webm|ogv|mkv|avi|3gp)$/i.test(
      name,
    )
  )
    throw Error("不支持的文件名");
  return name;
}
async function copyGroup(files, dir) {
  // Keep a paired MOV and its still under one stem. Exclusive creation
  // also covers another writer creating a name between successive copies.
  for (let n = 0; n < 10000; n++) {
    const created = [];
    try {
      for (const file of files) {
        const { name, ext } = path.parse(file);
        const dest = path.join(dir, name + (n ? " (" + n + ")" : "") + ext);
        await io.copyFile(file, dest, fs.constants.COPYFILE_EXCL);
        created.push(dest);
        const stat = await io.stat(file);
        await io.utimes(dest, stat.atime, stat.mtime).catch(() => {});
      }
      return created;
    } catch (err) {
      await Promise.all(created.map((dest) => io.unlink(dest).catch(() => {})));
      if (err.code !== "EEXIST") throw err;
    }
  }
  throw Error("同名文件过多");
}
function systemClipboard(files, clipboard) {
  if (process.platform === "linux") {
    const data = files.map((f) => pathToFileURL(f).href).join("\r\n") + "\r\n";
    const { ClipboardItem } = require("electron");
    const uris = files.map((f) => pathToFileURL(f).href).join("\n");
    return clipboard.write([
      new ClipboardItem({
        "text/uri-list": new Blob([data]),
        'electron application/osclipboard;format="x-special/gnome-copied-files"':
          new Blob(["copy\n" + uris]),
      }),
    ]);
  }
  // Static scripts. User-controlled filenames are only delivered as data.
  const windows = process.platform === "win32";
  const command = windows
    ? path.join(
        process.env.SystemRoot,
        "System32/WindowsPowerShell/v1.0/powershell.exe",
      )
    : "/usr/bin/osascript";
  const ps = `$ErrorActionPreference='Stop'
 Add-Type -AssemblyName System.Windows.Forms
 $list=New-Object System.Collections.Specialized.StringCollection
 $json=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd()))
 foreach($item in (ConvertFrom-Json -InputObject $json)){[void]$list.Add([string]$item)}
 [System.Windows.Forms.Clipboard]::SetFileDropList($list)`;
  const args = windows
    ? ["-NoProfile", "-NonInteractive", "-STA", "-Command", ps]
    : [
        "-e",
        `on run paths
 set theFiles to {}
 repeat with f in paths
 set end of theFiles to (POSIX file (contents of f)) as alias
 end repeat
 set the clipboard to theFiles
 end run`,
        ...files,
      ];
  return new Promise((ok, fail) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["pipe", "ignore", "ignore"],
      timeout: 20000,
    });
    child.on("error", fail);
    child.stdin.on("error", fail);
    child.on("close", (n) => (n === 0 ? ok() : fail(Error("剪贴板不可用"))));
    child.stdin.end(
      windows ? Buffer.from(JSON.stringify(files)).toString("base64") : "",
    );
  });
}
function register({ app, ipcMain, dialog, BrowserWindow, clipboard }, invoke) {
  const sessions = new Map(),
    dirs = new Set();
  app.on("will-quit", () => {
    for (const d of dirs)
      try {
        fs.rmSync(d, { recursive: true, force: true, maxRetries: 1 });
      } catch {}
  });
  async function closeFile(s) {
    if (s.handle) {
      await s.handle.close();
      s.handle = null;
    }
  }
  async function clear(s) {
    await closeFile(s);
    if (s.temp) {
      await io.rm(s.temp, { recursive: true, force: true });
      dirs.delete(s.temp);
      s.temp = null;
    }
    s.staged = [];
  }
  ipcMain.handle("copy-files", async (event, op, arg) => {
    if (event.senderFrame !== event.sender.mainFrame) throw Error("无效窗口");
    const id = event.sender.id;
    if (op === "begin") {
      if (sessions.has(id)) throw Error("正在复制");
      let dir = null;
      if (arg === "to") {
        const pick = await dialog.showOpenDialog(
          BrowserWindow.fromWebContents(event.sender),
          {
            title: "复制原件到",
            properties: ["openDirectory", "createDirectory"],
          },
        );
        if (pick.canceled) return false;
        dir = require("./offline.cjs").localPath(pick.filePaths[0]);
      }
      sessions.set(id, { dir, files: [], staged: [] });
      return true;
    }
    const s = sessions.get(id);
    if (!s) throw Error("无复制任务");
    if (op === "open") {
      await closeFile(s);
      const name = safeName(arg);
      if (!s.temp) {
        s.temp = await io.mkdtemp(path.join(app.getPath("temp"), "luma-copy-"));
        dirs.add(s.temp);
      }
      const file = path.join(s.temp, name);
      s.handle = await io.open(file, "wx", 0o600);
      s.staged.push(file);
      return;
    }
    if (op === "chunk") {
      if (!(arg instanceof ArrayBuffer) || arg.byteLength > 4 * 1024 * 1024)
        throw Error("无效媒体数据");
      await s.handle.writeFile(Buffer.from(arg));
      return;
    }
    if (op === "reset") return clear(s);
    if (op === "commit") {
      await closeFile(s);
      const paths = arg ? [await invoke("resolve", arg.id)] : s.staged;
      if (arg?.live) paths.push(await invoke("resolve", arg.id, true));
      if (s.dir) {
        await copyGroup(paths, s.dir);
        await clear(s);
      } else {
        s.files.push(...paths);
        s.temp = null;
        s.staged = [];
      }
      return;
    }
    if (op === "finish" || op === "abort") {
      sessions.delete(id);
      await clear(s);
      if (op === "finish" && !s.dir && s.files.length)
        await systemClipboard(s.files, clipboard);
      return;
    }
    throw Error("未知复制操作");
  });
}
module.exports = { register, copyGroup, safeName };
