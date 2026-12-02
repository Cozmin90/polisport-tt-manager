import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
const BASE="/arcade3d/gallery-v1/";
const loader=new GLTFLoader();
const headFiles={male:{short:"modular-male",long:"modular-male-casual2",curly:"modular-male-punk",bun:"modular-male-casual2",bald:"modular-male"},female:{short:"modular-female",long:"modular-female-adventurer",curly:"modular-female-punk",bun:"modular-female-adventurer",bald:"modular-female"}};
const outfitFiles={male:{shirt:"modular-male-casual2",jersey:"modular-male-casual2",hoodie:"modular-male"},female:{shirt:"modular-female",jersey:"modular-female",hoodie:"modular-female-suit"}};
const hairColor={black:"#28242a",brown:"#58392b",blond:"#b89154",red:"#984a2f",silver:"#9a9ca5"};
const shirtColors={shirt:"#557fa6",jersey:"#217b52",hoodie:"#52628b"};
const skinColors={light:"#efc3a0",medium:"#bb8965",dark:"#79513a"};
const norm=n=>n.toLowerCase().replace(/[^a-z0-9]/g,"");
function choices(p){const sex=p.avatar.sex==="female"?"female":"male";return {head:headFiles[sex][p.avatar.hair]??headFiles[sex].short,outfit:outfitFiles[sex][p.clothes]??outfitFiles[sex].shirt}}
function modelKey(p){const c=choices(p);return c.head+"/"+c.outfit}
function eachMaterial(mesh,cb){for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(m)cb(m)}
function dispose(root){
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 root?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.isSkinnedMesh)skeletons.add(o.skeleton);if(o.material)eachMaterial(o,m=>{materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)})});
 for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();for(const s of skeletons)s?.dispose();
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
 group.userData.rubber=front;group.userData.wood=wood;group.userData.handle=handle;
 return group;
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
 directBone(bones.get("upperarml"),bones.get("lowerarml"),[.34,-.93,.12]);
 directBone(bones.get("lowerarml"),bones.get("wristl"),[.02,-.92,.34]);
 directBone(bones.get("upperarmr"),bones.get("lowerarmr"),[-.57-.14*release,-.75+.28*release,.23+.22*release]);
 directBone(bones.get("lowerarmr"),bones.get("wristr"),[-.74-.18*release,.53-.16*release,.39+.12*release]);
 // Close the four fingers around the handle with a mild anatomically directed bend.
 const hand=bones.get("wristr"),middle=bones.get("middle1r"),index=bones.get("index1r"),pinky=bones.get("pinky1r");
 const wrist=hand.getWorldPosition(new T.Vector3());
 if(middle&&index&&pinky){
  const across=pinky.getWorldPosition(new T.Vector3()).sub(index.getWorldPosition(new T.Vector3())).normalize();
  const along=middle.getWorldPosition(new T.Vector3()).sub(wrist).normalize();
  const normal=new T.Vector3().crossVectors(across,along).normalize();
  // Use the thumb side to select the inward direction.
  const thumb=bones.get("thumb1r");
  if(thumb&&normal.dot(thumb.getWorldPosition(new T.Vector3()).sub(wrist))<0)normal.negate();
  for(const finger of ["index","middle","ring","pinky"]){
   for(let k=1;k<=2;k++){
    const b=bones.get(finger+k+"r"),next=bones.get(finger+(k+1)+"r");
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
 if(mode==="game"&&state.sick){const h=bones.get("head");h?.rotateZ(.09);}
 group.updateMatrixWorld(true);
 return paddle.localToWorld(new T.Vector3(0,.112,0));
}



function parts(gltf){
 const scene=gltf.scene;const armature=scene.getObjectByName("CharacterArmature")??scene;
 const root=armature.getObjectByName("Root");
 const slots=new Map();let skeleton;
 for(const child of armature.children){
 if(child===root)continue;
 let skin=null;child.traverse(o=>{if(o.isSkinnedMesh&&!skin)skin=o});
 if(!skin)continue;
 const match=child.name.match(/_(Head|Body|Legs|Pants|Feet)$/i);
 if(!match)continue;
 slots.set(match[1].toLowerCase().replace("pants","legs"),child);skeleton??=skin.skeleton;
 }
 if(!root||!skeleton||slots.size!==4)throw Error("Modular: missing root or four body parts");
 return {scene,armature,root,slots,skeleton};
}
function clonePart(source,base,group){
 const clone=source.slots.get("head").clone(true);
 const byName=new Map(base.skeleton.bones.map(b=>[norm(b.name),b]));
 const skeleton=new T.Skeleton(source.skeleton.bones.map(b=>{const target=byName.get(norm(b.name));if(!target)throw Error("Incompatible head rig");return target}),source.skeleton.boneInverses.map(m=>m.clone()));
 clone.traverse(o=>{if(o.isMesh){o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();if(o.isSkinnedMesh)o.bind(skeleton,o.bindMatrix);o.frustumCulled=false}});
 base.armature.add(clone);return clone;
}
function headBounds(part){
 const box=new T.Box3(),eyes=new T.Box3(),v=new T.Vector3();
 part.updateWorldMatrix(true,true);
 part.traverse(o=>{
 if(!o.isMesh)return;
 const pos=o.geometry.attributes.position;
 const names=(Array.isArray(o.material)?o.material:[o.material]).map(m=>m.name);
 const isEye=names.some(n=>/^(eye|brown)$/i.test(n));
 for(let i=0;i<pos.count;i++){
 v.fromBufferAttribute(pos,i);if(o.isSkinnedMesh)o.applyBoneTransform(i,v);v.applyMatrix4(o.matrixWorld);
 box.expandByPoint(v);if(isEye)eyes.expandByPoint(v);
 }
 });
 if(box.isEmpty())throw Error("Modular: missing head geometry");
 const size=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3());
 // Eye materials differ across male/female exports. Use fitted bounds if
 // material naming does not isolate a reasonable pair of eyes.
 if(eyes.isEmpty()||eyes.getSize(new T.Vector3()).y>size.y*.4){
 eyes.min.set(c.x-size.x*.29,box.min.y+size.y*.49,box.max.z-.035);
 eyes.max.set(c.x+size.x*.29,box.min.y+size.y*.59,box.max.z-.018);
 }
 return {box,eyes};
}
async function makeModel(profile){
 const c=choices(profile),urls=[c.outfit,...(c.head!==c.outfit?[c.head]:[])];
 const results=await Promise.allSettled(urls.map(f=>loader.loadAsync(BASE+f+".glb")));
 if(results.some(r=>r.status==="rejected")){for(const r of results)if(r.status==="fulfilled")dispose(r.value.scene);throw results.find(r=>r.status==="rejected").reason}
 const [outfitG,headG]=results.map(r=>r.value),group=new T.Group();group.add(outfitG.scene);
 let headPart;
 try{
 const base=parts(outfitG);headPart=base.slots.get("head");
 // Keep the original body's rig and inverse bind matrices. Only the head
 // component is substituted with the corresponding original modular part.
 if(headG){
 const src=parts(headG);
 headPart.visible=false;headPart=clonePart(src,base,group);
 dispose(headG.scene);
 }
 const bones=new Map(base.skeleton.bones.map(b=>[norm(b.name),b]));
 for(const n of ["head","upperarml","lowerarml","wristl","upperarmr","lowerarmr","wristr"])if(!bones.has(n))throw Error("Missing modular joint: "+n);
 const rest=new Map([...bones].map(([n,b])=>[n,b.quaternion.clone()]));
 group.updateMatrixWorld(true);
 const headInfo=headBounds(headPart),head=bones.get("head");
 const glasses=makeGlasses(headInfo),cap=makeCap(headInfo,profile.avatar.hair);
 group.add(glasses,cap);group.updateMatrixWorld(true);head.attach(glasses);head.attach(cap);
 const paddle=makePaddle();group.add(paddle);
 const skin=[],hair=[],top=[],originals=new Map();
 function index(part,slot){
 part.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;
 // Each selected slot gets independent materials, so a white shirt doesn't
 // recolor a shoe using the same original material name.
 o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();
 eachMaterial(o,m=>{if(!m.color)return;originals.set(m,m.color.clone());
 const n=m.name.toLowerCase();
 if(n.startsWith("skin"))skin.push(m);
 else if(slot==="head"&&(/hair|eyebrow/.test(n)||n==="red"||n==="red_dark"))hair.push(m);
 else if(slot==="body"&&!/skin|eye|metal|gold/.test(n))top.push(m);
 });
 });
 }
 index(headPart,"head");for(const [slot,part] of base.slots)if(slot!=="head")index(part,slot);
 const model={group,bones,rest,paddle,headInfo,glasses,cap,skin,hair,top,originals,headPart,bodyPart:base.slots.get("body"),headFile:c.head,outfitFile:c.outfit,clips:outfitG.animations.length,cosmeticsKey:""};
 applyCosmetics(model,profile,false);return model;
 }catch(e){if(headG?.scene)dispose(headG.scene);dispose(group);throw e}
}
function applyCosmetics(m,p,sick){
 const key=JSON.stringify([p.avatar.hairColor,p.avatar.skin,p.clothes,p.glasses,p.cap,p.wood,p.rubber,sick]);
 if(key===m.cosmeticsKey)return;
 const hair=hairColor[p.avatar.hairColor]??hairColor.brown,skin=new T.Color(skinColors[p.avatar.skin]??skinColors.medium);
 if(sick)skin.lerp(new T.Color("#82a565"),.55);
 for(const mat of m.skin){mat.color.copy(skin);if(mat.name.toLowerCase().includes("darker"))mat.color.multiplyScalar(.79)}
 for(const mat of m.hair)mat.color.set(hair);
 for(const mat of m.top)mat.color.set(shirtColors[p.clothes]??shirtColors.shirt);
 m.glasses.visible=p.glasses;m.cap.visible=p.cap;
 m.paddle.userData.wood.color.set(p.wood==="control"?"#c5a36d":p.wood==="speed"?"#aa6a47":"#c69a68");
 m.paddle.userData.handle.color.set(p.wood==="control"?"#25836a":p.wood==="speed"?"#c16b38":"#a17b55");
 m.paddle.userData.rubber.color.set(p.rubber==="grip"?"#2b9c84":p.rubber==="fast"?"#db723a":"#bf3346");
 m.paddle.userData.rubber.roughness=p.rubber==="grip"?.94:p.rubber==="fast"?.55:.8;
 m.cosmeticsKey=key;
}
export function createModularScene(host,mode,onStatus){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:mode==="editor"?"high-performance":"low-power"});
 renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,mode==="game"?1.35:1.7));
 renderer.domElement.style.cssText="display:block;width:100%;height:100%;pointer-events:none;";
 host.appendChild(renderer.domElement);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
 const environment=pmrem.fromScene(room,.05);room.dispose();pmrem.dispose();
 scene.environment=environment.texture;scene.environmentIntensity=.85;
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
   const bodyHeight=model.headInfo.box.max.y,centerY=state.fullBody?bodyHeight*.5:bodyHeight-.15;
   const halfH=state.fullBody?bodyHeight*.60:Math.max(.22,.19/aspect);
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
   const p=next.profile,key=modelKey(p);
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




export async function verifyModularModel(profile){
 const m=await makeModel(profile);
 try{
 const height=m.headInfo.box.max.y,headSize=m.headInfo.box.getSize(new T.Vector3());
 if(m.bones.size!==62||height<1.5||height>2.1||headSize.x<.08||headSize.y<.10||m.clips<20||!m.skin.length||!m.top.length)throw Error("Invalid Modular rig/head/materials: "+JSON.stringify({height,bones:m.bones.size,head:headSize.toArray(),clips:m.clips,skin:m.skin.length,top:m.top.length}));
 const state={profile,rotation:0,lean:0,release:0};
 const start=pose(m,"game",state).clone(),end=pose(m,"game",{...state,release:1}).clone();
 if(![...start.toArray(),...end.toArray()].every(Number.isFinite)||start.distanceTo(end)<.012)throw Error("Modular paddle pose failed");
 applyCosmetics(m,{...profile,glasses:!profile.glasses,cap:!profile.cap},true);
 if(m.glasses.visible===profile.glasses||m.cap.visible===profile.cap)throw Error("Equipment switch failed");
 return {sex:profile.avatar.sex,head:m.headFile,outfit:m.outfitFile,bones:m.bones.size,height:Number(height.toFixed(3)),paddleTravel:Number(start.distanceTo(end).toFixed(3)),clips:m.clips};
 }finally{dispose(m.group)}
}
