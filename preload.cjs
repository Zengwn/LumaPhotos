const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  gpuState: () => ipcRenderer.invoke("gpuState"),
});
contextBridge.exposeInMainWorld("localFiles", {
  run: (op, arg) => ipcRenderer.invoke("catalog", op, arg),
  raw: (buffer, small) => ipcRenderer.invoke("raw", buffer, small),
  progress: (cb) => ipcRenderer.on("scan", (_, s) => cb(s)),
});
