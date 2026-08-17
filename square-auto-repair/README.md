# Square Auto Repair

A companion web app that plugs into Square to fill the gaps Square's built-in
tools don't cover for auto repair and quick-lube shops — starting with **VIN
scan & lookup**, with digital inspections and more planned next.

## What's here (V1: VIN Scan & Lookup)

- Scan a VIN barcode (driver-door jamb sticker or windshield corner) with a
  phone camera, or type it in manually. Local checksum validation catches
  mis-scans/typos before calling any API.
- Decodes the VIN via [NHTSA's free vPIC API](https://vpic.nhtsa.dot.gov/api/)
  — year, make, model, trim, engine, drivetrain, body style.
- Looks up (or creates) a Square Customer by phone number.
- Attaches the vehicle to that customer, stored as a Square Customer Custom
  Attribute (`sar_vehicles`) — so Square stays the system of record. No
  separate database yet; that comes when we build digital inspections /
  repair orders, which need one.

## Stack

- Next.js 16 (App Router, TypeScript), deployed on Railway
- [`square`](https://www.npmjs.com/package/square) official Node SDK
- [`@zxing/browser`](https://www.npmjs.com/package/@zxing/browser) for
  in-browser barcode scanning (Code 39 / Code 128)

## Local development

```bash
npm install
cp .env.example .env.local   # fill in your Square sandbox credentials
npm run dev
```

## Environment variables

| Variable | Description |
|---|---|
| `SQUARE_APPLICATION_ID` | From your Square Developer Dashboard app |
| `SQUARE_ACCESS_TOKEN` | Sandbox or production access token |
| `SQUARE_ENVIRONMENT` | `sandbox` or `production` |
| `SQUARE_LOCATION_ID` | Optional — restrict lookups to one location |

On Railway, these are set as service variables (Railway → web service →
Variables), not committed to the repo.

## Roadmap

1. ~~VIN scan & lookup~~ (this)
2. Digital vehicle inspections (multi-point checklist, photos, customer-facing
   report, push approved items into a Square Invoice)
3. Postgres-backed vehicle/repair history (once data outgrows a Square custom
   attribute)
4. Shop capacity/bay scheduling, parts ordering, technician time tracking
