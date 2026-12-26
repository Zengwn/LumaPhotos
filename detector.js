// Both detectors are initialized exclusively from packaged local bytes.
const detection = (() => {
  const classes="— 人 自行车 汽车 摩托车 飞机 公交车 火车 卡车 船 红绿灯 消防栓 — 停车标志 停车计时器 长椅 鸟 猫 狗 马 羊 牛 大象 熊 斑马 长颈鹿 — 背包 雨伞 — — 手提包 领带 行李箱 飞盘 滑雪板 单板滑雪 球 风筝 棒球棒 棒球手套 滑板 冲浪板 网球拍 瓶子 — 酒杯 杯子 叉子 刀 勺子 碗 香蕉 苹果 三明治 橙子 西兰花 胡萝卜 热狗 披萨 甜甜圈 蛋糕 椅子 沙发 盆栽 床 — 餐桌 — — 马桶 — 电视 笔记本电脑 鼠标 遥控器 键盘 手机 微波炉 烤箱 面包机 水槽 冰箱 — 书 时钟 花瓶 剪刀 泰迪熊 吹风机 牙刷".split(" ");
  let data,network,faceReady;
  function local() {
    if(!LUMA_PRO) throw Error("当前版本未包含附加模型");
    return data??=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="pro-models.js";
      script.onload=()=>{resolve(window.detectorData);delete window.detectorData;script.remove()};
      script.onerror=()=>reject(Error("缺少本地检测模型，请重新解压完整 Pro 版"));
      document.head.append(script);
    });
  }
  const bytes=s=>typeof Uint8Array.fromBase64==="function"?Uint8Array.fromBase64(s).buffer:Uint8Array.from(atob(s),v=>v.charCodeAt(0)).buffer;
  async function faces(){
    return faceReady??=(async()=>{
      const bundle=await local(),[spec,b]=bundle.face;
      faceapi.nets.ssdMobilenetv1.loadFromWeightMap(faceapi.tf.io.decodeWeights(bytes(b),spec[0].weights));
      delete bundle.face;
    })();
  }
  async function init(){
    return network??=(async()=>{
      const bundle=await local(),[spec,b]=bundle.objects;
      const graph=await faceapi.tf.loadGraphModel({load:async()=>({
        modelTopology:spec.modelTopology, weightSpecs:spec.weightsManifest[0].weights,weightData:bytes(b)})});
      delete bundle.objects;
      return graph;
    })();
  }
  function overlap(a,b){
    const area=Math.max(0,Math.min(a.r,b.r)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.y,b.y));
    return area/(a.area+b.area-area);
  }
  async function objects(img,attributes,crop,labels,votes){
    const graph=await init(), tf=faceapi.tf,w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
    const input=tf.tidy(()=>tf.browser.fromPixels(crop(img,0,0,w,h,300)).expandDims());
    let out;
    try{
      out=await graph.executeAsync(input,["Postprocessor/Slice","Postprocessor/ExpandDims_1"]);
      const [scores,boxes]=await Promise.all(out.map(v=>v.data()));
      const proposals=[];
      for(let i=0;i<boxes.length/4;i++){
        let score=.54,id=0;
        for(let j=0;j<90;j++)if(scores[i*90+j]>score){score=scores[i*90+j];id=j+1;}
        if(!id || classes[id]==="—")continue;
        const [y,x,b,r]=Array.from(boxes.subarray(i*4,i*4+4),v=>Math.min(1,Math.max(0,v)));
        if(b<=y || r<=x)continue;
        proposals.push({x,y,b,r,score,id,area:(r-x)*(b-y)});
      }
      const keep=[];
      for(const d of proposals.sort((a,b)=>b.score-a.score)){
        if(keep.some(k=>overlap(k,d)>(k.id===d.id?.43:.78)))continue;
        keep.push(d);
        if(keep.length>=24)break;
      }
      const strong=labels.find(l=>["猫","狗","鸟","马","牛","大象","熊","斑马"].includes(l) && votes.get(l)>.68);
      const animals=keep.filter(d=>d.id>=16&&d.id<=25);
      return keep.map(d=>{
        // Only reconcile a single dominant animal. Never relabel a mixed group.
        const name=strong&&animals.length===1&&animals[0]===d&&d.area>.22?strong:classes[d.id];
        const width=d.r-d.x,height=d.b-d.y;
        const region=crop(img,(d.x+.17*width)*w,(d.y+(d.id===1?.25:.16)*height)*h,
          width*w*.66,height*h*(d.id===1?.38:.68),40);
        const cx=d.x+.5*width;
        return [name,attributes(region)[0]||"",cx<.36?"左边":cx>.64?"右边":"中间"];
      });
    }finally{input.dispose();if(out)tf.dispose(out);}
  }
  return {faces,objects};
})();
