import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../src/content.ts';
import * as v from '../src/views.ts';
import {createStore} from '../src/store.ts';
import {randomBytes} from 'node:crypto';
test('source data covers all Quran, Mushaf, tafsir, readers, website dhikr, and hadith',()=>{
  assert.equal(d.ayahs.length,6236);assert.equal(d.pages.length,604);assert.equal(d.SURAHS.length,114);
  assert.equal(d.getPage(604)?.page,604);assert.ok(d.getAyah(1,1)?.t);assert.ok(d.getTafsir(2,255));
  assert.equal(d.lookupSurah('البقرة')?.id,2);assert.equal(d.lookupSurah('٢')?.id,2);
  assert.equal(d.hadiths.length,42);assert.ok(d.readers.length>200);assert.equal(d.adhkar.length,9);
  assert.match(d.surahAudio(d.defaultReciter,1),/001\.mp3$/);assert.match(d.ayahAudio(2,255),/002255\.mp3$/);
});
test('embed bounds, session ownership and in-place routing',()=>{
  for(let p=1;p<=604;p++){
    const s=v.newSession('1','2',v.mushafView(p));const r=v.render(s,'#94724d');
    assert.ok(r.embeds[0].description.length<=4096);assert.ok(r.components.length<=5);
    assert.equal(v.findSession(s.id,'3','2'),null);
  }
  const s=v.newSession('1','2',v.mushafView(1));v.updateNavigation(s,'next',{});assert.equal(s.view.value,2);
  const reader=v.newSession('1','2',v.readerView());assert.equal(v.render(reader,'#94724d').components.at(-1).components[0].options.length,25);
  const long=v.newSession('1','2',v.surahView(2));assert.ok(long.view.chunks.length>1);assert.ok(long.view.chunks.every(c=>c.length<=3900));
  const a=v.newSession('1','2',v.adhkarView(0));v.updateNavigation(a,'select',{},'2');assert.equal(a.view.value,2);
});
test('store isolates guilds and users, validates config, persists only public status and encrypted credentials',()=>{
  const s=createStore({dbPath:':memory:',configKey:randomBytes(32).toString('hex')});
  assert.equal(s.getGuildConfig('1').prefix,'-');s.setGuildConfig('1',{prefix:'!',dailyEnabled:true});
  assert.equal(s.getGuildConfig('2').prefix,'-');assert.equal(s.getGuildConfig('1').prefix,'!');
  assert.throws(()=>s.setGuildConfig('1',{prefix:'bad prefix'}));assert.throws(()=>s.setGuildConfig('1',{dailyEnabled:'yes' as any}));
  assert.throws(()=>s.setGuildConfig('1',{enabledCommands:['bogus']}));assert.throws(()=>s.setGuildConfig('1',{profileAvatar:'http://evil'}));
  s.setGuildConfig('1',{profileNick:'بِيُسر'});const c=s.getGuildConfig('1');assert.ok(c.profileRevision>c.profileAppliedRevision);
  s.markProfileResult('1',c.profileRevision,'');assert.equal(s.getGuildConfig('1').profileAppliedRevision,c.profileRevision);
  s.setUserState('1',{page:15,bookmarks:['page:15']});assert.equal(s.getUserState('2').page,1);assert.throws(()=>s.setUserState('1',{page:605}));
  const expiresAt=new Date(Date.now()+10000).toISOString();s.grantSubscription('1',{plan:'premium',expiresAt,grantedBy:'2'});assert.equal(s.getSubscription('1')?.active,true);
  assert.equal(s.getSubscription('2'),null);assert.throws(()=>s.grantSubscription('1',{plan:'premium',expiresAt:'2000-01-01',grantedBy:'2'}));
  s.db.prepare('UPDATE subscriptions SET expires_at=? WHERE guild_id=?').run('2000-01-01','1');assert.equal(s.getSubscription('1')?.active,false);assert.ok(s.revokeSubscription('1'));
  assert.throws(()=>s.saveConnection({clientId:'2'}));s.saveConnection({clientId:'2',token:'test-private-token',clientSecret:'secret-demo'});
  const pub=s.getConnectionPublic();assert.deepEqual(pub,{configured:true,clientId:'2',tokenSet:true,secretSet:true});assert.ok(!JSON.stringify(pub).includes('test-private-token'));
  assert.ok(!JSON.stringify(s.db.prepare('SELECT * FROM bot_connection').get()).includes('test-private-token'));
  assert.equal(s.readConnection()?.token,'test-private-token');s.saveConnection({token:'rotated'});assert.equal(s.readConnection()?.token,'rotated');
  s.clearConnection();assert.equal(s.getConnectionPublic().configured,false);
  assert.equal(s.claimDelivery('1','daily','day'),true);assert.equal(s.claimDelivery('1','daily','day'),false);assert.equal(s.claimDelivery('2','daily','day'),true);s.releaseDelivery('1','daily','day');assert.equal(s.claimDelivery('1','daily','day'),true);
  s.close();
});
test('daily verse deterministic and local day/time',()=>{
 assert.equal(d.dateParts(new Date('2026-12-24T22:00:00Z'),'Asia/Riyadh').stamp,'2026-12-25');
 assert.deepEqual(d.dailyVerse(new Date('2026-12-25T01:00Z')),d.dailyVerse(new Date('2026-12-25T02:00Z')));
});

