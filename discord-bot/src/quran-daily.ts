import type {createStore} from './store.ts';
import {dateParts,getPage,SURAHS} from './content.ts';
import {cachedDailyQuranArtwork} from './quran-art.ts';

type Config=ReturnType<ReturnType<typeof createStore>['getGuildConfig']>;
type Store=ReturnType<typeof createStore>;

// Umm al-Qura is a calculated calendar; local timezone determines the civil
// date. The official local moon sighting may differ by a day.
export function isRamadan(date:Date,timezone:string){
  const month=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{timeZone:timezone,month:'numeric'}).formatToParts(date).find(p=>p.type==='month')?.value;
  return Number(month)===9;
}
export function dailyQuranDue(config:Config,date=new Date()){
  if(!config.quranDailyEnabled||!config.quranDailyChannelId)return null;
  const p=dateParts(date,config.timezone);
  if(p.clock!==config.quranDailyTime)return null;
  if(config.quranDailyRamadanOnly&&!isRamadan(date,config.timezone))return null;
  return p.stamp;
}
export function dailyQuranEmbed(page:number,color:string){
  const p=getPage(page);if(!p)throw Error('Invalid Quran page');
  const description=p.verses.map(v=>v.t+' ﴿'+v.a+'﴾').join('\n');
  if(description.length>4096)throw Error('Quran page exceeds embed limit');
  return {title:'ورد القرآن اليومي • صفحة '+page,description,color:Number.parseInt(color.slice(1),16),footer:{text:'ترقيم المصحف: Quranpedia • quranpedia.net · '+page+' / 604'}};
}
export async function dailyQuranAttachment(page:number){
  const p=getPage(page);if(!p)throw Error('Invalid Quran page');
  const full=p.verses.map(v=>v.t+' ﴿'+v.a+'﴾').join(' ');
  const title='ورد القرآن اليومي، صفحة '+page+' من 604';
  const names=[...new Set(p.verses.map(v=>SURAHS[v.s-1].name))].join('، ');
  const description=title+'، '+full;
  const alt=description.length<=1024?description:title+'، سورة أو سور: '+names+'، '+p.verses.length+' آيات. تحتوي الصورة على نص الصفحة كاملاً مع أرقام الآيات.';
  const art=await cachedDailyQuranArtwork(page);
  return {attachment:art.generated,name:'biyusr-quran-page-'+page+'.webp',description:alt};
}
// Distinguish definite rejections from uncertain outcomes to avoid sending the
// same daily reminder twice after a network failure. Discord enforceNonce
// supports dedupe on a short time window. Pending ambiguous claims are retained.
function definiteRejection(error:unknown){
  const status=Number((error as any)?.status);
  return status>=400&&status<500&&status!==408&&status!==429;
}
export async function sendDailyQuran(store:Store,guildId:string,config:Config,fetchChannel:(id:string)=>Promise<any>,date=new Date(),initial=false){
  // An explicitly saved initial enable sends once now, even outside Ramadan.
  // Subsequent regular reminders still obey the configured Ramadan filter.
  const stamp=initial?(config.quranDailyEnabled&&config.quranDailyChannelId?dateParts(date,config.timezone).stamp:null):dailyQuranDue(config,date);if(!stamp)return 'not-due';
  const claim=store.claimQuranDaily(guildId,stamp,config.quranDailyRevision);if(!claim)return 'already-claimed';
  let channel:any,attachment:Awaited<ReturnType<typeof dailyQuranAttachment>>;
  try{
    channel=await fetchChannel(claim.channelId);
    if(!channel?.isSendable()||channel.guildId!==guildId)throw Error('Invalid guild channel');
    attachment=await dailyQuranAttachment(claim.page);
  }catch{
    store.releaseQuranDaily(guildId,stamp,claim.token);return 'channel-unavailable';
  }
  try{
    await channel.send({files:[attachment],allowedMentions:{parse:[]},nonce:claim.nonce,enforceNonce:true});
  }catch(error){
    if(definiteRejection(error)){store.releaseQuranDaily(guildId,stamp,claim.token);return 'send-rejected';}
    return 'send-uncertain';
  }
  // Never release the claim if the message may have reached Discord. Durable
  // ledger and page advancement commit together after successful confirmation.
  store.completeQuranDaily(guildId,stamp,claim.token);
  return 'sent';
}


