const startCatalog = require("./native.cjs");
const { app, BrowserWindow, Menu, session, ipcMain } = require("electron");
const path = require("node:path");
app.setName("Luma");
function openLibrary() {
  const win = new BrowserWindow({
    title: "Luma · 光屿",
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
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.loadFile(path.join(__dirname, "index.html"));
}
app.whenReady().then(() => {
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
