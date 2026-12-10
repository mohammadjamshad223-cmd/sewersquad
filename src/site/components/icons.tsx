import {
  Building2, CalendarCheck, ClipboardList, Container, Droplet, FileText, Fuel, GraduationCap, Hotel, Layers, Shirt, ShieldCheck,
  Store, Truck, UtensilsCrossed, Waves, WashingMachine, Wrench, Baby, Car, Home, ChefHat, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  droplet: Droplet, layers: Layers, "washing-machine": WashingMachine, container: Container, waves: Waves, "calendar-check": CalendarCheck,
  "file-text": FileText, "clipboard-list": ClipboardList, truck: Truck, wrench: Wrench, shield: ShieldCheck,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  const C = ICONS[name] ?? Droplet;
  return <C className={className} aria-hidden />;
}

/** Icon for an industry page, picked from its slug. */
export function industryIcon(slug: string): LucideIcon {
  if (slug.includes("car-wash")) return Car;
  if (slug.includes("restaurant")) return UtensilsCrossed;
  if (slug.includes("gas-station")) return Fuel;
  if (slug.includes("hotel")) return Hotel;
  if (slug.includes("residential")) return Home;
  if (slug.includes("school")) return GraduationCap;
  if (slug.includes("daycare")) return Baby;
  if (slug.includes("laundromat")) return Shirt;
  if (slug.includes("kitchen")) return ChefHat;
  if (slug.includes("grocery")) return Store;
  return Building2;
}
