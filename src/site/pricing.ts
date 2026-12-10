/**
 * Baseline grease trap pricing that website Pumpy may quote as a rough estimate.
 * Set by the owner: up to 750 gallons is a flat $249.99; over 750 gallons is $0.33 per gallon;
 * a 4% manifest fee is added to every service. Outside the City of Houston a fuel surcharge may apply.
 */
export const GREASE_PRICING = {
  flatUpToGallons: 750,
  flatCents: 24_999,
  perGallonCentsOver: 33,
  manifestFeeRate: 0.04,
} as const;

export type GreaseEstimate = {
  gallons: number;
  basis: "flat" | "per_gallon";
  serviceCents: number;
  manifestFeeCents: number;
  totalCents: number;
  insideHouston: boolean;
  /** True outside the City of Houston: the estimate may go up with a fuel surcharge. */
  fuelSurchargeMayApply: boolean;
};

export function estimateGreaseTrap(gallons: number, insideHouston: boolean): GreaseEstimate {
  if (!Number.isFinite(gallons) || gallons <= 0) throw new Error("Gallons must be a positive number.");
  const p = GREASE_PRICING;
  const flat = gallons <= p.flatUpToGallons;
  const serviceCents = flat ? p.flatCents : Math.round(gallons * p.perGallonCentsOver);
  const manifestFeeCents = Math.round(serviceCents * p.manifestFeeRate);
  return {
    gallons,
    basis: flat ? "flat" : "per_gallon",
    serviceCents,
    manifestFeeCents,
    totalCents: serviceCents + manifestFeeCents,
    insideHouston,
    fuelSurchargeMayApply: !insideHouston,
  };
}

export const dollars = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
