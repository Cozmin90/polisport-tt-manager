// Fetch ONLY the CC0 artwork, not the upstream GPL application code.
// Assets are pinned to an immutable commit and checked against Git blob hashes.
import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";
const commit="852e48f316b90a0937234886630e4fb4cdfd1f78";
const source="https://raw.githubusercontent.com/kblood/CharacterCreator/"+commit+"/output/";
const folder="public/arcade3d/v1";
const assets=[
 ["base_body.glb","a5632913dddae4f7f50188e9f8eb273b78d7d1b0",7234380],
 ["base_body.joints.json","85c678206c9978215d3009a6ac476d93f57652b0",45258],
 ["clothing_hoodie.glb","85999d3584078c11e9e4637ea53d88b150a775c3",684848],
 ["clothing_jeans.glb","10b38785efef7196bc9903c9d8cdf236d28dc584",428704],
 ["clothing_shoes.glb","aab06a01a235242c7e8aac4fda83278c6e0b42f4",847684],
 ["clothing_tshirt.glb","ce7966dfd52c4bc6158e1e3b21969e6a63b066da",388104],
 ["hair_afro01.glb","e8625c164cfd79a05d0dcdb7a5dcb1e6c57027f9",2060324],
 ["hair_long01.glb","3a898bb098bd81ff45b24422890a47320a5d922d",1545168],
 ["hair_ponytail01.glb","eb86d1319e83feec5c314b4639a8b35fd31d866a",1825960],
 ["hair_short02.glb","55243e1eb018ca44bd890f9acacb8c874eeb96f8",1103288]
];
const sha=(b)=>createHash("sha256").update(b).digest("hex");
function parseGlb(b){
 if(b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length)throw Error("Invalid GLB");
 let json=null,bin=null;
 for(let p=12;p<b.length;){const n=b.readUInt32LE(p),kind=b.readUInt32LE(p+4);if(p+8+n>b.length)throw Error("Corrupt chunk");const data=b.subarray(p+8,p+8+n);if(kind===0x4e4f534a)json=JSON.parse(data.toString());if(kind===0x004e4942)bin=data;p+=8+n}
 if(!json||!bin||json.buffers?.length!==1||json.buffers[0].uri||json.images?.some(i=>i.uri))throw Error("Asset must be self-contained");
 return {json,bin}
}
const keepMorph=(name)=>name==="gender_female"||name==="blink_l"||name==="blink_r";
// Reduce memory on phones: retain the female shape and eye-blink morphs,
// then compact accessors and buffer views. No change to vertices or textures.
function optimize(bytes,file){
 const {json:j,bin}=parseGlb(bytes);
 if(j.extensionsUsed?.some(x=>["KHR_draco_mesh_compression","EXT_meshopt_compression"].includes(x)))throw Error("Unsupported compressed mesh");
 const isBody=file==="base_body.glb";
 const bodyMesh=j.meshes.find(m=>m.name==="Body"||m.primitives.some(p=>p.attributes._CCZONE!==undefined));
 if(isBody&&(!bodyMesh||!bodyMesh.primitives.some(p=>p.attributes._CCZONE!==undefined)))throw Error("Missing clothing visibility mask");
 let femaleMorphs=0;
 const kept=[];
 for(const m of j.meshes){
   const names=m.extras?.targetNames??[];
   const selected=names.map((n,i)=>keepMorph(n)?i:-1).filter(i=>i>=0);
   if(names.includes("gender_female"))femaleMorphs++;
   kept.push(selected);
   if(names.length){
     for(const p of m.primitives){if(p.targets){p.targets=selected.map(i=>p.targets[i]);if(!p.targets.length)delete p.targets}}
     m.extras={...m.extras,targetNames:selected.map(i=>names[i])};
     if(m.weights){m.weights=selected.map(i=>m.weights[i]);if(!m.weights.length)delete m.weights}
   }
 }
 if(!femaleMorphs)throw Error(file+": no female shape");
 for(const n of j.nodes??[])if(n.weights&&n.mesh!==undefined){n.weights=kept[n.mesh].map(i=>n.weights[i]);if(!n.weights.length)delete n.weights}
 // Static prototypes use our own rig animations, not upstream clips.
 delete j.animations;
 const accessors=new Set();
 const register=(x)=>{if(x!==undefined)accessors.add(x)};
 for(const m of j.meshes)for(const p of m.primitives){register(p.indices);Object.values(p.attributes).forEach(register);for(const target of p.targets??[])Object.values(target).forEach(register)}
 for(const s of j.skins??[])register(s.inverseBindMatrices);
 const list=[...accessors].sort((a,b)=>a-b),aMap=new Map(list.map((v,i)=>[v,i]));
 j.accessors=list.map(i=>j.accessors[i]);
 for(const m of j.meshes)for(const p of m.primitives){if(p.indices!==undefined)p.indices=aMap.get(p.indices);for(const key of Object.keys(p.attributes))p.attributes[key]=aMap.get(p.attributes[key]);for(const target of p.targets??[])for(const key of Object.keys(target))target[key]=aMap.get(target[key])}
 for(const s of j.skins??[])if(s.inverseBindMatrices!==undefined)s.inverseBindMatrices=aMap.get(s.inverseBindMatrices);
 const viewIds=new Set(),view=(x)=>{if(x?.bufferView!==undefined)viewIds.add(x.bufferView)};
 for(const a of j.accessors){view(a);view(a.sparse?.indices);view(a.sparse?.values)}
 for(const im of j.images??[])view(im);
 const viewList=[...viewIds].sort((a,b)=>a-b),vMap=new Map(viewList.map((v,i)=>[v,i]));
 const pieces=[];let offset=0;
 j.bufferViews=viewList.map(i=>{const v=j.bufferViews[i],start=v.byteOffset??0;const copy=bin.subarray(start,start+v.byteLength);if(copy.length!==v.byteLength)throw Error("Bad buffer view");const newView={...v,byteOffset:offset};pieces.push(copy);const pad=(4-copy.length%4)%4;if(pad)pieces.push(Buffer.alloc(pad));offset+=copy.length+pad;return newView});
 function remap(x){if(x?.bufferView!==undefined)x.bufferView=vMap.get(x.bufferView)}
 for(const a of j.accessors){remap(a);remap(a.sparse?.indices);remap(a.sparse?.values)}
 for(const im of j.images??[])remap(im);
 const binary=Buffer.concat(pieces);j.buffers=[{byteLength:binary.length}];
 const text=Buffer.from(JSON.stringify(j));const padded=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]);
 const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+padded.length+binary.length,8);header.writeUInt32LE(padded.length,12);header.writeUInt32LE(0x4e4f534a,16);
 const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(binary.length,0);binHeader.writeUInt32LE(0x004e4942,4);
 const out=Buffer.concat([header,padded,binHeader,binary]);
 parseGlb(out);console.log("[arcade3d] "+file+" "+bytes.length+" → "+out.length+" bytes; "+(j.skins?.[0]?.joints?.length??0)+" joints");
 return out;
}
await mkdir(folder,{recursive:true});
let existing={};try{existing=JSON.parse(await readFile(join(folder,"manifest.json"),"utf8"))}catch{}
const manifest={source:"kblood/CharacterCreator@"+commit,license:"CC0-1.0",revision:1,files:{}};
async function prepare([file,expected,size]){
 const dest=join(folder,file);
 if(existing.source===manifest.source&&existing.revision===manifest.revision&&existing.files?.[file]){
  try{const b=await readFile(dest);if(sha(b)===existing.files[file]){manifest.files[file]=existing.files[file];return}}catch{}
 }
 let bytes;
 for(let n=0;n<3;n++){
   try{
    const response=await fetch(source+file,{signal:AbortSignal.timeout(60000)});
    if(!response.ok)throw Error("HTTP "+response.status);
    bytes=Buffer.from(await response.arrayBuffer());
    const gitHash=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
    if(bytes.length!==size||gitHash!==expected)throw Error("Asset integrity mismatch");
    break
   }catch(e){if(n===2)throw Error("Asset "+file+": "+e.message);await new Promise(r=>setTimeout(r,700*(n+1)))}
 }
 const result=file.endsWith(".glb")?optimize(bytes,file):(()=>{const j=JSON.parse(bytes.toString());if(!j.morphs?.gender_female||!j.bones?.hand_r||!j.bones?.head)throw Error("Missing rig");return Buffer.from(JSON.stringify({bones:j.bones,female:j.morphs.gender_female}))})();
 await writeFile(dest+".tmp",result);await rename(dest+".tmp",dest);manifest.files[file]=sha(result);
}
for(let i=0;i<assets.length;i+=3)await Promise.all(assets.slice(i,i+3).map(prepare));
await writeFile(join(folder,"manifest.json"),JSON.stringify(manifest,null,2));
console.log("[arcade3d] Self-hosted model pack verified.");
