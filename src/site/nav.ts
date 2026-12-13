import { cities, industries, resources, services } from "./content";
import type { NavGroup } from "./components/header";

export const mainNav: NavGroup[] = [
  { label: "Services", href: "/services", all: "All services", wide: true, items: services.map((s) => ({ label: s.title, href: `/services/${s.slug}` })) },
  { label: "Industries", href: "/who-we-serve", all: "All industries we serve", items: industries.map((i) => ({ label: i.name, href: `/industries/${i.slug}` })) },
  { label: "Compliance", href: "/resources", all: "All guides & regulations", items: resources.map((r) => ({ label: r.name, href: `/resources/${r.slug}` })) },
  { label: "Service Areas", href: "/service-areas", all: "All 30 service areas", wide: true, items: cities.map((c) => ({ label: c.city, href: `/service-areas/${c.slug}` })) },
  {
    label: "About",
    href: "/contact",
    all: "Contact us",
    items: [
      { label: "Client Portal (Manifests)", href: "/client-portal" },
      { label: "Who We Serve", href: "/who-we-serve" },
      { label: "Maintenance Plans", href: "/services/grease-trap-maintenance-plans" },
      { label: "24/7 Emergency Service", href: "/services/emergency-grease-trap-cleaning-houston" },
      { label: "Privacy Policy", href: "/privacy-policy" },
    ],
  },
];

/** The six core services shown as cards on the home page (as in the design). */
export const coreServices = [
  { label: "Grease Trap Cleaning", slug: "grease-trap-cleaning-houston", icon: "droplet", desc: "Removal of built-up grease, sludge, and food solids from indoor and outdoor traps to prevent odors, clogs, and failed inspections." },
  { label: "Grit Trap Cleaning", slug: "grit-trap-cleaning-houston", icon: "layers", desc: "Removal of sand, grit, oil and compacted sludge from car wash pits and grit traps, so bays drain and grit stays out of the sewer." },
  { label: "Lint Trap Cleaning", slug: "lint-trap-cleaning-houston", icon: "washing-machine", desc: "Removal of lint, hair and detergent sludge from laundry lint traps, so washers keep draining and water stays off the floor." },
  { label: "Septic Pumping", slug: "septic-tank-pumping-houston", icon: "container", desc: "Full septic tank pump-outs, solids included, for homes and commercial properties before the tank backs up." },
  { label: "Hydro Jetting", slug: "hydro-jetting-houston", icon: "waves", desc: "High-pressure line cleaning for stubborn buildup and recurring blockages in commercial kitchen plumbing systems." },
  { label: "Maintenance Plans", slug: "grease-trap-maintenance-plans", icon: "calendar-check", desc: "Set a recurring schedule so your trap is serviced before it causes a problem." },
] as const;
