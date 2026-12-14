// Run from the project root with node_modules/.bin/electron tests/background.cjs.
// The test only touches a temporary profile and bundled sample photos.
const { app, powerSaveBlocker } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const profile = fs.mkdtempSync(path.join(os.tmpdir(),"luma-ai-"));
app.commandLine.appendSwitch("user-data-dir", profile);
const ids = [];
const start = powerSaveBlocker.start.bind(powerSaveBlocker);
powerSaveBlocker.start = mode => {
  const id = start(mode);
  ids.push(id);
  return id;
};
const timeout = setTimeout(() => app.exit(2), 90000);
app.once("browser-window-created", (_,win) => {
  const wc = win.webContents;
  const progress = [];
  const show = win.setProgressBar.bind(win);
  win.setProgressBar = value => {
    if (value === 0) {
      win.minimize();
      win.hide();
    }
    progress.push({value, visible: win.isVisible(), throttle: wc.getBackgroundThrottling(),
      active: powerSaveBlocker.isStarted(ids.at(-1))});
    show(value);
  };
  wc.once("did-finish-load", async () => {
    try {
      const run = script => wc.executeJavaScript(script);
      await run(`(async () => {
        while(!document.querySelector(".shot")) await new Promise(r=>setTimeout(r,50));
        prefs.gpu = "cpu";
      })()`);
      for (const mode of ["complete","stop","failure"]) {
        win.show();
        progress.length=0;
        const result = await run(`(async () => {
          const mode = "${mode}";
          aiDialog();
          const original = smart.setup;
          if(mode==="failure") smart.setup=async()=>{throw Error("simulated failure")};
          if(mode==="stop") smart.setup=async()=>{stopAI=true};
          const rows=[byId("d129"),byId("d35"),byId("d42")];
          visible=rows.slice();
          await analyze();
          smart.setup=original;
          return {busy:aiBusy, dog:rows[0].labels?.includes("狗"), count:rows.filter(p=>p.analyzed).length};
        })()`);
        console.log(mode,result,progress);
        assert.equal(result.busy,false);
        assert.equal(progress[0].value,0);
        assert.equal(progress.at(-1).value,-1);
        assert.ok(progress.slice(0,-1).every(p=>!p.visible && !p.throttle && p.active));
        assert.ok(progress.at(-1).throttle && !progress.at(-1).active);
        if(mode==="complete"){
          assert.equal(result.count,3);
          assert.ok(result.dog);
          assert.ok(progress.some(p=>p.value>0 && p.value<1));
          assert.equal(progress.at(-2).value,1);
        }
      }
      clearTimeout(timeout);
      app.exit(0);
    } catch(e) {
      console.error(e);
      app.exit(1);
    }
  });
});
app.on("quit",()=>fs.rmSync(profile,{force:true,recursive:true,maxRetries:2}));
require("../main.cjs");
