import type {Avatar} from "../../lib/beerpongAvatar";

export default function PaddleOverlay({sex,wood,frame,x=0,y=0,size="100%"}:{sex:Avatar;wood?:string;frame:number;x?:number;y?:number;size?:string|number}){
  if(wood!=="control"&&wood!=="speed")return null;
  return <svg aria-hidden="true" x={x} y={y} width={size} height={size} overflow="hidden" viewBox={`${frame%3*512} ${Math.floor(frame/3)*512} 512 512`}>
    <image href={`/tombola/gear/${sex}-${wood}.webp`} width="1536" height="1024"/>
  </svg>;
}
