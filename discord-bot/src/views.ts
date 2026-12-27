import {randomBytes} from 'node:crypto';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as data from './content.ts';
import {ACTIVITY_BUTTON,ACTIVITY_LABEL} from './activity.ts';
type View={title:string;chunks:string[];footer:string;index:number;mode?:string;value?:number;surah?:number;ayah?:number;counter?:number;readerQuery?:string;activity?:boolean;links?:{label:string;url:string}[];select?:{label:string;value:string;description?:string}[];};
export type Session={id:string;userId:string;guildId:string;expires:number;view:View;};
const sessions=new Map<string,Session>();
const icons=({المصحف:'quran',التفسير:'tafsir',التلاوات:'audio',الأذكار:'morning',الأحاديث:'hadith',الصلاة:'prayer',المحفوظات:'bookmark',سورة:'surah',القارئ:'reciter',الإعدادات:'settings',الاشتراك:'subscription',المصادر:'help',القائمة:'help'} as Record<string,string>);
const bounded=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function newSession(userId:string,guildId:string,view:View):Session{
  for(const [id,s] of sessions)if(s.expires<Date.now())sessions.delete(id);
  if(sessions.size>=3000)sessions.delete(sessions.keys().next().value!);
  const session={id:randomBytes(8).toString('hex'),userId,guildId,expires:Date.now()+15*60000,view};sessions.set(session.id,session);return session;
}
export function findSession(id:string,userId:string,guildId:string){const s=sessions.get(id);if(!s||s.expires<Date.now()||s.userId!==userId||s.guildId!==guildId)return null;return s;}
const view=(title:string,text:string,footer:string,extra:Partial<View>={}):View=>({title,chunks:data.chunkText(text),index:0,footer,...extra});
const source='نص القرآن: Tanzil • tanzil.net';
export function mushafView(page:number){
  const p=data.getPage(page);if(!p)throw Error('اختر صفحة من 1 إلى 604.');
  const text=p.verses.map(v=>v.t+' ﴿'+v.a+'﴾').join('\n');
  return view('المصحف • صفحة '+page,text,'ترقيم المصحف: Quranpedia • quranpedia.net',{mode:'page',value:page,surah:p.verses[0].s,ayah:p.verses[0].a});
}
export function ayahView(s:number,a:number,tafsir=false){
  const verse=data.getAyah(s,a);if(!verse)throw Error('الآية غير موجودة.');
  const title=(tafsir?'التفسير':'القرآن')+' • '+data.SURAHS[s-1].name+' '+a;
  const text=tafsir?verse.t+'\n\n'+(data.getTafsir(s,a)??'لا يتوفر التفسير لهذه الآية.'):verse.t;
  return view(title,text,tafsir?'التفسير الميسر • QuranEnc / quranenc.com':source,{mode:tafsir?'tafsir':'ayah',surah:s,ayah:a,links:[{label:'استماع (العفاسي)',url:data.ayahAudio(s,a)}]});
}
export function surahView(s:number){
  const surah=data.SURAHS[s-1];if(!surah)throw Error('السورة غير موجودة.');
  const text=data.ayahs.filter(v=>v.s===s).map(v=>v.t+' ﴿'+v.a+'﴾').join('\n');
  return view('سورة '+surah.name,text,source+' • '+surah.type,{mode:'surah',surah:s,ayah:1});
}
export function hadithView(n:number){
  const h=data.getHadith(n);if(!h)throw Error('اختر حديثًا من 1 إلى '+data.hadiths.length+'.');
  return view('الأحاديث • '+n,h.text+(h.grade?'\n\n'+h.grade:''),'الأربعون النووية • الرقم '+n,{mode:'hadith',value:n});
}
export function adhkarView(n:number,count=0){
  const d=data.adhkar[n];if(!d)throw Error('الذكر غير موجود.');
  return view('الأذكار • '+d.title,d.parts.map(p=>p.text).join('\n')+'\n\n**العدد:** '+count+' / '+d.target+(d.merit?'\n'+d.merit:''),d.group+' • '+d.source,{mode:'adhkar',value:n,counter:count,select:data.adhkar.map((d,i)=>({label:d.title,value:String(i),description:d.group}))});
}
export function readerView(query='',page=0){
  const found=data.searchReaders(query);if(!found.length)throw Error('لا يوجد قارئ مطابق.');
  const max=Math.ceil(found.length/25)-1;page=bounded(page,0,max);
  const subset=found.slice(page*25,page*25+25);
  return view('التلاوات • القرّاء',subset.map(r=>'**'+r.id+'** · '+r.name+' — '+r.rewaya).join('\n'),'MP3Quran • mp3quran.net',{mode:'readers',value:page,readerQuery:query,select:subset.map(r=>({label:r.name.slice(0,100),description:r.rewaya.slice(0,100),value:r.id}))});
}
export function basicView(title:string,text:string,footer='بِيُسر'){return view(title,text,footer);}
export function bookmarkView(marks:string[]){const selected=marks.slice(-25).reverse();return view('المحفوظات',selected.length?selected.map(x=>x.startsWith('page:')?'صفحة '+x.split(':')[1]:'آية '+x.split(':').slice(1).join(':')).join('\n'):'لا توجد محفوظات.','آخر 25 محفوظًا',{mode:'bookmarks',select:selected.map(x=>({label:x.startsWith('page:')?'صفحة '+x.split(':')[1]:'آية '+x.split(':').slice(1).join(':'),value:x}))});}
export function activityView(){return view('التلاوات','اختر القارئ والسورة عبر نشاط بِيُسر داخل ديسكورد.','بِيُسر',{activity:true});}
export function audioView(s:number,id:string){
  const reader=data.getReciter(id);if(!reader)throw Error('القارئ غير موجود.');
  const surah=data.SURAHS[s-1];if(!surah)throw Error('السورة غير موجودة.');
  return view('التلاوات • '+surah.name,reader.name+'\n'+reader.rewaya+'\n\nافتح نشاط التلاوات أو استمع للرابط مباشرةً.','MP3Quran • mp3quran.net',{activity:true,links:[{label:'استمع',url:data.surahAudio(reader,s)}]});
}
export function render(s:Session,color:string,siteUrl?:string){
  const v=s.view;
  const button=(action:string,label:string,disabled=false)=>({type:2,style:2,custom_id:'b:'+s.id+':'+action,label,disabled});
  const controls:any[]=[];
  const paged=v.chunks.length>1;
  if(paged)controls.push({type:1,components:[button('chunkPrev','السابق',v.index===0),button('chunkNext','التالي',v.index===v.chunks.length-1)]});
  const nav=['page','ayah','tafsir','hadith','adhkar','readers'].includes(v.mode??'');
  if(nav){let max=1,min=1,n=v.value??v.ayah??1;
    if(v.mode==='page')max=604;else if(v.mode==='hadith')max=data.hadiths.length;else if(v.mode==='adhkar'){max=data.adhkar.length-1;min=0;}else if(v.mode==='readers'){max=Math.ceil(data.searchReaders(v.readerQuery??'').length/25)-1;min=0;}else max=data.SURAHS[(v.surah??1)-1].verses;
    const row=[button('prev','‹ السابق',n===min),button('next','التالي ›',n===max)];
    if(v.mode==='adhkar')row.push(button('count','+ ذكر',false),button('reset','إعادة'));
    if(['page','ayah','tafsir'].includes(v.mode!))row.push(button('save','حفظ'));
    controls.push({type:1,components:row});
  }else if(v.mode==='surah')controls.push({type:1,components:[button('save','حفظ')]});
  if(v.select?.length)controls.push({type:1,components:[{type:3,custom_id:'b:'+s.id+':select',placeholder:'اختر من القائمة',min_values:1,max_values:1,options:v.select}]});
  if(v.activity)controls.push({type:1,components:[{type:2,style:1,custom_id:ACTIVITY_BUTTON,label:ACTIVITY_LABEL}]});
  if(v.links?.length)controls.push({type:1,components:v.links.map(l=>({type:2,style:5,...l}))});
  const icon=Object.entries(icons).find(([k])=>v.title.includes(k))?.[1];
  const e:any={title:v.title,description:v.chunks[v.index],color:Number.parseInt(color.replace('#',''),16),footer:{text:v.footer+(paged?' · '+(v.index+1)+' / '+v.chunks.length:'')}};
  const files:{attachment:string;name:string}[]=[];
  if(icon){if(siteUrl){try{e.thumbnail={url:new URL('/bot-icons/'+icon+'.png',siteUrl).href};}catch{}}else{const path=fileURLToPath(new URL('../../public/bot-icons/'+icon+'.png',import.meta.url));if(existsSync(path)){const name=icon+'.png';files.push({attachment:path,name});e.thumbnail={url:'attachment://'+name};}}}
  return {embeds:[e],components:controls,allowedMentions:{parse:[]},files};
}
export function updateNavigation(s:Session,action:string,counts:Record<string,number>,choice?:string){
  const v=s.view;const delta=action==='prev'?-1:1;
  if(action==='chunkPrev'||action==='chunkNext')v.index=bounded(v.index+(action==='chunkPrev'?-1:1),0,v.chunks.length-1);
  else if(['prev','next'].includes(action)){
    if(v.mode==='page')s.view=mushafView(bounded(v.value!+delta,1,604));
    if(v.mode==='ayah'||v.mode==='tafsir')s.view=ayahView(v.surah!,bounded(v.ayah!+delta,1,data.SURAHS[v.surah!-1].verses),v.mode==='tafsir');
    if(v.mode==='hadith')s.view=hadithView(bounded(v.value!+delta,1,data.hadiths.length));
    if(v.mode==='readers')s.view=readerView(v.readerQuery,v.value!+delta);
    if(v.mode==='adhkar'){const n=bounded(v.value!+delta,0,data.adhkar.length-1);s.view=adhkarView(n,counts[data.adhkar[n].id]??0);}
  }else if(action==='select'&&v.mode==='adhkar'){
    const n=Number(choice);if(data.adhkar[n])s.view=adhkarView(n,counts[data.adhkar[n].id]??0);
  }
  s.expires=Date.now()+15*60000;
  return s;
}




