import {readFile} from "node:fs/promises";
import {join} from "node:path";
// GLTFLoader reads real mesh buffers, skin weights and morph targets. Node lacks
// browser image decoding, so provide a 1px image object only for texture tests.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class extends Event{constructor(type,init={}){super(type);Object.assign(this,init)}};
const NativeRequest=globalThis.Request;
globalThis.Request=class extends NativeRequest{constructor(input,init){super(typeof input==='string'&&input.startsWith('/')?'http://arcade.test'+input:input,init)}};
const nativeFetch=globalThis.fetch;
globalThis.fetch=(input,init)=>{
 const raw=typeof input==="string"?input:input instanceof URL?input.href:input.url;
 const url=raw.startsWith("http://arcade.test/")?new URL(raw).pathname:raw;
 if(url.startsWith("/arcade3d/v1/")||url.startsWith("/arcade3d/quaternius-v1/")||url.startsWith("/arcade3d/gallery-v1/"))return readFile(join("public",url)).then(b=>new Response(b));
 return nativeFetch(input,init);
};
const {verifyAvatarModel}=await import("../components/arcade3d/engine.js");
const base={coins:0,earned:0,inventory:[],wood:"classic",rubber:"standard",clothes:"shirt",glasses:false,cap:false,specials:{freeze:0,sober:0,precision:0},active_special:null,remaining:0,hits:0,avatar:{sex:"male",hair:"short",hairColor:"brown",beard:"stubble",skin:"medium"}};
const variants=[
 base,
 {...base,clothes:"hoodie",glasses:true,cap:true,wood:"speed",avatar:{...base.avatar,sex:"female",hair:"long",hairColor:"blond",beard:"none",skin:"light"}},
 {...base,clothes:"jersey",cap:true,avatar:{...base.avatar,hair:"curly",hairColor:"black",skin:"dark",beard:"full"}},
 {...base,avatar:{...base.avatar,sex:"female",hair:"bun",beard:"none"}},
 {...base,avatar:{...base.avatar,hair:"bald",beard:"full"}}
];
for(const profile of variants)console.log("[arcade3d smoke]",JSON.stringify(await verifyAvatarModel(profile)));
console.log("[arcade3d smoke] PASS: actual GLB meshes, 53-joint rigs, morphs, clothing masks, accessories, and paddle motion.");

const {verifyQuaterniusModel}=await import("../components/arcade3d/quaternius-player.js");
for(const profile of variants)console.log("[quaternius player smoke]",JSON.stringify(await verifyQuaterniusModel(profile)));
console.log("[quaternius player smoke] PASS: original rig, gear states and paddle pose.");

const {verifyModularModel}=await import("../components/arcade3d/modular-player.js");
for(const profile of [...variants,{...base,avatar:{...base.avatar,hair:"long"},clothes:"hoodie"},{...base,avatar:{...base.avatar,sex:"female",hair:"curly"},clothes:"jersey"}])console.log("[modular smoke]",JSON.stringify(await verifyModularModel(profile)));
for(const profile of [{...base,clothes:"jersey"},{...base,clothes:"jersey",avatar:{...base.avatar,sex:"female"}},{...base,previewOutfit:"punk"},{...base,previewOutfit:"beach",avatar:{...base.avatar,sex:"female"}}])console.log("[modular wardrobe smoke]",JSON.stringify(await verifyModularModel(profile)));
console.log("[modular smoke] PASS: fixed wrist-local paddle grip, contact pose, original outfits and accessories.");

const {verifyModularLibrary}=await import("../components/arcade3d/modular-library.js");
const {GLTFLoader}=await import("three/addons/loaders/GLTFLoader.js");
await verifyModularLibrary(new GLTFLoader());
const {default:characters}=await import("../components/arcade3d/modular-catalog.js");
for(const row of characters){const profile={...base,avatar:{...base.avatar,sex:row.sex,beard:"none",parts:{head:row.id,body:row.id,legs:row.id,feet:row.id}}};console.log("[configurator preset]",row.id,JSON.stringify(await verifyModularModel(profile)))}
for(const sex of ["male","female"]){const list=characters.filter(r=>r.sex===sex);for(let i=0;i<list.length;i++){const parts=Object.fromEntries(["head","body","legs","feet"].map((slot,k)=>[slot,list[(i+k)%list.length].id]));await verifyModularModel({...base,avatar:{...base.avatar,sex,parts}})}}
console.log("[configurator smoke] PASS: all 21 presets through the actual player renderer.");
