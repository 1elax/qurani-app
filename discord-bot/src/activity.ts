import { ApplicationCommandType, ApplicationFlags, ApplicationIntegrationType, InteractionContextType, InviteTargetType, PermissionFlagsBits } from 'discord.js';

export const ACTIVITY_COMMAND = 'تلاوة';
export const ACTIVITY_BUTTON = 'biyusr:launch-recitation';
export const ACTIVITY_LABEL = 'فتح التلاوات';
export const ACTIVITY_DESCRIPTION = 'افتح نشاط التلاوات في بِيُسر داخل ديسكورد';
export function activityEnabled(app:any):boolean {
  return Boolean(app?.flags?.has(ApplicationFlags.Embedded));
}
export async function registerRecitationCommand(app:any) {
  // Never bulk overwrite app commands. An existing command of the same name
  // belongs to this application, and is retained without rewriting options.
  if(!activityEnabled(app))return 'disabled';
  const list=await app.commands.fetch();
  if(list.some((c:any)=>c.name===ACTIVITY_COMMAND&&c.type===ApplicationCommandType.ChatInput))return 'exists';
  await app.commands.create({
    name:ACTIVITY_COMMAND,
    description:ACTIVITY_DESCRIPTION,
    type:ApplicationCommandType.ChatInput,
    integrationTypes:[ApplicationIntegrationType.GuildInstall],
    contexts:[InteractionContextType.Guild],
  });
  return 'created';
}
export function launchPermission(interaction:any, app:any, commandAllowed:boolean) {
  if(!interaction.inGuild()||!interaction.guildId)return 'الأمر متاح داخل السيرفر فقط.';
  if(!commandAllowed)return 'أمر التلاوات معطّل في هذا السيرفر.';
  if(!interaction.memberPermissions?.has(PermissionFlagsBits.UseEmbeddedActivities))return 'صلاحية استخدام الأنشطة غير متاحة لك في هذا الروم.';
  if(!activityEnabled(app))return 'نشاط بِيُسر لم يُفعّل من لوحة Discord Developer Portal بعد.';
  return null;
}



// Discord invite links open the embedded application in the intended voice room.
// Never return a normal guild invite; keep the link inside that room's chat.
const inviteCache = new Map<string,{url:string;expires:number}>();
export type VoiceActivityResult={url:string;channel:any}|null;
export async function createVoiceActivityInvite(message:any,app:any):Promise<VoiceActivityResult>{
  if(!activityEnabled(app)||!app?.id||!message.guildId||!message.guild)return null;
  const channel=message.member?.voice?.channel;
  if(!channel||channel.guildId!==message.guildId||typeof channel.isVoiceBased!=='function'||!channel.isVoiceBased()||!channel.isSendable())return null;
  const me=message.guild.members?.me;
  if(!me)return null;
  const caller=channel.permissionsFor(message.member);
  const bot=channel.permissionsFor(me);
  if(!caller?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.Connect,PermissionFlagsBits.CreateInstantInvite,PermissionFlagsBits.UseEmbeddedActivities])||!bot?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.Connect,PermissionFlagsBits.CreateInstantInvite,PermissionFlagsBits.SendMessages]))return null;
  const key=message.guildId+':'+channel.id+':'+app.id;
  const now=Date.now();const cached=inviteCache.get(key);
  if(cached&&cached.expires>now+30000)return {url:cached.url,channel};
  for(const [k,v] of inviteCache)if(v.expires<now)inviteCache.delete(k);
  if(inviteCache.size>=1000)inviteCache.delete(inviteCache.keys().next().value!);
  try{
    const invite=await message.guild.invites.create(channel.id,{targetType:InviteTargetType.EmbeddedApplication,targetApplication:app.id,maxAge:900,maxUses:0,unique:true,temporary:false,reason:'Biyusr voice Activity invitation'});
    if(invite.targetType!==InviteTargetType.EmbeddedApplication||invite.targetApplication?.id!==app.id||invite.channelId!==channel.id||(invite.guild?.id&&invite.guild.id!==message.guildId)||!/^https:\/\/discord\.gg\/[A-Za-z0-9_-]+$/.test(invite.url??'')) {
      // A response without its targeted app and channel is not verified. Do not share it.
      await invite.delete?.('Unverified Biyusr Activity target').catch(()=>{});
      return null;
    }
    const expires=Number(invite.expiresTimestamp)||now+900000;
    inviteCache.set(key,{url:invite.url,expires:Math.min(expires,now+900000)});
    return {url:invite.url,channel};
  }catch{return null;}
}


