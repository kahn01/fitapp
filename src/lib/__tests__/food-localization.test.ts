import { describe, expect, it } from "vitest";
import { expandFoodQueries, foldFoodQuery, getTurkishFoodLabel } from "../food-localization";

describe("Turkish food search", () => {
  it("normalizes Turkish characters", () => {
    expect(foldFoodQuery("Haşlanmış Tavuk Göğsü")).toBe("haslanmis tavuk gogsu");
  });

  it("expands Turkish foods into matching source-language queries", () => {
    expect(expandFoodQueries("haşlanmış tavuk")).toEqual([
      "chicken breast meat cooked stewed", "chicken breast cooked",
    ]);
    expect(expandFoodQueries("bulgur pilavı")).toEqual(["bulgur cooked", "bulgur wheat cooked"]);
    expect(expandFoodQueries("bilinmeyen besin")).toEqual(["bilinmeyen besin"]);
  });

  it("localizes matching USDA descriptions without mislabeling unrelated foods", () => {
    expect(getTurkishFoodLabel("haşlanmış tavuk", "Chicken breast, meat only, cooked, stewed"))
      .toBe("Haşlanmış tavuk göğsü");
    expect(getTurkishFoodLabel("haşlanmış yumurta", "Egg, whole, cooked, hard-boiled"))
      .toBe("Haşlanmış yumurta");
    expect(getTurkishFoodLabel("yulaf", "Oats, rolled, cooked")).toBe("Yulaf ezmesi");
    expect(getTurkishFoodLabel("protein bar", "Chocolate protein bar")).toBe("Chocolate protein bar");
  });
});
