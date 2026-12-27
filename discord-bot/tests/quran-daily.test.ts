import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/store.ts';
import {getPage} from '../src/content.ts';
import {generateDailyQuranArtwork,quranPageGroups,quranPageMarkup} from '../src/quran-art.ts';
import sharp from 'sharp';
import {dailyQuranDue,dailyQuranEmbed,isRamadan,sendDailyQuran,dailyQuranAttachment} from '../src/quran-daily.ts';

const ramadanDay=new Date('2026-03-01T04:00:10Z'); // 07:00 in Riyadh, calculated Ramadan
const nonRamadanDay=new Date('2026-04-01T04:00:00Z');
test('Ramadan uses local Umm al-Qura month; all-year and configured times',()=>{
 const s=createStore({dbPath:':memory:'});
 assert.equal(isRamadan(ramadanDay,'Asia/Riyadh'),true);assert.equal(isRamadan(nonRamadanDay,'Asia/Riyadh'),false);
 assert.equal(dailyQuranDue(s.getGuildConfig('1'),ramadanDay),null);
 const c=s.setGuildConfig('1',{quranDailyEnabled:true,quranDailyChannelId:'2',quranDailyRamadanOnly:true});
 assert.equal(dailyQuranDue(c,ramadanDay),'2026-03-01');assert.equal(dailyQuranDue(c,nonRamadanDay),null);
 assert.equal(dailyQuranDue({...c,quranDailyRamadanOnly:false},nonRamadanDay),'2026-04-01');
 assert.equal(dailyQuranDue(c,new Date('2026-03-01T04:01:00Z')),null);
 assert.throws(()=>s.setGuildConfig('1',{quranDailyPage:605}));assert.throws(()=>s.setGuildConfig('1',{quranDailyPage:0}));assert.throws(()=>s.setGuildConfig('1',{quranDailyTime:'25:00'}));
 for(let page=1;page<=604;page++) assert.ok(dailyQuranEmbed(page,'#94724d').description.length<=4096);
 s.close();
});
test('claim transaction prevents duplicates, advances once, wraps, preserves next-page override, guild isolation',()=>{
 const s=createStore({dbPath:':memory:'});
 const c=s.setGuildConfig('1',{quranDailyEnabled:true,quranDailyChannelId:'3',quranDailyPage:604});
 const a=s.claimQuranDaily('1','2026-03-01',c.quranDailyRevision)!;
 assert.ok(a);assert.equal(a.page,604);assert.equal(s.getGuildConfig('1').quranDailyPage,604);assert.equal(s.claimQuranDaily('1','2026-03-01',c.quranDailyRevision),null);
 assert.equal(s.completeQuranDaily('1','2026-03-01','incorrect'),false);
 assert.equal(s.completeQuranDaily('1','2026-03-01',a.token),true);assert.equal(s.getGuildConfig('1').quranDailyPage,1);
 assert.equal(s.completeQuranDaily('1','2026-03-01',a.token),false);
 const b=s.claimQuranDaily('1','2026-03-02',c.quranDailyRevision)!;
 s.setGuildConfig('1',{quranDailyPage:10});assert.ok(s.completeQuranDaily('1','2026-03-02',b.token));assert.equal(s.getGuildConfig('1').quranDailyPage,10);
 assert.equal(s.claimQuranDaily('1','2026-03-03',c.quranDailyRevision),null);
 assert.equal(s.getGuildConfig('2').quranDailyPage,1);
 s.close();
});
test('mock daily delivery, success only, duplicate protection, known failure retry and uncertain network no retry',async()=>{
 const s=createStore({dbPath:':memory:'});const c=s.setGuildConfig('1',{quranDailyEnabled:true,quranDailyChannelId:'3'});
 let n=0;let msg:any;
 const channel={guildId:'1',isSendable:()=>true,send:async(payload:any)=>{n++;msg=payload;}};
 assert.equal(await sendDailyQuran(s,'1',c,async()=>channel,ramadanDay),'sent');
 assert.equal(s.getGuildConfig('1').quranDailyPage,2);assert.equal(msg.enforceNonce,true);assert.equal(msg.nonce.length,24);assert.equal(msg.allowedMentions.parse.length,0);assert.equal(msg.content,undefined);assert.equal(msg.embeds,undefined);assert.equal(msg.files.length,1);assert.match(msg.files[0].name,/biyusr-quran-page-1/);assert.ok(msg.files[0].description);
 assert.equal(await sendDailyQuran(s,'1',s.getGuildConfig('1'),async()=>channel,ramadanDay),'already-claimed');assert.equal(n,1);
 const d2=new Date('2026-03-02T04:00:00Z');
 const rejected={...channel,send:async()=>{throw Object.assign(Error(),{status:403});}};
 assert.equal(await sendDailyQuran(s,'1',s.getGuildConfig('1'),async()=>rejected,d2),'send-rejected');assert.equal(s.getGuildConfig('1').quranDailyPage,2);
 assert.equal(await sendDailyQuran(s,'1',s.getGuildConfig('1'),async()=>({...channel,guildId:'9'}),d2),'channel-unavailable');
 assert.equal(await sendDailyQuran(s,'1',s.getGuildConfig('1'),async()=>channel,d2),'sent');assert.equal(s.getGuildConfig('1').quranDailyPage,3);
 const d3=new Date('2026-03-03T04:00:00Z');const uncertain={...channel,send:async()=>{throw Error('network');}};
 assert.equal(await sendDailyQuran(s,'1',s.getGuildConfig('1'),async()=>uncertain,d3),'send-uncertain');assert.equal(s.getGuildConfig('1').quranDailyPage,3);
 assert.equal(await sendDailyQuran(s,'1',s.getGuildConfig('1'),async()=>channel,d3),'already-claimed');assert.equal(n,2);
 s.close();
});



test('exact original page groups preserve every verse, diacritic and order; representative real renders',async()=>{
 for(let i=1;i<=604;i++){
   const raw=getPage(i)!;const groups=quranPageGroups(i);
   assert.deepEqual(groups.flatMap(g=>g.verses),raw.verses);
   const markup=quranPageMarkup(i).map(g=>g.markup).join(' ');
   assert.equal((markup.match(/<span foreground=/g)??[]).length,raw.verses.length);
   for(const verse of raw.verses)assert.ok(markup.includes(verse.t));
 }
 for(const page of [1,552,585,604]){
   const rendered=await generateDailyQuranArtwork(page);const meta=await sharp(rendered.generated).metadata();
   assert.equal(rendered.verseCount,getPage(page)!.verses.length);assert.equal(meta.format,'webp');assert.equal(meta.width,1440);
   assert.equal(meta.height,rendered.height);assert.ok(meta.height!<=3500);assert.ok(rendered.fontSize>=42);
   assert.ok(rendered.generated.length<8*1024*1024);
   const file=await dailyQuranAttachment(page);assert.ok(file.description.length<=1024);
 }
});
test('initial Quran setup sends immediately outside Ramadan, normal schedule does not repeat that day',async()=>{
 const s=createStore({dbPath:':memory:'});const c=s.setGuildConfig('1',{quranDailyEnabled:true,quranDailyChannelId:'3',quranDailyRamadanOnly:true});
 const date=new Date('2026-04-01T13:03:00Z');let n=0;
 const channel={guildId:'1',isSendable:()=>true,send:async()=>{n++;}};
 assert.equal(await sendDailyQuran(s,'1',c,async()=>channel,date),'not-due');
 assert.equal(await sendDailyQuran(s,'1',c,async()=>channel,date,true),'sent');
 assert.equal(s.getGuildConfig('1').quranDailyPage,2);
 assert.equal(await sendDailyQuran(s,'1',s.getGuildConfig('1'),async()=>channel,date,true),'already-claimed');
 assert.equal(n,1);s.close();
});
test('saving valid channel+enable queues one durable initial event per family; no unchanged save or repeat toggle spam',()=>{
 const s=createStore({dbPath:':memory:'});
 s.setGuildConfig('1',{adhkarEnabled:true});assert.equal(s.takeReminderActivations().length,0);
 s.setGuildConfig('1',{adhkarChannelId:'2',quranDailyEnabled:true,quranDailyChannelId:'3'});
 const activations=s.takeReminderActivations();assert.equal(activations.length,2);
 const morningOrEvening=activations.find(a=>a.family==='adhkar')!;
 const quran=activations.find(a=>a.family==='quran')!;
 assert.ok(['morning','evening'].includes(morningOrEvening.kind));assert.equal(quran.kind,'quran');
 assert.equal(s.takeReminderActivations().length,0); // claim throttle
 s.setGuildConfig('1',{adhkarChannelId:'2',quranDailyEnabled:true});assert.equal(s.takeReminderActivations().length,0);
 assert.ok(s.finishReminderActivation(quran,'done'));assert.ok(s.finishReminderActivation(morningOrEvening,'done'));
 s.setGuildConfig('1',{adhkarEnabled:false,quranDailyEnabled:false});
 s.setGuildConfig('1',{adhkarEnabled:true,quranDailyEnabled:true,quranDailyChannelId:'4'});
 assert.equal(s.takeReminderActivations().length,0);
 s.setGuildConfig('2',{quranDailyEnabled:true,quranDailyChannelId:'5'});
 assert.equal(s.takeReminderActivations().length,1);s.close();
});

