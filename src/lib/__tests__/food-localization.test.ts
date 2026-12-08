import { describe, expect, it } from "vitest";
import { foldFoodQuery, getTurkishFoodLabel } from "../food-localization";

describe("Turkish food search labels", () => {
  it("folds Turkish characters consistently", () => {
    expect(foldFoodQuery("Haşlanmış Tavuk Göğsü")).toBe("haslanmis tavuk gogsu");
  });

  it("shows Turkish labels for common Turkish queries", () => {
    expect(getTurkishFoodLabel("haşlanmış tavuk", "Chicken breast, meat only, cooked, stewed"))
      .toBe("Haşlanmış tavuk göğsü");
    expect(getTurkishFoodLabel("haşlanmış yumurta", "Egg, whole, cooked, hard-boiled"))
      .toBe("Haşlanmış yumurta");
    expect(getTurkishFoodLabel("yulaf", "Oats, rolled, cooked"))
      .toBe("Yulaf ezmesi");
  });

  it("does not translate unrelated branded food names", () => {
    expect(getTurkishFoodLabel("protein bar", "Chocolate protein bar"))
      .toBe("Chocolate protein bar");
  });
});
