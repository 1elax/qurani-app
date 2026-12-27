import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {createStore} from '../src/store.ts';
import {adhkarAttachment,adhkarMessage,adhkarNavigationTarget,sendAdhkarImage} from '../src/adhkar-daily.ts';
import {generateAdhkarArtwork} from '../src/adhkar-art.ts';

test('real branded art contains complete local morning/evening selections; bounded Discord files',async()=>{
 for(const [kind,count] of [['morning',5],['evening',2]] as const){
   for(let page=0;page<count;page++){
     const asset=adhkarAttachment(kind,page);const info=await sharp(asset.attachment).metadata();
     const generated=await generateAdhkarArtwork(kind,page);
     assert.equal(generated.itemCount,1);assert.equal(generated.pageCount,count);
     assert.equal(info.width,1080);assert.equal(info.height,1080);assert.equal(info.height,generated.height);
     assert.equal(info.format,'webp');assert.ok(asset.attachment.length<8*1024*1024);assert.ok(asset.description.length<=1024);
     assert.ok(asset.description.includes(kind==='morning'?'أذكار الصباح':'أذكار المساء'));
     assert.ok(asset.description.includes('الذكر '+(page+1)+' من '+count));
     const buttons=adhkarMessage(kind,page).components[0].components;
     assert.equal(buttons[0].disabled,page===0);assert.equal(buttons[1].disabled,page===count-1);
   }
 }
});
test('scheduled adhkar is image only; same guild scope, separate daily morning/evening, deduplicated',async()=>{
 const s=createStore({dbPath:':memory:'});let sends:any[]=[];
 const channel={guildId:'1',isSendable:()=>true,send:async(data:any)=>{sends.push(data);}};
 assert.equal(await sendAdhkarImage(s,'1','2','morning','2026-03-01',async()=>channel),'sent');
 assert.equal(await sendAdhkarImage(s,'1','2','morning','2026-03-01',async()=>channel),'already-claimed');
 assert.equal(await sendAdhkarImage(s,'1','2','evening','2026-03-01',async()=>channel),'sent');
 assert.equal(sends.length,2);
 for(const sent of sends){assert.equal(sent.content,undefined);assert.equal(sent.embeds,undefined);assert.equal(sent.files.length,1);assert.equal(sent.components.length,1);assert.ok(sent.files[0].description);assert.equal(sent.enforceNonce,true);}
 assert.equal(await sendAdhkarImage(s,'1','2','morning','2026-03-02',async()=>({...channel,guildId:'3'})),'unavailable');
 assert.equal(await sendAdhkarImage(s,'1','2','morning','2026-03-02',async()=>channel),'sent');
 s.close();
});
test('complete membership snapshots expire and do not fabricate not-installed when offline',()=>{
 const s=createStore({dbPath:':memory:'});const now=Date.now();
 assert.equal(s.getBotMembership('1',now),'unknown');
 s.replaceBotMembership(['1','3'],now);
 assert.equal(s.getBotMembership('1',now),'installed');assert.equal(s.getBotMembership('2',now),'not_installed');
 assert.equal(s.getBotMembership('1',now+120001),'unknown');assert.equal(s.getBotMembership('2',now+120001),'unknown');
 s.replaceBotMembership(['2'],now+1000);assert.equal(s.getBotMembership('1',now+1001),'not_installed');assert.equal(s.getBotMembership('2',now+1001),'installed');
 s.markBotMembershipUnknown();assert.equal(s.getBotMembership('2',now+1001),'unknown');s.close();
});



test('public button navigation validates real bot-authored message attachment, scope and adjacent target without session state',()=>{
 const page=(kind:'morning'|'evening',index:number)=>({
   author:{id:'bot'},guildId:'1',channelId:'2',
   attachments:{size:1,first:()=>({name:adhkarAttachment(kind,index).name})},
   components:adhkarMessage(kind,index).components.map(row=>({components:row.components.map(c=>({customId:c.custom_id,disabled:c.disabled}))}))
 });
 const nav=(customId:string,message:any,guildId='1',channelId='2',botId='bot')=>adhkarNavigationTarget({customId,message,guildId,channelId,botId});
 assert.deepEqual(nav('biyusr:adhkar:morning:1',page('morning',0)),{kind:'morning',page:1});
 assert.deepEqual(nav('biyusr:adhkar:morning:0',page('morning',1)),{kind:'morning',page:0});
 assert.deepEqual(nav('biyusr:adhkar:evening:1',page('evening',0)),{kind:'evening',page:1});
 assert.equal(nav('biyusr:adhkar:morning:0',page('morning',0)),null); // disabled
 assert.equal(nav('biyusr:adhkar:morning:4',page('morning',0)),null); // jump
 assert.equal(nav('biyusr:adhkar:evening:1',page('morning',0)),null); // category spoof
 assert.equal(nav('biyusr:adhkar:morning:5',page('morning',4)),null); // out of range
 assert.equal(nav('biyusr:adhkar:morning:1',page('morning',0),'9'),null); // other guild
 assert.equal(nav('biyusr:adhkar:morning:1',page('morning',0),'1','9'),null); // other channel
 assert.equal(nav('biyusr:adhkar:morning:1',page('morning',0),'1','2','fake'),null); // different author
 assert.equal(nav('biyusr:adhkar:morning:1',{...page('morning',0),components:[]}),null); // missing button
});

