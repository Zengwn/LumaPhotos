// Parse common Chinese date, season, favorite, media and subject requests locally.
function parseSearch(q) {
  let t = q
    .toLowerCase()
    .trim()
    .replace(
      /帮我找出|帮我找|找一下|搜索|找出|查找|所有|拍摄于|拍摄的|拍的|照片中|那些|关于|里面|我在/g,
      " ",
    );
  const result = {};
  const year = new Date().getFullYear();
  t = t.replace(/(20\d\d|19\d\d)年|今年|去年|前年/g, (w, y) => {
    result.year = y || String(year - ["今年", "去年", "前年"].indexOf(w));
    return " ";
  });
  t = t.replace(
    /(1[012]|0?[1-9])月|春天|夏天|秋天|冬天|春季|夏季|秋季|冬季/g,
    (w, m) => {
      result.months = m
        ? [+m]
        : { 春: [3, 4, 5], 夏: [6, 7, 8], 秋: [9, 10, 11], 冬: [12, 1, 2] }[
            w[0]
          ];
      return " ";
    },
  );
  for (const [pattern, key] of [
    [/我?收藏了?|我?喜欢的/g, "fav"],
    [/有人的|有人物|人像|人物照|合照/g, "person"],
    [/动态照片|实况照片|live photo/g, "live"],
    [/视频|短片/g, "video"],
    [/照片|相片|图片/g, "image"],
  ]) {
    t = t.replace(pattern, () => {
      result[key] = true;
      return " ";
    });
  }
  t = t
    .replace(/有一只|一张|一只|的|在|含有|带有/g, " ")
    .replace(/小狗|狗狗|宠物狗/g, "狗")
    .replace(/小猫|猫咪/g, "猫")
    .replace(/海边|海滩|海洋|沙滩/g, "海")
    .replace(/山景|山脉/g, "山")
    .replace(/鲜花|花朵/g, "花");
  result.terms = t.split(/\s+/).filter(Boolean);
  return result;
}
function matches(p, q) {
  const t = typeof q === "string" ? parseSearch(q) : q;
  if (
    (t.fav && !p.fav) ||
    (t.person && !(p.people.length || p.faces?.length)) ||
    (t.video && !p.video) ||
    (t.image && p.video) ||
    (t.live && !p.live)
  )
    return false;
  if (
    (t.year && !p.date.startsWith(t.year)) ||
    (t.months && !t.months.includes(+p.date.slice(5, 7)))
  )
    return false;
  const blob = [
    p.name,
    p.folder,
    p.place,
    p.date,
    p.camera,
    p.note,
    ...p.tags,
    ...p.people,
    ...(p.labels || []),
    ...(p.faces || []),
  ]
    .join(" ")
    .toLowerCase();
  return t.terms.every((s) => blob.includes(s));
}
const smart = (() => {
  let net,
    loaded = false,
    heif;
  const labels = {
    0: "鱼",
    1: "鱼",
    2: "鲨鱼",
    3: "鲨鱼",
    4: "鲨鱼",
    5: "鱼",
    6: "鱼",
    7: "鸟",
    8: "鸟",
    9: "鸟",
    10: "鸟",
    11: "鸟",
    12: "鸟",
    13: "鸟",
    14: "鸟",
  };
  const names = {
    alp: "雪山 山峰",
    lakeside: "湖泊 山水",
    seashore: "海边 沙滩",
    valley: "山谷 风景",
    cliff: "悬崖 山峰",
    promontory: "海岸 悬崖",
    volcano: "火山",
    geyser: "地热 喷泉",
    coral_reef: "海洋 珊瑚礁",
    sandbar: "沙滩 海边",
    pier: "码头 海边",
    boathouse: "湖泊 船屋",
    breakwater: "海边 堤岸",
    dock: "港口 码头",
    mountain_tent: "露营 帐篷",
    daisy: "花卉 雏菊",
    yellow_lady_s_slipper: "花卉 兰花",
    rapeseed: "花卉 油菜花",
    rose_hip: "花卉 植物",
    buckeye: "植物 树木",
    mushroom: "蘑菇",
    tree_frog: "青蛙",
    fountain: "喷泉",
    park_bench: "公园 长椅",
    palace: "建筑 宫殿",
    monastery: "建筑 寺庙",
    church: "建筑 教堂",
    castle: "建筑 城堡",
    dome: "建筑 穹顶",
    mosque: "建筑 清真寺",
    stupa: "建筑 佛塔",
    bell_cote: "建筑 钟楼",
    tile_roof: "建筑 屋顶",
    streetcar: "有轨电车 城市",
    traffic_light: "街道 城市",
    taxicab: "汽车 出租车",
    sports_car: "汽车 跑车",
    convertible: "汽车",
    minivan: "汽车",
    jeep: "汽车",
    race_car: "赛车 汽车",
    passenger_car: "火车",
    steam_locomotive: "火车",
    bullet_train: "火车 高铁",
    mountain_bike: "自行车",
    airliner: "飞机",
    warplane: "飞机",
    schooner: "帆船 大海",
    canoe: "船 小艇",
    speedboat: "船 快艇",
    yawl: "船 帆船",
    submarine: "潜艇",
    liner: "邮轮 船",
    gondola: "船 贡多拉",
    catamaran: "船 双体船",
    espresso: "咖啡 饮品",
    coffee_mug: "咖啡 杯子",
    pizza: "美食 披萨",
    ice_cream: "美食 冰淇淋",
    hamburger: "美食 汉堡",
    cheeseburger: "美食 汉堡",
    restaurant: "餐厅 美食",
    bakery: "面包 美食",
    plate: "美食 餐盘",
    red_wine: "红酒",
    balloon: "热气球",
    bookshop: "书店",
    library: "图书馆",
    ox: "牛",
    zebra: "斑马",
    giant_panda: "熊猫",
    tiger: "老虎",
    lion: "狮子",
    African_elephant: "大象",
    Indian_elephant: "大象",
    red_fox: "狐狸",
    brown_bear: "熊",
    ice_bear: "北极熊",
    sorrel: "马",
  };
  function tag(i) {
    const k = classes[i].replaceAll(" ", "_");
    return (
      names[k] ||
      labels[i] ||
      (i >= 151 && i <= 268
        ? "狗 宠物"
        : i >= 281 && i <= 285
          ? "猫 宠物"
          : (i >= 7 && i <= 24) ||
              (i >= 80 && i <= 100) ||
              (i >= 127 && i <= 146)
            ? "鸟 动物"
            : i >= 948 && i <= 969
              ? "美食"
              : i >= 322 && i <= 326
                ? "蝴蝶 昆虫"
                : "")
    );
  }
  const bytes64 = (s) =>
    typeof Uint8Array.fromBase64 === "function"
      ? Uint8Array.fromBase64(s)
      : Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function setup() {
    if (loaded) return;
    const tf = faceapi.tf;
    if (prefs.gpu === "cpu" || !renderer.hardware(prefs.gpu))
      await tf.setBackend("cpu");
    await tf.ready();
    for (const [n, key] of [
      ["tinyFaceDetector", "tiny_face_detector_model"],
      ["faceLandmark68Net", "face_landmark_68_model"],
      ["faceRecognitionNet", "face_recognition_model"],
    ]) {
      let [list, b] = weights[key];
      if (!faceapi.nets[n].isLoaded)
        faceapi.nets[n].loadFromWeightMap(
          tf.io.decodeWeights(bytes64(b).buffer, list[0].weights),
        );
    }
    let [m, b] = weights.scene;
    net = await tf.loadLayersModel(
      tf.io.fromMemory({
        modelTopology: m.modelTopology,
        weightSpecs: m.weightsManifest.flatMap((x) => x.weights),
        weightData: bytes64(b).buffer,
      }),
    );
    loaded = true;
  }
  // Reuse the classifier's global pooled representation for visual retrieval.
  let joint;
  function crop(img, x, y, w, h, size) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d").drawImage(img, x, y, w, h, 0, 0, size, size);
    return canvas;
  }
  function attributes(img) {
    const data = crop(img, 0, 0, img.naturalWidth || img.width, img.naturalHeight || img.height, 32)
      .getContext("2d").getImageData(0,0,32,32).data;
    const histogram = new Map();
    for (let i=0; i<data.length; i+=4) {
      const [r,g,b] = data.subarray(i,i+3);
      const hi = Math.max(r,g,b), d = hi-Math.min(r,g,b);
      let color = hi < 50 ? "黑色" : hi > 212 ? "白色" : "灰色";
      if (hi>55 && d>32 && d/hi>.2) {
        const hue = (360+60*(hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d))%360;
        color = hue<14||hue>=344?"红色":hue<42?"橙色":hue<70?"黄色":hue<163?"绿色":
          hue<190?"青色":hue<253?"蓝色":hue<300?"紫色":"粉色";
      }
      histogram.set(color,(histogram.get(color)||0)+1);
    }
    return [...histogram].filter(([,n])=>n>=180).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k])=>k);
  }
  async function predict(img, scenes, faces, enhanced = false) {
    await setup();
    const result = { labels: [], vectors: [] }, tf = faceapi.tf;
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const side = Math.min(w,h);
    const votes = new Map();
    if (scenes) {
      if (enhanced && !joint) {
        const pool = net.layers.find(l=>l.getClassName()==="GlobalAveragePooling2D");
        joint = tf.model({inputs:net.inputs, outputs:[net.outputs[0],pool.output]});
      }
      const views = [crop(img,0,0,w,h,224)];
      if (enhanced) {
        const s = side*.86;
        views.push(crop(img,(w-s)/2,(h-s)/2,s,s,224));
      }
      const probs = new Float32Array(classes.length);
      let vector;
      for (const view of views) {
        const out = tf.tidy(()=>{
          const input=tf.browser.fromPixels(view).toFloat().div(127.5).sub(1).expandDims();
          return enhanced ? joint.predict(input) : [net.predict(input)];
        });
        try {
          const values=await out[0].data();
          for(let i=0;i<values.length;i++) probs[i]+=values[i]/views.length;
          if (enhanced) {
            const values=await out[1].data();
            vector ||= new Float32Array(values.length);
            for(let i=0;i<values.length;i++) vector[i]+=values[i]/views.length;
          }
        } finally { out.forEach(t=>t.dispose()); }
      }
      const top = Array.from(probs,(p,i)=>[p,i]).sort((a,b)=>b[0]-a[0]);
      // Category votes combine multiple breeds.
      for (const [score,i] of top.slice(0,16)) {
        if (score < .012) break;
        const cn=tag(i);
        const words=cn?cn.split(" "):score>.72?[classes[i].replaceAll("_"," ")]:[];
        for (const label of words) votes.set(label, (votes.get(label)||0)+score);
      }
      // Add probabilities for breeds belonging to the same superclass.
      result.labels = [...votes].filter(([,score])=>score>=.12 && score>=top[0][0]*.42)
        .sort((a,b)=>b[1]-a[1]).slice(0,5).map(([label])=>label);
      if (enhanced) {
        const max=Math.max(...vector,1e-8);
        result.visual = {
          code:btoa(String.fromCharCode(...vector.map(x=>Math.round(255*x/max)))),
          colors:attributes(img),
          hints:[...votes].filter(([,score])=>score>=.045).slice(0,8).map(([k])=>k),
        };
      }
    }
    if (LUMA_PRO && scenes && enhanced) {
      const objects=await detection.objects(img,attributes,crop,result.labels,votes);
      result.visual.objects=objects;
      result.labels=[...new Set([...objects.map(o=>o[0]), ...result.labels])];
    }
    if (faces) {
      if(LUMA_PRO) await detection.faces();
      const detections=[];
      async function detect(input,x,y,scale,size,score) {
        const found = await faceapi.detectAllFaces(input,
          LUMA_PRO && input===img ? new faceapi.SsdMobilenetv1Options({minConfidence:.56,maxResults:60})
            : new faceapi.TinyFaceDetectorOptions({inputSize:size,scoreThreshold:score}))
          .withFaceLandmarks().withFaceDescriptors();
        for(const f of found){
          const b=f.detection.box;
          if (Math.min(b.width,b.height)<24 || !f.descriptor.every(Number.isFinite)) continue;
          detections.push({x:x+(b.x+b.width/2)*scale, y:y+(b.y+b.height/2)*scale,
            size:Math.max(b.width,b.height)*scale, score:f.detection.score, v:f.descriptor});
        }
      }
      await detect(img,0,0,1,enhanced?608:416,.5);
      if (enhanced && Math.max(w,h)>540) {
        // Overlapping square windows recover small faces near group-photo edges.
        const s=Math.min(side,Math.max(w,h)*.64);
        for(const x of [...new Set([0,w-s])]) for(const y of [...new Set([0,h-s])])
          await detect(crop(img,x,y,s,s,512),x,y,s/512,416,.60);
      }
      const kept=[];
      for(const d of detections.sort((a,b)=>b.score-a.score)) {
        if(!kept.some(k=>Math.hypot(k.x-d.x,k.y-d.y)<Math.max(k.size,d.size)*.44)) kept.push(d);
      }
      result.vectors=kept.map(k=>k.v);
    }
    return result;
  }
  async function decodeHeif(file) {
    if (!heif)
      heif = await (typeof libheif === "function" ? libheif() : libheif);
    const decoder = new heif.HeifDecoder(),
      frames = decoder.decode(new Uint8Array(await file.arrayBuffer())),
      f = frames[0];
    if (!f) throw Error("HEIF 解码失败");
    try {
      const width = f.get_width(),
        height = f.get_height();
      if (!width || !height || width * height > 100000000)
        throw Error("尺寸不可用");
      let out = await new Promise((ok, fail) =>
        f.display(new ImageData(width, height), (x) =>
          x ? ok(x) : fail(Error("HEIF")),
        ),
      );
      return rgbaBlob(width, height, out.data);
    } finally {
      for (let frame of frames) frame.free?.();
    }
  }
  function rgbaBlob(w, h, data) {
    let c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d").putImageData(new ImageData(data, w, h), 0, 0);
    return new Promise((ok, fail) =>
      c.toBlob(
        (b) => (b ? ok(b) : fail(Error("预览不可用"))),
        "image/jpeg",
        0.95,
      ),
    );
  }
  const raw = /\.(cr2|cr3|dng|arw|nef|nrw|orf|raf|rw2|pef|srw)$/i;
  async function preview(file, name, small = false) {
    if (/\.hei[cf]$/i.test(name)) return decodeHeif(file);
    if (!raw.test(name)) return file;
    if (window.localFiles && file.size <= 220 * 1024 * 1024) {
      try {
        const r = await localFiles.raw(await file.arrayBuffer(), small);
        return await rgbaBlob(r.width, r.height, r.rgba);
      } catch (e) {
        console.warn(e);
      }
    }
    const bytes = new Uint8Array(
      await file.slice(0, 80 * 1024 * 1024).arrayBuffer(),
    );
    let best = 0,
      len = 0;
    for (let i = 0; i < bytes.length - 3; i++)
      if (bytes[i] === 255 && bytes[i + 1] === 216 && bytes[i + 2] === 255) {
        const start = i;
        let j = i + 3;
        while (
          j < bytes.length - 1 &&
          (bytes[j] !== 255 || bytes[j + 1] !== 217)
        )
          j++;
        if (j < bytes.length - 1 && j + 2 - start > len) {
          best = start;
          len = j + 2 - start;
        }
        i = j;
      }
    if (len < 500) throw Error("没有嵌入式预览");
    return new Blob([bytes.subarray(best, best + len)], { type: "image/jpeg" });
  }
  return { setup, predict, preview, raw };
})();
let aiBackground = false;
function backgroundAI() {
  aiBackground = true;
  query.disabled = false;
  document.body.classList.remove("analyzing");
  $("#progress").classList.add("aiBackground");
  $("#progress [data-do=backgroundAI]")?.remove();
}
let aiBusy = false,
  stopAI = false;
function aiDialog() {
  modal(
    "智能整理",
    (linked
      ? '<label><input id="fullScan" type="checkbox"> 分析整个关联目录（包括其他页）</label>'
      : "") +
      '<p class="note">默认分析当前视图中的照片' +
      (linked ? "（当前页）" : "") +
      '。默认只分析新增或有变化的照片，手动修正会保留。</p>' +
      '<label><input id="sceneAI" type="checkbox" checked> ' +
      (LUMA_PRO ? "多视角分类、物体检测和图像索引" : "多视角分类和图像索引") + '</label>' +
      '<label><input id="faceAI" type="checkbox"> 按相似人脸分组</label>' +
      option("matchLevel","人物分组", [[".42","严格 · 减少误合并"],[".46","均衡"],[".50","宽松 · 减少拆分"]],prefs.matchLevel || ".46") +
      (window.desktop?.faceStore ?
        '<label><input id="rememberAI" type="checkbox" disabled> 加密保存人物特征，供下次分组</label><small id="vaultHint">正在检查系统加密服务…</small>' : "") +
      '<p class="note">默认只在本次任务中比对人脸。要统一旧分组或调整阈值，请选中全部相关照片并重新分析。</p>' +
      '<label><input id="forceAI" type="checkbox"> 重新分析已整理的照片</label>' +
      '<label><input type="checkbox" id="backgroundAI"> 整理时允许浏览和搜索</label>' +
      (window.desktop?.analysisProgress
        ? '<p class="note">切换到其他应用或最小化窗口后，整理会自动继续。关闭窗口会中断任务。</p>'
        : "") +
      textbtn("forget", "清除当前视图的自动结果", "btn"),
    "analyze",
    "开始分析",
  );
  const box=$("#rememberAI"), hint=$("#vaultHint");
  if(box) window.desktop.faceStore("available","copy").catch(()=>false).then(ok=>{
    box.disabled=!ok;
    hint.textContent=ok?"仅限当前图库，不写入备份。可在设置中清除。":"系统加密服务不可用，本次仅在内存中比对。";
    box.onchange=()=>{ if(box.checked) $("#faceAI").checked=true; };
  });
}
function cluster(v, centers, prefix, used = new Set(), threshold = .46) {
  let best=Infinity, second=Infinity, hit;
  for (const c of centers) {
    if(used.has(c.name)) continue;
    const d=faceapi.euclideanDistance(c.mean,v);
    if (d<best) { second=best; best=d; hit=c; }
    else second=Math.min(second,d);
  }
  // Uncertain assignments start a new group. A photo cannot match one group twice.
  if (!hit || best>=threshold || (best>.3 && second-best<.045)) {
    hit={name:"人物 "+prefix+"-"+String(centers.length+1).padStart(2,"0"),mean:Array.from(v),n:1};
    centers.push(hit);
  } else if(best<threshold-.035) {
    hit.n++;
    for(let i=0;i<v.length;i++) hit.mean[i]+=(v[i]-hit.mean[i])/Math.min(24,hit.n);
  }
  used.add(hit.name);
  return hit.name;
}
async function analyzeImage(p, scenes, faces, enhanced) {
  const img=new Image();
  let url;
  try {
    if (enhanced && faces && !p.demo) {
      try {
        const blob=await smart.preview(await original(p),p.name,true);
        url=URL.createObjectURL(blob);
        img.src=url;
        await img.decode();
      } catch { img.src=await getPreview(p); }
    } else img.src=await getPreview(p);
    await img.decode();
    let input=img;
    if (Math.max(img.naturalWidth,img.naturalHeight)>1800) {
      const scale=1800/Math.max(img.naturalWidth,img.naturalHeight);
      input=document.createElement("canvas");
      input.width=Math.max(1,Math.round(img.naturalWidth*scale));
      input.height=Math.max(1,Math.round(img.naturalHeight*scale));
      input.getContext("2d").drawImage(img,0,0,input.width,input.height);
    }
    return await smart.predict(input, scenes, faces, enhanced);
  } finally { if(url) URL.revokeObjectURL(url); }
}
async function reportAnalysis(value) {
  try {
    await window.desktop?.analysisProgress?.(value);
  } catch (error) {
    console.warn("无法更新系统任务状态", error);
  }
}
async function analyze(clear = false) {
  if (importing || busyScan || aiBusy) return;
  let scenes = !clear && $("#sceneAI").checked,
    faces = !clear && $("#faceAI").checked;
  if (!clear && !scenes && !faces) return;
  const taskRoot = linked, enhanced=true, force=!!$("#forceAI")?.checked;
  const remember=faces && enhanced && !!$("#rememberAI")?.checked;
  const scope=taskRoot ? "root-"+taskRoot : "copy";
  const threshold=Number($("#matchLevel")?.value || ".46");
  if(!clear) prefs.matchLevel=$("#matchLevel").value;
  const demoCenters=[];
  let freshBank=false;
  let skipped=0;
  const entire = linked && !!$("#fullScan")?.checked;
  const background = !!$("#backgroundAI")?.checked;
  dialog.close();
  let jobs = visible.filter((p) => !p.video);
  if (!entire && !jobs.length) return notify("请打开含照片的视图");
  const centers = [],
    prefix = uid().slice(0, 8).toUpperCase();
  let done = 0,
    fail = 0;
  const el = $("#progress");
  aiBusy = true;
  stopAI = false;
  el.hidden = false;
  el.innerHTML =
    '<span id="aiState">正在准备本地模型…</span> ' +
    textbtn("backgroundAI", "后台运行", "stop") +
    textbtn("stopAI", "停止", "stop");
  try {
    query.disabled = true;
    document.body.classList.add("analyzing");
    if (background) backgroundAI();
    await reportAnalysis(0);
    if (remember) {
      centers.push(...await window.desktop.faceStore("load",scope));
      freshBank=!centers.length;
    }
    if (!clear) { await save(); await smart.setup(); }
    let offset = 0,
      lastPercent = 0,
      total = jobs.length;
    do {
      if (entire) {
        const block = await remote("page", {
          root: taskRoot,
          filter: "image",
          limit: 100,
          offset,
        });
        jobs = block.rows;
        total = block.total;
        offset += jobs.length;
      }
      for (let p of jobs) {
        if (stopAI) break;
        $("#aiState").textContent =
          "本地分析 " + (done + fail + 1) + " / " + total;
        try {
          const needScene = scenes && (force || !p.sceneVersion || (!p.visual || p.sceneVersion<(LUMA_PRO?3:2)));
          const needFace = faces && !p.fixedFaces &&
            (force || !p.faceVersion || p.faceVersion<(LUMA_PRO?4:2) || (remember && (freshBank || ![3,5].includes(p.faceVersion))));
          const patch = {id:p.id, mtime:p.mtime, analyzed:!clear};
          if (clear) {
            if(!p.fixedLabels) patch.labels=[];
            if(!p.fixedFaces) patch.faces=[];
            Object.assign(patch,{visual:null,sceneVersion:0,faceVersion:0});
          } else if (needScene || needFace) {
            await new Promise(resolve=>setTimeout(resolve,8));
            const x=await analyzeImage(p,needScene,needFace,enhanced);
            if (stopAI) break;
            if (needScene) {
              if (!p.fixedLabels) patch.labels=x.labels;
              patch.sceneVersion=LUMA_PRO?3:2;
              if(enhanced) patch.visual=x.visual;
            }
            if (needFace) {
              const used=new Set(), bank=remember && p.demo ? demoCenters : centers;
              patch.faces=x.vectors.map(v=>cluster(v,bank,bank===demoCenters?"DEMO"+prefix:prefix,used,threshold));
              patch.faceVersion=(LUMA_PRO?4:2)+(remember && !p.demo?1:0);
            }
          } else skipped++;
          if (clear || needScene || needFace) {
            if (p.linked) {
              await remote("analysis", patch);
              for(const current of [p, visible.find(v=>v.id===p.id),sequence.find(v=>v.id===p.id),active])
                if(current?.id===p.id) Object.assign(current,patch);
            } else {
              await save([{...p,...patch}]);
              Object.assign(p,patch);
            }
          }
          done++;
        } catch (e) {
          console.warn(e);
          fail++;
        }
        const percent = Math.floor(((done + fail) * 100) / total);
        if (percent > lastPercent) {
          lastPercent = percent;
          await reportAnalysis(percent / 100);
        }
      }
      if (entire) observeThumbs();
    } while (entire && !stopAI && jobs.length && offset < total);
    if (remember && centers.length) await window.desktop.faceStore("save",scope,centers);
    notify(
      (stopAI ? "已停止 · " : clear ? "已清除 " : "已分析 ") +
        (done - skipped) +
        " 项" + (skipped ? " · 跳过 " + skipped + " 项" : "") +
        (faces ? " · " + (centers.length+demoCenters.length) + " 个人物分组" : "") +
        (fail ? " · 失败 " + fail + " 项，请核对模型文件和原件" : ""),
    );
  } catch (e) {
    console.error(e);
    notify(remember ? "请检查加密存储，取消记忆后可重新分析" : "模型无法载入，请尝试兼容模式并重启应用");
  } finally {
    await reportAnalysis(-1);
    document.body.classList.remove("analyzing");
    query.disabled = false;
    aiBusy = false;
    aiBackground = false;
    el.classList.remove("aiBackground");
    centers.length = 0;
    el.hidden = true;
    el.innerHTML = "";
    if (linked) {
      restoreScroll = main.scrollTop;
      displayKey = "";
    }
    render();
  }
}
