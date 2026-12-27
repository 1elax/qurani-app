import { session, isOwner, guilds, store, errorResponse, origin, oauthReady, GuildVerificationError, clearSession } from "@/lib/biyusr-dashboard";
export const runtime="nodejs";
type InstallStatus="installed"|"not_installed"|"unknown";
function membership(db:ReturnType<typeof store>,id:string):InstallStatus{
 const result=(db as ReturnType<typeof store>&{getBotMembership?:(guildId:string)=>InstallStatus}).getBotMembership?.(id);
 return result==="installed"||result==="not_installed"?result:"unknown";
}
// Invite only contains public client ID and the already-authorized guild ID.
// No admin or manage-server permission. Create Instant Invite is needed for the voice activity.
function guildInvite(guildId:string){
 const clientId=process.env.DISCORD_CLIENT_ID;
 if(!clientId||!/^\d{1,20}$/.test(clientId))return null;
 const permissions=1+1024+2048+16384+32768+65536+1048576+2097152;
 return "https://discord.com/oauth2/authorize?"+new URLSearchParams({client_id:clientId,scope:"bot applications.commands",permissions:String(permissions),guild_id:guildId,disable_guild_select:"true"});
}
async function verificationError(err:unknown){
 const status=err instanceof GuildVerificationError?err.status:503;
 if(status===401){await clearSession();return errorResponse(401,"انتهت جلسة Discord. سجّل الدخول مجددًا.");}
 if(status===403)return errorResponse(403,"رفض Discord صلاحية عرض السيرفرات. تأكد من منح صلاحية guilds.");
 if(status===429)return new Response(JSON.stringify({error:"Discord يحدّ الطلبات مؤقتًا. انتظر قليلًا ثم أعد المحاولة."}),{status:429,headers:{"Content-Type":"application/json","Cache-Control":"private, no-store","Retry-After":String(err instanceof GuildVerificationError?err.retryAfter||5:5)}});
 return errorResponse(503,"تعذر التحقق من Discord مؤقتًا. حسابك ما زال مسجل الدخول.");
}
export async function GET(req:Request){
 const s=await session(); if(!s)return Response.json({user:null,guilds:[],oauthReady:oauthReady(),offline:true});
 const owner=isOwner(s); let gs:Awaited<ReturnType<typeof guilds>>;
 try{gs=await guilds(s);}catch(err){return verificationError(err);}
 let db:ReturnType<typeof store>|undefined;
 try{
 db=store(); const guildId=new URL(req.url).searchParams.get("guild");
 const allowed=gs.some(g=>g.id===guildId);const installStatus=allowed?membership(db,guildId!):"unknown";const installed=allowed&&installStatus==="installed";
 const result={user:{id:s.id,name:s.name,avatar:s.avatar},guilds:gs,owner,oauthReady:oauthReady(),offline:false,selectedGuildId:allowed?guildId:null,installStatus,inviteUrl:allowed&&installStatus==="not_installed"?guildInvite(guildId!):null,config:installed?db.getGuildConfig(guildId!):null,subscription:installed?db.getSubscription(guildId!):null,channels:installed?db.listGuildChannels(guildId!):[],state:installed?db.getUserState(s.id):undefined,...(owner?{connection:db.getConnectionPublic(),...(installed?{subscriptions:db.listSubscriptions()}:{})}: {})};
 return Response.json(result,{headers:{"Cache-Control":"private, no-store"}});
 }catch{return errorResponse(503,"تعذر قراءة التخزين المحلي.");}finally{db?.close();}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==origin())return errorResponse(403);
 const s=await session();if(!s)return errorResponse(401,"سجّل الدخول أولاً.");
 let db:ReturnType<typeof store>|undefined;
 try {
 const b=await req.json(), owner=isOwner(s);
 if(b.kind==="config"){
  if(!/^\d{1,20}$/.test(b.guildId)||!(await guilds(s,{fresh:true})).some(g=>g.id===b.guildId))return errorResponse(403,"لا تملك صلاحية إدارة السيرفر.");
  const p=b.patch;if(!p||typeof p!=="object")return errorResponse();
  for(const k of ["dailyEnabled","adhkarEnabled","prayerEnabled","quranDailyEnabled","quranDailyRamadanOnly"])if(k in p&&typeof p[k]!=="boolean")return errorResponse();
  const keys=["prefix","defaultReaderId","prayerCity","prayerCountry","prayerMethod","timezone","enabledCommands","dailyChannelId","adhkarChannelId","prayerChannelId","dailyEnabled","adhkarEnabled","prayerEnabled","dailyTime","morningTime","eveningTime","notificationFlags","color","profileNick","profileBio","profileAvatar","profileBanner","quranDailyEnabled","quranDailyChannelId","quranDailyTime","quranDailyPage","quranDailyRamadanOnly"];if("quranDailyPage" in p&&(!Number.isInteger(p.quranDailyPage)||p.quranDailyPage<1||p.quranDailyPage>604))return errorResponse(400,"رقم الصفحة يجب أن يكون من 1 إلى 604.");const patch=Object.fromEntries(Object.entries(p).filter(([k])=>keys.includes(k)));db=store();const installStatus=membership(db,b.guildId);if(installStatus!=="installed")return errorResponse(installStatus==="unknown"?503:403,installStatus==="unknown"?"تعذر التحقق من وجود بِيُسر في السيرفر. أعد المحاولة لاحقًا.":"أضف بِيُسر إلى السيرفر أولًا.");const channels=db.listGuildChannels(b.guildId);for(const k of ["dailyChannelId","adhkarChannelId","prayerChannelId","quranDailyChannelId"]){if(channels.length&&patch[k]&&!channels.some(c=>c.id===patch[k]))return errorResponse(400,"القناة ليست ضمن القنوات المتاحة لهذا السيرفر.");}const before=db.getGuildConfig(b.guildId);for(const [enabledKey,channelKey] of [["adhkarEnabled","adhkarChannelId"],["quranDailyEnabled","quranDailyChannelId"]] as const){const enabled=patch[enabledKey]??before[enabledKey],channel=patch[channelKey]??before[channelKey];if(enabled===true&&(!before[enabledKey]||!before[channelKey])&&(typeof channel!=="string"||!channel||!channels.some(c=>c.id===channel)))return errorResponse(400,"اختر قناة متاحة قبل تفعيل التذكير وإرسال الرسالة الأولى.");}return Response.json({config:db.setGuildConfig(b.guildId,patch)});
 }
 if(b.kind==="connection"){if(!owner)return errorResponse(403,"هذه الصفحة مخصصة لمالك بِيُسر.");db=store();return Response.json({connection:db.saveConnection({token:typeof b.token==="string"?b.token:undefined,clientId:typeof b.clientId==="string"?b.clientId:undefined,clientSecret:typeof b.clientSecret==="string"?b.clientSecret:undefined})});}
 const contextId=String(b.contextGuildId||"");if(!/^\d{1,20}$/.test(contextId)||!(await guilds(s,{fresh:true})).some(g=>g.id===contextId))return errorResponse(403,"اختر سيرفرًا تملك صلاحية إدارته.");db=store();if(membership(db,contextId)!=="installed")return errorResponse(403,"يجب التحقق من وجود بِيُسر في السيرفر أولًا.");
 if(b.kind==="bookmark"){if(typeof b.bookmark!=="string"||!/^\d{1,3}:\d{1,3}$/.test(b.bookmark))return errorResponse(); const state=db.getUserState(s.id);return Response.json({state:db.setUserState(s.id,{bookmarks:state.bookmarks.filter(v=>v!==b.bookmark)})});}
 if(!owner)return errorResponse(403,"هذه الصفحة مخصصة لمالك بِيُسر.");
 if(b.kind==="grant"){if(!/^\d{1,20}$/.test(b.guildId)||!["premium","supporter"].includes(b.plan)||!Number.isFinite(Date.parse(b.expiresAt))||Date.parse(b.expiresAt)<=Date.now())return errorResponse();db.grantSubscription(b.guildId,{plan:b.plan,expiresAt:new Date(b.expiresAt).toISOString(),grantedBy:s.id});return Response.json({subscriptions:db.listSubscriptions()});}
 if(b.kind==="revoke"){db.revokeSubscription(b.guildId);return Response.json({subscriptions:db.listSubscriptions()});}

 return errorResponse();
 }catch(err){if(err instanceof GuildVerificationError)return verificationError(err);return errorResponse(400,"تعذر الحفظ. تحقق من الحقول وإعدادات الربط.");}finally{db?.close();}
}









