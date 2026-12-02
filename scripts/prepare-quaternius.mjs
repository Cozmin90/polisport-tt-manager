import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";
// Only CC0 assets, pinned source snapshots. No third-party application code.
const sources=[
 {base:"https://raw.githubusercontent.com/olccamy/CanvasPro/e56c521f6e2d27908ec33b7175ea04215fe3a03c/assets/characters/quaternius/universal-base/",files:[
 ["Superhero_Male_FullBody.gltf","7e4b5b57dca66cced9127b25a6f111a0919da00a"],
 ["Superhero_Female_FullBody.gltf","804aa3d3bbbd1977d31ec25c7dbf9a00705be49d"]]},
 {base:"https://raw.githubusercontent.com/fastrouter/experiments-costa-vista/23e87108a281ac827e2ea23691aa7bf4b544146e/public/assets/toon/hair/",files:[
 ["Hair_SimpleParted.gltf","dd838da6d47e65dc103a0d10eebd49dce18f3acd"],
 ["Hair_Long.gltf","b7d6ed1f1b1ca23e7224dab7fd1254dc7e95f22c"],
 ["Hair_Buzzed.gltf","09c045225934591807176e39e960eddce260ace9"],
 ["Hair_Buns.gltf","59e1b5b113cae75a35894115a4ddab3b8d6a62a3"]]}
];
const out="public/arcade3d/quaternius-v1";
await mkdir(out,{recursive:true});
const sha=b=>createHash("sha256").update(b).digest("hex");
const gitSha=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
let old={};try{old=JSON.parse(await readFile(join(out,"manifest.json"),"utf8"))}catch{}
const manifest={revision:1,license:"CC0-1.0",files:{}};
const pending=new Map();
async function asset(base,file,expected,size){
 if(!/^[A-Za-z0-9_.-]+$/.test(file))throw Error("Invalid asset path "+file);
 const key=base+file;
 if(!pending.has(key))pending.set(key,(async()=>{
 const dest=join(out,file);
 let b;
 try{const local=await readFile(dest);if(old.files?.[file]===sha(local)&&(!expected||gitSha(local)===expected))b=local}catch{}
 if(!b){for(let n=0;n<3;n++){try{const r=await fetch(key,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error("HTTP "+r.status);b=Buffer.from(await r.arrayBuffer());if(expected&&gitSha(b)!==expected)throw Error("Git hash mismatch");if(size!==undefined&&b.length!==size)throw Error("Binary size mismatch");if(file.endsWith(".png")&&!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error("Invalid PNG");break}catch(e){b=undefined;if(n===2)throw Error(file+": "+e.message);await new Promise(r=>setTimeout(r,600*(n+1)))}}}
 if(size!==undefined&&b.length!==size)throw Error("Binary size mismatch: "+file);
 await writeFile(dest+".tmp",b);await rename(dest+".tmp",dest);manifest.files[file]=sha(b);return b;
 })());
 return pending.get(key);
}
for(const {base,files} of sources){
 for(const [file,expected] of files){
 const bytes=await asset(base,file,expected);
 const j=JSON.parse(bytes.toString("utf8"));
 if(j.asset?.version!=="2.0"||!j.skins?.some(s=>s.joints.length===65)||!j.nodes?.some(n=>n.name==="Head"))throw Error("Invalid rig "+file);
 const refs=[...(j.buffers??[]).map(b=>[b.uri,b.byteLength]),...(j.images??[]).filter(i=>i.uri).map(i=>[i.uri,undefined])];
 for(let n=0;n<refs.length;n+=4)await Promise.all(refs.slice(n,n+4).map(([uri,size])=>asset(base,uri,undefined,size)));
 const count=j.meshes.reduce((sum,m)=>sum+m.primitives.reduce((n,p)=>n+(j.accessors[p.indices]?.count??0)/3,0),0);
 console.log("[quaternius] "+file+" verified; 65 joints; "+Math.round(count)+" triangles");
 }
}
await writeFile(join(out,"manifest.json"),JSON.stringify(manifest,null,2));
console.log("[quaternius] Verified source meshes, hairstyle meshes and dependencies; "+Object.keys(manifest.files).length+" files.");
