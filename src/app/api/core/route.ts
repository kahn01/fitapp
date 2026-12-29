import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { coreInput, CoreLinkError, handleCore } from "@/lib/server/core-link";
import { response, fail } from "@/lib/server/coach-auth";
import { GET as searchFoods } from "../foods/search/route";
import type { FoodCandidate } from "@/lib/estimates";
export const runtime="nodejs";
export const maxDuration=30;
export async function POST(req:Request){
  const raw=req.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
  if(!raw)return fail("Yetkisiz erişim.",401);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return fail("FitApp bağlantısı yapılandırılmamış.",503);
  try{
    if(Number(req.headers.get("content-length")||0)>16000)return fail("İstek çok büyük.",413);
    const body=await req.text();if(body.length>16000)return fail("İstek çok büyük.",413);
    const parsed=coreInput.safeParse(JSON.parse(body));
    if(!parsed.success)return fail("Geçersiz istek veya eksik bilgi.",400);
    const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const rpc=async(action:string,payload:Record<string,unknown>)=>{
      const {data,error}=await sb.rpc("fitapp_core_rpc",{raw_token:raw,action,payload});
      if(error){
        if(error.code==="28000")throw new CoreLinkError(401,"Yetkisiz veya iptal edilmiş bağlantı.");
        if(error.code==="22023"||error.code==="22007"||error.code==="22P02")throw new CoreLinkError(400,error.message.slice(0,200));
        if(error.message==="Daily request limit")throw new CoreLinkError(429,"Günlük bağlantı kotası doldu.");
        throw new CoreLinkError(503,"FitApp verisi alınamadı.");
      }
      return data;
    };
    const search=async(query:string)=>{
      const local=new URL("https://fitapp-pi-eosin.vercel.app/api/foods/search");local.searchParams.set("q",query);
      const r=await searchFoods(new NextRequest(local));if(!r.ok)throw new CoreLinkError(502,"Besin kaynaklarına ulaşılamadı.");
      const data=await r.json();return Array.isArray(data.products)?data.products as FoodCandidate[]:[];
    };
    const data=await handleCore(parsed.data,rpc,search);
    return response(data);
  }catch(error){
    if(error instanceof CoreLinkError)return fail(error.message,error.status);
    if(error instanceof SyntaxError)return fail("Geçersiz JSON.",400);
    return fail("Bağlantı isteği tamamlanamadı.",502);
  }
}
