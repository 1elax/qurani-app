/**
 * Rebuild the daily adhkar artwork from the owner's brand template, logo,
 * local licensed Arabic fonts, and the website's existing dhikr snapshot.
 * No network, no generated wording, no external service.
 */
import sharp, {type OverlayOptions} from 'sharp';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import {adhkar} from './content.ts';

const asset=(name:string)=>fileURLToPath(new URL('../assets/'+name,import.meta.url));
const output=(name:string)=>fileURLToPath(new URL('../../public/brand/'+name,import.meta.url));
const fontPath=(name:string)=>fileURLToPath(new URL('../../public/fonts/'+name,import.meta.url));
const width=1080;
const bodyWidth=902;
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function textImage(text:string,fontsize:number,color:string,font='Amiri',fontfile='Amiri-Regular.ttf',limit=bodyWidth){
  const {data,info}=await sharp({text:{text:'<span foreground="'+color+'">'+escape(text)+'</span>',font:font+' '+fontsize,fontfile:fontPath(fontfile),width:limit,rgba:true,align:'left',wrap:'word-char',dpi:72,spacing:6}}).png().toBuffer({resolveWithObject:true});
  if(!info.width||!info.height)throw Error('Empty Arabic text layer');
  return {input:data,width:info.width,height:info.height};
}
export async function generateAdhkarArtwork(kind:'morning'|'evening',page=0){
  const morning=kind==='morning';
  const all=adhkar.filter(a=>a.groupIndex===(morning?0:1));
  if(!Number.isInteger(page)||page<0||page>=all.length)throw Error('Invalid adhkar page');
  const items=[all[page]];
  // Both scheduled designs use the owner's selected dark amber-bead template.
  const theme={text:'#f6f0e7',accent:'#e4bf8e',small:'#d0b89a',card:'#18130fe8',border:'#8e6c4f',base:'#110c09'};
  const overlays:OverlayOptions[]=[];
  const shapes:string[]=[];
  function placeText(layer:{input:Buffer;width:number;height:number},top:number,right=86) {
    overlays.push({input:layer.input,left:width-right-layer.width,top});
  }
  const logo=await sharp(asset('biyusr-horizontal-white.png')).trim().resize({width:148}).png().toBuffer({resolveWithObject:true});
  overlays.push({input:logo.data,left:66,top:59});
  const heading=await textImage(morning?'أذكار الصباح':'أذكار المساء',70,theme.text,'Amiri','Amiri-Bold.ttf',710);
  placeText(heading,64,78);
  const number=new Intl.NumberFormat('ar',{useGrouping:false});
  const tag=await textImage('الذكر '+number.format(page+1)+' من '+number.format(all.length),30,theme.small,'Amiri','Amiri-Regular.ttf',700);
  placeText(tag,64+heading.height+12,80);
  let top=Math.max(234,64+heading.height+tag.height+50);
  const cardX=54,cardW=972;
  for(const item of items) {
    const label=await textImage(item.title,40,theme.accent,'Amiri','Amiri-Bold.ttf');
    const body=await textImage(item.parts.map(p=>p.text).join('\n'),44,theme.text,'Amiri','Amiri-Regular.ttf');
    const source=await textImage([item.count,item.source].filter(Boolean).join(' · '),27,theme.small,'Amiri','Amiri-Regular.ttf');
    const measured=35+label.height+16+body.height+18+source.height+32;
    const cardH=Math.max(620,measured),extra=cardH-measured;
    shapes.push('<rect x="'+cardX+'" y="'+top+'" width="'+cardW+'" height="'+cardH+'" rx="18" fill="'+theme.card.slice(0,7)+'" fill-opacity="'+'0.92'+'" stroke="'+theme.border+'" stroke-opacity="0.52" stroke-width="1.5"/>');
    let y=top+30;placeText(label,y);y+=label.height+16+Math.floor(extra/2);placeText(body,y);y+=body.height+18+Math.ceil(extra/2);placeText(source,y);
    top+=cardH+22;
  }
  const footer=await textImage('بِيُسر  •  الأذكار',25,theme.small,'Amiri','Amiri-Regular.ttf',700);
  const height=Math.max(1080,top+footer.height+64);
  placeText(footer,height-footer.height-40,80);
  shapes.push('<line x1="54" y1="'+(height-footer.height-60)+'" x2="1026" y2="'+(height-footer.height-60)+'" stroke="'+theme.border+'" stroke-opacity="0.45"/>');
  const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'">'+shapes.join('')+'</svg>');
  // Keep the owner's photograph at original proportions; extend only the dark
  // bottom field (sampled from the existing template), never stretch the beads.
  const meta=await sharp(asset('adhkar-post.png')).metadata();
  const scaled=Math.round(width*(meta.height??1350)/(meta.width??1080));
  const photo=await sharp(asset('adhkar-post.png')).resize({width}).png().toBuffer();
  const background=height<=scaled
    ?await sharp(photo).extract({left:0,top:0,width,height}).png().toBuffer()
    :await sharp(photo).extend({top:0,bottom:height-scaled,left:0,right:0,background:theme.base}).png().toBuffer();
  const generated=await sharp(background).composite([{input:svg,top:0,left:0},...overlays]).webp({quality:94,smartSubsample:true}).toBuffer();
  return {generated,width,height,itemCount:items.length,pageCount:all.length,page};
}
if(process.argv.includes('--write')){
  for(const kind of ['morning','evening'] as const){
    const total=adhkar.filter(a=>a.groupIndex===(kind==='morning'?0:1)).length;
    for(let page=0;page<total;page++){
      const result=await generateAdhkarArtwork(kind,page);
      const name='adhkar-'+kind+(page?'-'+(page+1):'')+'.webp';
      writeFileSync(output(name),result.generated);
      console.log(kind,page+1+'/'+total,result.width+'x'+result.height,result.itemCount+' item',result.generated.length+' bytes');
    }
  }
}





