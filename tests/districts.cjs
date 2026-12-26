const assert=require('node:assert/strict'),fs=require('node:fs');
for(const root of ['','mobile/Shared/']){
 const places=require('../'+root+'places.js');
 const sh=require('../'+root+'vendor/counties.js').filter(r=>r[0].includes('上海市'));
 assert.equal(new Set(sh.map(r=>r[0])).size,16);
 for(const name of new Set(sh.map(r=>r[0])))assert(sh.some(r=>r[0]===name&&places.locate(r[6],r[5])===name),name);
 for(const [lat,lon,end] of [[31.2397,121.4998,'浦东新区'],[31.1443,121.8083,'浦东新区'],[31.24,121.486,'黄浦区'],[22.5431,114.0579,'福田区'],[23.1291,113.2644,'越秀区'],[39.9087,116.3975,'东城区'],[46.685104,7.8642,'因特拉肯附近'],[48.8566,2.3522,'巴黎附近']]){
  const p={lat,lon,place:"旧路",autoPlace:"旧路"};
  assert(places.refresh(p));assert(p.place.endsWith(end),p.place);assert(!/[a-z]/i.test(p.place));assert(!places.refresh(p));
  p.place="老家";p.manualPlace=true;assert(!places.refresh(p));assert.equal(p.place,"老家");
 }
 assert.equal(places.locate(null,null),"");
 for(const file of ['index.html','app.js','atlas.js'])assert.doesNotMatch(fs.readFileSync(root+file,'utf8'),/loadRoads|roadMaps|streets\.js|local-map\.js|vendor\/roads/);
}
const db=require('../catalog.cjs')(':memory:');
const sql=db.db;
for(const manualPlace of [false,true]){
 const place=manualPlace?"老家":"旧路";
 sql.prepare("INSERT INTO media(relative,lat,lon,meta) VALUES (?,31.2397,121.4998,?)").run(place,JSON.stringify({tags:[],people:[],labels:[],name:place,place,manualPlace,autoPlace:'旧路'}))
}
db.setMaps();db.setMaps();
const rows=sql.prepare("SELECT meta,terms,lat,lon FROM media ORDER BY id").all();
assert.match(rows[0].terms,/浦东新区/);assert.equal(JSON.parse(rows[1].meta).place,"老家");
assert.equal(rows[0].lon,121.4998);assert.equal(rows[0].lat,31.2397);
console.log("Districts, local names, coordinate preservation and index migration passed");
