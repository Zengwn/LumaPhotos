// Shared local retrieval for desktop and mobile.
const concepts = [
  ["夕阳","日落","晚霞","落日","黄昏","傍晚","sunset"],["朝霞","日出","清晨","sunrise"],
  ["海边","大海","海岸","海洋","海滩","沙滩","沙滩上","海","beach","ocean"],
  ["湖","湖边","湖泊","湖畔","湖面","lake"],["山","山峰","山脉","山顶","雪山","山野","山景","mountain"],
  ["狗","犬","小狗","狗狗","汪星人","dog","puppy"],["猫","猫咪","小猫","喵星人","cat","kitten"],
  ["宠物","萌宠","猫","狗"],["花","花朵","鲜花","花卉","花海","flower"],
  ["美食","吃饭","餐厅","食物","晚餐","午饭","food"],["建筑","古建筑","城堡","宫殿","教堂","寺庙"],
  ["汽车","轿车","小汽车","跑车","car"],["火车","高铁","动车","列车","train"],
  ["飞机","航班","客机","plane"],["夜晚","晚上","夜景","夜里","夜间"],
  ["天空","蓝天","晴空"],["蓝色","蓝色的","蔚蓝"],["绿色","翠绿","绿意"],
  ["红色","鲜红"],["橙色","橘色"],["雪","下雪","雪景","积雪","雪地"],
];
function fuzzyTerms(raw) {
  const structure=[];
  if(LUMA_PRO) raw=raw.replace(/(左边|右边|中间)?(?:的)?([一二两三四五六七八九]|[1-9])?(?:只|个|辆|匹|把|台|位)?(?:穿着?|拿着?)?(红色|绿色|蓝色|白色|黑色|黄色|粉色|灰色|橙色|紫色)?(?:的|衣服的|外套的)?(人物|行人|人|小狗|狗狗|狗|猫咪|小猫|猫|鸟|汽车|自行车|摩托车|卡车|公交车|火车|马|羊|牛|雨伞|背包|行李箱|手机|飞机|船)/g,
    (all,pos,count,color,name)=>{
      if(!pos&&!count&&!color) return all;
      const n=Number(count)||"零一二三四五六七八九".indexOf(count==="两"?"二":count);
      structure.push([name.replace(/人物|行人/,"人").replace(/小狗|狗狗/,"狗").replace(/猫咪|小猫/,"猫"),color,pos,Math.max(1,n)]);
      return " ";
    });
  const q=parseSearch(raw.replace(/帮我找找|找一找|我想看|帮我看看|给我看|来几张|拍到|一群|有一群|这几张|那几张|附近的|边上的|上面的|一起|跑步的/g," "));
  const pattern=new RegExp("("+[...new Set(concepts.flat())].sort((a,b)=>b.length-a.length).join("|")+")","gu");
  const groups=q.terms.flatMap(term=>/^[a-z0-9._-]+$/i.test(term)?[term]:term.split(pattern))
    .filter(t=>t&&!/^(上|下|里|边|有|和|与|一|只|几只|几张|那张|看|景色|风景照|时候|了)$/.test(t))
    .map(t=>concepts.find(g=>g.includes(t))||[t]);
  return {structure,filters:{...q,terms:[]}, groups:[...new Set(groups)]};
}
// One edit for longer Latin words, or a missing/substituted character in a Chinese name.
function nearWord(a,b) {
  if(a.length<3 || a.length>40 || Math.abs(a.length-b.length)>1) return false;
  let i=0,j=0,edits=0;
  while(i<a.length && j<b.length) {
    if(a[i]===b[j]) {i++; j++; continue;}
    if(++edits>1) return false;
    if(a.length>=b.length) i++;
    if(a.length<=b.length) j++;
  }
  return edits+a.length-i+b.length-j<=1;
}
function lexical(p,groups) {
  const facts=[p.name,p.folder,p.place,p.date,p.note,p.camera,...p.tags,...p.people,...(p.labels||[]),
    ...(p.faces||[]),...(p.visual?.colors||[])].join(" ").toLowerCase();
  const hints=p.fixedLabels?"":(p.visual?.hints||[]).join(" ").toLowerCase();
  let score=0;
  for(const g of groups){
    if(g.some(t=>t==="海"?/(^|\s)海($|\s)/.test(facts):facts.includes(t))) score++;
    else if(g.some(t=>hints.includes(t))) score+=.75;
    else if(g[0].length>=3 && facts.split(/[\s,，·._-]+/).some(w=>nearWord(g[0],w))) score+=.65;
  }
  return groups.length ? score/groups.length : 1;
}
function unit(code) {
  if (!code || code.length!==1368) return;
  let bytes;
  try { bytes=atob(code); } catch { return; }
  if(bytes.length!==1024) return;
  const v=new Float32Array(1024);
  let length=0;
  for(let i=0;i<1024;i++) { v[i]=bytes.charCodeAt(i); length+=v[i]*v[i]; }
  if (!length) return;
  length=Math.sqrt(length);
  for(let i=0;i<1024;i++) v[i]/=length;
  return v;
}
function cosine(v,w) {
  let sum=0;
  for(let i=0;i<v.length;i++) sum+=v[i]*w[i];
  return sum;
}
async function* photoBatches(root) {
  if(!root) {
    const photos=alive().filter(p=>!p.video);
    for(let i=0;i<photos.length;i+=256) yield photos.slice(i,i+256);
    return;
  }
  let after=0;
  while(true){
    const rows=await remote("visualPage",{root,after});
    if(!rows.length) break;
    yield rows;
    after=Number(rows.at(-1).id.slice(1));
    if(rows.length<256) break;
  }
}
async function rankPhotos(raw, code, exclude, status) {
  const root=linked, {structure,filters,groups}=fuzzyTerms(raw);
  const top=[], prototype=new Float32Array(1024);
  let anchor=unit(code), count=0, indexed=0, seen=0;
  if (code && !anchor) throw Error("视觉索引不可用，请重新整理");
  const tick=async()=>{
    if(!status) return;
    if(!status.isConnected || !dialog.open || root!==linked) throw Error("cancel");
    status.textContent="已检索 "+seen+" 张照片…";
    await new Promise(resolve=>setTimeout(resolve,0));
  };
  // User labels serve as local examples. Compute a query-specific centroid only
  // when explicit annotations exist. No generated tags feed back into training.
  if(!anchor && groups.length) {
    for await (const rows of photoBatches(root)){
      for (const p of rows) {
        if(!p.visual) continue;
        const labels=[...p.tags,...(p.fixedLabels?p.labels:[])].join(" ").toLowerCase();
        if(!groups.every(g=>g.some(t=>labels.includes(t)))) continue;
        const v=unit(p.visual.code);
        if(!v) continue;
        for(let i=0;i<v.length;i++) prototype[i]+=v[i];
        if(++count>=32) break;
      }
      if(count>=32) break;
      await tick();
    }
    if(count) {
      const length=Math.sqrt(cosine(prototype,prototype));
      anchor=prototype.map(v=>v/length);
    }
  }
  for await (const rows of photoBatches(root)){
    for(const p of rows){
      seen++;
      if (p.visual) indexed++;
      if (p.id===exclude || !matches(p,filters)) continue;
      if(structure.length && (p.fixedLabels || !structure.every(([name,color,position,n])=>
        (p.visual?.objects||[]).filter(([k,c,pos])=>k===name&&(!color||c===color)&&(!position||pos===position)).length>=n))) continue;
      const textScore=code?0:lexical(p,groups);
      const vec=anchor && unit(p.visual?.code);
      const sim=vec ? cosine(vec,anchor) : 0;
      if (code ? !vec : (textScore<.49 && (sim<.73 || p.fixedLabels))) continue;
      const score=code ? sim : textScore+.36*sim;
      if(top.length>=60 && score<=top.at(-1).score) continue;
      top.push({p,score});
      top.sort((a,b)=>b.score-a.score);
      if(top.length>60) top.pop();
    }
    await tick();
  }
  return {rows:top.map(r=>r.p),indexed,seen};
}
let discovered=[];
function discoveryDialog() {
  modal("智能搜索",field("fuzzy","描述一张照片",query.value,"例如，去年夏天在海边的小狗")+
    '<p class="note">在当前图库跨页查找。支持日期、地点、颜色、常见同义词和标签。先运行智能整理，可找到画面相似的照片。</p>'+
    '<label class="field">或选择参考图片，不导入图库<input type="file" id="reference" accept="image/png,image/jpeg,image/webp"></label>'+
    '<small class="note">选择参考图片后，将按图片相似度排序。</small>',"findVisual","搜索");
  $("#fuzzy").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();findVisual();}};
}
async function findVisual(photo) {
  const raw=$("#fuzzy")?.value.trim()||"", file=$("#reference")?.files[0];
  if(!photo && !raw && !file) return notify("请输入关键词或选择参考图");
  modal("智能搜索",'<p id="findStatus">正在读取本地索引…</p>');
  const status=$("#findStatus");
  try {
    let code;
    if(photo) code=photo.visual?.code || (await analyzeImage(photo,true,false,true)).visual.code;
    if(file) {
      const url=URL.createObjectURL(file), img=new Image();
      try {
        img.src=url;
        await img.decode();
        code=(await smart.predict(img,true,false,true)).visual.code;
      } finally {URL.revokeObjectURL(url);}
    }
    const result=await rankPhotos(code?"":raw,code,photo?.id,status);
    if(!dialog.open || !status.isConnected) return;
    discovered=result.rows;
    modal(code?"相似照片":"搜索结果",
      '<div class="note">图库 '+result.seen+' 张 · 已建立视觉索引 '+result.indexed+' 张</div>'+
      (discovered.length?'<div class="found">'+discovered.map((p,i)=>
        '<button title="'+esc(p.name)+'" data-do="viewVisual" data-val="'+i+'"><img alt="'+esc(p.name)+'"></button>').join("")+'</div>':
        '<p>没有匹配的照片。可以先运行智能整理，或试试更短的关键词。</p>')+
      textbtn("discover","重新搜索","btn"));
    const tiles=[...dialog.querySelectorAll(".found img")], rows=discovered;
    for(let i=0;i<tiles.length && tiles[i].isConnected && dialog.open;i+=4)
      await Promise.all(tiles.slice(i,i+4).map(async(img,j)=>{
        try {img.src=await getPreview(rows[i+j]);} catch {img.alt="原件离线";}
      }));
  } catch(e) {
    if(status.isConnected && dialog.open) status.textContent="检索失败，请检查图片格式和图库状态。";
  }
}
