const startCatalog = require("./native.cjs");
const { app, BrowserWindow, Menu, session, ipcMain, powerSaveBlocker } = require("electron");
const path = require("node:path");
// Keep both SQLite and Chromium storage in the profile used by 0.9–1.0.1.
const profile = app.commandLine.getSwitchValue("user-data-dir") ||
  path.join(app.getPath("appData"), "Luma");
app.setPath("userData", profile);
app.setPath("sessionData", profile);
if (process.platform === "win32") app.setAppUserModelId("studio.luma.localphotos");
function openLibrary() {
  const win = new BrowserWindow({
    title: app.getName(),
    width: 1420,
    height: 940,
    minWidth: 780,
    minHeight: 580,
    icon: path.join(__dirname, "assets/icon.png"),
    backgroundColor: "#ffffff",
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  const contents = win.webContents;
  // Only the window doing inference needs its timers and GPU callbacks to stay active.
  let blocker, previousThrottling;
  function finishAnalysis() {
    if (blocker === undefined) return;
    powerSaveBlocker.stop(blocker);
    blocker = undefined;
    if (!contents.isDestroyed()) contents.setBackgroundThrottling(previousThrottling);
    if (!win.isDestroyed()) win.setProgressBar(-1);
  }
  contents.ipc.handle("analysis-progress", (event, value) => {
    if (event.senderFrame !== contents.mainFrame || !Number.isFinite(value)) return;
    if (value < 0) return finishAnalysis();
    if (blocker === undefined) {
      previousThrottling = contents.getBackgroundThrottling();
      blocker = powerSaveBlocker.start("prevent-app-suspension");
      contents.setBackgroundThrottling(false);
    }
    win.setProgressBar(Math.min(value, 1));
  });
  contents.on("did-start-loading", finishAnalysis);
  contents.on("render-process-gone", finishAnalysis);
  contents.once("destroyed", finishAnalysis);
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.loadFile(path.join(__dirname, "index.html"));
}
app.whenReady().then(() => {
  const language = app.getPreferredSystemLanguages()[0] || app.getLocale();
  app.setName(/^zh(?:[-_]|$)/i.test(language) ? "光屿相册" : "Luma Photos");
  ipcMain.on("system-language", (event) => { event.returnValue = language; });
  session.defaultSession.setPermissionRequestHandler(
    (contents, permission, reply) => reply(false),
  );
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] },
    (_, done) => done({ cancel: true }),
  );
  ipcMain.handle("gpuState", () => app.getGPUFeatureStatus());
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);
  else
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: "appMenu" },
        { role: "editMenu" },
        { role: "viewMenu" },
        { role: "windowMenu" },
      ]),
    );
  startCatalog();
  openLibrary();
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) openLibrary();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
