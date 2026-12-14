const { parentPort, workerData } = require("node:worker_threads"),
  path = require("node:path"),
  fs = require("node:fs");
(async () => {
  const raw = await import(
    require("node:url").pathToFileURL(path.join(__dirname, "vendor/raw.mjs"))
      .href
  );
  const mod = await raw.default({
    wasmBinary: fs.readFileSync(path.join(__dirname, "vendor/libraw.wasm")),
  });
  const r = new mod.LibRaw();
  try {
    r.open(new Uint8Array(workerData.source), {
      halfSize: workerData.small,
      useCameraWb: true,
      outputBps: 8,
    });
    const { width, height, colors, data } = r.imageData();
    if (!width || !height || width * height > 100000000 || colors !== 3)
      throw Error("RAW 数据不可用");
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0, j = 0; i < data.length; i += 3) {
      rgba[j++] = data[i];
      rgba[j++] = data[i + 1];
      rgba[j++] = data[i + 2];
      rgba[j++] = 255;
    }
    parentPort.postMessage({ width, height, rgba }, [rgba.buffer]);
  } finally {
    r.delete();
  }
})().catch((e) => parentPort.postMessage({ error: String(e) }));
