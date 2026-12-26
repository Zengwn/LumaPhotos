// Native encryption is opt-in. Never persist descriptors with a plaintext backend.
const fs = require("node:fs"), path = require("node:path");
function register({app, safeStorage: vault}, wc) {
  const dir = path.join(app.getPath("userData"), "face-templates-v1");
  wc.ipc.handle("face-store", (e, op, scope, data) => {
    if (e.senderFrame !== wc.mainFrame || !/^(copy|root-[1-9]\d*)$/.test(scope)) throw Error("图库无效");
    const file = path.join(dir, scope + ".bin");
    if (op === "clear") {
      if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir))
        if (/^(copy|root-\d+)\.bin(\.tmp)?$/.test(f)) fs.rmSync(path.join(dir, f), {force:true});
      return;
    }
    const secure = vault.isEncryptionAvailable() &&
      (process.platform !== "linux" || !["basic_text","unknown"].includes(vault.getSelectedStorageBackend()));
    if (op === "available") return secure;
    if (!secure) throw Error("系统加密服务不可用");
    if (op === "load") {
      if (!fs.existsSync(file)) return [];
      const record = JSON.parse(vault.decryptString(fs.readFileSync(file)));
      if (record.scope !== scope || record.model !== "face68-v1") throw Error("人物记忆版本不符");
      return record.centers;
    }
    if (op !== "save" || !Array.isArray(data) || data.length > 25000 ||
        !data.every(g => /^人物 [A-Z0-9]+-\d+$/.test(g.name) && Number.isInteger(g.n) &&
          g.n > 0 && g.mean.length === 128 && g.mean.every(Number.isFinite)))
      throw Error("人物记忆格式或数量异常");
    const encrypted = vault.encryptString(JSON.stringify({scope, model:"face68-v1", centers:data}));
    fs.mkdirSync(dir, {recursive:true, mode:0o700});
    fs.writeFileSync(file+".tmp", encrypted, {mode:0o600});
    fs.renameSync(file+".tmp", file);
  });
}
module.exports = register;
