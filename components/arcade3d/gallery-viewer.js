import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {assembleModular} from "./modular-library.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";

function validate(buffer){
 const d=new DataView(buffer);
 if(buffer.byteLength<20||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buffer.byteLength||d.getUint32(16,true)!==0x4e4f534a)throw Error("Fișierul nu este un GLB 2.0 valid.");
 const length=d.getUint32(12,true);
 if(length>buffer.byteLength-20)throw Error("GLB incomplet.");
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)));
 if([...(j.buffers??[]),...(j.images??[])].some(x=>x.uri&&!x.uri.startsWith("data:")))throw Error("Alege un GLB cu texturi și resurse încorporate, fără fișiere externe.");
 if((j.extensionsRequired??[]).some(x=>x==="KHR_draco_mesh_compression"||x==="KHR_texture_basisu"))throw Error("Model comprimat Draco/KTX2. Exportă-l ca GLB standard sau Meshopt.");
 if(!j.meshes?.length)throw Error("Modelul nu conține geometrie.");
}
function dispose(root){
 const gs=new Set(),ms=new Set(),ts=new Set(),ss=new Set();
 root?.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.skeleton)ss.add(o.skeleton);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v)}});
 for(const g of gs)g.dispose();for(const m of ms)m.dispose();for(const t of ts)t.dispose();for(const s of ss)s.dispose();
}
export function createGalleryViewer(host,notify){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.03,100),turntable=new T.Group();scene.add(turntable);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"high-performance"});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));renderer.setClearColor(0,0);
 renderer.domElement.style.cssText="display:block;width:100%;height:100%;touch-action:pan-y";host.appendChild(renderer.domElement);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.05);room.dispose();pmrem.dispose();scene.environment=env.texture;scene.environmentIntensity=.85;
 scene.add(new T.HemisphereLight("#fff5ed","#688682",1.3));
 for(const [color,power,pos] of [["#fff3df",2.4,[3,4,5]],["#dceaff",1.4,[-4,2,3]],["#ffedd0",2.2,[1,3,-4]]]){const l=new T.DirectionalLight(color,power);l.position.set(...pos);scene.add(l)}
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 let model=null,mixer=null,clips=[],action=null,disposed=false,token=0,raf=0,last=0,rotation=12,portrait=false,playing=false,abort=null;
 function cameraFit(){const aspect=Math.max(.15,camera.aspect);const half=portrait?.40:1.04;const distance=half/Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.max(1,(portrait?.75:.75)/aspect);const y=portrait?1.66:.96;camera.position.set(0,y+.03,distance);camera.lookAt(0,y,0);camera.updateProjectionMatrix()}
 function resize(){const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);renderer.setSize(w,h,false);camera.aspect=w/h;cameraFit();queue()}
 function draw(now){raf=0;if(disposed)return;const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(playing)mixer?.update(dt);renderer.render(scene,camera);if(playing)queue()}
 function queue(){if(!disposed&&!raf)raf=requestAnimationFrame(draw)}
 const observer=new ResizeObserver(resize);observer.observe(host);resize();
 function clear(){playing=false;action?.stop();mixer?.stopAllAction();if(model){mixer?.uncacheRoot(model);turntable.remove(model);dispose(model)}model=null;mixer=null;clips=[];action=null}
 const lost=e=>{e.preventDefault();notify({status:"error",error:"WebGL indisponibil.",clips:[],bones:0,triangles:0})};renderer.domElement.addEventListener("webglcontextlost",lost);
 return {
 async load(source){
 const n=++token;abort?.abort();abort=new AbortController();clear();notify({status:"loading",error:"",clips:[],bones:0,triangles:0});queue();
 try{
 let gltf;
 if(source&&typeof source==="object"&&"parts" in source){gltf=await assembleModular(loader,source.parts)}
 else{
 const buffer=typeof source==="string"?await fetch(source,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.arrayBuffer()}):await source.arrayBuffer();
 if(buffer.byteLength>50*1024*1024)throw Error("Limita este 50 MB per model.");
 validate(buffer);gltf=await loader.parseAsync(buffer,"");
 }
 if(disposed||n!==token){dispose(gltf.scene);return}
 model=gltf.scene;model.updateMatrixWorld(true);
 let triangles=0;const joints=new Set();
 model.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;o.frustumCulled=false}if(o.isBone)joints.add(o.uuid)});
 const b=new T.Box3().setFromObject(model,true),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 if(!Number.isFinite(size.y)||size.y<.00001){dispose(model);model=null;throw Error("Dimensiuni invalide.")}
 const scale=1.8/size.y;
 model.scale.multiplyScalar(scale);model.position.multiplyScalar(scale);model.position.add(new T.Vector3(-center.x*scale,-b.min.y*scale,-center.z*scale));turntable.add(model);
 mixer=new T.AnimationMixer(model);clips=gltf.animations??[];
 notify({status:"ready",error:"",clips:clips.map((c,i)=>c.name||"Animația "+(i+1)),bones:joints.size,triangles:Math.round(triangles)});
 turntable.rotation.y=T.MathUtils.degToRad(rotation);cameraFit();queue();
 }catch(e){if(!disposed&&n===token){clear();notify({status:"error",error:e instanceof Error?e.message:String(e),clips:[],bones:0,triangles:0});queue()}}
 },
 update(s){rotation=s.rotation;portrait=s.portrait;turntable.rotation.y=T.MathUtils.degToRad(rotation);cameraFit();queue()},
 play(index){if(!mixer)return;action?.stop();action=null;mixer.stopAllAction();model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.pose()});playing=index>=0&&!!clips[index];if(playing){action=mixer.clipAction(clips[index]);action.reset().play()}last=0;queue()},
 dispose(){disposed=true;token++;abort?.abort();if(raf)cancelAnimationFrame(raf);observer.disconnect();renderer.domElement.removeEventListener("webglcontextlost",lost);clear();env.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()}
 }
}
