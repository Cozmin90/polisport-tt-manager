import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

const BASE="/arcade3d/v1/";
const HAIR={short:"short02",long:"long01",curly:"afro01",bun:"ponytail01",bald:null};
const HAIR_COLORS={black:"#28242a",brown:"#67432c",blond:"#cba66a",red:"#a24e35",silver:"#c4c6cf"};
const SKIN_COLORS={light:"#fff4eb",medium:"#dfb59d",dark:"#ac816b"};
const SOCIAL_HEAD_SCALE=1.13;
const rawCache=new Map();
const loader=new GLTFLoader();
function raw(file){
 if(!rawCache.has(file)){
   const pending=fetch(BASE+file).then(r=>{if(!r.ok)throw Error("Model "+file+" indisponibil ("+r.status+")");return r.arrayBuffer()});
   rawCache.set(file,pending);
   pending.catch(()=>{if(rawCache.get(file)===pending)rawCache.delete(file)});
 }
 return rawCache.get(file);
}
let rigPromise;
function loadRig(){
 if(!rigPromise){rigPromise=raw("base_body.joints.json").then(b=>JSON.parse(new TextDecoder().decode(b)));rigPromise.catch(()=>{rigPromise=null})}
 return rigPromise;
}
async function load(file){const data=await raw(file);return (await loader.parseAsync(data.slice(0),BASE)).scene}
function eachMaterial(mesh,cb){for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(m)cb(m)}
function dispose(root){
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 root?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.isSkinnedMesh)skeletons.add(o.skeleton);if(o.material)eachMaterial(o,m=>{materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)})});
 for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();for(const s of skeletons)s?.dispose();
}
function meshes(root){const a=[];root.traverse(o=>{if(o.isSkinnedMesh)a.push(o)});return a}
function depth(node){let n=0;for(let p=node.parent;p;p=p.parent)n++;return n}
function femaleMorph(mesh,female){
 const dict=mesh.morphTargetDictionary;
 if(!dict)return;
 for(const [name,index] of Object.entries(dict))mesh.morphTargetInfluences[index]=name==="gender_female"&&female?1:0;
}
function samplePosition(mesh,i,out){
 const p=mesh.geometry.attributes.position;
 out.fromBufferAttribute(p,i);
 const morphs=mesh.geometry.morphAttributes.position??[];
 for(let k=0;k<morphs.length;k++){
  const w=mesh.morphTargetInfluences?.[k]??0;if(!w)continue;
  const delta=new T.Vector3().fromBufferAttribute(morphs[k],i);
  if(!mesh.geometry.morphTargetsRelative)delta.sub(new T.Vector3().fromBufferAttribute(p,i));
  out.addScaledVector(delta,w);
 }
 return out.applyMatrix4(mesh.matrixWorld);
}
function getHeadAndEyes(body,head){
 const hp=head.getWorldPosition(new T.Vector3());
 const box=new T.Box3(),eyes=new T.Box3();
 const v=new T.Vector3();
 for(const mesh of meshes(body)){
  if(mesh.geometry.attributes._cczone){
   for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    samplePosition(mesh,i,v);
    if(v.y>hp.y-.045&&Math.abs(v.x-hp.x)<.19)box.expandByPoint(v);
   }
  }else if(/(^|_)eyes?|iris|cornea/i.test(mesh.name)&&!/brow|lash/i.test(mesh.name)){
   for(let i=0;i<mesh.geometry.attributes.position.count;i++)eyes.expandByPoint(samplePosition(mesh,i,v));
  }
 }
 if(box.isEmpty())throw Error("Model facial incomplet");
 if(eyes.isEmpty()){
  const w=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3());
  eyes.set(new T.Vector3(-w.x*.39,box.min.y+w.y*.55,box.max.z-.035),new T.Vector3(w.x*.39,box.min.y+w.y*.61,box.max.z-.009));
 }
 return {box,eyes};
}
function hideCovered(mesh,mask){
 const g=mesh.geometry,z=g.getAttribute("_cczone");
 if(!z)throw Error("Lipsește masca de îmbrăcăminte");
 const idx=g.index, count=idx?.count??g.attributes.position.count,kept=[];
 for(let i=0;i<count;i+=3){
  const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
  if((Math.round(z.getX(a))&Math.round(z.getX(b))&Math.round(z.getX(c))&mask)===0)kept.push(a,b,c);
 }
 if(!kept.length||kept.length===count)throw Error("Masca vestimentară nu a putut fi aplicată");
 g.setIndex(kept);
}
function alignRestRig(body,parts,rig,female){
 const all=meshes(body),primary=all.find(m=>m.geometry.getAttribute("_cczone"));
 if(!primary)throw Error("Modelul Body lipsește");
 const bones=new Map(primary.skeleton.bones.map(b=>[b.name,b]));
 const required=["head","upperarm_r","lowerarm_r","hand_r","upperarm_l","lowerarm_l","hand_l"];
 for(const name of required)if(!bones.has(name))throw Error("Articulație lipsă: "+name);
 // Morph geometry and joint centres together, preserving the original bind orientation.
 body.updateMatrixWorld(true);
 const restPositions=new Map([...bones.values()].map(b=>[b,b.getWorldPosition(new T.Vector3())]));
 if(female){
  for(const bone of [...bones.values()].sort((a,b)=>depth(a)-depth(b))){
   const d=rig.female[bone.name];if(!d||!bone.parent)continue;
   const target=restPositions.get(bone).clone().add(new T.Vector3(...d));
   bone.parent.updateWorldMatrix(true,false);
   bone.position.copy(bone.parent.worldToLocal(target));
   bone.updateWorldMatrix(false,true);
  }
 }
 body.updateMatrixWorld(true);
 const inverses=new Map([...bones].map(([name,b])=>[name,b.matrixWorld.clone().invert()]));
 for(const part of [body,...parts]){
  part.updateMatrixWorld(true);
  for(const mesh of meshes(part)){
   femaleMorph(mesh,female);
   const names=mesh.skeleton.bones.map(b=>b.name);
   if(names.some(n=>!bones.has(n)))throw Error("Rig incompatibil pentru "+mesh.name);
   const old=mesh.skeleton;
   const shared=new T.Skeleton(names.map(n=>bones.get(n)),names.map(n=>inverses.get(n).clone()));
   mesh.bind(shared,mesh.bindMatrix.clone());
   // Prevent animation culling from rest-pose bounds.
   mesh.frustumCulled=false;
   // Old skeletons have not yet been rendered, so no bone texture is allocated.
   if(old!==shared)old.dispose();
  }
 }
 return {bones,primary,rest:new Map([...bones].map(([name,b])=>[name,b.quaternion.clone()]))};
}
function mesh(g,m,parent,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
}
function standard(color,roughness=.65,metalness=0){return new T.MeshStandardMaterial({color,roughness,metalness})}
function tube(parent,points,r,mat){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),18,r,7,false),mat,parent)}
function makeGlasses(headInfo){
 const {eyes}=headInfo,c=eyes.getCenter(new T.Vector3()),size=eyes.getSize(new T.Vector3());
 const group=new T.Group(),frame=standard("#19232e",.38,.1);
 const half=Math.max(.021,size.x*.255),rx=Math.max(.022,size.x*.24),ry=Math.max(.015,size.y*.65),front=eyes.max.z+.016;
 const lens=new T.MeshPhysicalMaterial({color:"#c8e8ec",transparent:true,opacity:.09,roughness:.08,metalness:0,depthWrite:false,side:T.DoubleSide});
 for(const sign of [-1,1]){
  const x=c.x+sign*half;
  const rim=mesh(new T.TorusGeometry(1,.073,9,38),frame,group,x,c.y,front);rim.scale.set(rx,ry,.014);
  const lensMesh=mesh(new T.CircleGeometry(1,38),lens,group,x,c.y,front-.001);lensMesh.scale.set(rx*.94,ry*.94,1);
  tube(group,[[x+sign*rx,c.y+.004,front],[x+sign*(rx+.008),c.y+.006,front-.027],[x+sign*(rx+.009),c.y-.008,front-.095]],.0023,frame);
 }
 tube(group,[[c.x-half+rx,c.y+.005,front],[c.x,c.y+.011,front+.004],[c.x+half-rx,c.y+.005,front]],.0022,frame);
 return group;
}
function makeCap(headInfo,hair){
 const {box}=headInfo,c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3());
 const group=new T.Group(),fabric=standard("#214f42",.84),trim=standard("#163b33",.86);
 const extra=hair==="curly"?1.14:1.04,rx=s.x*.54*extra,rz=s.z*.56*extra,baseY=box.max.y-s.y*.22,cy=baseY;
 const dome=mesh(new T.SphereGeometry(1,40,22,0,Math.PI*2,0,Math.PI/2),fabric,group,c.x,cy,c.z);dome.scale.set(rx,s.y*.28*extra,rz);
 const band=mesh(new T.CylinderGeometry(1,1,.012,40),trim,group,c.x,cy-.005,c.z);band.scale.set(rx,1,rz);
 const visor=new T.Shape();visor.moveTo(-rx*.95,-rz*.44);visor.quadraticCurveTo(-rx*1.17,-rz*1.6,-rx*.55,-rz*1.78);visor.quadraticCurveTo(0,-rz*1.95,rx*.55,-rz*1.78);visor.quadraticCurveTo(rx*1.17,-rz*1.6,rx*.95,-rz*.44);visor.quadraticCurveTo(0,-rz*.87,-rx*.95,-rz*.44);
 const geometry=new T.ExtrudeGeometry(visor,{depth:.006,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:1,curveSegments:18});
 geometry.rotateX(-Math.PI/2);
 mesh(geometry,fabric,group,c.x,baseY-.01,c.z);
 const button=mesh(new T.SphereGeometry(.006,14,9),trim,group,c.x,cy+s.y*.28*extra,c.z);
 button.scale.y=.5;
 return group;
}
function makePaddle(){
 const group=new T.Group();
 const wood=standard("#c69a68",.68),handle=standard("#a17b55",.74),front=standard("#b92c37",.8),back=standard("#25252a",.8);
 const disk=(r,thickness)=>new T.CylinderGeometry(r,r,thickness,48).rotateX(Math.PI/2);
 const blade=mesh(disk(.075,.011),wood,group,0,.112,0);blade.scale.set(.93,1.08,1);
 const red=mesh(disk(.0725,.0028),front,group,0,.112,.0066);red.scale.set(.93,1.08,1);
 const black=mesh(disk(.0725,.0028),back,group,0,.112,-.0066);black.scale.set(.93,1.08,1);
 mesh(new RoundedBoxGeometry(.027,.105,.023,3,.006),handle,group,0,.006,0);
 mesh(new RoundedBoxGeometry(.005,.074,.024,2,.002),wood,group,-.005,.006,0);
 group.userData.rubber=front;
 return group;
}
function beardTint(mesh,headInfo,profile){
 const g=mesh.geometry,position=g.attributes.position,box=headInfo.box;
 let attr=g.getAttribute("color");
 if(!attr||attr.itemSize!==3){attr=new T.BufferAttribute(new Float32Array(position.count*3),3);g.setAttribute("color",attr)}
 // Facial hair is a procedural material detail, fitted to the actual jaw and chin.
 const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),v=new T.Vector3();
 const active=profile.avatar.sex==="male"&&profile.avatar.beard!=="none";
 const color=new T.Color(HAIR_COLORS[profile.avatar.hairColor]??HAIR_COLORS.brown).lerp(new T.Color("#796354"),.19);
 const smooth=(a,b,x)=>{const u=T.MathUtils.clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
 for(let i=0;i<position.count;i++){
  let alpha=0;
  if(active){
   samplePosition(mesh,i,v);
   const y=(v.y-box.min.y)/size.y,z=(v.z-box.min.z)/size.z,x=Math.abs((v.x-center.x)/(size.x*.5));
   const jaw=smooth(.08,.15,y)*(1-smooth(.34,.43,y))*smooth(.52,.7,z)*(1-smooth(.86,1.04,x));
   const moustache=smooth(.34,.38,y)*(1-smooth(.43,.47,y))*smooth(.73,.88,z)*(1-smooth(.45,.7,x));
   const sides=smooth(.3,.4,x)*(1-smooth(.8,1.01,x))*smooth(.34,.54,z)*smooth(.18,.26,y)*(1-smooth(.48,.57,y));
   const speckle=.77+.23*Math.sin(i*12.9898);
   alpha=Math.max(jaw,moustache*.85,sides*.7)*(profile.avatar.beard==="full"?.92:.48)*speckle;
  }
  attr.setXYZ(i,1+(color.r-1)*alpha,1+(color.g-1)*alpha,1+(color.b-1)*alpha);
 }
 attr.needsUpdate=true;
 eachMaterial(mesh,m=>{if(!m.vertexColors){m.vertexColors=true;m.needsUpdate=true}});
}
function directBone(bone,child,desired){
 if(!bone||!child||!bone.parent)return;
 bone.updateWorldMatrix(true,true);
 const start=bone.getWorldPosition(new T.Vector3()),end=child.getWorldPosition(new T.Vector3());
 const current=end.sub(start).normalize(),want=new T.Vector3(...desired).normalize();
 if(current.lengthSq()<.5)return;
 const delta=new T.Quaternion().setFromUnitVectors(current,want);
 const world=delta.multiply(bone.getWorldQuaternion(new T.Quaternion()));
 const inverse=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
 bone.quaternion.copy(inverse.multiply(world));bone.updateWorldMatrix(false,true);
}
function pose(model,mode,state){
 const {group,bones,rest,paddle}=model;
 group.position.set(0,0,0);group.rotation.set(0,0,0);
 for(const [name,b] of bones)b.quaternion.copy(rest.get(name));
 group.updateMatrixWorld(true);
 const release=mode==="game"?T.MathUtils.clamp(state.release||0,0,1):0;
 directBone(bones.get("upperarm_l"),bones.get("lowerarm_l"),[.34,-.93,.12]);
 directBone(bones.get("lowerarm_l"),bones.get("hand_l"),[.02,-.92,.34]);
 directBone(bones.get("upperarm_r"),bones.get("lowerarm_r"),[-.57-.14*release,-.75+.28*release,.23+.22*release]);
 directBone(bones.get("lowerarm_r"),bones.get("hand_r"),[-.74-.18*release,.53-.16*release,.39+.12*release]);
 // Close the four fingers around the handle with a mild anatomically directed bend.
 const hand=bones.get("hand_r"),middle=bones.get("middle_01_r"),index=bones.get("index_01_r"),pinky=bones.get("pinky_01_r");
 const wrist=hand.getWorldPosition(new T.Vector3());
 if(middle&&index&&pinky){
  const across=pinky.getWorldPosition(new T.Vector3()).sub(index.getWorldPosition(new T.Vector3())).normalize();
  const along=middle.getWorldPosition(new T.Vector3()).sub(wrist).normalize();
  const normal=new T.Vector3().crossVectors(across,along).normalize();
  // Use the thumb side to select the inward direction.
  const thumb=bones.get("thumb_01_r");
  if(thumb&&normal.dot(thumb.getWorldPosition(new T.Vector3()).sub(wrist))<0)normal.negate();
  for(const finger of ["index","middle","ring","pinky"]){
   for(let k=1;k<=2;k++){
    const b=bones.get(finger+"_0"+k+"_r"),next=bones.get(finger+"_0"+(k+1)+"_r");
    if(b&&next){
     const dir=next.getWorldPosition(new T.Vector3()).sub(b.getWorldPosition(new T.Vector3())).normalize().addScaledVector(normal,k===1?.48:.76);
     directBone(b,next,dir.toArray());
    }
   }
  }
 }
 const grip=middle?middle.getWorldPosition(new T.Vector3()).lerp(wrist,.45):wrist;
 paddle.position.copy(grip);
 paddle.rotation.set(.05,.17,-.22-release*.65);
 group.rotation.y=mode==="game"?-.80:(state.rotation??15)*Math.PI/180;
 group.rotation.z=mode==="game"?(state.lean||0)*Math.PI/180*.44:0;
 group.updateMatrixWorld(true);
 return paddle.localToWorld(new T.Vector3(0,.112,0));
}

async function makeModel(profile){
 const female=profile.avatar.sex==="female",hair=HAIR[profile.avatar.hair],top=profile.clothes==="hoodie"?"hoodie":"tshirt";
 const names=["base_body.glb","clothing_"+top+".glb","clothing_jeans.glb","clothing_shoes.glb",...(hair?["hair_"+hair+".glb"]:[])];
 const settled=await Promise.allSettled(names.map(load));
 const failed=settled.find(x=>x.status==="rejected");
 if(failed){for(const x of settled)if(x.status==="fulfilled")dispose(x.value);throw failed.reason}
 const [body,...parts]=settled.map(x=>x.value);
 const group=new T.Group();group.add(body,...parts);
 try{
  const rig=await loadRig();
  group.updateMatrixWorld(true);
  const {bones,primary,rest}=alignRestRig(body,parts,rig,female);
  const head=bones.get("head"),headInfo=getHeadAndEyes(body,head);
  const skin=meshes(body).filter(m=>m.geometry.getAttribute("_cczone"));
  if(!skin.length)throw Error("Modelul nu are zone de îmbrăcăminte");
  const mask=1|2|4|32|64|128|(top==="hoodie"?1024:8);
  for(const m of skin)hideCovered(m,mask);
  const glasses=makeGlasses(headInfo),cap=makeCap(headInfo,profile.avatar.hair);
  group.add(glasses,cap);group.updateMatrixWorld(true);head.attach(glasses);head.attach(cap);
  // Enlarge the entire rigged head (including hair and fitted accessories),
  // not individual disconnected facial meshes. Skin weights blend at the neck.
  head.scale.multiplyScalar(SOCIAL_HEAD_SCALE);group.updateMatrixWorld(true);
  const paddle=makePaddle();group.add(paddle);
  const model={group,bones,rest,paddle,skin,headInfo,glasses,cap,body,top:parts[0],hair:hair?parts[3]:null,cosmeticsKey:"",sick:false};
  applyCosmetics(model,profile,false);
  return model;
 }catch(e){dispose(group);throw e}
}
function applyCosmetics(model,profile,sick){
 const key=JSON.stringify([profile.avatar.hairColor,profile.avatar.skin,profile.avatar.beard,profile.avatar.sex,profile.clothes,profile.glasses,profile.cap,profile.wood,profile.rubber,sick]);
 if(key===model.cosmeticsKey)return;
 const faceKey=JSON.stringify([profile.avatar.hairColor,profile.avatar.beard,profile.avatar.sex]);
 const hairColor=HAIR_COLORS[profile.avatar.hairColor]??HAIR_COLORS.brown;
 // Recolour in rest coordinates before any pose is applied. Skin normal maps and
 // albedo remain intact; all items use the same material state in both views.
 if(model.faceKey!==faceKey){
  const pos=model.group.position.clone(),rot=model.group.rotation.clone();
  model.group.position.set(0,0,0);model.group.rotation.set(0,0,0);model.group.updateMatrixWorld(true);
  for(const m of model.skin)beardTint(m,model.headInfo,profile);
  model.group.position.copy(pos);model.group.rotation.copy(rot);
  model.faceKey=faceKey;
 }
 for(const m of model.skin)eachMaterial(m,mat=>{mat.color?.set(sick?"#a5c28b":SKIN_COLORS[profile.avatar.skin]??SKIN_COLORS.medium);mat.roughness=.64;mat.metalness=0;mat.envMapIntensity=.42;if(mat.normalScale)mat.normalScale.set(.38,.38);if(mat.bumpMap)mat.bumpScale=.35});
 model.body.traverse(o=>{if(o.isMesh&&/brow/i.test(o.name))eachMaterial(o,m=>m.color?.set(hairColor))});
 model.hair?.traverse(o=>{if(o.isMesh)eachMaterial(o,m=>{m.color?.set(hairColor);m.roughness=.54;m.envMapIntensity=.48;if(m.normalScale)m.normalScale.set(.65,.65)})});
 model.top?.traverse(o=>{if(o.isMesh)eachMaterial(o,m=>{m.color?.set(profile.clothes==="jersey"?"#4a976e":profile.clothes==="hoodie"?"#536a91":"#6c8dad");m.roughness=.78;m.envMapIntensity=.40})});
 model.glasses.visible=profile.glasses;model.cap.visible=profile.cap;
 model.paddle.userData.rubber.color.set(profile.wood==="control"?"#268568":profile.wood==="speed"?"#ce4e32":"#b92c37");
 model.paddle.userData.rubber.roughness=profile.rubber==="grip"?.94:profile.rubber==="fast"?.55:.8;
 model.cosmeticsKey=key;
}

export function createAvatarScene(host,mode,onStatus){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:mode==="editor"?"high-performance":"low-power"});
 renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,mode==="game"?1.35:1.7));
 renderer.domElement.style.cssText="display:block;width:100%;height:100%;pointer-events:none;";
 host.appendChild(renderer.domElement);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
 const environment=pmrem.fromScene(room,.05);room.dispose();pmrem.dispose();
 scene.environment=environment.texture;scene.environmentIntensity=.60;
 scene.add(new T.HemisphereLight("#fff5ef","#8e7970",1.05));
 for(const [color,intensity,p] of [["#fff3e7",2.7,[-3,4,5]],["#e2edff",1.15,[3,2,4]],["#fff0cc",2.2,[1,3,-4]]]){
  const l=new T.DirectionalLight(color,intensity);l.position.set(...p);scene.add(l);
 }
 let model=null,disposed=false,raf=0,generation=0,state=null,loadedKey="",requestedKey="",width=1,height=1;
 let baseAnchor=null,projectionDirty=true;
 function resize(){
  const w=Math.max(1,Math.round(host.clientWidth)),h=Math.max(1,Math.round(host.clientHeight));
  if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);projectionDirty=true}
  queue();
 }
 function configureCamera(){
  if(!model||!state)return;
  const aspect=width/height;
  if(mode==="game"){
   const halfH=.70,halfW=halfH*aspect;
   camera.left=-halfW;camera.right=halfW;camera.top=halfH;camera.bottom=-halfH;
   baseAnchor=pose(model,mode,{...state,lean:0,release:0});
   // The game layer occupies (470,66)..(680,340) in the original 680x340 SVG.
   // Project the centre of the paddle exactly to the existing ball (548,238).
   const u=78/210,v=172/274;
   const x=baseAnchor.x-(2*u-1)*halfW,y=baseAnchor.y-(1-2*v)*halfH;
   camera.position.set(x,y,4);camera.lookAt(x,y,0);
  }else{
   const bodyHeight=model.headInfo.box.max.y,centerY=state.fullBody?bodyHeight*.5:bodyHeight-.28;
   const halfH=state.fullBody?bodyHeight*.59:Math.max(.35,.34/aspect);
   camera.left=-halfH*aspect;camera.right=halfH*aspect;camera.top=halfH;camera.bottom=-halfH;
   camera.position.set(0,centerY,4);camera.lookAt(0,centerY,0);
  }
  camera.updateProjectionMatrix();projectionDirty=false;
 }
 function draw(){
  raf=0;if(disposed||!model||!state)return false;
  try{
   if(projectionDirty)configureCamera();
   const anchor=pose(model,mode,state);
   if(mode==="game"&&baseAnchor&&!(state.release>0)){
    model.group.position.x+=baseAnchor.x-anchor.x;model.group.position.y+=baseAnchor.y-anchor.y;
   }
   renderer.render(scene,camera);return true;
  }catch(e){onStatus("error",String(e));return false;}
 }
 function queue(){if(!disposed&&!raf)raf=requestAnimationFrame(draw)}
 function setModel(profile,key){
  const current=++generation;requestedKey=key;onStatus("loading","");
  void makeModel(profile).then(next=>{
   if(disposed||current!==generation){dispose(next.group);return}
   if(model){scene.remove(model.group);dispose(model.group)}
   model=next;scene.add(model.group);loadedKey=key;projectionDirty=true;
   applyCosmetics(model,state.profile,!!state.sick);configureCamera();if(draw())onStatus("ready","");
  }).catch(e=>{if(!disposed&&current===generation){onStatus("error",e instanceof Error?e.message:String(e))}});
 }
 const observer=new ResizeObserver(resize);observer.observe(host);resize();
 const lost=(event)=>{event.preventDefault();onStatus("error","Contextul WebGL nu mai este disponibil.")};
 renderer.domElement.addEventListener("webglcontextlost",lost);
 return {
  update(next){
   if(disposed)return;
   const last=state;state=next;
   if(last?.fullBody!==next.fullBody)projectionDirty=true;
   const p=next.profile,key=[p.avatar.sex,p.avatar.hair,p.clothes==="hoodie"?"hoodie":"tshirt"].join("/");
   if(key!==requestedKey){setModel(p,key);return}
   if(model&&loadedKey===key){applyCosmetics(model,p,!!next.sick);queue()}
  },
  dispose(){
   disposed=true;generation++;if(raf)cancelAnimationFrame(raf);observer.disconnect();
   renderer.domElement.removeEventListener("webglcontextlost",lost);
   if(model){scene.remove(model.group);dispose(model.group)}
   environment.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
  }
 };
}


// CPU-only integration check against the actual downloaded GLB assets. No
// replacement geometry is used; only texture pixel decoding is stubbed by Node.
export async function verifyAvatarModel(profile){
 const model=await makeModel(profile);
 try{
  const {group,bones,headInfo,paddle}=model;
  const height=headInfo.box.max.y,headSize=headInfo.box.getSize(new T.Vector3());
  if(!(height>1.3&&height<2.1&&headSize.x>.09&&headSize.x<.34&&headSize.y>.12&&headSize.y<.36))throw Error("Unexpected anatomical bounds: "+JSON.stringify({height,headSize}));
  const state={profile,rotation:0,lean:0,release:0};
  const start=pose(model,"game",state).clone();
  const follow=pose(model,"game",{...state,release:1}).clone();
  if(![...start.toArray(),...follow.toArray()].every(Number.isFinite)||start.distanceTo(follow)<.012)throw Error("Invalid paddle animation");
  let skins=0,faces=0,gender=0;
  group.traverse(o=>{
   if(!o.isSkinnedMesh)return;
   skins++;
   if(o.skeleton.bones.length!==53)throw Error("Unexpected bone count");
   const index=o.morphTargetDictionary?.gender_female;
   if(index!==undefined){gender++;if(o.morphTargetInfluences[index]!==Number(profile.avatar.sex==="female"))throw Error("Morph mismatch")}
   o.skeleton.update();
   const v=o.getVertexPosition(0,new T.Vector3());
   if(!v.toArray().every(Number.isFinite))throw Error("Invalid skinned position");
   faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
  });
  if(skins<6||gender<3||faces<1000||model.glasses.visible!==profile.glasses||model.cap.visible!==profile.cap||!paddle.parent)throw Error("Incomplete avatar assembly");
  applyCosmetics(model,{...profile,glasses:!profile.glasses,cap:!profile.cap},true);
  if(model.glasses.visible===profile.glasses||model.cap.visible===profile.cap)throw Error("Accessory switch failed");
  return {sex:profile.avatar.sex,hair:profile.avatar.hair,clothes:profile.clothes,bones:bones.size,meshes:skins,faces:Math.round(faces),genderMorphs:gender,height:Number(height.toFixed(3)),paddleTravel:Number(start.distanceTo(follow).toFixed(3))};
 }finally{dispose(model.group)}
}
