import { NextRequest, NextResponse } from "next/server";
import {
  ensureVehiclesAttributeDefinition,
  getSquareClient,
  SquareError,
  VEHICLES_ATTRIBUTE_KEY,
} from "@/lib/square";
import { parseVehicles, upsertVehicle, Vehicle } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const customerId: string | undefined = body?.customerId;
  const vehicle: Partial<Vehicle> | undefined = body?.vehicle;

  if (!customerId || !vehicle?.vin) {
    return NextResponse.json({ error: "customerId and vehicle.vin are required" }, { status: 400 });
  }

  const square = getSquareClient();

  try {
    await ensureVehiclesAttributeDefinition();

    let existing: Vehicle[] = [];
    try {
      const current = await square.customers.customAttributes.get({
        customerId,
        key: VEHICLES_ATTRIBUTE_KEY,
      });
      existing = parseVehicles(current.customAttribute?.value);
    } catch (err) {
      if (!(err instanceof SquareError) || err.statusCode !== 404) throw err;
    }

    const { vehicles, serialized } = upsertVehicle(existing, {
      vin: vehicle.vin,
      year: vehicle.year,
      make: vehicle.make,
      model: vehicle.model,
      trim: vehicle.trim,
      engine: vehicle.engine,
      driveType: vehicle.driveType,
      bodyClass: vehicle.bodyClass,
      addedAt: new Date().toISOString(),
    });

    await square.customers.customAttributes.upsert({
      customerId,
      key: VEHICLES_ATTRIBUTE_KEY,
      customAttribute: { value: serialized },
    });

    return NextResponse.json({ vehicles });
  } catch (err) {
    if (err instanceof SquareError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode ?? 502 });
    }
    return NextResponse.json({ error: "Couldn't save the vehicle to Square" }, { status: 502 });
  }
}
