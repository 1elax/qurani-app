/**
 * Daily Quran page artwork. Render exact local Mushaf page data, not a scanned
 * facsimile or generated verse. Existing approved Biyusr Quran photograph and
 * white wordmark are reused without stretching; Amiri Quran shapes Arabic.
 */
import sharp,{type OverlayOptions} from 'sharp';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import {getPage,SURAHS} from './content.ts';

const asset=(name:string)=>fileURLToPath(new URL('../assets/'+name,import.meta.url));
const fontPath=(name:string)=>fileURLToPath(new URL('../../public/fonts/'+name,import.meta.url));
const output=(name:string)=>fileURLToPath(new URL('../../public/brand/'+name,import.meta.url));
const WIDTH=1440, TEXT_W=1220, MAX_HEIGHT=3500;
const theme={text:'#f6f0e7',accent:'#e4bf8e',small:'#d0b89a',card:'#18130f',border:'#8e6c4f',base:'#130e0b'};
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const number=new Intl.NumberFormat('ar-u-nu-arab',{useGrouping:false});
export function quranPageGroups(page:number){
  const data=getPage(page);if(!data||!data.verses.length)throw Error('Invalid Quran page');
  const groups:{surahId:number;name:string;verses:typeof data.verses}[]=[];
  for(const verse of data.verses){
    const previous=groups.at(-1);
    if(previous?.surahId===verse.s){previous.verses.push(verse);}
    else{const surah=SURAHS[verse.s-1];if(!surah)throw Error('Invalid surah');groups.push({surahId:verse.s,name:surah.name,verses:[verse]});}
  }
  return groups;
}
export function quranPageMarkup(page:number){
  return quranPageGroups(page).map(group=>({
    name:'سورة '+group.name,
    markup:group.verses.map(v=>escape(v.t)+' <span foreground="'+theme.accent+'">﴿'+number.format(v.a)+'﴾</span>').join(' '),
  }));
}
async function textLayer(markup:string,size:number,color:string,font='Amiri',file='Amiri-Regular.ttf',limit=TEXT_W){
  const {data,info}=await sharp({text:{text:'<span foreground="'+color+'">'+markup+'</span>',font:font+' '+size,fontfile:fontPath(file),width:limit,rgba:true,align:'left',wrap:'word',dpi:72,spacing:6}}).png().toBuffer({resolveWithObject:true});
  if(info.width>limit+24||info.height<1||info.width<1)throw Error('Quran text layer outside frame: '+info.width+' / '+limit);
  return {input:data,width:info.width,height:info.height};
}
let sharedPhoto:Promise<{input:Buffer;height:number}>|undefined;
function backgroundPhoto(){
  return sharedPhoto??=sharp(asset('mushaf-mobile-dark.png')).resize({width:WIDTH}).png().toBuffer({resolveWithObject:true}).then(({data,info})=>({input:data,height:info.height}));
}
let sharedLogo:Promise<Buffer>|undefined;
function logoImage(){
  return sharedLogo??=sharp(asset('biyusr-horizontal-white.png')).trim().resize({width:187}).png().toBuffer();
}
export type QuranArtwork={generated:Buffer;width:number;height:number;verseCount:number;renderedTextHeight:number;fontSize:number};
export async function generateDailyQuranArtwork(page:number):Promise<QuranArtwork>{
  const groups=quranPageGroups(page);
  const markup=quranPageMarkup(page);
  const heading=await textLayer('ورد القرآن اليومي',82,theme.text,'Amiri','Amiri-Bold.ttf',1000);
  const tag=await textLayer('صفحة '+number.format(page)+' من '+number.format(604),39,theme.small,'Amiri','Amiri-Regular.ttf',900);
  const footer=await textLayer('ترقيم المصحف: Quranpedia · quranpedia.net',27,theme.small,'Amiri','Amiri-Regular.ttf',1000);
  const headerY=70;
  const cardTop=Math.max(300,headerY+heading.height+tag.height+66);
  const cardX=70;
  const cardW=1300;
  let fontSize=54;
  let layers:{title:Awaited<ReturnType<typeof textLayer>>;body:Awaited<ReturnType<typeof textLayer>>}[];
  let required:number;
  // Render full text first, measure actual Pango height, never use cropping
  // or a fixed-height text box. Lower the font only if pathological pages need
  // to remain under the documented maximum attachment dimensions.
  for(;;){
    layers=await Promise.all(markup.map(async item=>({
      title:await textLayer(escape(item.name),42,theme.accent,'Amiri','Amiri-Bold.ttf'),
      body:await textLayer(item.markup,fontSize,theme.text,'Amiri Quran','AmiriQuran.ttf'),
    })));
    required=layers.reduce((sum,layer)=>sum+layer.title.height+layer.body.height+26,0)+Math.max(0,layers.length-1)*36+72;
    if(cardTop+required+footer.height+140<=MAX_HEIGHT)break;
    fontSize-=3;if(fontSize<42)throw Error('Page cannot fit without sacrificing readable text');
  }
  const renderedTextHeight=required;
  const cardH=Math.max(820,required);
  const height=Math.max(1440,cardTop+cardH+footer.height+120);
  if(height>MAX_HEIGHT)throw Error('Quran image exceeds height limit');
  const overlays:OverlayOptions[]=[];
  const shapes:string[]=[];
  function place(layer:{input:Buffer;width:number;height:number},top:number,right=109){
    const left=WIDTH-right-layer.width;
    if(left<0||top<0||top+layer.height>height)throw Error('Text outside image');
    overlays.push({input:layer.input,left,top});
  }
  overlays.push({input:await logoImage(),left:86,top:76});
  place(heading,headerY,96);place(tag,headerY+heading.height+12,99);
  shapes.push('<rect x="'+cardX+'" y="'+cardTop+'" width="'+cardW+'" height="'+cardH+'" rx="22" fill="'+theme.card+'" fill-opacity="0.94" stroke="'+theme.border+'" stroke-opacity="0.58" stroke-width="2"/>');
  let y=cardTop+36+Math.floor((cardH-required)/2);
  for(let i=0;i<layers.length;i++){
    const layer=layers[i];
    place(layer.title,y);y+=layer.title.height+12;
    place(layer.body,y);y+=layer.body.height+14;
    if(i<layers.length-1){
      shapes.push('<line x1="110" y1="'+(y+15)+'" x2="1330" y2="'+(y+15)+'" stroke="'+theme.border+'" stroke-opacity="0.34"/>');y+=36;
    }
  }
  if(y>cardTop+cardH-20)throw Error('Measured Quran text exceeded card');
  place(footer,height-footer.height-42,104);
  shapes.push('<line x1="70" y1="'+(height-footer.height-66)+'" x2="1370" y2="'+(height-footer.height-66)+'" stroke="'+theme.border+'" stroke-opacity="0.45"/>');
  const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+WIDTH+'" height="'+height+'">'+shapes.join('')+'</svg>');
  const photo=await backgroundPhoto();
  const background=height<=photo.height
    ?await sharp(photo.input).extract({left:0,top:0,width:WIDTH,height}).png().toBuffer()
    :await sharp(photo.input).extend({top:0,bottom:height-photo.height,left:0,right:0,background:theme.base}).png().toBuffer();
  const generated=await sharp(background).composite([{input:svg,top:0,left:0},...overlays]).webp({quality:95,smartSubsample:true}).toBuffer();
  if(generated.length>8*1024*1024)throw Error('Quran picture exceeds upload budget');
  return {generated,width:WIDTH,height,verseCount:groups.reduce((n,g)=>n+g.verses.length,0),renderedTextHeight,fontSize};
}
const cache=new Map<number,Promise<QuranArtwork>>();
export async function cachedDailyQuranArtwork(page:number){
  let item=cache.get(page);if(item){cache.delete(page);cache.set(page,item);return item;}
  item=generateDailyQuranArtwork(page);cache.set(page,item);
  if(cache.size>16)cache.delete(cache.keys().next().value!);
  try{return await item;}catch(error){cache.delete(page);throw error;}
}
if(process.argv.includes('--preview')){
  for(const page of [1,552,585,604]){
    const result=await generateDailyQuranArtwork(page);
    if(page===1)writeFileSync(output('quran-daily-preview.webp'),result.generated);
    else writeFileSync(asset('quran-preview-'+page+'.webp'),result.generated);
    console.log(page,result.width+'x'+result.height,result.verseCount+' verses',result.fontSize+'pt',result.generated.length+' bytes');
  }
}


