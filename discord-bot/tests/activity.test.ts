import test from 'node:test';
import assert from 'node:assert/strict';
import {ApplicationCommandType,ApplicationFlags,Collection,PermissionFlagsBits} from 'discord.js';
import {ACTIVITY_BUTTON,ACTIVITY_COMMAND,activityEnabled,launchPermission,registerRecitationCommand} from '../src/activity.ts';
import {activityView,audioView,newSession,render} from '../src/views.ts';
import {defaultReciter} from '../src/content.ts';

test('prefix activity button and optional direct audio link',()=>{
  for(const view of [activityView(),audioView(1,defaultReciter.id)]){
    const ui=render(newSession('1','2',view),'#94724d');
    assert.ok(ui.components.some(row=>row.components.some((item:any)=>item.custom_id===ACTIVITY_BUTTON)));
    assert.ok(ui.components.length<=5);
  }
});
test('slash registration is additive and only when Activity is enabled',async ()=>{
  let created:any[]=[];
  const others=new Collection([['other',{name:'ping',type:ApplicationCommandType.ChatInput}]]);
  const app={flags:{has:(x:number)=>x===ApplicationFlags.Embedded},commands:{fetch:async()=>others,create:async(command:any)=>{created.push(command);others.set('new',command);}}};
  assert.equal(await registerRecitationCommand(app),'created');assert.equal(created[0].name,ACTIVITY_COMMAND);
  assert.ok(others.has('other'));assert.equal(await registerRecitationCommand(app),'exists');assert.equal(created.length,1);
  const disabled={...app,flags:{has:()=>false}};assert.equal(await registerRecitationCommand(disabled),'disabled');
});
test('permission and guild settings guard launch',()=>{
  const app={flags:{has:()=>true}};
  const allowed={guildId:'1',inGuild:()=>true,memberPermissions:{has:(permission:bigint)=>permission===PermissionFlagsBits.UseEmbeddedActivities}};
  assert.ok(activityEnabled(app));assert.equal(launchPermission(allowed,app,true),null);
  assert.ok(launchPermission(allowed,app,false));assert.ok(launchPermission({...allowed,memberPermissions:{has:()=>false}},app,true));
  assert.ok(launchPermission({...allowed,inGuild:()=>false},app,true));assert.ok(launchPermission(allowed,{flags:{has:()=>false}},true));
});


// Fake adapter only; no guild API, gateway or Discord credentials are involved.
import {InviteTargetType} from 'discord.js';
import {createVoiceActivityInvite} from '../src/activity.ts';
test('voice activity invitation uses the embedded target, expires, and cannot escape the room',async()=>{
  let created=0;let req:any;
  const app={id:'42',flags:{has:()=>true}};
  const channel={id:'120',guildId:'800',isVoiceBased:()=>true,isSendable:()=>true,permissionsFor:()=>({has:()=>true})};
  const invite={guild:{id:'800'},channelId:'120',targetType:InviteTargetType.EmbeddedApplication,targetApplication:{id:'42'},url:'https://discord.gg/TestActivity',expiresTimestamp:Date.now()+900000};
  const m={guildId:'800',member:{voice:{channel}},guild:{members:{me:{}},invites:{create:async(id:string,data:any)=>{created++;req={id,...data};return invite;}}}};
  const r=await createVoiceActivityInvite(m,app);
  assert.equal(r?.url,invite.url);assert.equal(r?.channel.id,'120');assert.equal(req.id,'120');assert.equal(req.targetApplication,'42');assert.equal(req.targetType,InviteTargetType.EmbeddedApplication);assert.equal(req.maxAge,900);
  await createVoiceActivityInvite(m,app);assert.equal(created,1);
  assert.equal(await createVoiceActivityInvite({...m,guildId:'801'},app),null);
  assert.equal(await createVoiceActivityInvite({...m,member:{voice:{channel:{...channel,permissionsFor:()=>({has:()=>false})}}}},app),null);
  const failed={...m,member:{voice:{channel:{...channel,id:'121'}}},guild:{...m.guild,invites:{create:async()=>({guild:{id:'800'},channelId:'121',targetType:null,url:'https://discord.gg/Generic',delete:async()=>{}})}}};
  assert.equal(await createVoiceActivityInvite(failed,app),null);
});

