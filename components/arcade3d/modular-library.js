import * as T from "three";
import catalog from "./modular-catalog.js";
const BASE="/arcade3d/gallery-v1/";
const SLOTS=["head","body","legs","feet"];
function inspect(g){
 const arm=g.scene.getObjectByName("CharacterArmature")??g.scene;
 const root=arm.getObjectByName("Root"),slots=new Map();
 for(const child of arm.children){
  if(child===root)continue;
  const match=child.name.match(/_(Head|Body|Legs|Pants|Feet)$/i);
  if(!match)continue;
  let skin=false;child.traverse(o=>{if(o.isSkinnedMesh)skin=true});
  if(skin)slots.set(match[1].toLowerCase().replace("pants","legs"),child);
 }
 if(!root||slots.size!==4)throw Error("Lipsesc componentele modulare: "+[...slots.keys()].join(", "));
 g.scene.updateMatrixWorld(true);
 return {arm,root,slots,scene:g.scene,animations:g.animations};
}
function release(root){
 const gs=new Set(),ms=new Set(),ts=new Set(),ss=new Set();
 root?.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.skeleton)ss.add(o.skeleton);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v)}});
 for(const g of gs)g.dispose();for(const m of ms)m.dispose();for(const t of ts)t.dispose();for(const s of ss)s.dispose();
}
export async function assembleModular(loader,selection){
 const rows=SLOTS.map(s=>catalog.find(r=>r.id===selection[s]));
 if(rows.some(r=>!r)||rows.some(r=>r.sex!==rows[0].sex))throw Error("Alege componente din aceeași familie masculină sau feminină.");
 const ids=[...new Set(rows.map(r=>r.id))];
 const loaded=await Promise.allSettled(ids.map(id=>loader.loadAsync(BASE+id+".glb")));
 if(loaded.some(r=>r.status==="rejected")){for(const r of loaded)if(r.status==="fulfilled")release(r.value.scene);throw loaded.find(r=>r.status==="rejected").reason}
 const group=new T.Group();
 try{
 const sources=new Map(ids.map((id,i)=>[id,inspect(loaded[i].value)]));
 const base=sources.get(selection.body);
 const armature=new T.Group();armature.name="CharacterArmature";base.arm.matrixWorld.decompose(armature.position,armature.quaternion,armature.scale);group.add(armature);
 const root=base.root.clone(true);
 const strays=[];root.traverse(o=>{if(!o.isBone)strays.push(o)});for(const o of strays)o.removeFromParent();
 armature.add(root);group.updateMatrixWorld(true);
 const bones=new Map();root.traverse(o=>{if(o.isBone)bones.set(o.name,o)});
 for(const slot of SLOTS){
  const source=sources.get(selection[slot]),part=source.slots.get(slot).clone(true);
  part.userData.modularSlot=slot;part.userData.modularSource=selection[slot];
  const skins=new Map();
  part.traverse(o=>{if(!o.isMesh)return;
   o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();
   for(const m of Array.isArray(o.material)?o.material:[o.material])for(const [k,v] of Object.entries(m))if(v?.isTexture){m[k]=v.clone();m[k].needsUpdate=true}
   if(o.isSkinnedMesh){
    const src=o.skeleton;
    if(!skins.has(src)){const joints=src.bones.map(b=>{const target=bones.get(b.name);if(!target)throw Error("Articulație incompatibilă: "+b.name);return target});skins.set(src,new T.Skeleton(joints,src.boneInverses.map(m=>m.clone())))}
    o.bind(skins.get(src),o.bindMatrix.clone());
   }
   o.frustumCulled=false;
  });
  armature.add(part);
 }
 group.updateMatrixWorld(true);
 return {scene:group,animations:base.animations};
 }catch(e){release(group);throw e}
 finally{for(const r of loaded)release(r.value.scene)}
}
export async function verifyModularLibrary(loader){
 for(const row of catalog){
  const choice=Object.fromEntries(SLOTS.map(s=>[s,row.id]));
  const g=await assembleModular(loader,choice);
  try{
   const slots=[],joints=new Set();let vertices=0;
   g.scene.traverse(o=>{if(o.userData.modularSlot)slots.push(o.userData.modularSlot);if(o.isBone)joints.add(o.name);if(o.isSkinnedMesh)vertices+=o.geometry.attributes.position.count});
   if(slots.length!==4||joints.size!==62||vertices<100||g.animations.length!==24)throw Error("Invalid library model "+row.id+": "+JSON.stringify({slots,joints:joints.size,vertices,clips:g.animations.length}));
   const bounds=new T.Box3().setFromObject(g.scene,true);if(bounds.isEmpty()||!Number.isFinite(bounds.max.y))throw Error("Invalid geometry "+row.id);
   console.log("[modular library]",row.id,"4 parts, 62 joints, 24 clips");
  }finally{release(g.scene)}
 }
 // Rotate the component sources so that each original part is tested on a
 // different same-sex skeleton, not merely on its original outfit.
 for(const sex of ["male","female"]){
  const list=catalog.filter(r=>r.sex===sex);
  for(let i=0;i<list.length;i++){
   const choice=Object.fromEntries(SLOTS.map((s,k)=>[s,list[(i+k)%list.length].id]));
   const g=await assembleModular(loader,choice);
   try{
    const b=new T.Box3().setFromObject(g.scene,true);
    if(b.isEmpty()||!Number.isFinite(b.max.y)||b.max.y-b.min.y<1||b.max.y-b.min.y>3)throw Error("Invalid mixed outfit "+JSON.stringify(choice));
    const mixer=new T.AnimationMixer(g.scene),clip=g.animations.find(c=>c.name==="Idle")??g.animations[0];mixer.clipAction(clip).play();mixer.update(.25);g.scene.updateMatrixWorld(true);
    const animated=new T.Box3().setFromObject(g.scene,true);if(animated.isEmpty()||!Number.isFinite(animated.max.y))throw Error("Invalid animation");
    mixer.stopAllAction();mixer.uncacheRoot(g.scene);
   }finally{release(g.scene)}
  }
 }
 console.log("[modular library] PASS: 21 complete models, 84 source slots and 21 mixed outfits with animation.");
}
