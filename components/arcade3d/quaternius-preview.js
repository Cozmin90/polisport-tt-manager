import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";

const BASE="/arcade3d/quaternius-v1/";
const files={male:"Superhero_Male_FullBody.gltf",female:"Superhero_Female_FullBody.gltf"};
const allowed={male:["SimpleParted","Buzzed","none"],female:["Long","Buns","none"]};
const heights={male:1.8100767135620117,female:1.7666438817977905};
function dispose(root){
 const gs=new Set(),ms=new Set(),ts=new Set(),ss=new Set();
 root?.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.skeleton)ss.add(o.skeleton);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v)}});
 for(const g of gs)g.dispose();for(const m of ms)m.dispose();for(const t of ts)t.dispose();for(const s of ss)s.dispose();
}
export function createQuaterniusPortrait(host,sex,notify){
 const loader=new GLTFLoader(),scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.05,12);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"high-performance"});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.localClippingEnabled=true;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));renderer.setClearColor(0,0);
 renderer.domElement.style.cssText="width:100%;height:100%;display:block;touch-action:pan-y";host.appendChild(renderer.domElement);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.05);room.dispose();pmrem.dispose();scene.environment=env.texture;scene.environmentIntensity=.85;
 scene.add(new T.HemisphereLight("#fff5ed","#688682",1.3));
 for(const [color,power,pos] of [["#fff3df",2.4,[3,4,5]],["#dceaff",1.4,[-4,2,3]],["#ffedd0",2.2,[1,3,-4]]]){const l=new T.DirectionalLight(color,power);l.position.set(...pos);scene.add(l)}
 const turntable=new T.Group();scene.add(turntable);
 const height=heights[sex],center=height-.135;
 // Portrait only: clip the ungarmented base at the neck. No fake outfit.
 const cut=new T.Plane(new T.Vector3(0,1,0),-(height-.265));
 let body=null,hair=null,disposed=false,version=0,desired=null,hairName="",raf=0;
 function draw(){raf=0;if(!disposed)renderer.render(scene,camera)}
 function queue(){if(!disposed&&!raf)raf=requestAnimationFrame(draw)}
 function resize(){const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);renderer.setSize(w,h,false);camera.aspect=w/h;const half=.19;const dist=half/Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.max(1,.82/camera.aspect);camera.position.set(0,center+.012,dist);camera.lookAt(0,center,0);camera.updateProjectionMatrix();queue()}
 const observer=new ResizeObserver(resize);observer.observe(host);resize();
 function apply(){if(!desired)return;turntable.rotation.y=T.MathUtils.degToRad(desired.rotation??0);hair?.traverse(o=>{if(o.isMesh){for(const m of Array.isArray(o.material)?o.material:[o.material]){m.color?.set(desired.color);m.roughness=.55;m.metalness=0;}}});queue()}
 async function setHair(name){
 const token=++version;hairName=name;
 if(name==="none"){if(hair){turntable.remove(hair);dispose(hair);hair=null}apply();notify("ready","");return}
 notify("loading","");
 try{const g=await loader.loadAsync(BASE+"Hair_"+name+".gltf");
 if(disposed||token!==version){dispose(g.scene);return}
 // The male and female hair variants are from their respective matching
 // Superhero rest rigs. Keep the actual authored rest geometry, not a proxy.
 const next=g.scene;next.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false});
 if(hair){turntable.remove(hair);dispose(hair)}hair=next;turntable.add(hair);apply();notify("ready","");
 }catch(e){if(!disposed&&token===version){hairName="";notify("error","Coafura nu a putut fi încărcată: "+String(e))}}
 }
 notify("loading","");
 void loader.loadAsync(BASE+files[sex]).then(g=>{
 if(disposed){dispose(g.scene);return}
 body=g.scene;let n=0;body.traverse(o=>{if(o.isSkinnedMesh){n++;o.frustumCulled=false;for(const m of Array.isArray(o.material)?o.material:[o.material]){m.clippingPlanes=[cut];m.clipShadows=true;}}});
 if(n<3){dispose(body);body=null;throw Error("Model incomplet")}
 turntable.add(body);
 if(desired)void setHair(desired.hair);else{queue();notify("ready","")}
 }).catch(e=>{if(!disposed)notify("error","Modelul original nu a putut fi încărcat: "+String(e))});
 const lost=e=>{e.preventDefault();notify("error","Context WebGL indisponibil")};renderer.domElement.addEventListener("webglcontextlost",lost);
 return {update(state){desired={...state,hair:allowed[sex].includes(state.hair)?state.hair:"none"};apply();if(body&&desired.hair!==hairName)void setHair(desired.hair)},dispose(){disposed=true;version++;if(raf)cancelAnimationFrame(raf);observer.disconnect();renderer.domElement.removeEventListener("webglcontextlost",lost);dispose(turntable);env.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()}};
}
