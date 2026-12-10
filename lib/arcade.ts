import {supabase} from "./supabaseClient";
import {type AvatarSettings} from "./beerpongAvatar";
import type {ItemColors} from "./beerpongDye";
import {emptyGear,type Gear} from "./beerpongGear";
export {catalog} from "./beerpongGear";
export type Special="freeze"|"sober"|"precision";
export type ArcadeProfile={coins:number;earned:number;inventory:string[];gear:Gear;itemColors?:ItemColors;appearance?:Partial<AvatarSettings>;wood:string;rubber:string;specials:Record<Special,number>;active_special:Special|null;remaining:number;hits:number};
export const defaultProfile:ArcadeProfile={coins:0,earned:0,inventory:[],gear:emptyGear,itemColors:{},wood:"classic",rubber:"standard",specials:{freeze:0,sober:0,precision:0},active_special:null,remaining:0,hits:0};
export const specials:Record<Special,{name:string;icon:string;description:string}>={
 freeze:{name:"Țintă fixă",icon:"❄",description:"Halba rămâne în același loc pentru 5 lovituri."},
 precision:{name:"Precizie",icon:"◎",description:"Reduce cu 80% abaterea de la țintă și prelungește ghidul pentru 5 lovituri."},
 sober:{name:"Focus",icon:"✦",description:"Anulează complet amețeala pentru 5 lovituri."},
};
export type ArcadeTable={token:string;cups:number[];hits:number;elapsed:number;maxPower?:number;guideCount?:number;special?:Special|null;remaining?:number;used?:number;usedTypes?:Special[];shotWood?:string;shotRubber?:string;profile?:ArcadeProfile};
export type ArcadeFlight={frames:[number,number][];score:number;bounces:number;wall_bounces?:number;hits:number;profile?:ArcadeProfile;drop?:Special|null;special?:Special|null;remaining?:number;used?:number;usedTypes?:Special[]};
export async function arcade<T>(action:string,payload:Record<string,unknown>={}):Promise<T>{
 const {data,error}=await supabase.rpc("beerpong_lab_arcade",{action,payload});if(error)throw new Error(error.message);return data as T;
}
