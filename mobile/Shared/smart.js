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
    ...p.folders,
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
  function bytes64(s) {
    if (typeof Uint8Array.fromBase64 === "function") return Uint8Array.fromBase64(s);
    const raw = atob(s), bytes = new Uint8Array(raw.length);
    for (let i=0; i<raw.length; i++) bytes[i]=raw.charCodeAt(i);
    return bytes;
  }
  async function setup(scenes = true, faces = true) {
    if ((!faces || loaded) && (!scenes || net)) return;
    await loadModels();
    const tf = faceapi.tf;
    if (prefs.gpu === "cpu" || !renderer.hardware(prefs.gpu))
      await tf.setBackend("cpu");
    await tf.ready();
    if (faces && !loaded) for (const [n, key] of [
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
    if (faces) loaded = true;
    if (!scenes || net) return;
    let [m, b] = weights.scene;
    net = await tf.loadLayersModel(
      tf.io.fromMemory({
        modelTopology: m.modelTopology,
        weightSpecs: m.weightsManifest.flatMap((x) => x.weights),
        weightData: bytes64(b).buffer,
      }),
    );
  }
  async function predict(img, scenes, faces) {
    await setup(scenes, faces);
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
            inputSize: 448,
            scoreThreshold: 0.36,
          }),
        )
        .withFaceLandmarks()
        .withFaceDescriptors();
      result.vectors = f.map((x) => x.descriptor);
    }
    return result;
  }
  return { setup, predict };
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
    '<p class="note">分析当前筛选范围内的全部照片，共 ' +
      visible.filter((p) => !p.video && !p.trash).length +
      " 项" +
      '。模型随软件安装，不上传图像。人脸特征仅用于本轮比较，保存分组编号，不保存特征向量。</p><label><input id="sceneAI" type="checkbox" checked> 识别场景和物体</label><label><input id="faceAI" type="checkbox" checked> 按相似人脸自动分组</label><p class="note">每轮人脸分组独立编号，可能误判。可在照片信息面板中修正自动标签和分组。</p>' +
      '<label><input type="checkbox" id="backgroundAI"> 在应用内后台运行，可继续浏览和搜索</label>' +
      textbtn("forget", "清除当前视图的自动结果", "btn"),
    "analyze",
    "开始分析",
  );
  if (route.page === "people") $("#sceneAI").checked = false;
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
async function analyze(clear = false) {
  if (busyScan || aiBusy) return;
  let scenes = !clear && $("#sceneAI").checked,
    faces = !clear && $("#faceAI").checked;
  if (!clear && !scenes && !faces) { $("#faceAI").checked=true; return notify("已选中人物识别，请再次点击开始分析"); }

  const background = !!$("#backgroundAI")?.checked;
  dialog.close();
  let jobs = visible.filter((p) => !p.video && !p.trash);
  if (!jobs.length) return notify("请打开含照片的视图");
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
    if (!clear) await smart.setup(scenes, faces);
    const total = jobs.length;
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
          img.src = await imageSource(p, false);
          await img.decode();
          let x;
          try {
            x = await smart.predict(img, scenes, faces);
          } catch (err) {
            const tf = globalThis.faceapi?.tf;
            if (!tf || tf.getBackend() === "cpu") throw err;
            await tf.setBackend("cpu");
            await tf.ready();
            x = await smart.predict(img, scenes, faces);
          }
          if (scenes) p.labels = x.labels;
          if (faces)
            p.faces = [
              ...new Set(x.vectors.map((v) => cluster(v, centers, prefix))),
            ];
          p.analyzed = true;
        }
        await save([p]);
        done++;
      } catch (e) {
        console.warn(e);
        fail++;
      }
    }
    if (faces && !stopAI && !dialog.open && !active && !aiBackground) {
      const count = centers.length;
      modal(count ? "人物识别完成" : done ? "未检测到清晰人脸" : "照片分析失败",
        "<p>已分析 " + done + " 张照片，发现 " + count + " 个人物分组。</p>" +
        (fail ? "<p>有 " + fail + " 张分析失败，请检查照片权限或切换至兼容模式重试。</p>" : "") +
        (!count && done ? "<p>请尝试正面、光线充足且人脸占比较大的照片。</p>" : "") +
        (count ? textbtn("showPeople", "查看人物", "primary") : textbtn("close","知道了","primary")));
    } else notify(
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
    document.body.classList.remove("analyzing");
    query.disabled = false;
    aiBusy = false;
    aiBackground = false;
    el.classList.remove("aiBackground");
    centers.length = 0;
    el.hidden = true;
    el.innerHTML = "";
    render();
  }
}
