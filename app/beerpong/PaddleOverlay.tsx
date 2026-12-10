import {paddleImage, type Dye} from "../../lib/beerpongDye";
import type {Avatar} from "../../lib/beerpongAvatar";

export default function PaddleOverlay({sex,wood,color,frame,x=0,y=0,size="100%"}:{sex:Avatar;wood?:string;color?:Dye;frame:number;x?:number;y?:number;size?:string|number}){
  if(wood!=="control")return null;
  return <svg aria-hidden="true" x={x} y={y} width={size} height={size} overflow="hidden" viewBox={`${frame%3*512} ${Math.floor(frame/3)*512} 512 512`}>
    <image href={paddleImage(sex,color)} width="1536" height="1024"/>
  </svg>;
}
