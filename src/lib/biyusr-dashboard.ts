import "server-only";
import { cookies } from "next/headers";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { createStore } from "../../discord-bot/src/store";
export { defaultGuildConfig } from "../../discord-bot/src/store";
export const origin = () => (process.env.BIYUSR_WEB_URL || "http://localhost:3000").replace(/\/$/, "");
const SID = "biyusr_session";
const secret = () => {
 const value = process.env.BIYUSR_SESSION_SECRET;
 if (!value || value.length < 32) throw Error("Session key missing");
 return createHash("sha256").update(value).digest();
};
export function seal(value: unknown) {
 const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", secret(), iv);
 const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
 return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}
export function unseal<T>(raw?: string): T | null {
 if (!raw) return null;
 try { const buf=Buffer.from(raw,"base64url"); const decipher=createDecipheriv("aes-256-gcm",secret(),buf.subarray(0,12)); decipher.setAuthTag(buf.subarray(12,28)); return JSON.parse(Buffer.concat([decipher.update(buf.subarray(28)),decipher.final()]).toString()); } catch { return null; }
}
export type Guild = { id:string; name:string; icon:string|null; banner?:string|null; owner:boolean; permissions:string };
export type Session = { id:string; name:string; avatar:string|null; accessToken:string; expires:number };
export async function session() {
 const data=unseal<Session>((await cookies()).get(SID)?.value);
 return data && data.expires>Date.now() ? data : null;
}
export const cookieOptions = { httpOnly:true, sameSite:"lax" as const, secure:process.env.NODE_ENV==="production", path:"/" };
export async function setSession(s:Session) { (await cookies()).set(SID, seal(s), {...cookieOptions,maxAge:3600}); }
export async function clearSession(){ (await cookies()).delete(SID); }
export function isOwner(s:Session|null){ return !!s && !!process.env.BIYUSR_OWNER_ID && s.id===process.env.BIYUSR_OWNER_ID; }
export function managed(g:Guild){ try { return g.owner || (BigInt(g.permissions)&BigInt(40))!==BigInt(0); } catch { return false; } }
export class GuildVerificationError extends Error{
 constructor(public readonly status:number,public readonly retryAfter?:number){super("Discord guild verification unavailable");}
}
const guildCache=new Map<string,{data:Guild[];verifiedAt:number}>();
const guildInflight=new Map<string,Promise<Guild[]>>();
const guildBackoff=new Map<string,number>();
const GUILD_PERMISSION_TTL=20000;
const scopeKey=(s:Session)=>createHash("sha256").update(s.id).update(":").update(s.accessToken).digest("hex");
export async function guilds(s:Session,{fresh=false}:{fresh?:boolean}={}){
 const k=scopeKey(s),now=Date.now(),previous=guildCache.get(k);
 if(s.expires<=now){guildCache.delete(k);throw new GuildVerificationError(401);}
 if(!fresh&&previous&&now-previous.verifiedAt<=GUILD_PERMISSION_TTL)return previous.data;
 const until=guildBackoff.get(k)||0;
 if(now<until)throw new GuildVerificationError(429,Math.ceil((until-now)/1000));
 const pending=guildInflight.get(k);if(pending)return pending;
 const request=(async()=>{
  try{
   const r=await fetch("https://discord.com/api/v10/users/@me/guilds?limit=200",{headers:{Authorization:"Bearer "+s.accessToken},cache:"no-store",signal:AbortSignal.timeout(12000)});
   if(!r.ok){
    if(r.status===401||r.status===403)guildCache.delete(k);
    const retry=r.status===429?Math.max(1,Math.min(60,Number(r.headers.get("retry-after"))||5)):undefined;
    if(retry)guildBackoff.set(k,Date.now()+retry*1000);
    console.warn("[biyusr] Discord guild verification HTTP",r.status);
    throw new GuildVerificationError(r.status===401||r.status===403||r.status===429?r.status:503,retry);
   }
   const payload:unknown=await r.json();if(!Array.isArray(payload))throw new GuildVerificationError(503);
   const data=(payload as Guild[]).filter(g=>typeof g.id==="string"&&/^\d{1,20}$/.test(g.id)&&managed(g));
   guildCache.set(k,{data,verifiedAt:Date.now()});
   // The permission snapshot is short-lived; expired entries are not used.
   if(guildCache.size>128){for(const [key,v] of guildCache){if(Date.now()-v.verifiedAt>GUILD_PERMISSION_TTL)guildCache.delete(key);}}
   return data;
  }catch(err){
   if(err instanceof GuildVerificationError)throw err;
   console.warn("[biyusr] Discord guild verification connection unavailable");
   throw new GuildVerificationError(503);
  }finally{guildInflight.delete(k);}
 })();
 guildInflight.set(k,request);return request;
}
export const oauthReady = () => Boolean(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET && process.env.BIYUSR_SESSION_SECRET && process.env.BIYUSR_SESSION_SECRET.length>=32);
export function store(){return createStore({dbPath:process.env.BIYUSR_DB_PATH||resolve(process.cwd(),"discord-bot/data/biyusr.sqlite")});}
export function errorResponse(status=400,message="تعذر تنفيذ الطلب"){return Response.json({error:message},{status});}




