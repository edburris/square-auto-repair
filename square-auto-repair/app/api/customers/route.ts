import { NextRequest, NextResponse } from "next/server";
import { getSquareClient, SquareError } from "@/lib/square";
import { normalizePhone } from "@/lib/phone";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const givenName = (body?.givenName || "").trim();
  const familyName = (body?.familyName || "").trim();
  const phone = normalizePhone(body?.phoneNumber || "");

  if (!givenName || !phone) {
    return NextResponse.json(
      { error: "First name and a valid phone number are required" },
      { status: 400 }
    );
  }

  const square = getSquareClient();

  try {
    const result = await square.customers.create({
      idempotencyKey: randomUUID(),
      givenName,
      familyName: familyName || undefined,
      phoneNumber: phone,
    });

    return NextResponse.json({
      customer: {
        id: result.customer?.id,
        givenName: result.customer?.givenName,
        familyName: result.customer?.familyName,
        phoneNumber: result.customer?.phoneNumber,
        vehicles: [],
      },
    });
  } catch (err) {
    if (err instanceof SquareError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode ?? 502 });
    }
    return NextResponse.json({ error: "Couldn't create the Square customer" }, { status: 502 });
  }
}
