import {readFileSync} from "node:fs";
import {describe,it,expect} from "vitest";
import { estimateFood, estimateWorkout } from "../estimates";
const candidate = {name:"Tavuk",originalName:"Chicken breast cooked",code:"123",source:"usda",nutritionComplete:true,per100g:{calories:165,protein:31,carbs:0,fat:3.6,fiber:null,sugar:null}};
describe("source-backed estimates",()=>{
 it("shares exactly the same estimator on native and web",()=>{expect(readFileSync("mobile/src/estimates.ts","utf8")).toBe(readFileSync("src/lib/estimates.ts","utf8"));});
 it("scales chosen database candidate, preserves source and missing fibre",()=>{
  const r=estimateFood(candidate,150,"lunch");expect(r).toMatchObject({calories:247.5,protein:46.5,carbs:0,fat:5.4,fiber:null,sugar:null,source:"usda",estimate_metadata:{grams:150,code:"123"}});
 });
 it("does not guess missing nutrients or an invalid portion",()=>{
  expect(estimateFood({...candidate,nutritionComplete:false},150,"lunch")).toBeNull();
  expect(estimateFood(candidate,0,"lunch")).toBeNull();
  expect(estimateFood({...candidate,source:"custom"},100,"lunch")).toBeNull();
 });
 it("does not invent weight or unknown MET",()=>{
  expect(estimateWorkout({activity:"fitness",duration_minutes:60,weight_kg:null,intensity:"moderate"})).toBeNull();
  expect(estimateWorkout({activity:"other",duration_minutes:60,weight_kg:70,intensity:"moderate"})).toBeNull();
  expect(estimateWorkout({activity:"fitness",duration_minutes:60,weight_kg:70})).toBeNull();
 });
 it("computes net and gross separately from measured pace or chosen effort",()=>{
  expect(estimateWorkout({activity:"fitness",duration_minutes:60,weight_kg:72,intensity:"moderate"})).toMatchObject({estimate_met:3.5,estimated_kcal:189,estimated_gross_kcal:265});
  expect(estimateWorkout({activity:"cycling",duration_minutes:60,weight_kg:72,distance_km:20})).toMatchObject({estimate_met:8,estimated_kcal:529,estimated_gross_kcal:605});
 });
});
