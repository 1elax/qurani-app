import {readFileSync} from 'node:fs';
import { SURAHS, JUZ_NAMES } from '../../src/content/surahs.ts';
import { CREDITS, DISCLAIMER } from '../../src/content/sources.ts';
import { GROUPS } from './adhkar.ts';
type Ayah = {s:number;a:number;t:string};
type MushafPage = {page:number;verses:(Ayah&{j:number;h:number;m:string})[]};
type Hadith = {number:number;text:string;grade:string};
type Reader = {id:string;name:string;rewaya:string;server:string};
function load<T>(name:string):T{return JSON.parse(readFileSync(new URL('../../src/data/'+name+'.json',import.meta.url),'utf8'));}
const quran=load<{bismillah:string;notice:string;verses:Ayah[]}>('quran');
export const AYAH_NOTICE=quran.notice;
export const ayahs=quran.verses.map(v=>v.s===1&&v.a===1&&!v.t?{...v,t:quran.bismillah}:v);
export const pages=load<MushafPage[]>('mushaf');
export const hadiths=load<Hadith[]>('hadith');
export const readers=load<Reader[]>('reciters');
export const surahPages=load<Record<string,number>>('surah-pages');
const tafsir = new Map(load<string[]>('tafsir').map(x=>[x.slice(0,x.indexOf('\t')),x.slice(x.indexOf('\t')+1)]));
export {SURAHS,JUZ_NAMES,CREDITS,DISCLAIMER,GROUPS};
export const pad = (n:number)=>String(n).padStart(3,'0');
export const normalize=(text:string)=>String(text).normalize('NFKD').replace(/\p{Mark}|ـ/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16)).toLowerCase().trim();
export function lookupSurah(query:string){const q=normalize(query).replace(/^سوره\s+/,''); if(!q)return null; if(/^\d+$/.test(q))return SURAHS[Number(q)-1]??null; return SURAHS.find(s=>normalize(s.name)===q)??SURAHS.find(s=>normalize(s.name).includes(q))??null;}
export function getAyah(s:number,a:number){return ayahs.find(v=>v.s===s&&v.a===a)??null;}
export function getPage(p:number){return pages.find(x=>x.page===p)??null;}
export function getTafsir(s:number,a:number){return tafsir.get(s+':'+a)??null;}
export function getHadith(n:number){return hadiths.find(h=>h.number===n)??null;}
export function getReciter(id:string){return readers.find(r=>r.id===id)??null;}
export const defaultReciter=readers.find(r=>r.name.includes('الحصري')&&r.rewaya.includes('مرتل'))??readers[0];
export function searchReaders(query:string){const q=normalize(query);return readers.filter(r=>normalize(r.id+' '+r.name+' '+r.rewaya).includes(q));}
export function surahAudio(r:Reader,s:number){if(!SURAHS[s-1])throw Error('Invalid surah');return new URL(pad(s)+'.mp3',r.server).href;}
export function ayahAudio(s:number,a:number){return 'https://everyayah.com/data/Alafasy_128kbps/'+pad(s)+pad(a)+'.mp3';}
export function pageForAyah(s:number,a:number){return pages.find(p=>p.verses.some(v=>v.s===s&&v.a===a))?.page??1;}
export const adhkar=GROUPS.flatMap((g,i)=>g.items.map(d=>({...d,group:g.name,groupIndex:i,target:d.count==='سبعًا'?7:d.count==='ثلاثًا'?3:d.count==='عشرًا'?10:d.id==='subhan'?100:1})));
export function dateParts(date=new Date(),timezone='Asia/Riyadh') {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));
  return {date:parts.day+'-'+parts.month+'-'+parts.year,stamp:parts.year+'-'+parts.month+'-'+parts.day,clock:parts.hour+':'+parts.minute};
}
export function dailyVerse(date=new Date(),timezone='Asia/Riyadh'){
  const {stamp}=dateParts(date,timezone); const [year,month,day]=stamp.split('-').map(Number);
  const index=Math.floor((Date.UTC(year,month-1,day)-Date.UTC(year,0,1))/86400000);
  return ayahs[index%ayahs.length];
}
export async function prayerTimes(config:{prayerCity:string;prayerCountry:string;prayerMethod:number;timezone:string},date=new Date()){
  const {date:day}=dateParts(date,config.timezone);
  const params=new URLSearchParams({city:config.prayerCity,country:config.prayerCountry,method:String(config.prayerMethod)});
  const res=await fetch('https://api.aladhan.com/v1/timingsByCity/'+day+'?'+params,{signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error('Prayer API error');
  const body=await res.json();
  const keys=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
  const values=keys.map(key=>body.data?.timings?.[key]);
  if(body.data?.date?.gregorian?.date!==day||body.data?.meta?.timezone!==config.timezone||values.some(x=>typeof x!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x)))throw Error('Mismatch in date, timezone or times');
  return Object.fromEntries(keys.map((k,i)=>[k,values[i]])) as Record<string,string>;
}
export function chunkText(text:string,limit=3900){const chunks:string[]=[];let rest=text;while(rest.length>limit){let end=rest.lastIndexOf('\n',limit);if(end<limit/2)end=rest.lastIndexOf(' ',limit);if(end<1)end=limit;chunks.push(rest.slice(0,end));rest=rest.slice(end).trimStart();}if(rest)chunks.push(rest);return chunks.length?chunks:[''];}

