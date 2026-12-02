import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";
const q="https://raw.githubusercontent.com/LuanDucate/Ducz.CharacterCreator/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/";
const k="https://raw.githubusercontent.com/Mathis-14/mantra-raise-hackathon/8a02870da4678e74bd155b6f5e5eac42638f9c4a/game/assets/models/mini-characters/Models/GLB%20format/";
const models=[
 ["modular-male.glb",q+"Male/Casual_Hoodie.glb","bdae92bff1aef0bf58b6bee99a3ea22a53cfd1c1"],
 ["modular-female.glb",q+"Female/Casual.glb","a67f4495d64d9d6f5e08d85ba024815d88a5b195"],
 ["kenney-male.glb",k+"character-male-a.glb","18ff63f798686ed629654a7d13cc793f1da5db98"],
 ["kenney-female.glb",k+"character-female-a.glb","eaeabab02de3f428d82fa84562a70f3776e71d58"]
];
const folder="public/arcade3d/gallery-v1";await mkdir(folder,{recursive:true});
const gitHash=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const manifest=[];
for(const [file,url,expected] of models){
 let b;try{b=await readFile(join(folder,file))}catch{}
 if(!b||gitHash(b)!==expected){for(let n=0;n<3;n++){try{const r=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error("HTTP "+r.status);b=Buffer.from(await r.arrayBuffer());if(gitHash(b)!==expected)throw Error("hash mismatch");break}catch(e){b=undefined;if(n===2)throw Error(file+": "+e.message);await new Promise(r=>setTimeout(r,500*(n+1)))}}}
 if(b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length||b.readUInt32LE(16)!==0x4e4f534a)throw Error("Invalid GLB "+file);
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 if(!j.meshes?.length||!j.skins?.length||[...(j.buffers??[]),...(j.images??[])].some(x=>x.uri&&!x.uri.startsWith("data:")))throw Error("Model not self-contained/rigged: "+file);
 const row={file,license:"CC0-1.0",source:url,sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length,meshes:j.meshes.length,skins:j.skins.length,animations:(j.animations??[]).map(x=>x.name??"Unnamed")};
 await writeFile(join(folder,file+".tmp"),b);await rename(join(folder,file+".tmp"),join(folder,file));manifest.push(row);
 console.log("[avatar gallery] "+file+" verified, "+row.meshes+" meshes, "+row.skins+" skins, "+row.animations.length+" clips");
}
await writeFile(join(folder,"manifest.json"),JSON.stringify(manifest,null,2));
