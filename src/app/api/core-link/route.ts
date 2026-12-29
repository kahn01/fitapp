import { coachAuth, fail, response } from "@/lib/server/coach-auth";
async function owner(req:Request,action:"status"|"revoke"){
  const account=await coachAuth(req);
  if(!account)return fail("Giriş gerekli.",401);
  const {data,error}=await account.sb.rpc("fitapp_core_owner",{action});
  if(error)return fail("ELLEM Core bağlantı durumu alınamadı.",503);
  return response(data);
}
export async function GET(req:Request){return owner(req,"status");}
export async function POST(req:Request){return owner(req,"revoke");}
