import { NextRequest, NextResponse } from "next/server";
import { validateVin } from "@/lib/vin";

export const dynamic = "force-dynamic";

interface NhtsaResult {
  ErrorCode?: string;
  ErrorText?: string;
  Make?: string;
  Model?: string;
  ModelYear?: string;
  Trim?: string;
  BodyClass?: string;
  DriveType?: string;
  EngineCylinders?: string;
  EngineHP?: string;
  DisplacementL?: string;
  FuelTypePrimary?: string;
  VehicleType?: string;
  PlantCountry?: string;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ vin: string }> }) {
  const { vin } = await params;
  const { valid, reason, normalized } = validateVin(vin);
  if (!valid) {
    return NextResponse.json({ error: reason }, { status: 400 });
  }

  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${normalized}?format=json`;

  let res: Response;
  try {
    res = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 30 } }); // NHTSA data is static per VIN; cache 30d
  } catch {
    return NextResponse.json({ error: "Couldn't reach the VIN decoder. Try again." }, { status: 502 });
  }

  if (!res.ok) {
    return NextResponse.json({ error: `VIN decoder returned ${res.status}` }, { status: 502 });
  }

  const data = (await res.json()) as { Results?: NhtsaResult[] };
  const result = data.Results?.[0];

  if (!result) {
    return NextResponse.json({ error: "No decode result returned" }, { status: 502 });
  }

  // ErrorCode "0" = clean decode. Other codes are warnings (e.g. check-digit
  // mismatch for non-NA VINs we didn't checksum-validate) - we still return
  // the decode but flag it so the UI can show a caution.
  const cleanDecode = result.ErrorCode === "0" || result.ErrorCode === undefined;

  if (!result.Make && !result.ModelYear) {
    return NextResponse.json(
      { error: "VIN not found in NHTSA's database. Double-check the VIN and try again." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    vin: normalized,
    year: result.ModelYear || undefined,
    make: result.Make || undefined,
    model: result.Model || undefined,
    trim: result.Trim || undefined,
    engine: [result.EngineCylinders && `${result.EngineCylinders}-cyl`, result.DisplacementL && `${result.DisplacementL}L`, result.FuelTypePrimary]
      .filter(Boolean)
      .join(" "),
    driveType: result.DriveType || undefined,
    bodyClass: result.BodyClass || undefined,
    vehicleType: result.VehicleType || undefined,
    plantCountry: result.PlantCountry || undefined,
    decodeWarning: cleanDecode ? undefined : result.ErrorText,
  });
}
