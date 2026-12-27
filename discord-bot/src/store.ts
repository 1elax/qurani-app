import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';

export const defaultGuildConfig = {
  prefix: '-', defaultReaderId: '', prayerCity: 'Makkah', prayerCountry: 'Saudi Arabia',
  prayerMethod: 4, timezone: 'Asia/Riyadh', enabledCommands: null as string[] | null,
  dailyChannelId: '', adhkarChannelId: '', prayerChannelId: '', dailyEnabled: false,
  adhkarEnabled: false, prayerEnabled: false, dailyTime: '07:00', morningTime: '06:00',
  eveningTime: '17:00', notificationFlags: {} as Record<string, boolean>, color: '#94724d',
  profileNick:'', profileBio:'', profileAvatar:'', profileBanner:'', profileRevision:0, profileAppliedRevision:0, profileError:'',
  quranDailyEnabled:false, quranDailyChannelId:'', quranDailyTime:'07:00', quranDailyPage:1, quranDailyRamadanOnly:false, quranDailyRevision:0,
};
const defaultState = { page: 1, surah: 1, ayah: 1, bookmarks: [] as string[], adhkarCounts: {} as Record<string, number>, readerId: '' };
type Config = typeof defaultGuildConfig;
type State = typeof defaultState;
const readJSON = <T>(value: string | undefined, fallback: T): T => { try { return value ? JSON.parse(value) : fallback; } catch { return fallback; } };
const checkId = (id: string) => { if (!/^\d{1,20}$/.test(id)) throw Error('Invalid Discord ID'); };
function localScheduleDate(timezone:string,date=new Date()) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));
  return {stamp:parts.year+'-'+parts.month+'-'+parts.day,clock:parts.hour+':'+parts.minute};
}
function validTime(value: string) { return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value); }
function validatedConfig(patch: Partial<Config>) {
  const out = { ...patch };
  if ('prefix' in out && (typeof out.prefix !== 'string' || !/^\S{1,5}$/.test(out.prefix))) throw Error('Invalid prefix');
  if ('color' in out && !/^#[\da-f]{6}$/i.test(String(out.color))) throw Error('Invalid color');
  for (const t of ['dailyTime','morningTime','eveningTime','quranDailyTime'] as const) if (t in out && !validTime(String(out[t]))) throw Error('Invalid time');
  if ('timezone' in out) new Intl.DateTimeFormat('en', { timeZone: out.timezone }).format();
  for (const ch of ['dailyChannelId','adhkarChannelId','prayerChannelId','quranDailyChannelId'] as const) if (out[ch]) checkId(out[ch]!);
  if (out.enabledCommands !== undefined && out.enabledCommands !== null && (!Array.isArray(out.enabledCommands) || out.enabledCommands.some(x=>typeof x!=='string'))) throw Error('Invalid commands');
  if (out.prayerMethod !== undefined && (!Number.isInteger(out.prayerMethod) || out.prayerMethod < 0 || out.prayerMethod > 99)) throw Error('Invalid prayer method');
  for(const k of ['prayerCity','prayerCountry','defaultReaderId'] as const) if(out[k]!==undefined&&(typeof out[k]!=='string'||out[k]!.length>128)) throw Error('Invalid field');
  for(const k of ['dailyEnabled','adhkarEnabled','prayerEnabled','quranDailyEnabled','quranDailyRamadanOnly'] as const) if(k in out&&typeof out[k]!=='boolean')throw Error('Invalid boolean');
  if(out.notificationFlags!==undefined&&(!out.notificationFlags||typeof out.notificationFlags!=='object'||Array.isArray(out.notificationFlags)||Object.values(out.notificationFlags).some(v=>typeof v!=='boolean')))throw Error('Invalid flags');
  if(out.enabledCommands!==null&&out.enabledCommands!==undefined&&(out.enabledCommands.length>26||out.enabledCommands.some(v=>!['help','mushaf','juz','surah','ayah','tafsir','readers','reader','listen','play','queue','pause','resume','skip','stop','sleep','adhkar','prayer','daily','hadith','bookmark','bookmarks','continue','settings','subscription','sources'].includes(v))))throw Error('Invalid command');
  for(const k of ['profileNick','profileBio'] as const) if(k in out&&(typeof out[k]!=='string'||out[k]!.length>(k==='profileNick'?32:190)))throw Error('Invalid profile text');
  for(const k of ['profileAvatar','profileBanner'] as const) if(k in out&&out[k]!==''){const m=typeof out[k]==='string'&&out[k]!.match(/^data:image\/(png|jpeg|webp);base64,([a-z\d+/]+={0,2})$/i);if(!m||Buffer.from(m[2],'base64').length>256*1024)throw Error('Invalid profile image');const b=Buffer.from(m[2],'base64');if(m[1]==='png'&&b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||m[1]==='jpeg'&&b.subarray(0,3).toString('hex')!=='ffd8ff'||m[1]==='webp'&&(b.subarray(0,4).toString()!=='RIFF'||b.subarray(8,12).toString()!=='WEBP'))throw Error('Invalid image signature');}
  if('quranDailyPage' in out&&(!Number.isInteger(out.quranDailyPage)||out.quranDailyPage!<1||out.quranDailyPage!>604))throw Error('Invalid Quran page');
  if('quranDailyChannelId' in out&&(typeof out.quranDailyChannelId!=='string'||(out.quranDailyChannelId!==''&&!/^\d{1,20}$/.test(out.quranDailyChannelId))))throw Error('Invalid channel');
  return Object.fromEntries(Object.entries(out).filter(([k]) => k in defaultGuildConfig&&!['profileRevision','profileAppliedRevision','profileError','quranDailyRevision'].includes(k))) as Partial<Config>;
}
export function createStore(options: {dbPath?: string; configKey?: string} = {}) {
  const dbPath = options.dbPath ?? process.env.BIYUSR_DB_PATH ?? resolve(dirname(fileURLToPath(import.meta.url)), '../data/biyusr.sqlite');
  if (dbPath !== ':memory:') mkdirSync(dirname(resolve(dbPath)), {recursive:true});
  const db = new DatabaseSync(dbPath);
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS guild_settings(guild_id TEXT PRIMARY KEY, config_json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS user_state(user_id TEXT PRIMARY KEY,state_json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS subscriptions(guild_id TEXT PRIMARY KEY,plan TEXT NOT NULL,expires_at TEXT NOT NULL,granted_by TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bot_connection(id INTEGER PRIMARY KEY CHECK(id=1),encrypted_json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bot_membership_heartbeat(id INTEGER PRIMARY KEY CHECK(id=1),observed_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS bot_guild_membership(guild_id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS guild_channels(guild_id TEXT NOT NULL,channel_id TEXT NOT NULL,name TEXT NOT NULL,type INTEGER NOT NULL,PRIMARY KEY(guild_id,channel_id));
    CREATE TABLE IF NOT EXISTS reminder_activations(guild_id TEXT NOT NULL,family TEXT NOT NULL,stamp TEXT NOT NULL,kind TEXT NOT NULL,channel_id TEXT NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN('pending','done','cancelled','failed')),attempts INTEGER NOT NULL DEFAULT 0,last_attempt INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(guild_id,family,stamp));
    CREATE TABLE IF NOT EXISTS quran_daily_deliveries(guild_id TEXT NOT NULL,stamp TEXT NOT NULL,page INTEGER NOT NULL,revision INTEGER NOT NULL,token TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('pending','sent')),PRIMARY KEY(guild_id,stamp));
    CREATE TABLE IF NOT EXISTS deliveries(guild_id TEXT NOT NULL,kind TEXT NOT NULL,stamp TEXT NOT NULL,PRIMARY KEY(guild_id,kind));
    CREATE TABLE IF NOT EXISTS delivery_history(guild_id TEXT NOT NULL,kind TEXT NOT NULL,stamp TEXT NOT NULL,PRIMARY KEY(guild_id,kind,stamp));
    INSERT OR IGNORE INTO delivery_history SELECT guild_id,kind,stamp FROM deliveries;`);
  function getGuildConfig(id: string): Config {
    checkId(id);
    const row = db.prepare('SELECT config_json FROM guild_settings WHERE guild_id=?').get(id);
    return {...defaultGuildConfig,...readJSON(row?.config_json as string|undefined,{})};
  }
  function setGuildConfig(id: string, patch: Partial<Config>) { checkId(id); db.exec('BEGIN IMMEDIATE'); try {
    const before=getGuildConfig(id);const checked=validatedConfig(patch);const value={...before,...checked};
    if(['profileNick','profileBio','profileAvatar','profileBanner'].some(k=>k in checked&&(checked as any)[k]!==(before as any)[k])){value.profileRevision=Math.max(Date.now(),before.profileRevision+1);value.profileError='';}
    if(['quranDailyEnabled','quranDailyChannelId','quranDailyTime','quranDailyPage','quranDailyRamadanOnly','timezone'].some(k=>k in checked&&(checked as any)[k]!==(before as any)[k])){value.quranDailyRevision=Math.max(Date.now(),before.quranDailyRevision+1);}
    db.prepare('INSERT INTO guild_settings VALUES(?,?) ON CONFLICT(guild_id) DO UPDATE SET config_json=excluded.config_json').run(id,JSON.stringify(value));
    // A saved first activation/channel reassignment queues exactly one initial
    // reminder per family and local day. A pending event can be retargeted,
    // but a completed event is never recreated by repeated saves or toggles.
    const now=Date.now(),local=localScheduleDate(value.timezone,new Date(now));
    for(const family of ['adhkar','quran'] as const){
      const enabled=family==='adhkar'?value.adhkarEnabled:value.quranDailyEnabled;
      const channel=family==='adhkar'?value.adhkarChannelId:value.quranDailyChannelId;
      const wasEnabled=family==='adhkar'?before.adhkarEnabled:before.quranDailyEnabled;
      const oldChannel=family==='adhkar'?before.adhkarChannelId:before.quranDailyChannelId;
      if(!enabled||!channel){db.prepare("UPDATE reminder_activations SET status='cancelled' WHERE guild_id=? AND family=? AND status='pending'").run(id,family);continue;}
      if(!wasEnabled||!oldChannel||channel!==oldChannel){
        const kind=family==='quran'?'quran':local.clock>=value.eveningTime?'evening':'morning';
        db.prepare("UPDATE reminder_activations SET status='cancelled' WHERE guild_id=? AND family=? AND stamp<>? AND status='pending'").run(id,family,local.stamp);
        db.prepare("INSERT INTO reminder_activations(guild_id,family,stamp,kind,channel_id,created_at,status) VALUES(?,?,?,?,?,?,'pending') ON CONFLICT(guild_id,family,stamp) DO UPDATE SET channel_id=excluded.channel_id,created_at=excluded.created_at,status='pending',attempts=CASE WHEN reminder_activations.channel_id<>excluded.channel_id THEN 0 ELSE reminder_activations.attempts END,last_attempt=CASE WHEN reminder_activations.channel_id<>excluded.channel_id THEN 0 ELSE reminder_activations.last_attempt END WHERE reminder_activations.status IN ('pending','cancelled') OR (reminder_activations.status='failed' AND reminder_activations.channel_id<>excluded.channel_id)").run(id,family,local.stamp,kind,channel,now);
      }
    }
    db.exec('COMMIT'); return value;
  } catch(e) { db.exec('ROLLBACK'); throw e; }}
  function getUserState(id: string): State {
    checkId(id); const row = db.prepare('SELECT state_json FROM user_state WHERE user_id=?').get(id);
    return {...defaultState,...readJSON(row?.state_json as string|undefined,{})};
  }
  function setUserState(id: string, patch: Partial<State>) { checkId(id); db.exec('BEGIN IMMEDIATE'); try {
    if(patch.page!==undefined&&(!Number.isInteger(patch.page)||patch.page<1||patch.page>604))throw Error('Invalid page');
    if(patch.surah!==undefined&&(!Number.isInteger(patch.surah)||patch.surah<1||patch.surah>114))throw Error('Invalid surah');
    if(patch.ayah!==undefined&&(!Number.isInteger(patch.ayah)||patch.ayah<1||patch.ayah>286))throw Error('Invalid ayah');
    if(patch.readerId!==undefined&&(typeof patch.readerId!=='string'||patch.readerId.length>24))throw Error('Invalid reader');
    if(patch.bookmarks!==undefined&&(!Array.isArray(patch.bookmarks)||patch.bookmarks.length>100||patch.bookmarks.some(x=>!/^page:[1-9]\d{0,2}$|^ayah:[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(x))))throw Error('Invalid bookmarks');
    if(patch.adhkarCounts!==undefined&&(!patch.adhkarCounts||typeof patch.adhkarCounts!=='object'||Object.keys(patch.adhkarCounts).length>50||Object.values(patch.adhkarCounts).some(x=>!Number.isInteger(x)||x<0||x>100)))throw Error('Invalid counters');
    const value={...getUserState(id),...Object.fromEntries(Object.entries(patch).filter(([k])=>k in defaultState))};
    db.prepare('INSERT INTO user_state VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET state_json=excluded.state_json').run(id,JSON.stringify(value));
    db.exec('COMMIT'); return value;
  } catch(e) { db.exec('ROLLBACK'); throw e; }}
  function getSubscription(id: string) {
    checkId(id); const row=db.prepare('SELECT * FROM subscriptions WHERE guild_id=?').get(id);
    return row ? {guildId:id,plan:String(row.plan),expiresAt:String(row.expires_at),grantedBy:String(row.granted_by),active:new Date(String(row.expires_at)).getTime()>Date.now()} : null;
  }
  function grantSubscription(id:string, data:{plan:string;expiresAt:string;grantedBy:string}) {
    checkId(id); checkId(data.grantedBy);
    if(!data.plan || data.plan.length>64 || !Number.isFinite(Date.parse(data.expiresAt)) || Date.parse(data.expiresAt)<=Date.now()) throw Error('Invalid subscription');
    db.prepare('INSERT INTO subscriptions VALUES(?,?,?,?) ON CONFLICT(guild_id) DO UPDATE SET plan=excluded.plan,expires_at=excluded.expires_at,granted_by=excluded.granted_by').run(id,data.plan,new Date(data.expiresAt).toISOString(),data.grantedBy);
    return getSubscription(id);
  }
  function revokeSubscription(id:string) {checkId(id); return Boolean(db.prepare('DELETE FROM subscriptions WHERE guild_id=?').run(id).changes);}
  function key() {const raw=options.configKey??process.env.BIYUSR_CONFIG_KEY??''; if(!/^[\da-f]{64}$/i.test(raw)) throw Error('BIYUSR_CONFIG_KEY must contain exactly 64 hex characters'); return Buffer.from(raw,'hex');}
  type Connection={token:string;clientId:string;clientSecret:string};
  function readConnection():Connection|null {
    const row=db.prepare('SELECT encrypted_json FROM bot_connection WHERE id=1').get(); if(!row)return null;
    const {iv,tag,ciphertext}=JSON.parse(String(row.encrypted_json));
    const decipher=createDecipheriv('aes-256-gcm',key(),Buffer.from(iv,'base64'));
    decipher.setAuthTag(Buffer.from(tag,'base64'));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(ciphertext,'base64')),decipher.final()]).toString('utf8'));
  }
  function getConnectionPublic() {
    if(!db.prepare('SELECT id FROM bot_connection WHERE id=1').get())return {configured:false,clientId:'',tokenSet:false,secretSet:false};
    const c=readConnection()!;return {configured:!!c.token&&!!c.clientId,clientId:c.clientId,tokenSet:!!c.token,secretSet:!!c.clientSecret};
  }
  function saveConnection(patch:Partial<Connection>) {
    db.exec('BEGIN IMMEDIATE');try {const before=readConnection();const c={...(before??{token:'',clientId:'',clientSecret:''}),...Object.fromEntries(Object.entries(patch).filter(([k,v])=>['token','clientId','clientSecret'].includes(k)&&v!==undefined&&v!==''))} as Connection;
    if(!c.token||!c.clientId)throw Error('Token and client ID required');checkId(c.clientId);
    for(const field of ['token','clientSecret'] as const) if(typeof c[field]!=='string'||c[field].length>200)throw Error('Invalid credential');
    const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key(),iv);
    const ciphertext=Buffer.concat([cipher.update(JSON.stringify(c)),cipher.final()]);
    db.prepare('INSERT INTO bot_connection VALUES(1,?) ON CONFLICT(id) DO UPDATE SET encrypted_json=excluded.encrypted_json').run(JSON.stringify({iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')}));
    const result=getConnectionPublic();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}
  }
  function clearConnection(){db.prepare('DELETE FROM bot_connection WHERE id=1').run();return getConnectionPublic();}
  function markProfileResult(id:string,revision:number,error:string){db.exec('BEGIN IMMEDIATE');try {const c=getGuildConfig(id);if(c.profileRevision===revision){c.profileAppliedRevision=revision;c.profileError=error.slice(0,190);db.prepare('UPDATE guild_settings SET config_json=? WHERE guild_id=?').run(JSON.stringify(c),id);}db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
  function listGuildConfigs(){return db.prepare('SELECT guild_id FROM guild_settings').all().map(r=>({guildId:String(r.guild_id),config:getGuildConfig(String(r.guild_id))}));}
  function listSubscriptions(){return db.prepare('SELECT guild_id FROM subscriptions').all().map(r=>getSubscription(String(r.guild_id))!);}
  function replaceBotMembership(guildIds:string[],observedAt=Date.now()){
    if(!Array.isArray(guildIds)||guildIds.length>500000||!Number.isSafeInteger(observedAt)||observedAt<1)throw Error('Invalid membership snapshot');guildIds.forEach(checkId);
    db.exec('BEGIN IMMEDIATE');try{db.prepare('DELETE FROM bot_guild_membership').run();const insert=db.prepare('INSERT OR IGNORE INTO bot_guild_membership VALUES(?)');for(const id of guildIds)insert.run(id);db.prepare('INSERT INTO bot_membership_heartbeat VALUES(1,?) ON CONFLICT(id) DO UPDATE SET observed_at=excluded.observed_at').run(observedAt);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  }
  function markBotMembershipUnknown(){db.prepare('DELETE FROM bot_membership_heartbeat WHERE id=1').run();}
  function getBotMembership(id:string,now=Date.now()):'installed'|'not_installed'|'unknown'{
    checkId(id);const state=db.prepare('SELECT observed_at,EXISTS(SELECT 1 FROM bot_guild_membership WHERE guild_id=?) AS installed FROM bot_membership_heartbeat WHERE id=1').get(id);if(!state||now-Number(state.observed_at)>120000||now<Number(state.observed_at)-1000)return 'unknown';return state.installed?'installed':'not_installed';
  }
  function listGuildChannels(id:string){checkId(id);return db.prepare('SELECT channel_id,name,type FROM guild_channels WHERE guild_id=? ORDER BY name').all(id).map(r=>({id:String(r.channel_id),name:String(r.name),type:Number(r.type)}));}
  function replaceGuildChannels(id:string,channels:{id:string;name:string;type:number}[]){checkId(id);db.exec('BEGIN IMMEDIATE');try{db.prepare('DELETE FROM guild_channels WHERE guild_id=?').run(id);const add=db.prepare('INSERT INTO guild_channels VALUES(?,?,?,?)');for(const c of channels.slice(0,500)){checkId(c.id);add.run(id,c.id,c.name.slice(0,100),c.type);}db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
  type Activation={guildId:string;family:'adhkar'|'quran';stamp:string;kind:'morning'|'evening'|'quran';channelId:string;createdAt:number;attempts:number};
  function takeReminderActivations(now=Date.now()):Activation[]{
    db.exec('BEGIN IMMEDIATE');try{
      const rows=db.prepare("SELECT * FROM reminder_activations WHERE status='pending' AND attempts<3 AND (last_attempt=0 OR last_attempt<=?) ORDER BY created_at LIMIT 100").all(now-60000);
      const take=db.prepare('UPDATE reminder_activations SET attempts=attempts+1,last_attempt=? WHERE guild_id=? AND family=? AND stamp=?');
      for(const row of rows)take.run(now,String(row.guild_id),String(row.family),String(row.stamp));
      db.exec('COMMIT');return rows.map(row=>({guildId:String(row.guild_id),family:String(row.family) as Activation['family'],stamp:String(row.stamp),kind:String(row.kind) as Activation['kind'],channelId:String(row.channel_id),createdAt:Number(row.created_at),attempts:Number(row.attempts)+1}));
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  function finishReminderActivation(event:Activation,status:'done'|'cancelled'|'failed'){
    return Boolean(db.prepare("UPDATE reminder_activations SET status=? WHERE guild_id=? AND family=? AND stamp=? AND channel_id=? AND created_at=? AND status='pending'").run(status,event.guildId,event.family,event.stamp,event.channelId,event.createdAt).changes);
  }
  function claimQuranDaily(id:string,stamp:string,expectedRevision:number){
    checkId(id);if(!/^\d{4}-\d{2}-\d{2}$/.test(stamp))throw Error('Invalid date');db.exec('BEGIN IMMEDIATE');try{
      const c=getGuildConfig(id);if(!c.quranDailyEnabled||!c.quranDailyChannelId||c.quranDailyRevision!==expectedRevision){db.exec('COMMIT');return null;}
      const token=randomBytes(16).toString('hex');const r=db.prepare('INSERT INTO quran_daily_deliveries VALUES(?,?,?,?,?,?) ON CONFLICT(guild_id,stamp) DO NOTHING').run(id,stamp,c.quranDailyPage,c.quranDailyRevision,token,'pending');
      db.exec('COMMIT');if(!r.changes)return null;return {guildId:id,stamp,page:c.quranDailyPage,revision:c.quranDailyRevision,token,channelId:c.quranDailyChannelId,color:c.color,nonce:createHash('sha256').update(id+':quran:'+stamp).digest('hex').slice(0,24)};
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  function completeQuranDaily(id:string,stamp:string,token:string){
    checkId(id);db.exec('BEGIN IMMEDIATE');try{
      const row=db.prepare('SELECT page,revision,status FROM quran_daily_deliveries WHERE guild_id=? AND stamp=? AND token=?').get(id,stamp,token);
      if(!row||row.status!=='pending'){db.exec('COMMIT');return false;}
      const c=getGuildConfig(id);if(c.quranDailyRevision===Number(row.revision)&&c.quranDailyPage===Number(row.page)){
        c.quranDailyPage=Number(row.page)%604+1;
        db.prepare('UPDATE guild_settings SET config_json=? WHERE guild_id=?').run(JSON.stringify(c),id);
      }
      db.prepare("UPDATE quran_daily_deliveries SET status='sent' WHERE guild_id=? AND stamp=? AND token=?").run(id,stamp,token);
      db.exec('COMMIT');return true;
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  function releaseQuranDaily(id:string,stamp:string,token:string){checkId(id);return Boolean(db.prepare("DELETE FROM quran_daily_deliveries WHERE guild_id=? AND stamp=? AND token=? AND status='pending'").run(id,stamp,token).changes);}
  function claimDelivery(id:string,kind:string,stamp:string){checkId(id); const r=db.prepare('INSERT OR IGNORE INTO delivery_history VALUES(?,?,?)').run(id,kind,stamp);return Boolean(r.changes);}
  function releaseDelivery(id:string,kind:string,stamp:string){db.exec('BEGIN IMMEDIATE');try{db.prepare('DELETE FROM delivery_history WHERE guild_id=? AND kind=? AND stamp=?').run(id,kind,stamp);db.prepare('DELETE FROM deliveries WHERE guild_id=? AND kind=? AND stamp=?').run(id,kind,stamp);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
  return {db,getGuildConfig,setGuildConfig,getUserState,setUserState,getSubscription,grantSubscription,revokeSubscription,listGuildConfigs,listSubscriptions,getConnectionPublic,saveConnection,clearConnection,readConnection,markProfileResult,replaceBotMembership,markBotMembershipUnknown,getBotMembership,listGuildChannels,replaceGuildChannels,takeReminderActivations,finishReminderActivation,claimQuranDaily,completeQuranDaily,releaseQuranDaily,claimDelivery,releaseDelivery,close:()=>db.close()};
}









