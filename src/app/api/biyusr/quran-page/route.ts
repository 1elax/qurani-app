import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { session, guilds, store, GuildVerificationError } from "@/lib/biyusr-dashboard";
export const runtime="nodejs";
const cache=new Map<number,Buffer>();
const pending=new Map<number,Promise<Buffer>>();
const quotas=new Map<string,{start:number;count:number}>();
const MAX_CACHE_BYTES=24*1024*1024;
let retainedBytes=0,rendering=0;
function quota(id:string){
 const now=Date.now();
 if(quotas.size>512)for(const [key,v] of quotas)if(now-v.start>=60000)quotas.delete(key);
 if(quotas.size>=1024&&!quotas.has(id))return false;
 const prev=quotas.get(id),entry=!prev||now-prev.start>=60000?{start:now,count:0}:prev;
 if(entry.count>=12)return false;
 entry.count++;quotas.set(id,entry);return true;
}
function render(page:number){
 const hit=cache.get(page);
 if(hit){cache.delete(page);cache.set(page,hit);return Promise.resolve(hit);}
 const existing=pending.get(page);if(existing)return existing;
 if(rendering>=2)return null;
 rendering++;
 const job=new Promise<Buffer>((resolveRender,reject)=>{
  // Fixed local executable/script and validated numeric argument; no shell or secrets passed.
  const childEnv:NodeJS.ProcessEnv={NODE_ENV:"production"};
  for(const key of ["PATH","Path","SystemRoot","WINDIR","TEMP","TMP","USERPROFILE","HOME","FONTCONFIG_PATH","FONTCONFIG_FILE"])if(process.env[key])childEnv[key]=process.env[key];
  execFile(process.execPath,[resolve(process.cwd(),"discord-bot/src/quran-preview-cli.ts"),String(page)],{cwd:process.cwd(),env:childEnv,windowsHide:true,timeout:30000,maxBuffer:12*1024*1024,encoding:"buffer"},(err,stdout)=>{
   if(err||!Buffer.isBuffer(stdout)||stdout.length<12||stdout.toString("ascii",0,4)!=="RIFF"||stdout.toString("ascii",8,12)!=="WEBP"){reject(Error("Artwork unavailable"));return;}
   resolveRender(stdout);
  });
 }).then(image=>{
  while(cache.size>=12||retainedBytes+image.length>MAX_CACHE_BYTES){const oldest=cache.keys().next().value;if(oldest===undefined)break;retainedBytes-=cache.get(oldest)!.length;cache.delete(oldest);}
  if(image.length<=MAX_CACHE_BYTES){cache.set(page,image);retainedBytes+=image.length;}
  return image;
 }).finally(()=>{pending.delete(page);rendering--;});
 pending.set(page,job);return job;
}
const error=(status:number,message:string)=>Response.json({error:message},{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 const url=new URL(req.url),page=Number(url.searchParams.get("page")),id=url.searchParams.get("guild")||"";
 if(!Number.isInteger(page)||page<1||page>604)return error(400,"اختر صفحة من 1 إلى 604.");
 const s=await session();if(!s)return error(401,"سجّل الدخول أولًا.");
 if(!/^\d{1,20}$/.test(id))return error(403,"اختر سيرفرًا متاحًا.");
 try{if(!(await guilds(s)).some(g=>g.id===id))return error(403,"لا تملك صلاحية إدارة السيرفر.");}
 catch(e){return error(e instanceof GuildVerificationError?e.status:503,"تعذر التحقق من صلاحية السيرفر مؤقتًا.");}
 let db:ReturnType<typeof store>|undefined;
 try{db=store();if(db.getBotMembership(id)!=="installed")return error(403,"لم يتم التحقق من وجود بِيُسر في السيرفر.");}
 catch{return error(503,"تعذر التحقق من السيرفر مؤقتًا.");}finally{db?.close();}
 if(!quota(s.id))return error(429,"انتظر قليلًا قبل تحديث المعاينة.");
 try{
  const job=render(page);if(!job)return error(429,"تجري معالجة صور أخرى. حاول بعد قليل.");
  const image=await job;
  return new Response(new Uint8Array(image),{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Disposition":"inline; filename=quran-page-"+page+".webp"}});
 }catch{return error(503,"تعذر إنشاء صورة الصفحة الآن.");}
}


