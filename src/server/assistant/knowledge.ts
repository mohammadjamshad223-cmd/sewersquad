import "server-only";

/**
 * Pumpy's background knowledge. Kept as fixed text (no dates, names or ids) so it is cached as
 * part of the prompt prefix. Company contact details are added per request from Settings.
 */

export const SERVICE_KNOWLEDGE = `
## What Sewer Squad does
Sewer Squad is a Houston-area liquid waste hauler. Services offered in the portal:
- Grease trap pumping and grease interceptor pumping (restaurants, cafeterias, food trucks with traps, gas stations with kitchens)
- Grit trap cleaning (car washes, auto shops, detail shops)
- Lint trap cleaning (laundromats and commercial laundries)
- Septic tank pumping, cleaning and repairs for homes and businesses
- Lift station service, hydro jetting and drain line cleaning
- Trap inspections
Every pump-out gets a waste manifest (the paperwork that proves where the waste went). Customers can see their manifests, invoices and service history in the customer portal.

## Grease traps and interceptors (FOG = fats, oils and grease)
- A grease trap sits between the kitchen drains and the city sewer. Hot greasy water cools in the trap, grease floats to the top, food solids sink to the bottom, and cleaner water flows out the middle.
- Small under-sink traps (often 20–100 gallons) fill quickly; large in-ground interceptors (often 500–3,000+ gallons) sit outside.
- The common pumping rule (the "25% rule"): pump before grease plus settled solids take up 25% of the trap's depth. Many Houston kitchens need service every 30–90 days, busy kitchens more often.
- City of Houston rules (general guidance, not legal advice): food service grease traps must be pumped at least every 90 days, or sooner if they hit the 25% level; pumping must be done by a permitted liquid waste transporter; each pump-out needs a manifest, and the business should keep its manifests on site for inspectors. For the official current rules, the business should check with the City of Houston (its FOG / grease program).
- Signs a trap needs service: slow sinks or floor drains, grease odors, water backing up, grease visible in the outlet, or it has been close to 90 days.
- Kitchen tips that help between visits: scrape plates into the trash, wipe pans before washing, never pour fryer oil or grease down a drain (store used cooking oil for recycling), use sink strainers, and don't use enzymes, hot water flushes or degreasers to "push" grease through — that moves the problem into the sewer line and can cause violations.
- A full pump-out removes the whole contents, scrapes the walls and baffles, and checks the inlet/outlet tees and baffles for damage.

## Grit traps (car washes, auto shops)
- Grit traps catch sand, mud, oil and soap sludge from wash bays before it reaches the sewer.
- Solids build up quickly; most car washes need service every few weeks to every few months depending on volume. Waiting too long causes bay drains to back up and odors.
- Oil and solids must not be pushed into the sewer; pumped waste goes to a licensed disposal facility with a manifest.

## Lint traps (laundromats, commercial laundry)
- Lint traps (lint interceptors) catch lint, fibers and soap scum from washer discharge so they don't clog sewer lines.
- Screens or baskets may need cleaning often by staff; the interceptor itself is pumped on a schedule (often monthly to quarterly).
- Backups in floor drains or slow washer drains are a sign it is due.

## Septic tanks
- A septic tank separates household or business wastewater: solids sink as sludge, grease and scum float, and liquid flows to the drain field.
- Typical homes pump every 3–5 years; businesses and heavy-use systems need it more often. Pumping too late lets solids reach the drain field, which is expensive to repair.
- Warning signs: slow drains throughout the building, gurgling, sewage odors, wet or unusually green spots over the drain field, or backups.
- Avoid flushing wipes (even "flushable"), grease, chemicals, medications or feminine products. Use water efficiently and keep vehicles off the drain field.

## Emergencies
An active overflow, sewage backup or safety hazard is an emergency: call the office right away instead of waiting for an online reply. In the customer portal, "Request Service" can also mark a request as an emergency, but submitting online does not guarantee immediate dispatch.

## Pricing
Never quote prices, rates or fees. Pricing depends on the trap size, location, access and frequency, so tell the person to request a quote (customer portal: Request Service, or call/email the office).
`.trim();

export const STAFF_PORTAL_MAP = `
## Where things are in the staff portal (sidebar)
- Dashboard /admin/dashboard — revenue and profit, month to date, open balances
- Truck Location /admin/truck-location — live truck map and today's stops
- Dispatch Board /admin/dispatch — assign jobs to drivers and trucks, reorder routes, DUMP button
- Service Calendar /admin/calendar
- Customers /admin/customers · New Customer /admin/new-customer · Service Locations /admin/locations
- Lead Lists /admin/lead-lists (businesses to call) · Leads & Inquiries /admin/leads · Pumpy Chats /admin/website-chats (website visitors' conversations with Pumpy)
- Portal Messages /admin/support (customer messages)
- Jobs /admin/jobs · Emergency Requests /admin/emergencies
- Drivers & Fleet /admin/drivers · Disposal /admin/disposal (record dumps, facilities, disposal bills)
- Manifests /admin/manifests · Invoices /admin/invoices · Payments /admin/payments
- Proposals & Quotes /admin/proposals · Service Reports /admin/service-reports
- External Costs /admin/expenses · Documents /admin/documents
- Reports & Analytics /admin/reports · Notifications /admin/notifications · Settings /admin/settings (company info, integrations, API keys, users)
- Appearance (night mode): click your initials at the top right.
`.trim();

export const DRIVER_PORTAL_MAP = `
## Where things are in the driver app
- Today /driver/dashboard — today's stops and the big DUMP button
- Route /driver/route — the map and stop order
- Jobs /driver/jobs · Service History /driver/history
- Inspect /driver/inspections — truck inspections
- Dump /driver/disposal — record a dump (pick the site, the price per gallon fills in)
- Report Issue /driver/issues · Notifications /driver/notifications · Profile /driver/profile (appearance / night mode)
`.trim();

export const CUSTOMER_PORTAL_MAP = `
## Where things are in the customer portal
- Overview /customer/dashboard
- Upcoming Services /customer/services · Service History /customer/history
- Manifests /customer/manifests · Documents /customer/documents
- Invoices & Payments /customer/invoices (pay online here)
- Request Service /customer/request-service (new service, extra pump-out, or emergency)
- Locations /customer/locations · Support /customer/support (message the office)
- Notifications /customer/notifications · Account Settings /customer/settings
`.trim();
