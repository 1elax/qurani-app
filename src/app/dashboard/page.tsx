import type { Metadata } from "next";
import { session, oauthReady } from "@/lib/biyusr-dashboard";
import Dashboard from "./dashboard";
import "./dashboard.scss";
export const metadata: Metadata={title:"لوحة التحكم"};
export default async function Page(){
 const auth=await session();
 return <Dashboard initialAccount={auth?{id:auth.id,name:auth.name,avatar:auth.avatar}:null} initialOAuthReady={oauthReady()}/>;
}
