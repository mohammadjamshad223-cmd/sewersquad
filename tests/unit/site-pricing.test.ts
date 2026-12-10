import { describe, expect, it } from "vitest";
import { dollars, estimateGreaseTrap } from "@/site/pricing";

describe("website grease trap estimate", () => {
  it("is a flat $249.99 + 4% manifest fee up to 750 gallons", () => {
    for (const g of [100, 500, 750]) {
      const e = estimateGreaseTrap(g, true);
      expect(e.basis).toBe("flat");
      expect(dollars(e.serviceCents)).toBe("$249.99");
      expect(dollars(e.manifestFeeCents)).toBe("$10.00");
      expect(dollars(e.totalCents)).toBe("$259.99");
    }
  });

  it("is $0.33/gallon + 4% over 750 gallons", () => {
    const e = estimateGreaseTrap(1000, true);
    expect(e.basis).toBe("per_gallon");
    expect(dollars(e.serviceCents)).toBe("$330.00");
    expect(dollars(e.manifestFeeCents)).toBe("$13.20");
    expect(dollars(e.totalCents)).toBe("$343.20");
    expect(dollars(estimateGreaseTrap(3000, true).totalCents)).toBe("$1,029.60");
  });

  it("flags a possible fuel surcharge outside the City of Houston", () => {
    expect(estimateGreaseTrap(500, false).fuelSurchargeMayApply).toBe(true);
    expect(estimateGreaseTrap(500, true).fuelSurchargeMayApply).toBe(false);
  });

  it("rejects bad sizes", () => {
    expect(() => estimateGreaseTrap(0, true)).toThrow();
    expect(() => estimateGreaseTrap(Number.NaN, true)).toThrow();
  });
});
