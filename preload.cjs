const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  language: ipcRenderer.sendSync("system-language"),
  faceStore: (op, scope, data) => ipcRenderer.invoke("face-store", op, scope, data),
  gpuState: () => ipcRenderer.invoke("gpuState"),
  analysisProgress: (value) => ipcRenderer.invoke("analysis-progress", value),
});
contextBridge.exposeInMainWorld("localFiles", {
  purgeTrash: (request) => ipcRenderer.invoke("purge-trash",request),
  copy: (op, arg) => ipcRenderer.invoke("copy-files", op, arg),
  run: (op, arg) => ipcRenderer.invoke("catalog", op, arg),
  raw: (buffer, small) => ipcRenderer.invoke("raw", buffer, small),
  progress: (cb) => ipcRenderer.on("scan", (_, s) => cb(s)),
});
