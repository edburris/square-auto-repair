import { NextRequest, NextResponse } from "next/server";
import { getSquareClient, SquareError, VEHICLES_ATTRIBUTE_KEY } from "@/lib/square";
import { normalizePhone } from "@/lib/phone";
import { parseVehicles } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const phoneParam = req.nextUrl.searchParams.get("phone") || "";
  const phone = normalizePhone(phoneParam);
  if (!phone) {
    return NextResponse.json(
      { error: "Enter a valid 10-digit US phone number" },
      { status: 400 }
    );
  }

  const square = getSquareClient();

  try {
    const result = await square.customers.search({
      query: { filter: { phoneNumber: { exact: phone } } },
      limit: BigInt(5),
    });

    const customers = result.customers ?? [];

    const withVehicles = await Promise.all(
      customers.map(async (c) => {
        let vehicles: ReturnType<typeof parseVehicles> = [];
        try {
          const attr = await square.customers.customAttributes.get({
            customerId: c.id!,
            key: VEHICLES_ATTRIBUTE_KEY,
          });
          vehicles = parseVehicles(attr.customAttribute?.value);
        } catch (err) {
          // No attribute set yet for this customer - that's fine, just no vehicles.
          if (!(err instanceof SquareError) || err.statusCode !== 404) throw err;
        }
        return {
          id: c.id,
          givenName: c.givenName,
          familyName: c.familyName,
          phoneNumber: c.phoneNumber,
          emailAddress: c.emailAddress,
          vehicles,
        };
      })
    );

    return NextResponse.json({ customers: withVehicles });
  } catch (err) {
    if (err instanceof SquareError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode ?? 502 });
    }
    return NextResponse.json({ error: "Square lookup failed" }, { status: 502 });
  }
}
