import { z } from "zod";
import { estimateFood, estimateWorkout, type FoodCandidate } from "../estimates";

const meal = z.enum(["breakfast","lunch","dinner","snack"]);
const date = z.string().date();
const idem = z.string().regex(/^[a-zA-Z0-9:_-]{8,120}$/);
const foodFields = {query:z.string().trim().min(2).max(100),grams:z.number().positive().max(5000),meal};
const workoutFields = {
  activity:z.enum(["fitness","walking","running","cycling","swimming","rowing","elliptical"]),
  durationMinutes:z.number().int().min(1).max(1440),
  distanceKm:z.number().positive().max(1000).optional(),
  intensity:z.enum(["light","moderate","vigorous"]).optional(),
  weightKg:z.number().min(20).max(350).optional(),
};
export const coreInput = z.discriminatedUnion("action",[
  z.object({action:z.literal("status")}).strict(),
  z.object({action:z.literal("profile")}).strict(),
  z.object({action:z.literal("summary"),from:date,to:date}).strict(),
  z.object({action:z.literal("food_estimate"),...foodFields}).strict(),
  z.object({action:z.literal("food_log"),...foodFields,date,source:z.enum(["usda","openfoodfacts"]),code:z.string().min(1).max(100),idempotencyKey:idem}).strict(),
  z.object({action:z.literal("workout_estimate"),...workoutFields}).strict(),
  z.object({action:z.literal("workout_log"),...workoutFields,title:z.string().trim().min(1).max(90).optional(),startedAt:z.string().datetime({offset:true}),idempotencyKey:idem}).strict(),
]);
export class CoreLinkError extends Error {
  constructor(public status:number,message:string){super(message);}
}
type Input=z.infer<typeof coreInput>;
type Rpc = (action:string,payload:Record<string,unknown>)=>Promise<unknown>;
type Search=(query:string)=>Promise<FoodCandidate[]>;
export async function handleCore(input:Input, rpc:Rpc, search:Search) {
  if(input.action==="status"||input.action==="profile") return rpc(input.action,{});
  if(input.action==="summary") return rpc("summary",{from:input.from,to:input.to});
  if(input.action==="food_estimate"||input.action==="food_log"){
    // Authenticate before making any external source request.
    await rpc("status",{});
    const products=await search(input.query);
    const items=products.flatMap(product=>{
      const estimate=estimateFood(product,input.grams,input.meal);
      return estimate?[{source:product.source,code:product.code,name:product.name,originalName:product.originalName??product.name,brand:product.brand??"",estimate}]:[];
    });
    if(input.action==="food_estimate") return {estimated:true,requiresSelection:true,candidates:items.slice(0,8),message:items.length?"Porsiyona göre tahmin; doğru besini seç.":"Tam makro verisi olan eşleşme yok. Başka ad veya kaynak dene."};
    const chosen=items.find(p=>p.source===input.source&&p.code===input.code);
    if(!chosen)throw new CoreLinkError(409,"Seçilen besinin kaynak verisi doğrulanamadı; yeniden tahmin yap.");
    return rpc("food_log",{date:input.date,food:chosen.estimate,idempotencyKey:input.idempotencyKey});
  }
  if(input.action==="workout_estimate"||input.action==="workout_log"){
    const profile=await rpc("profile",{}) as {weightKg?:number|null};
    const weight=input.weightKg??(typeof profile?.weightKg==="number"?profile.weightKg:null);
    const est=estimateWorkout({activity:input.activity,duration_minutes:input.durationMinutes,distance_km:input.distanceKm??null,weight_kg:weight,intensity:input.intensity});
    if(!est)throw new CoreLinkError(422,"Tahmin için geçerli kilo, süre ve uygun tempo/yoğunluk bilgisi gerekli.");
    if(input.activity==="fitness"&&input.durationMinutes>600)throw new CoreLinkError(400,"Fitness süresi en fazla 600 dakika olabilir.");
    if(input.action==="workout_estimate")return {estimated:true,estimate:est,weightSource:input.weightKg!=null?"user":"profile",method:"2024 Adult Compendium MET × weight × duration; net active kcal excludes resting energy"};
    return rpc("workout_log",{activity:input.activity,durationMinutes:input.durationMinutes,distanceKm:input.distanceKm??null,title:input.title??null,startedAt:input.startedAt,idempotencyKey:input.idempotencyKey,estimate:est});
  }
  throw new CoreLinkError(400,"Geçersiz işlem.");
}
