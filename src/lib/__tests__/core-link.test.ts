import { describe, expect, it, vi } from "vitest";
import { coreInput, handleCore } from "../server/core-link";
const candidate={code:"123",name:"Rice",source:"usda",nutritionComplete:true,per100g:{calories:130,protein:2.7,carbs:28,fat:.3}};
describe("Core server-only link",()=>{
  it("rejects user_id and arbitrary actions",()=>{
    expect(coreInput.safeParse({action:"summary",from:"2026-12-28",to:"2026-12-29",user_id:"other"}).success).toBe(false);
    expect(coreInput.safeParse({action:"delete",id:"x"}).success).toBe(false);
  });
  it("looks up source candidate and calculates exact portion on write, never trust caller calories",async()=>{
    const rpc=vi.fn(async()=>({id:"only-user"}));const search=vi.fn(async()=>[candidate]);
    const payload=coreInput.parse({action:"food_log",query:"rice",grams:150,meal:"lunch",source:"usda",code:"123",date:"2026-12-29",idempotencyKey:"request-1234"});
    await handleCore(payload,rpc,search);
    expect(rpc).toHaveBeenCalledWith("food_log",expect.objectContaining({date:"2026-12-29",food:expect.objectContaining({calories:195,protein:4.1,carbs:42,fat:.5,source:"usda",external_id:"123",estimate_metadata:expect.objectContaining({grams:150})})}));
    await expect(handleCore(coreInput.parse({...payload,code:"unknown"}),rpc,search)).rejects.toThrow("kaynak verisi");
  });
  it("refuses incomplete values and unauthenticated pre-search",async()=>{
    const search=vi.fn(async()=>[{...candidate,nutritionComplete:false}]);
    const input=coreInput.parse({action:"food_estimate",query:"rice",grams:100,meal:"lunch"});
    expect(await handleCore(input,async()=>({connected:true}),search)).toMatchObject({candidates:[]});
    search.mockClear();await expect(handleCore(input,async()=>{throw Error("unauthorized")},search)).rejects.toThrow("unauthorized");expect(search).not.toHaveBeenCalled();
  });
  it("calculates active and gross kcal using actual profile weight; no weight or intensity means no estimate",async()=>{
    const input=coreInput.parse({action:"workout_log",activity:"fitness",durationMinutes:60,intensity:"moderate",startedAt:"2026-12-29T10:00:00+03:00",idempotencyKey:"record-workout"});
    const rpc=vi.fn(async(action:string)=>action==="profile"?{weightKg:72}:{id:"session"});
    await handleCore(input,rpc,async()=>[]);
    expect(rpc).toHaveBeenCalledWith("workout_log",expect.objectContaining({estimate:expect.objectContaining({estimated_kcal:189,estimated_gross_kcal:265,estimate_weight_kg:72})}));
    await expect(handleCore(input,async()=>({weightKg:null}),async()=>[])).rejects.toThrow("kilo");
  });
});
