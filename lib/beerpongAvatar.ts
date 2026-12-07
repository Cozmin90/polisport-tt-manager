// Independent, cosmetic-only avatar customisation. No gameplay parameters change.
export type Avatar="male"|"female";
export const skinOptions=[
 {id:"original",label:"Natural",color:"#e5b391",mult:[1,1,1],add:[0,0,0]},
 {id:"fair",label:"Deschis",color:"#f5d4bd",mult:[1.02,1.055,1.09],add:[12,13,14]},
 {id:"warm",label:"Măsliniu",color:"#c8a07b",mult:[.89,.92,.86],add:[0,1,0]},
 {id:"tan",label:"Arămiu",color:"#b77e55",mult:[.81,.75,.66],add:[0,0,0]},
 {id:"brown",label:"Brun",color:"#885937",mult:[.66,.61,.55],add:[0,0,0]},
 {id:"deep",label:"Închis",color:"#623e2d",mult:[.52,.47,.44],add:[0,0,0]},
] as const;
export const hairOptions=[
 {id:"original",label:"Natural",color:"#59402f",mult:[1,1,1],add:[0,0,0]},
 {id:"black",label:"Negru",color:"#252323",mult:[.43,.44,.47],add:[3,3,4]},
 {id:"chestnut",label:"Șaten",color:"#805334",mult:[1.05,.81,.56],add:[17,8,2]},
 {id:"blond",label:"Blond",color:"#c9ad6a",mult:[.70,.66,.53],add:[85,63,30]},
 {id:"copper",label:"Roșcat",color:"#aa5936",mult:[.93,.62,.40],add:[48,15,4]},
 {id:"grey",label:"Cărunt",color:"#a6a4a2",mult:[.90,.90,.93],add:[46,46,46]},
] as const;
export type Skin=typeof skinOptions[number]["id"];
export type Hair=typeof hairOptions[number]["id"];
// Each alternative has six independently aligned, local head-region patches.
export const hairstyleOptions={
 male:[{id:"original",label:"Original",column:0},{id:"short",label:"Volum redus",column:1},{id:"swept",label:"Pieptănat lateral",column:2}],
 female:[{id:"original",label:"Coadă de cal",column:0},{id:"shorttail",label:"Coadă scurtă",column:1},{id:"bun",label:"Coc sport",column:2}],
} as const;
export type Hairstyle=typeof hairstyleOptions[Avatar][number]["id"];
export type AvatarLook={skin:Skin;hair:Hair;hairstyle:Hairstyle};
export type AvatarSettings={selected:Avatar;looks:Record<Avatar,AvatarLook>};
export const defaultLook:AvatarLook={skin:"original",hair:"original",hairstyle:"original"};
export const defaultAvatarSettings:AvatarSettings={selected:"male",looks:{male:{...defaultLook},female:{...defaultLook}}};
export function normalizeAvatarSettings(raw:unknown):AvatarSettings{
 const obj=raw&&typeof raw==="object"?raw as Partial<AvatarSettings>:{};
 function look(sex:Avatar):AvatarLook{
  const v=obj.looks?.[sex];
  return {skin:skinOptions.some(o=>o.id===v?.skin)?v!.skin:"original",hair:hairOptions.some(o=>o.id===v?.hair)?v!.hair:"original",hairstyle:hairstyleOptions[sex].some(o=>o.id===v?.hairstyle)?v!.hairstyle:"original"};
 }
 return {selected:obj.selected==="female"?"female":"male",looks:{male:look("male"),female:look("female")}};
}
export function avatarImage(avatar:Avatar,frame=0){return `/tombola/full-${avatar}-${frame}.webp`}
export const originalFrames:Record<Avatar,string[]>={
 male:Array.from({length:6},(_,i)=>avatarImage("male",i)),
 female:Array.from({length:6},(_,i)=>avatarImage("female",i)),
};
export function lookKey(look:AvatarLook){return look.skin+"/"+look.hair+"/"+look.hairstyle}
export function isOriginal(look:AvatarLook){return look.skin==="original"&&look.hair==="original"&&look.hairstyle==="original"}
const SIZE=512;
const images=new Map<string,Promise<HTMLImageElement>>();
function loadImage(src:string){
 let p=images.get(src);
 if(!p){
  p=new Promise<HTMLImageElement>((resolve,reject)=>{
   const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error("Imaginea avatarului nu s-a încărcat."));image.src=src;
  });
  images.set(src,p);void p.catch(()=>images.delete(src));
 }
 return p;
}
function canvasContext(w=SIZE,h=SIZE){
 const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 if(!ctx)throw new Error("Editorul grafic nu este disponibil în acest browser.");
 return {canvas,ctx};
}
// The atlas is a lossless image: red channel = skin, green channel = hair.
// Each 512px tile was calibrated against one approved full-body pose.
let maskPromise:Promise<Uint8ClampedArray[]>|undefined;
function loadMasks(){
 if(!maskPromise){
  maskPromise=loadImage("/tombola/avatar-mask-atlas-v3.png").then(image=>{
   if(image.naturalWidth!==1536||image.naturalHeight!==2048)throw new Error("Măștile avatarului nu au dimensiunile corecte.");
   const {ctx}=canvasContext(1536,2048);ctx.drawImage(image,0,0);
   return Array.from({length:12},(_,i)=>ctx.getImageData(i%3*SIZE,Math.floor(i/3)*SIZE,SIZE,SIZE).data);
  });
  void maskPromise.catch(()=>{maskPromise=undefined});
 }
 return maskPromise;
}
const sources=new Map<Avatar,Promise<ImageData[]>>();
function loadSources(sex:Avatar){
 let p=sources.get(sex);
 if(!p){
  p=Promise.all(originalFrames[sex].map(async src=>{
   const image=await loadImage(src);const {ctx}=canvasContext();ctx.drawImage(image,0,0,SIZE,SIZE);
   return ctx.getImageData(0,0,SIZE,SIZE);
  }));
  sources.set(sex,p);void p.catch(()=>sources.delete(sex));
 }
 return p;
}
// Local patches are 288x128 and begin at (128,0) in the original 512px sprite.
// Patch mask: R=skin, G=hair, B=replace pixel (even when new alpha is zero).
// Original face, body and all other pixels stay in the approved source image.
const PATCH_W=288,PATCH_H=128,PATCH_X=128;
type HairPatch={pixels:Uint8ClampedArray;mask:Uint8ClampedArray};
let hairPatchesPromise:Promise<HairPatch[]>|undefined;
function loadHairPatches(){
 if(!hairPatchesPromise){
  hairPatchesPromise=Promise.all([loadImage("/tombola/hair-patches-v1.png"),loadImage("/tombola/hair-patch-masks-v1.png")]).then(([image,mask])=>{
   const w=PATCH_W*3,h=PATCH_H*8;
   if(image.naturalWidth!==w||image.naturalHeight!==h||mask.naturalWidth!==w||mask.naturalHeight!==h)throw new Error("Catalogul de coafuri nu s-a încărcat corect.");
   const a=canvasContext(w,h).ctx,b=canvasContext(w,h).ctx;
   a.drawImage(image,0,0);b.drawImage(mask,0,0);
   return Array.from({length:24},(_,i)=>{
    const x=i%3*PATCH_W,y=Math.floor(i/3)*PATCH_H;
    return {pixels:a.getImageData(x,y,PATCH_W,PATCH_H).data,mask:b.getImageData(x,y,PATCH_W,PATCH_H).data};
   });
  });
  void hairPatchesPromise.catch(()=>{hairPatchesPromise=undefined});
 }
 return hairPatchesPromise;
}
function patchOffset(sex:Avatar,style:Hairstyle){
 const index=hairstyleOptions[sex].findIndex(o=>o.id===style);
 return index<=0?-1:((sex==="male"?0:2)+index-1)*6;
}
function applyHairPatch(pixels:Uint8ClampedArray,mask:Uint8ClampedArray,patch:HairPatch){
 for(let y=0;y<PATCH_H;y++)for(let x=0;x<PATCH_W;x++){
  const from=(y*PATCH_W+x)*4;
  if(!patch.mask[from+2])continue;
  const to=(y*SIZE+PATCH_X+x)*4;
  pixels.set(patch.pixels.subarray(from,from+4),to);
  mask[to]=patch.mask[from];mask[to+1]=patch.mask[from+1];
 }
}
export async function renderAvatarFrames(sex:Avatar,look:AvatarLook,cancelled:()=>boolean=()=>false):Promise<string[]|null>{
 if(isOriginal(look))return originalFrames[sex];
 const offset=patchOffset(sex,look.hairstyle);
 const [masks,src,patches]=await Promise.all([loadMasks(),loadSources(sex),offset>=0?loadHairPatches():Promise.resolve(null)]);
 const skin=skinOptions.find(o=>o.id===look.skin)??skinOptions[0];
 const hair=hairOptions.find(o=>o.id===look.hair)??hairOptions[0];
 const out:string[]=[];
 const {canvas,ctx}=canvasContext();
 for(let i=0;i<6;i++){
  if(cancelled())return null;
  const pixels=new Uint8ClampedArray(src[i].data),baseMask=masks[(sex==="male"?0:6)+i];
  const mask=patches?new Uint8ClampedArray(baseMask):baseMask;
  if(patches)applyHairPatch(pixels,mask,patches[offset+i]);
  for(let k=0;k<pixels.length;k+=4){
   if(!pixels[k+3])continue;
   const sw=look.skin==="original"?0:mask[k]/255,hw=look.hair==="original"?0:mask[k+1]/255;
   if(sw===0&&hw===0)continue;
   const lum=.299*pixels[k]+.587*pixels[k+1]+.114*pixels[k+2];
   for(let c=0;c<3;c++){
    const orig=pixels[k+c];
    const toned=orig+(Math.min(255,orig*skin.mult[c]+skin.add[c])-orig)*sw;
    const hairTone=Math.min(255,lum*hair.mult[c]+hair.add[c]);
    pixels[k+c]=toned+(hairTone-toned)*hw;
   }
  }
  ctx.putImageData(new ImageData(pixels,SIZE,SIZE),0,0);
  out.push(canvas.toDataURL("image/webp",.93));
  // Yield between frames so the editor remains responsive on phones.
  await new Promise<void>(resolve=>window.setTimeout(resolve,0));
 }
 return cancelled()?null:out;
}
