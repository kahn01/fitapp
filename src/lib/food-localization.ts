export function foldFoodQuery(value: string) {
  return value.toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\\s+/g, " ")
    .trim();
}

const TURKISH_FOOD_LABELS: Array<{ match: RegExp; label: string }> = [
  { match: /^(haslanmis|haslama) tavuk( gogsu)?$/, label: "Haşlanmış tavuk göğsü" },
  { match: /^tavuk gogsu$/, label: "Tavuk göğsü" },
  { match: /^(haslanmis|haslama) yumurta$/, label: "Haşlanmış yumurta" },
  { match: /^(haslanmis|haslama) yumurta beyazi$/, label: "Haşlanmış yumurta beyazı" },
  { match: /^yumurta beyazi$/, label: "Yumurta beyazı" },
  { match: /^yumurta$/, label: "Yumurta, tam" },
  { match: /^(pirinc pilavi|pilav)$/, label: "Pirinç pilavı" },
  { match: /^yulaf( ezmesi)?$/, label: "Yulaf ezmesi" },
];

export function getTurkishFoodLabel(query: string, sourceName: string) {
  const foldedQuery = foldFoodQuery(query);
  const exactMatch = TURKISH_FOOD_LABELS.find(item => item.match.test(foldedQuery));
  if (exactMatch) return exactMatch.label;

  const foldedName = foldFoodQuery(sourceName);
  if (/chicken.*(breast|white meat).*(stewed|boiled|cooked)|chicken.*(stewed|boiled).*breast/.test(foldedName)) {
    return "Haşlanmış tavuk göğsü";
  }
  if (/egg.*whole.*(hard boiled|boiled|cooked)/.test(foldedName)) return "Haşlanmış yumurta";
  if (/egg white.*(boiled|cooked)/.test(foldedName)) return "Pişmiş yumurta beyazı";
  if (/oats.*(cooked|rolled)/.test(foldedName)) return "Yulaf ezmesi";
  if (/rice.*white.*cooked/.test(foldedName)) return "Pişmiş beyaz pirinç";
  return sourceName;
}
