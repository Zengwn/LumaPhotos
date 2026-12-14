const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
for(const file of ['atlas.js','mobile/Shared/atlas.js']){
 const {photoFocus,coord}=vm.runInNewContext(fs.readFileSync(file,'utf8')+';({photoFocus,coord})');
 const place=(x,y,n)=>({x,y,arr:Array(n)});
 const focus=(...m)=>photoFocus(m,900,450,2.5);
 const a=focus(place(2,48,9),place(121.4,31.2,6),place(121.5,31.2,7));
 assert(a.x>121.4&&a.x<121.5&&a.s>2.5);
 const b=focus(place(120,30,1));assert(b.x===120&&b.y===30&&b.s===40);
 const c=focus(place(179.96,0,6),place(-179.96,0,6),place(0,1,9));
 assert(Math.abs(c.x)>179);
 assert.equal(coord({lat:100,lon:0}),null);
 assert.equal(coord({}),null);
 console.log(file,'passed');
}
