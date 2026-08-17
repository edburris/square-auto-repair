/**
 * V1 vehicle storage: vehicles live as a JSON array in a Square Customer
 * Custom Attribute (key: sar_vehicles), so Square stays the system of
 * record for customer + vehicle data — no separate database needed yet.
 *
 * Once digital inspections / repair orders are built we'll outgrow this
 * (custom attribute string values cap out at 1000 UTF-8 characters) and
 * move vehicles into a proper Postgres table keyed by square_customer_id.
 * For VIN scan/lookup alone this keeps the whole app running on Square.
 */

const MAX_ATTRIBUTE_CHARS = 1000;

export interface Vehicle {
  vin: string;
  year?: string;
  make?: string;
  model?: string;
  trim?: string;
  engine?: string;
  driveType?: string;
  bodyClass?: string;
  addedAt: string;
}

export function parseVehicles(rawValue: unknown): Vehicle[] {
  if (typeof rawValue !== "string" || !rawValue.trim()) return [];
  try {
    const parsed = JSON.parse(rawValue);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Adds/updates a vehicle in the list and serializes back to a string,
 * dropping the oldest vehicles if needed to stay under the 1000-character
 * custom attribute limit (newest vehicles are kept).
 */
export function upsertVehicle(existing: Vehicle[], vehicle: Vehicle): { vehicles: Vehicle[]; serialized: string } {
  const vehicles = [...existing];
  const idx = vehicles.findIndex((v) => v.vin === vehicle.vin);
  if (idx >= 0) {
    vehicles[idx] = vehicle;
  } else {
    vehicles.push(vehicle);
  }

  // Newest-first, then trim from the end until it fits.
  let ordered = [...vehicles].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  let serialized = JSON.stringify(ordered);
  while (serialized.length > MAX_ATTRIBUTE_CHARS && ordered.length > 1) {
    ordered = ordered.slice(0, -1);
    serialized = JSON.stringify(ordered);
  }

  return { vehicles: ordered, serialized };
}
