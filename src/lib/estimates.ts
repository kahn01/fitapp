/** Food database portion estimates and Adult Compendium 2024 energy expenditure.
 * Values are estimates, not targets, measured calorimetry, or medical advice. */
export type Intensity = "light" | "moderate" | "vigorous";
export type FoodCandidate = {
  code:string; name:string; originalName?:string; brand?:string; image?:string|null;
  source?:string; nutritionComplete?:boolean;
  per100g: {calories:number;protein:number;carbs:number;fat:number;fiber?:number|null;sugar?:number|null};
  vitamins?:Record<string,{value:number;unit:string}>;
};
export type EstimateMetadata = {basis:"database_per_100g";source:string;code:string;grams:number;original_name:string};
export function estimateFood(product:FoodCandidate, grams:number, meal:string) {
  const values=product.per100g;
  if(!product.code || !product.name || !["usda","openfoodfacts"].includes(product.source ?? "") ||
    product.nutritionComplete!==true || !Number.isFinite(grams) || grams<=0 || grams>5000 ||
    [values.calories,values.protein,values.carbs,values.fat].some(v=>typeof v!=="number"||!Number.isFinite(v)||v<0) ||
    values.calories>1000 || values.protein+values.carbs+values.fat>105 ||
    !["breakfast","lunch","dinner","snack"].includes(meal))return null;
  const scale=(v:number)=>Math.round(v*grams/100*10)/10;
  const nullable=(v?:number|null)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?scale(v):null;
  return {
    food_name:product.name,meal_type:meal,serving_size:grams,serving_unit:"g",
    calories:scale(values.calories),protein:scale(values.protein),carbs:scale(values.carbs),fat:scale(values.fat),
    fiber:nullable(values.fiber),sugar:nullable(values.sugar),
    vitamins:Object.fromEntries(Object.entries(product.vitamins??{}).filter(([,v])=>Number.isFinite(v.value)&&v.value>=0).map(([k,v])=>[k,{value:Math.round(v.value*grams/100*1000)/1000,unit:v.unit}])),
    source:product.source!,external_id:product.code,brand:product.brand||null,
    barcode:product.source==="openfoodfacts"?product.code:null,image_url:product.image||null,
    estimate_metadata:{basis:"database_per_100g",source:product.source!,code:product.code,grams,original_name:product.originalName||product.name} as EstimateMetadata
  };
}
export function estimateWorkout(input:{activity:string;duration_minutes:number;distance_km?:number|null;weight_kg:number|null;intensity?:Intensity|null}){
  const {activity,duration_minutes:mins,weight_kg:kg,distance_km:km}=input;
  if(typeof kg!=="number"||!Number.isFinite(kg)||kg<20||kg>350||!Number.isFinite(mins)||mins<1||mins>(activity==="fitness"?600:1440))return null;
  const intensity=input.intensity;
  if(intensity!=null&&!["light","moderate","vigorous"].includes(intensity)) return null;
  const mph=typeof km==="number"&&Number.isFinite(km)&&km>0?km*60/mins/1.609344:null;
  // 2024 Adult Compendium activity categories; pace for walking, running, cycling when supplied.
  // For resistance training, swimming and machines, duration includes ordinary rests; subjective intensity selected by owner.
  let met:number|undefined;
  const index=intensity==="light"?0:intensity==="vigorous"?2:1;
  switch(activity){
    case "walking": met=mph!==null?(mph<2?2.3:mph<2.5?2.8:mph<2.8?3:mph<3.5?3.8:mph<4?4.8:mph<4.5?5.5:mph<5?7.0:mph<=5.5?8.5:undefined):intensity?[2.3,3.8,4.8][index]:undefined;break;
    case "running": met=mph!==null?(mph<4?3.3:mph<4.3?6.5:mph<5?7.8:mph<5.5?8.5:mph<6?9:mph<6.7?9.3:mph<7?10.5:mph<7.5?11:mph<8?11.8:mph<8.6?12:mph<9?12.5:mph<=10?13:undefined):intensity?[6,7.5,10.5][index]:undefined;break;
    case "cycling": met=mph!==null?(mph<10?4:mph<12?6.8:mph<14?8:mph<16?10:mph<20?12:mph<=25?15.8:undefined):intensity?[4.3,7,9][index]:undefined;break;
    case "fitness": met=intensity?[3.5,3.5,6][index]:undefined;break;
    case "swimming": met=intensity?[5.8,6,9.8][index]:undefined;break;
    case "rowing": met=intensity?[5,5,7.3][index]:undefined;break;
    case "elliptical": met=intensity?[5,5,9][index]:undefined;break;
    default:return null;
  }
  if(met===undefined)return null;
  const multiplier=3.5*kg/200*mins;
  return {estimated_kcal:Math.round((met-1)*multiplier),estimated_gross_kcal:Math.round(met*multiplier),estimate_met:met,estimate_weight_kg:kg,estimate_intensity:intensity??null};
}
