import { Client, GatewayIntentBits, Events, PermissionFlagsBits, Routes, Status } from 'discord.js';
import { createStore } from './store.ts';
import {sendDailyQuran} from './quran-daily.ts';
import {sendAdhkarImage, ADHKAR_NAV_PREFIX, adhkarNavigationTarget, adhkarMessage} from './adhkar-daily.ts';
import { ACTIVITY_BUTTON, ACTIVITY_COMMAND, createVoiceActivityInvite, launchPermission, registerRecitationCommand } from './activity.ts';
import * as d from './content.ts';
import * as v from './views.ts';
import {enqueue,queueInfo,voiceControl,closeVoice} from './voice.ts';

const aliases:Record<string,string>={
  'مساعدة':'help','اوامر':'help','الأوامر':'help','مصحف':'mushaf','صفحة':'mushaf','قرآن':'mushaf','جزء':'juz','سورة':'surah','آية':'ayah','اية':'ayah','تفسير':'tafsir','قراء':'readers','القراء':'readers','قارئ':'reader','تلاوة':'listen','تشغيل':'play','قائمة':'queue','ايقاف':'pause','إيقاف':'pause','استئناف':'resume','تخطي':'skip','انهاء':'stop','نوم':'sleep','اذكار':'adhkar','أذكار':'adhkar','صلاة':'prayer','مواقيت':'prayer','اليوم':'daily','حديث':'hadith','حفظ':'bookmark','المحفوظات':'bookmarks','تابع':'continue','اعدادات':'settings','إعدادات':'settings','اشتراك':'subscription','مصادر':'sources',
};
const commandNames=['help','mushaf','juz','surah','ayah','tafsir','readers','reader','listen','play','queue','pause','resume','skip','stop','sleep','adhkar','prayer','daily','hadith','bookmark','bookmarks','continue','settings','subscription','sources'];
const siteUrl=process.env.BIYUSR_SITE_URL;
const store=createStore();
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent,GatewayIntentBits.GuildVoiceStates]});
const numeric=(x:string|undefined)=>Number(d.normalize(x??''));
const noMentions={parse:[] as never[],repliedUser:false};
const cooldown=new Map<string,number>();
const manage=(m:any)=>m.member?.permissions?.has(PermissionFlagsBits.ManageGuild);
function errorText(e:unknown){const message=e instanceof Error?e.message:'';return /[\u0600-\u06FF]/.test(message)?message:'تعذّر تنفيذ الطلب. جرّب مرة ثانية.';}
function commandAllowed(g:any,name:string){return name==='help'||name==='settings'||name==='subscription'||g.enabledCommands===null||g.enabledCommands.includes(name);}
function parseAyah(args:string[]){const a=numeric(args.at(-1));const s=d.lookupSurah(args.slice(0,-1).join(' '));if(!s||!Number.isInteger(a)||a<1||a>s.verses)throw Error('اكتب اسم السورة ورقم الآية.');return [s.id,a] as const;}
function parseSurah(args:string[]){const s=d.lookupSurah(args.join(' '));if(!s)throw Error('اكتب اسم السورة أو رقمها.');return s.id;}
function setProgress(userId:string,view:any){
  if(view.mode==='page')store.setUserState(userId,{page:view.value,surah:view.surah,ayah:view.ayah});
  if(['surah','ayah','tafsir'].includes(view.mode))store.setUserState(userId,{surah:view.surah,ayah:view.ayah,page:d.pageForAyah(view.surah,view.ayah)});
}
async function respond(m:any,view:any){const c=store.getGuildConfig(m.guildId);setProgress(m.author.id,view);const s=v.newSession(m.author.id,m.guildId,view);await m.reply({...v.render(s,c.color,siteUrl),allowedMentions:noMentions});await m.react('✅').catch(()=>{});}
async function fail(m:any,e:unknown){await m.reply({content:'❌ '+errorText(e),allowedMentions:noMentions}).catch(()=>{});await m.react('❌').catch(()=>{});}
const prayersLabels={Fajr:'الفجر',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
function help(prefix:string){return v.basicView('بِيُسر • القائمة',[
'**القرآن**\n`'+prefix+'مصحف 1` · `'+prefix+'جزء 1` · `'+prefix+'سورة البقرة`\n`'+prefix+'آية البقرة 5` · `'+prefix+'تفسير البقرة 5`',
'**التلاوات**\n`'+prefix+'قراء` · `'+prefix+'قارئ 123-1` · `'+prefix+'تلاوة الفاتحة`\n`'+prefix+'تشغيل الفاتحة` · `'+prefix+'قائمة` · `'+prefix+'إيقاف` · `'+prefix+'استئناف` · `'+prefix+'تخطي` · `'+prefix+'انهاء` · `'+prefix+'نوم 30`',
'**الأذكار والصلاة**\n`'+prefix+'أذكار` · `'+prefix+'صلاة` · `'+prefix+'اليوم` · `'+prefix+'حديث 1`',
'**المحفوظات**\n`'+prefix+'حفظ` · `'+prefix+'المحفوظات` · `'+prefix+'تابع`',
'**السيرفر**\n`'+prefix+'اعدادات` · `'+prefix+'اشتراك` · `'+prefix+'مصادر`',
].join('\n\n'));}
async function settings(m:any,args:string[],g:any){
  if(!args.length)return v.basicView('إعدادات بِيُسر',
    'البادئة: `'+g.prefix+'`\nمدينة الصلاة: '+g.prayerCity+' · '+g.prayerCountry+'\nالمنطقة الزمنية: '+g.timezone+
    '\nآية اليوم: '+(g.dailyEnabled?'مفعّلة':'معطّلة')+' · '+g.dailyTime+
    '\nورد القرآن اليومي: '+(g.quranDailyEnabled?'مفعّل':'معطّل')+' · '+g.quranDailyTime+' · الصفحة التالية '+g.quranDailyPage+' · '+(g.quranDailyRamadanOnly?'رمضان فقط (أم القرى)':'طوال السنة')+
    '\nالأذكار: '+(g.adhkarEnabled?'مفعّلة':'معطّلة')+' · '+g.morningTime+' / '+g.eveningTime+
    '\nالصلاة: '+(g.prayerEnabled?'مفعّلة':'معطّلة')+
    '\n\n**للمشرفين:**\n`'+g.prefix+'اعدادات prefix !`\n`'+g.prefix+'اعدادات daily on #روم 07:00`\n`'+g.prefix+'اعدادات adhkar on #روم 06:00 17:00`\n`'+g.prefix+'اعدادات prayer on #روم`\n`'+g.prefix+'اعدادات profile nick الاسم`\n`'+g.prefix+'اعدادات profile bio الوصف`\n`'+g.prefix+'اعدادات profile avatar` / `banner` (أرفق صورة)\n`'+g.prefix+'اعدادات quran_daily on #روم 07:00 1 ramadan`\n`'+g.prefix+'اعدادات quran_daily on #روم 07:00 1 all`\n`'+g.prefix+'اعدادات quran_daily off`\n`'+g.prefix+'اعدادات daily off`');
  if(!manage(m))throw Error('يتطلب صلاحية إدارة السيرفر.');
  const [kind,action,...rest]=args;
  const patch:Record<string,unknown>={};
  if(kind==='prefix')patch.prefix=action;
  else if(kind==='reader'){if(!d.getReciter(action))throw Error('معرّف القارئ غير موجود.');patch.defaultReaderId=action;}
  else if(kind==='quran_daily'||kind==='ورد'){
    if(action!=='on'&&action!=='off')throw Error('اختر on أو off.');
    patch.quranDailyEnabled=action==='on';
    if(action==='on'){
      const ch=m.mentions.channels.first();if(!ch||ch.guildId!==m.guildId||!ch.isTextBased()||!ch.isSendable())throw Error('حدد رومًا نصيًا من هذا السيرفر.');
      patch.quranDailyChannelId=ch.id;
      if(rest[1]){if(!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(rest[1]))throw Error('الوقت يجب أن يكون مثل 07:00.');patch.quranDailyTime=rest[1];}
      if(rest[2]){const page=numeric(rest[2]);if(!Number.isInteger(page)||page<1||page>604)throw Error('اختر صفحة من 1 إلى 604.');patch.quranDailyPage=page;}
      if(rest[3]){if(!['ramadan','all'].includes(rest[3]))throw Error('اختر ramadan لرمضان فقط أو all طوال السنة.');patch.quranDailyRamadanOnly=rest[3]==='ramadan';}
    }
  }
  else if(['daily','adhkar','prayer'].includes(kind)){
    if(action!=='on'&&action!=='off')throw Error('اختر on أو off.');
    patch[kind+'Enabled']=action==='on';
    if(action==='on'){
      const ch=m.mentions.channels.first();if(!ch||ch.guildId!==m.guildId||!ch.isTextBased())throw Error('حدد رومًا نصيًا من هذا السيرفر.');
      patch[kind+'ChannelId']=ch.id;
      if(kind==='daily'&&rest[1])patch.dailyTime=rest[1];
      if(kind==='adhkar'){if(rest[1])patch.morningTime=rest[1];if(rest[2])patch.eveningTime=rest[2];}
    }
  }else if(kind==='profile'){
    if(action==='nick'||action==='bio')patch[action==='nick'?'profileNick':'profileBio']=rest.join(' ');
    else if(action==='avatar'||action==='banner'){
      if(rest[0]==='clear')patch[action==='avatar'?'profileAvatar':'profileBanner']='';
      else{
        const a=m.attachments.first();
        if(!a||a.size>256*1024||!/^image\/(png|jpeg|webp)$/.test(a.contentType??''))throw Error('أرفق PNG أو JPEG أو WebP بحجم 256KB أو أقل.');
        const url=new URL(a.url);if(url.protocol!=='https:'||!['cdn.discordapp.com','media.discordapp.net'].includes(url.hostname))throw Error('رابط المرفق غير صالح.');
        const response=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
        if(!response.ok)throw Error('تعذّر قراءة المرفق.');
        const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>256*1024)throw Error('الصورة كبيرة.');
        patch[action==='avatar'?'profileAvatar':'profileBanner']='data:'+a.contentType+';base64,'+bytes.toString('base64');
      }
    } else throw Error('اختر nick أو bio أو avatar أو banner.');
  } else throw Error('إعداد غير معروف.');
  store.setGuildConfig(m.guildId,patch);
  return v.basicView('الإعدادات','تم الحفظ بنجاح.');
}
client.on(Events.MessageCreate,async m=>{
  if(m.author.bot||!m.guildId||!m.guild)return;
  const c=store.getGuildConfig(m.guildId);
  if(!m.content.startsWith(c.prefix))return;
  const parts=m.content.slice(c.prefix.length).trim().split(/\s+/);
  const name=aliases[parts[0]]??parts[0].toLowerCase(); if(!commandNames.includes(name))return;
  const key=m.guildId+':'+m.author.id;const now=Date.now();if((cooldown.get(key)??0)>now)return;
  cooldown.set(key,now+1800);if(cooldown.size>15000){for(const [id,t] of cooldown)if(t<now)cooldown.delete(id);}
  if(!commandAllowed(c,name))return fail(m,Error('الأمر معطّل في هذا السيرفر.'));
  const args=parts.slice(1);const state=store.getUserState(m.author.id);
  try{
    let view:any;
    if(name==='help')view=help(c.prefix);
    else if(name==='mushaf')view=v.mushafView(args.length?numeric(args[0]):state.page);
    else if(name==='juz'){const j=numeric(args[0]);if(j<1||j>30||!Number.isInteger(j))throw Error('اختر جزءًا من 1 إلى 30.');view=v.mushafView(d.pages.find(p=>p.verses.some(x=>x.j===j))!.page);}
    else if(name==='surah')view=v.surahView(parseSurah(args));
    else if(name==='ayah'||name==='tafsir'){const [s,a]=parseAyah(args);view=v.ayahView(s,a,name==='tafsir');}
    else if(name==='readers')view=v.readerView(args.join(' '));
    else if(name==='reader'){const r=d.getReciter(args[0]);if(!r)throw Error('معرّف القارئ غير موجود.');store.setUserState(m.author.id,{readerId:r.id});view=v.basicView('القارئ',r.name+' · '+r.rewaya+'\nتم اختياره.');}
    else if(name==='listen'&&!args.length)view=v.activityView();
    else if(name==='listen'||name==='play'){
      const id=d.getReciter(args.at(-1)??'');const r=id??d.getReciter(state.readerId)??d.getReciter(c.defaultReaderId)??d.defaultReciter;
      const s=parseSurah(id?args.slice(0,-1):args);
      if(name==='listen')view=v.audioView(s,r.id);
      else{await enqueue(m,{title:'سورة '+d.SURAHS[s-1].name,url:d.surahAudio(r,s),reader:r.name});view=v.basicView('التلاوات','أُضيفت '+d.SURAHS[s-1].name+' • '+r.name+' إلى المشغّل.','MP3Quran');}
    }
    else if(name==='queue'){const q=queueInfo(m.guildId);view=v.basicView('قائمة التلاوة',q?'الآن: '+q.current?.title+'\n'+q.tracks.map((x,i)=>(i+1)+'. '+x).join('\n'):'لا توجد تلاوة.');}
    else if(['pause','resume','skip','stop','sleep'].includes(name)){voiceControl(m.guildId,m.member?.voice.channelId??undefined,name,numeric(args[0]));view=v.basicView('التلاوات',name==='sleep'?'تتوقف التلاوة بعد '+numeric(args[0])+' دقيقة.':'تم.');}
    else if(name==='adhkar'){const query=d.normalize(args.join(' '));const index=query?d.adhkar.findIndex(x=>d.normalize(x.group+' '+x.title).includes(query)):0;if(index<0)throw Error('لم يُعرف الذكر.');view=v.adhkarView(index,state.adhkarCounts[d.adhkar[index].id]??0);}
    else if(name==='prayer'){const times=await d.prayerTimes(c);view=v.basicView('الصلاة • '+c.prayerCity,Object.entries(times).map(([k,t])=>prayersLabels[k as keyof typeof prayersLabels]+' · '+t).join('\n'),'AlAdhan • aladhan.com • '+c.timezone);}
    else if(name==='daily'){const a=d.dailyVerse(new Date(),c.timezone);view=v.ayahView(a.s,a.a);}
    else if(name==='hadith')view=v.hadithView(args.length?numeric(args[0]):1);
    else if(name==='bookmark'){
      const bookmark='page:'+state.page;const marks=new Set(state.bookmarks);if(args[0]==='remove')marks.delete(bookmark);else marks.add(bookmark);
      store.setUserState(m.author.id,{bookmarks:[...marks].slice(-100)});view=v.basicView('المحفوظات',args[0]==='remove'?'أُزيلت الصفحة من المحفوظات.':'تم حفظ الصفحة '+state.page+'.');
    }else if(name==='bookmarks'){
      view=v.bookmarkView(state.bookmarks);
    }else if(name==='continue')view=v.mushafView(state.page);
    else if(name==='settings')view=await settings(m,args,c);
    else if(name==='subscription'){const sub=store.getSubscription(m.guildId);view=v.basicView('الاشتراك',sub?.active?'فعّال • '+sub.plan+'\nينتهي: '+sub.expiresAt.slice(0,10):'لا يوجد اشتراك فعّال.');}
    else if(name==='sources')view=v.basicView('المصادر',d.CREDITS.map(x=>'**'+x.name+'** · '+x.what+'\n'+x.url).join('\n\n')+'\n\n'+d.DISCLAIMER);
    if(name==='listen'&&view){
      const invitation=await createVoiceActivityInvite(m,client.application);
      if(invitation){
        const activityLink={label:'انضم للتلاوات',url:invitation.url};
        if(invitation.channel.id===m.channelId){view.links=[activityLink,...(view.links??[])];view.activity=false;view.chunks[0]='نشاط التلاوات جاهز. الرابط صالح 15 دقيقة.';}
        else{try{await invitation.channel.send({content:'بِيُسر · التلاوات',components:[{type:1,components:[{type:2,style:5,...activityLink}]}],allowedMentions:{parse:[]}});view.chunks[0]='أرسلت رابط التلاوات في رومك الصوتي.';view.activity=false;}catch{view.chunks[0]+='\\nتعذّر إرسال الدعوة إلى الروم الصوتي؛ افتح النشاط من الزر.';}}
      }else{view.chunks[0]+='\\nادخل رومًا صوتيًا لاستخدام رابط مشترك، أو افتح النشاط من الزر.';}
    }
    if(view)await respond(m,view);
  }catch(e){await fail(m,e);}
});
client.on(Events.InteractionCreate,async i=>{
  if(i.isButton()&&i.customId.startsWith(ADHKAR_NAV_PREFIX)){
    const target=adhkarNavigationTarget({customId:i.customId,guildId:i.guildId,channelId:i.channelId,botId:client.user?.id,message:i.message});
    if(!target){await i.reply({content:'هذه البطاقة غير متاحة.',ephemeral:true}).catch(()=>{});return;}
    try{await i.update({...adhkarMessage(target.kind,target.page),attachments:[]});}
    catch{if(!i.replied&&!i.deferred)await i.reply({content:'تعذّر عرض الذكر. حاول مرة أخرى.',ephemeral:true}).catch(()=>{});}
    return;
  }
  if((i.isChatInputCommand()&&i.commandName===ACTIVITY_COMMAND)||(i.isButton()&&i.customId===ACTIVITY_BUTTON)){
    const allowed=i.guildId?commandAllowed(store.getGuildConfig(i.guildId),'listen'):false;
    const reason=launchPermission(i,client.application,allowed);
    if(reason){await i.reply({content:'❌ '+reason,ephemeral:true}).catch(()=>{});return;}
    try{await i.launchActivity();}catch{if(!i.replied&&!i.deferred)await i.reply({content:'❌ تعذّر فتح نشاط التلاوات. تأكد من تفعيل Activity وإعداد رابط الموقع.',ephemeral:true}).catch(()=>{});}
    return;
  }
  if(!i.inGuild()||(!i.isButton()&&!i.isStringSelectMenu())||!i.customId.startsWith('b:'))return;
  const [,id,action]=i.customId.split(':');
  const s=v.findSession(id,i.user.id,i.guildId!);
  if(!s){await i.reply({content:'انتهت هذه البطاقة أو أنها لمستخدم آخر.',ephemeral:true}).catch(()=>{});return;}
  const state=store.getUserState(i.user.id);
  try{
    if(action==='save'){
      const item=s.view.mode==='page'?'page:'+s.view.value:'ayah:'+s.view.surah+':'+s.view.ayah;
      store.setUserState(i.user.id,{bookmarks:[...new Set([...state.bookmarks,item])].slice(-100)});
      await i.reply({content:'تم الحفظ ✅',ephemeral:true});return;
    }
    if((action==='count'||action==='reset')&&s.view.mode==='adhkar'){
      const index=s.view.value!;const a=d.adhkar[index];const count=action==='reset'?0:Math.min(a.target,(state.adhkarCounts[a.id]??0)+1);
      store.setUserState(i.user.id,{adhkarCounts:{...state.adhkarCounts,[a.id]:count}});s.view=v.adhkarView(index,count);
    }else if(action==='select'&&s.view.mode==='readers'&&i.isStringSelectMenu()){
      const r=d.getReciter(i.values[0]);if(!r)throw Error('القارئ غير موجود.');
      store.setUserState(i.user.id,{readerId:r.id});s.view=v.basicView('القارئ','تم اختيار '+r.name+'\n'+r.rewaya);
    }else if(action==='select'&&s.view.mode==='bookmarks'&&i.isStringSelectMenu()){
      const mark=i.values[0];if(!state.bookmarks.includes(mark))throw Error('المحفوظ غير متاح.');const [,first,second]=mark.split(':');s.view=mark.startsWith('page:')?v.mushafView(Number(first)):v.ayahView(Number(first),Number(second));
    }else v.updateNavigation(s,action,state.adhkarCounts,i.isStringSelectMenu()?i.values[0]:undefined);
    setProgress(i.user.id,s.view);await i.update({...v.render(s,store.getGuildConfig(i.guildId!).color,siteUrl),attachments:[]});
  }catch(e){if(!i.replied&&!i.deferred)await i.reply({content:'❌ '+errorText(e),ephemeral:true}).catch(()=>{});}
});
let working=false;
const prayerCache=new Map<string,Record<string,string>>();
async function deliver(guildId:string,channelId:string,kind:string,stamp:string,view:any){
  if(!channelId||!client.guilds.cache.has(guildId)||!store.claimDelivery(guildId,kind,stamp))return;
  try{
    const channel=await client.channels.fetch(channelId);
    if(!channel?.isSendable()||('guildId' in channel&&channel.guildId!==guildId))throw Error('Invalid channel');
    const c=store.getGuildConfig(guildId);
    await channel.send({embeds:[{title:view.title,description:view.chunks[0],color:parseInt(c.color.slice(1),16),footer:{text:view.footer}}],allowedMentions:{parse:[]}});
  }catch{store.releaseDelivery(guildId,kind,stamp);}
}
async function processReminderActivations(){
  for(const event of store.takeReminderActivations()){
    try{
      const c=store.getGuildConfig(event.guildId);
      const now=new Date();const local=d.dateParts(now,c.timezone);
      if(!client.guilds.cache.has(event.guildId)||event.stamp!==local.stamp||!(event.family==='adhkar'?c.adhkarEnabled:c.quranDailyEnabled)||event.channelId!==(event.family==='adhkar'?c.adhkarChannelId:c.quranDailyChannelId)){store.finishReminderActivation(event,'cancelled');continue;}
      const result=event.family==='quran'
        ?await sendDailyQuran(store,event.guildId,c,id=>client.channels.fetch(id),now,true)
        :await sendAdhkarImage(store,event.guildId,event.channelId,event.kind as 'morning'|'evening',local.stamp,id=>client.channels.fetch(id));
      if(['sent','already-claimed','send-uncertain'].includes(result))store.finishReminderActivation(event,'done');
      else if(event.attempts>=3)store.finishReminderActivation(event,'failed');
    }catch{if(event.attempts>=3)store.finishReminderActivation(event,'failed');}
  }
}
async function scheduled(){
  if(working)return;working=true;
  try{
    await processReminderActivations();
    for(const {guildId,config:c} of store.listGuildConfigs()){
      if(!client.guilds.cache.has(guildId))continue;
      const p=d.dateParts(new Date(),c.timezone);
      try{await sendDailyQuran(store,guildId,c,id=>client.channels.fetch(id));}catch{}
      if(c.dailyEnabled&&p.clock===c.dailyTime){const a=d.dailyVerse(new Date(),c.timezone);await deliver(guildId,c.dailyChannelId,'daily',p.stamp,v.ayahView(a.s,a.a));}
      if(c.adhkarEnabled){
        if(p.clock===c.morningTime)await sendAdhkarImage(store,guildId,c.adhkarChannelId,'morning',p.stamp,id=>client.channels.fetch(id));
        if(p.clock===c.eveningTime)await sendAdhkarImage(store,guildId,c.adhkarChannelId,'evening',p.stamp,id=>client.channels.fetch(id));
      }
      if(c.prayerEnabled&&c.prayerChannelId){
        try{
          const k=[p.stamp,c.prayerCity,c.prayerCountry,c.prayerMethod,c.timezone].join('|');
          let times=prayerCache.get(k);if(!times){times=await d.prayerTimes(c);prayerCache.set(k,times);if(prayerCache.size>500)prayerCache.clear();}
          for(const [name,time] of Object.entries(times))if(time===p.clock)await deliver(guildId,c.prayerChannelId,'prayer:'+name,p.stamp,v.basicView('الصلاة','حان وقت صلاة '+prayersLabels[name as keyof typeof prayersLabels]+' في '+c.prayerCity+'.','AlAdhan • aladhan.com'));
        }catch{}
      }
      if(c.profileRevision>c.profileAppliedRevision&&c.profileRevision){
        try{
          await client.rest.patch('/guilds/'+guildId+'/members/@me' as any,{body:{nick:c.profileNick||null,bio:c.profileBio||null,avatar:c.profileAvatar||null,banner:c.profileBanner||null}});
          store.markProfileResult(guildId,c.profileRevision,'');
        }catch{store.markProfileResult(guildId,c.profileRevision,'تعذّر تطبيق الملف الشخصي في Discord.');}
      }
    }
  }catch{}finally{working=false;}
}
function syncChannels(guild:any){try{const channels=[...guild?.channels.cache.values()??[]].filter((ch:any)=>ch.isTextBased()&&ch.isSendable()&&ch.permissionsFor(guild.members.me)?.has(PermissionFlagsBits.SendMessages)).map((ch:any)=>({id:ch.id,name:ch.name,type:ch.type}));store.replaceGuildChannels(guild.id,channels);}catch{}}
function syncMembership(){if(client.isReady()&&client.ws.status===Status.Ready){try{store.replaceBotMembership([...client.guilds.cache.keys()]);}catch{}}}
function invalidateMembership(){try{store.markBotMembershipUnknown();}catch{}}
client.on(Events.ShardDisconnect,invalidateMembership);
client.on(Events.ShardReconnecting,invalidateMembership);
client.on(Events.ShardResume,()=>syncMembership());
client.on(Events.GuildCreate,guild=>{syncChannels(guild);syncMembership();});
client.on(Events.GuildDelete,guild=>{try{store.replaceGuildChannels(guild.id,[]);}catch{}syncMembership();});
client.on(Events.ChannelCreate,channel=>{if('guild' in channel)syncChannels(channel.guild);});
client.on(Events.ChannelUpdate,(_old,channel)=>{if('guild' in channel)syncChannels(channel.guild);});
client.on(Events.ChannelDelete,channel=>{if('guild' in channel)syncChannels(channel.guild);});
let timer:ReturnType<typeof setInterval>|undefined;
client.once(Events.ClientReady,()=>{console.log('Biyusr bot ready.');void registerRecitationCommand(client.application).then(result=>{if(result==='disabled')console.log('Discord Activity is not enabled.');}).catch(()=>console.error('Unable to register the recitation slash command.'));for(const guild of client.guilds.cache.values())syncChannels(guild);syncMembership();timer=setInterval(()=>{syncMembership();void scheduled();},30000);void scheduled();});
function close(){if(timer)clearInterval(timer);invalidateMembership();closeVoice();client.destroy();store.close();}
process.once('SIGTERM',close);process.once('SIGINT',close);
const token=process.env.DISCORD_TOKEN||store.readConnection()?.token;
if(!token){console.error('No Discord bot token configured. No connection attempted.');store.close();process.exitCode=1;}
else {client.login(token).catch(()=>{console.error('Discord login failed. Verify token and privileged intent configuration.');close();process.exitCode=1;});}










