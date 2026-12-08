# Sewer Squad Agent API

A small JSON API so AI agents and reporting tools can read business data and add or change
customers, locations, contacts, jobs and leads. Invoices and payments are read-only, and nothing
can be deleted. A machine-readable description is at `/api/v1/openapi.json` (no key needed).

**Base URL:** `https://portal.sewersquadservices.com/api/v1`

## Authentication

Every request needs this header:

```
Authorization: Bearer <API_KEY>
```

Keys are made in **Settings → Integrations → API keys for AI agents**, as **Read only** or
**Read & write**. The key is shown once; only a hash is stored. A key acts as the staff member who
made it (the audit log names them), never with more than their permissions, and stops working
when it is revoked or that person is deactivated. A Read & write key can use
`customers.write`, `jobs.write`, `plans.write` and `support.manage` (leads), nothing else.

The older `AGENT_API_KEY` environment variable still works as a read-only key (32+ characters).

A missing, wrong or revoked key gets `401`; a read-only key on a write endpoint gets `403`.

## Limits

60 requests per minute for the key. Over the limit you get `429` with `Retry-After: 60`.
Successful responses include `X-RateLimit-Remaining`.

## Query parameters (all endpoints)

| Param | Meaning |
|---|---|
| `from`, `to` | Dates as `YYYY-MM-DD`, inclusive. Filters invoices by issue date, jobs by service date, payments by date received, customers by date added. |
| `status` | `paid`, `unpaid` or `overdue` (see each endpoint). |
| `customer_id` | A customer's `id` from `/customers`. |
| `page`, `limit` | Paging. `limit` defaults to 50, maximum 200. |

Unknown parameters or bad values return `400` with details, so typos never silently return
everything.

Every list response looks like:

```json
{ "data": [ ... ], "page": 1, "limit": 50, "total": 123, "has_more": true }
```

Money is in US dollars (e.g. `667.5`). Dates are `YYYY-MM-DD`; timestamps are ISO 8601 (UTC).

## Endpoints

### `GET /invoices`
Fields: `id`, `number`, `customer {id, name}`, `location`, `service`, `service_date`, `issue_date`,
`due_date`, `gallons`, `price_per_gallon`, `total`, `amount_paid`, `balance`,
`status` (`paid`, `unpaid`, `overdue`, `written_off`).
`status=unpaid` returns all open invoices (including overdue); `status=overdue` only those past
their due date. Draft and void invoices are never returned.

### `GET /jobs`
Fields: `id`, `number`, `customer`, `location`, `address`, `date`, `service_type`, `job_type`,
`gallons` (pumped, once done), `estimated_gallons`, `disposal_site`, `price`, `price_per_gallon`,
`invoice {id, number, status}`, `status` (e.g. `scheduled`, `completed`), `completed_at`.
`status=paid` / `unpaid` follow the job's invoice; `status=overdue` means the service date has
passed and the job isn't done.

### `GET /customers`
Fields: `id`, `name`, `account_number`, `contact_name`, `phone`, `email`, `address`,
`locations [...]`, `service_frequency` (e.g. "Every 90 days"), `next_service_date`,
`price_per_gallon`, `flat_price`, `payment_terms` (e.g. "Net 30"), `payment_terms_days`,
`balance`, `active`.
`status=paid` = nothing owed, `unpaid` = has an open balance, `overdue` = has a past-due invoice.

### `GET /lead-lists`
Lists newest first (`from`/`to` filter by date added), each with `businesses [...]` and the call
result: `outcome` (`not_called`, `answered`, `no_answer`, `voicemail`, `call_back`, `interested`,
`not_interested`, `wrong_number`), `calls`, `last_called_at`, `last_note`, `call_back_on`, `lead_id`.

### `GET /payments`
Fields: `id`, `number`, `invoice_id`, `invoices [{id, number, amount}]` (a payment can cover
several invoices), `customer`, `amount`, `refunded`, `date`, `method` (`card`, `ach`, `check`,
`cash`, `other`), `status`, `reference`.
`status=paid` = settled payments, `unpaid` = pending or failed. Payments can't be overdue, so
`status=overdue` returns nothing.

## Write endpoints (Read & write key)

Send JSON with `Content-Type: application/json`. Field names are snake_case and choices are
lowercase. Unknown fields are refused with `400`, so typos never half-save. Responses are
`{ "data": ... }`; errors are `{ "error", "message" }`.

| Endpoint | What it does |
|---|---|
| `POST /customers` | Add a customer: `name` (required), `type` (`restaurant`, `hotel`, …), `email`, `phone`, `website`, `notes`, `billing` (`consolidated`/`per_location`), optional `location` and `contact` (below). A customer with the same name gets `409` naming the existing id unless `"allow_duplicate": true`. Returns the customer as `GET /customers` shows it. |
| `PATCH /customers/{id}` | Change `name`, `type`, `email`, `phone`, `website`, `notes`. Send only what changes. |
| `POST /customers/{id}/locations` | Add a service address: `address_line1`, `city`, `zip` (required), `name`, `address_line2`, `state` (default `TX`), `site_contact_name/phone/email`, `access_instructions`, `window_start`/`window_end` (`HH:MM`), `manifest_fee` (`none`, `standard`, `city_of_houston`, `waived`), `traps: [{type, capacity_gallons, placement}]`. |
| `POST /customers/{id}/contacts` | Add a contact: `name` (required), `title`, `email`, `phone`, `location_id`, `primary`, `receives_invoices`, `receives_reminders`, `sms_opt_in` + `sms_opt_in_source` (how they agreed). |
| `POST /jobs` | Schedule service: `location_id`, `service_type` (`grease_trap_pumping`, …), `date` (required); `type` `one_time` (default), `recurring` (needs `interval_days` and a trap at the location) or `emergency`; `pricing` (`flat_rate`/`per_gallon`), `price` in dollars, `window_start`/`window_end`, `estimated_gallons`, `priority`, `instructions` (driver), `internal_notes`. |
| `POST /jobs/{id}/reschedule` | `date`, `reason` (required), `window_start`, `window_end`. |
| `POST /jobs/{id}/cancel` | `reason` (required). |
| `POST /lead-lists` | Add a list of businesses to call: `name`, `notes`, `businesses: [{name, contact_name, phone, email, address, website, notes}]` (up to 500; duplicates by phone or name are skipped). Shows under **Lead Lists ⭐** in the portal. |
| `POST /lead-lists/{id}/businesses` | Add more businesses to a list. |
| `POST /leads` | `name`, `company`, `email`, `phone`, `source` (`phone`, `website`, `referral`, `email`, `other`), `message`. |

```bash
curl -s -X POST https://portal.sewersquadservices.com/api/v1/customers \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"name":"Taco Town","phone":"713-555-0100",
       "location":{"address_line1":"500 Main St","city":"Houston","zip":"77002",
                   "traps":[{"type":"grease_trap","capacity_gallons":1000}]},
       "contact":{"name":"Maria Lopez","email":"maria@tacotown.test"}}'
```

## Example

(Illustrative response; totals include the manifest fee.)

```bash
curl -s "https://portal.sewersquadservices.com/api/v1/invoices?status=overdue&from=2026-09-01&to=2026-10-31&limit=20" \
  -H "Authorization: Bearer $SEWERSQUAD_API_KEY"
```

```json
{
  "data": [
    {
      "id": "9b1f…",
      "number": "081",
      "customer": { "id": "3c7a…", "name": "Example Café" },
      "service_date": "2026-09-12",
      "issue_date": "2026-09-12",
      "due_date": "2026-10-12",
      "gallons": 600,
      "price_per_gallon": 0.89,
      "total": 555.36,
      "amount_paid": 0,
      "balance": 555.36,
      "status": "overdue"
    }
  ],
  "page": 1, "limit": 20, "total": 1, "has_more": false
}
```

Keep the key secret: anyone with it can read all customer and billing data. To rotate it, change
`AGENT_API_KEY` in Vercel and redeploy; the old key stops working immediately.
