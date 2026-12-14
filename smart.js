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
  async function predict(img, scenes, faces) {
    await setup();
    let result = { labels: [], vectors: [] },
      tf = faceapi.tf;
    if (scenes) {
      const pred = tf.tidy(() =>
        net.predict(
          tf.image
            .resizeBilinear(tf.browser.fromPixels(img), [224, 224], true)
            .toFloat()
            .div(127.5)
            .sub(1)
            .expandDims(),
        ),
      );
      const values = Array.from(await pred.data());
      pred.dispose();
      const top = values
        .map((p, i) => [p, i])
        .sort((a, b) => b[0] - a[0])
        .slice(0, 3);
      for (const [score, i] of top)
        if (score >= 0.11 && score >= top[0][0] * 0.45) {
          const cn = tag(i);
          if (cn) result.labels.push(...cn.split(" "));
          else if (score > 0.72)
            result.labels.push(classes[i].replaceAll("_", " "));
        }
      result.labels = [...new Set(result.labels)];
    }
    if (faces) {
      const f = await faceapi
        .detectAllFaces(
          img,
          new faceapi.TinyFaceDetectorOptions({
            inputSize: 320,
            scoreThreshold: 0.45,
          }),
        )
        .withFaceLandmarks()
        .withFaceDescriptors();
      result.vectors = f.map((x) => x.descriptor);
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
    "本地智能整理",
    (linked
      ? '<label><input id="fullScan" type="checkbox"> 分析整个关联目录（包括其他页）</label>'
      : "") +
      '<p class="note">默认分析当前视图中的照片' +
      (linked ? "（当前页）" : "") +
      '。模型随软件安装，不上传图像。人脸特征仅用于本轮比较，保存分组编号，不保存特征向量。</p><label><input id="sceneAI" type="checkbox" checked> 识别场景和物体</label><label><input id="faceAI" type="checkbox"> 按相似人脸自动分组</label><p class="note">每轮人脸分组独立编号，可能误判。可在照片信息面板中修正自动标签和分组。</p>' +
      '<label><input type="checkbox" id="backgroundAI"> 整理时允许浏览和搜索</label>' +
      (window.desktop?.analysisProgress
        ? '<p class="note">切换到其他应用或最小化窗口后，整理会自动继续。关闭窗口会中断任务。</p>'
        : "") +
      textbtn("forget", "清除当前视图的自动结果", "btn"),
    "analyze",
    "开始分析",
  );
}
function cluster(v, centers, prefix) {
  let best = 0.48,
    hit = -1;
  for (let [i, c] of centers.entries()) {
    const d = faceapi.euclideanDistance(c, v);
    if (d < best) {
      hit = i;
      best = d;
    }
  }
  if (hit < 0) {
    hit = centers.length;
    centers.push(v);
  }
  return "人物 " + prefix + "-" + String(hit + 1).padStart(2, "0");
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
  const taskRoot = linked;
  const entire = linked && !!$("#fullScan")?.checked;
  const background = !!$("#backgroundAI")?.checked;
  dialog.close();
  let jobs = visible.filter((p) => !p.video);
  if (!entire && !jobs.length) return notify("请打开含照片的视图");
  const centers = [],
    prefix = uid().slice(0, 4).toUpperCase();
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
    if (!clear) await smart.setup();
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
        await new Promise((r) => setTimeout(r, 24));
        try {
          if (clear) {
            p.labels = [];
            p.faces = [];
            p.analyzed = false;
          } else {
            const img = new Image();
            img.src = await getPreview(p);
            await img.decode();
            const x = await smart.predict(img, scenes, faces);
            if (scenes) p.labels = x.labels;
            if (faces)
              p.faces = [
                ...new Set(x.vectors.map((v) => cluster(v, centers, prefix))),
              ];
            p.analyzed = true;
          }
          if (p.linked) {
            const patch = { id: p.id, mtime: p.mtime, analyzed: p.analyzed };
            if (clear || scenes) patch.labels = p.labels;
            if (clear || faces) patch.faces = p.faces;
            await remote("analysis", patch);
            for (const current of [
              visible.find((v) => v.id === p.id),
              sequence.find((v) => v.id === p.id),
              active,
            ])
              if (current?.id === p.id) Object.assign(current, patch);
          } else await save([p]);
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
    notify(
      (stopAI ? "已停止 · " : clear ? "已清除 " : "已分析 ") +
        done +
        " 项" +
        (faces ? " · " + centers.length + " 个人物分组" : "") +
        (fail ? " · 失败 " + fail + " 项" : ""),
    );
  } catch (e) {
    console.error(e);
    notify("模型无法载入，请尝试兼容模式并重启应用");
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
