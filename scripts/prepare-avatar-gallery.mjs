import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";
const q="https://raw.githubusercontent.com/LuanDucate/Ducz.CharacterCreator/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/";
const k="https://raw.githubusercontent.com/Mathis-14/mantra-raise-hackathon/8a02870da4678e74bd155b6f5e5eac42638f9c4a/game/assets/models/mini-characters/Models/GLB%20format/";
const models=[
 ["modular-male-adventurer.glb",q+"Male/Adventurer.glb","1ccdfeb9bffd94cb0f401ce83eac46f5e949ec02"],
 ["modular-male-beach.glb",q+"Male/Beach.glb","e27009d1ee23c231da8e52576d6696bec25b6ed7"],
 ["modular-male-casual2.glb",q+"Male/Casual_2.glb","dde65b2952f58b05392a139c1bad297e401d9f1d"],
 ["modular-male.glb",q+"Male/Casual_Hoodie.glb","bdae92bff1aef0bf58b6bee99a3ea22a53cfd1c1"],
 ["modular-male-farmer.glb",q+"Male/Farmer.glb","4a95d9a351269649a585aaabf067c51537d8cdf6"],
 ["modular-male-king.glb",q+"Male/King.glb","c2eba9d3a9e29861396ab466a7ed87fef781532a"],
 ["modular-male-punk.glb",q+"Male/Punk.glb","863b2e2f2400ac5f86e7ea43c0c04c03c9fa448f"],
 ["modular-male-spacesuit.glb",q+"Male/Spacesuit.glb","2371de241dcc51846813c632d3f557cffb2d29c6"],
 ["modular-male-suit.glb",q+"Male/Suit.glb","6291a81754ea87664b19e6c27a68c003b1618f1d"],
 ["modular-male-swat.glb",q+"Male/Swat.glb","628dfb1ddb4548a3bb347e2081c614c0e015b216"],
 ["modular-male-worker.glb",q+"Male/Worker.glb","3979f271e62242b046bfd3c07d6962064c699eff"],
 ["modular-female-adventurer.glb",q+"Female/Adventurer.glb","ed43d9f8d2dfb0d069eb93df749e9e1cce170842"],
 ["modular-female.glb",q+"Female/Casual.glb","a67f4495d64d9d6f5e08d85ba024815d88a5b195"],
 ["modular-female-formal.glb",q+"Female/Formal.glb","139c03afede432acdd613ce44207dd23f1b63c4d"],
 ["modular-female-medieval.glb",q+"Female/Medieval.glb","24014629857e71a8f5f1c9e12f904150818844e4"],
 ["modular-female-punk.glb",q+"Female/Punk.glb","2f8be0a22a56ab69ff116a855a5cf11f4fd4da6d"],
 ["modular-female-scifi.glb",q+"Female/SciFi.glb","69c04735122f1d8c01f1d9ca269bf1bc37e5033a"],
 ["modular-female-soldier.glb",q+"Female/Soldier.glb","c4eb59f40d879af5286042cd80c4da9d18b7fa6b"],
 ["modular-female-suit.glb",q+"Female/Suit.glb","3e808f9b15f5957e42e36e1cce8bd226a1cd748d"],
 ["modular-female-witch.glb",q+"Female/Witch.glb","ca15370f97dfa7fddd9107dcb13954385455a848"],
 ["modular-female-worker.glb",q+"Female/Worker.glb","ce4590b0ab050494dcd0a24e9abf07bebaf70533"],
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
 const jsonLength=b.readUInt32LE(12);
 const j=JSON.parse(b.subarray(20,20+jsonLength).toString());
 if(file.startsWith("kenney-")){
  const tex=await fetch(k+"Textures/colormap.png",{signal:AbortSignal.timeout(60000)});
  if(!tex.ok)throw Error("Kenney palette HTTP "+tex.status);
  const palette=Buffer.from(await tex.arrayBuffer());if(gitHash(palette)!=="166a545e0e6fda582acc5b6475643acba1288bd7")throw Error("Kenney palette hash mismatch");
  for(const image of j.images??[])if(image.uri==="Textures/colormap.png")image.uri="data:image/png;base64,"+palette.toString("base64");
  const original=Buffer.from(JSON.stringify(j));const padded=Buffer.concat([original,Buffer.alloc((4-original.length%4)%4,32)]);
  const tail=b.subarray(20+jsonLength);const header=Buffer.from(b.subarray(0,20));header.writeUInt32LE(20+padded.length+tail.length,8);header.writeUInt32LE(padded.length,12);b=Buffer.concat([header,padded,tail]);
 }
 if(!j.meshes?.length||!j.skins?.length||[...(j.buffers??[]),...(j.images??[])].some(x=>x.uri&&!x.uri.startsWith("data:")))throw Error("Model not self-contained/rigged: "+file);
 const row={file,license:"CC0-1.0",source:url,sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length,meshes:j.meshes.length,skins:j.skins.length,animations:(j.animations??[]).map(x=>x.name??"Unnamed")};
 await writeFile(join(folder,file+".tmp"),b);await rename(join(folder,file+".tmp"),join(folder,file));manifest.push(row);
 console.log("[avatar gallery] "+file+" verified, "+row.meshes+" meshes, "+row.skins+" skins, "+row.animations.length+" clips");
}
await writeFile(join(folder,"manifest.json"),JSON.stringify(manifest,null,2));
