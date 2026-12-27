import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { oauthReady, origin, cookieOptions, setSession, clearSession, session } from "@/lib/biyusr-dashboard";
export const runtime="nodejs";
export async function GET(req:Request,{params}:{params:Promise<{mode:string}>}){
 const {mode}=await params;
 if(mode==="status")return Response.json({authenticated:Boolean(await session()),oauthReady:oauthReady()},{headers:{"Cache-Control":"private, no-store"}});
 const back=()=>NextResponse.redirect(origin()+"/dashboard");
 if(mode==="logout")return new Response(null,{status:405});
 if(!oauthReady())return NextResponse.redirect(origin()+"/dashboard?auth=unconfigured");
 const callback=origin()+"/api/biyusr/auth/callback";
 if(mode==="login"){
  const state=randomBytes(32).toString("hex");(await cookies()).set("biyusr_oauth_state",state,{...cookieOptions,maxAge:600});
  const query=new URLSearchParams({client_id:process.env.DISCORD_CLIENT_ID!,response_type:"code",redirect_uri:callback,scope:"identify guilds",state});
  return NextResponse.redirect("https://discord.com/oauth2/authorize?"+query);
 }
 if(mode!=="callback")return new Response(null,{status:404});
 const url=new URL(req.url), jar=await cookies(), state=jar.get("biyusr_oauth_state")?.value; jar.delete("biyusr_oauth_state");
 if(!state || url.searchParams.get("state")!==state || !url.searchParams.get("code"))return NextResponse.redirect(origin()+"/dashboard?auth=failed");
 try{
  const r=await fetch("https://discord.com/api/v10/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:process.env.DISCORD_CLIENT_ID!,client_secret:process.env.DISCORD_CLIENT_SECRET!,grant_type:"authorization_code",code:url.searchParams.get("code")!,redirect_uri:callback}),cache:"no-store"});
  if(!r.ok)throw Error(); const token=await r.json();const granted=typeof token.scope==="string"?token.scope.split(/\s+/):[];if(!granted.includes("identify")||!granted.includes("guilds"))return NextResponse.redirect(origin()+"/dashboard?auth=scope");
  const u=await fetch("https://discord.com/api/v10/users/@me",{headers:{Authorization:"Bearer "+token.access_token},cache:"no-store"});if(!u.ok)throw Error();
  const user=await u.json(); await setSession({id:user.id,name:user.global_name||user.username,avatar:user.avatar||null,accessToken:token.access_token,expires:Date.now()+Math.min(3600,Number(token.expires_in))*1000});return back();
 }catch{return NextResponse.redirect(origin()+"/dashboard?auth=failed");}
}


export async function POST(req:Request,{params}:{params:Promise<{mode:string}>}){if((await params).mode!=="logout"||req.headers.get("origin")!==origin())return new Response(null,{status:403});await clearSession();return Response.json({ok:true});}


