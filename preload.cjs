const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  gpuState: () => ipcRenderer.invoke("gpuState"),
});
