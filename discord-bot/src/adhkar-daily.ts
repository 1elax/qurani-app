import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {adhkar} from './content.ts';
import type {createStore} from './store.ts';

export type AdhkarKind='morning'|'evening';
type Store=ReturnType<typeof createStore>;
export const ADHKAR_NAV_PREFIX='biyusr:adhkar:';
export function adhkarPages(kind:AdhkarKind){return adhkar.filter(a=>a.groupIndex===(kind==='morning'?0:1));}
export function adhkarImagePath(kind:AdhkarKind,page=0){
  const items=adhkarPages(kind);if(!Number.isInteger(page)||page<0||page>=items.length)throw Error('Invalid dhikr page');
  return fileURLToPath(new URL('../../public/brand/adhkar-'+kind+(page?'-'+(page+1):'')+'.webp',import.meta.url));
}
export function adhkarAttachment(kind:AdhkarKind,page=0){
  const selected=adhkarPages(kind);
  const item=selected[page];if(!item)throw Error('Invalid dhikr page');
  const title=kind==='morning'?'أذكار الصباح':'أذكار المساء';
  const description=title+'، الذكر '+(page+1)+' من '+selected.length+'، '+item.title+'، '+item.parts.map(p=>p.text).join(' ')+'، '+[item.count,item.source].filter(Boolean).join(' ');
  if(description.length>1024)throw Error('Dhikr alt text exceeds Discord limit');
  return {attachment:readFileSync(adhkarImagePath(kind,page)),name:'biyusr-adhkar-'+kind+'-'+(page+1)+'.webp',description};
}
export function adhkarMessage(kind:AdhkarKind,page=0){
  const max=adhkarPages(kind).length-1;
  const button=(target:number,label:string,disabled:boolean)=>({type:2 as const,style:2 as const,custom_id:ADHKAR_NAV_PREFIX+kind+':'+target,label,disabled});
  return {
    files:[adhkarAttachment(kind,page)],
    components:[{type:1 as const,components:[button(Math.max(0,page-1),'السابق',page===0),button(Math.min(max,page+1),'التالي',page===max)]}],
    allowedMentions:{parse:[] as never[]},
  };
}
type NavContext={customId:string;guildId?:string|null;channelId?:string|null;botId?:string|null;message:any};
export function adhkarNavigationTarget({customId,guildId,channelId,botId,message}:NavContext){
  const match=/^biyusr:adhkar:(morning|evening):([0-9])$/.exec(customId);
  if(!match||!guildId||!channelId||!botId||message?.author?.id!==botId||message.guildId!==guildId||message.channelId!==channelId)return null;
  const kind=match[1] as AdhkarKind,target=Number(match[2]),count=adhkarPages(kind).length;
  if(target<0||target>=count)return null;
  if(message.attachments?.size!==1)return null;
  const currentName=message.attachments.first()?.name;
  const currentMatch=/^biyusr-adhkar-(morning|evening)-([1-9])\.webp$/.exec(currentName??'');
  if(!currentMatch||currentMatch[1]!==kind)return null;
  const current=Number(currentMatch[2])-1;
  if(current<0||current>=count||Math.abs(current-target)!==1)return null;
  const belongs=message.components?.some((row:any)=>row.components?.some((component:any)=>component.customId===customId&&!component.disabled));
  return belongs?{kind,page:target}:null;
}
export async function sendAdhkarImage(store:Store,guildId:string,channelId:string,kind:AdhkarKind,stamp:string,fetchChannel:(id:string)=>Promise<any>){
  if(!channelId||!store.claimDelivery(guildId,kind,stamp))return 'already-claimed';
  let channel:any,payload:ReturnType<typeof adhkarMessage>;
  try{
    payload=adhkarMessage(kind);
    channel=await fetchChannel(channelId);
    if(!channel?.isSendable()||channel.guildId!==guildId)throw Error('Invalid guild channel');
  }catch{
    store.releaseDelivery(guildId,kind,stamp);return 'unavailable';
  }
  try{
    await channel.send({
      ...payload,
      nonce:createHash('sha256').update(guildId+':adhkar:'+kind+':'+stamp).digest('hex').slice(0,24),enforceNonce:true,
    });
    return 'sent';
  }catch(error){
    const status=Number((error as any)?.status);
    if(status>=400&&status<500&&status!==408&&status!==429){
      store.releaseDelivery(guildId,kind,stamp);return 'send-rejected';
    }
    return 'send-uncertain';
  }
}

