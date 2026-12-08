export function foldFoodQuery(value: string) {
  return value.toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\\s+/g, " ")
    .trim();
}

type FoodAlias = {
  match: RegExp;
  queries: string[];
  label?: string;
  sourceMatch?: RegExp;
};

const TURKISH_FOOD_ALIASES: FoodAlias[] = [
  { match: /^(haslanmis|haslama) tavuk( gogsu)?$/, queries: ["chicken breast meat cooked stewed", "chicken breast cooked"], label: "Haşlanmış tavuk göğsü", sourceMatch: /chicken.*(breast|white meat).*(stewed|boiled|cooked)/ },
  { match: /^tavuk gogsu$/, queries: ["chicken breast meat", "chicken breast cooked"], label: "Tavuk göğsü", sourceMatch: /chicken.*breast/ },
  { match: /^(izgara|firinda) tavuk( gogsu)?$/, queries: ["chicken breast grilled", "chicken breast roasted"], label: "Izgara tavuk göğsü", sourceMatch: /chicken.*(grilled|roasted)/ },
  { match: /^tavuk but(u)?$/, queries: ["chicken thigh cooked", "chicken leg cooked"], label: "Tavuk but", sourceMatch: /chicken.*(thigh|leg)/ },
  { match: /^(haslanmis|haslama) yumurta$/, queries: ["egg whole cooked hard-boiled"], label: "Haşlanmış yumurta", sourceMatch: /egg.*whole.*(hard boiled|boiled|cooked)/ },
  { match: /^(haslanmis|haslama) yumurta beyazi$/, queries: ["egg white cooked"], label: "Haşlanmış yumurta beyazı", sourceMatch: /egg white.*(boiled|cooked)/ },
  { match: /^yumurta beyazi$/, queries: ["egg white"], label: "Yumurta beyazı", sourceMatch: /egg white/ },
  { match: /^yumurta$/, queries: ["egg whole"], label: "Yumurta", sourceMatch: /egg.*whole/ },
  { match: /^(pirinc pilavi|pilav)$/, queries: ["rice white long-grain cooked", "rice pilaf cooked"], label: "Pirinç pilavı", sourceMatch: /rice.*(cooked|pilaf)/ },
  { match: /^bulgur( pilavi)?$/, queries: ["bulgur cooked", "bulgur wheat cooked"], label: "Bulgur", sourceMatch: /bulgur/ },
  { match: /^yulaf( ezmesi)?$/, queries: ["oats rolled dry", "oatmeal cooked"], label: "Yulaf ezmesi", sourceMatch: /oat/ },
  { match: /^mercimek( corbasi)?$/, queries: ["lentils cooked", "lentil soup"], label: "Mercimek", sourceMatch: /lentil/ },
  { match: /^kuru fasulye$/, queries: ["white beans cooked", "common beans cooked"], label: "Kuru fasulye", sourceMatch: /beans/ },
  { match: /^nohut$/, queries: ["chickpeas cooked"], label: "Nohut", sourceMatch: /chickpea/ },
  { match: /^haslanmis patates$/, queries: ["potatoes boiled cooked"], label: "Haşlanmış patates", sourceMatch: /potato.*(boiled|cooked)/ },
  { match: /^tatli patates$/, queries: ["sweet potato cooked"], label: "Tatlı patates", sourceMatch: /sweet potato/ },
  { match: /^yogurt$/, queries: ["plain yogurt"], label: "Yoğurt", sourceMatch: /yogurt/ },
  { match: /^sut$/, queries: ["milk whole"], label: "Süt", sourceMatch: /milk/ },
  { match: /^muz$/, queries: ["banana raw"], label: "Muz", sourceMatch: /banana/ },
  { match: /^elma$/, queries: ["apple raw"], label: "Elma", sourceMatch: /apple/ },
];

export function expandFoodQueries(query: string): string[] {
  const folded = foldFoodQuery(query);
  const alias = TURKISH_FOOD_ALIASES.find(item => item.match.test(folded));
  return alias ? alias.queries : [query.trim()];
}

export function getTurkishFoodLabel(query: string, sourceName: string) {
  const foldedQuery = foldFoodQuery(query);
  const foldedName = foldFoodQuery(sourceName);
  const alias = TURKISH_FOOD_ALIASES.find(item => item.match.test(foldedQuery));
  if (alias?.label && alias.sourceMatch?.test(foldedName)) return alias.label;

  if (/chicken.*(breast|white meat).*(stewed|boiled|cooked)|chicken.*(stewed|boiled).*breast/.test(foldedName)) return "Pişmiş tavuk göğsü";
  if (/chicken.*(breast|white meat).*grilled/.test(foldedName)) return "Izgara tavuk göğsü";
  if (/egg.*whole.*(hard boiled|boiled|cooked)/.test(foldedName)) return "Haşlanmış yumurta";
  if (/egg white.*(boiled|cooked)/.test(foldedName)) return "Pişmiş yumurta beyazı";
  if (/oats|oatmeal/.test(foldedName)) return "Yulaf ezmesi";
  if (/rice.*(white|long grain).*cooked/.test(foldedName)) return "Pişmiş pirinç";
  if (/bulgur/.test(foldedName)) return "Bulgur";
  if (/lentil/.test(foldedName)) return "Mercimek";
  if (/chickpea/.test(foldedName)) return "Nohut";
  if (/yogurt/.test(foldedName)) return "Yoğurt";
  if (/banana/.test(foldedName)) return "Muz";
  if (/apple/.test(foldedName)) return "Elma";
  return sourceName;
}
