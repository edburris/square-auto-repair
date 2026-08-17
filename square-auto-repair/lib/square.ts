import { SquareClient, SquareEnvironment, SquareError } from "square";

let client: SquareClient | null = null;

/**
 * Lazily-constructed singleton Square client. Lazy so the app can still
 * build/boot even before SQUARE_ACCESS_TOKEN is set — we only throw when a
 * route actually tries to talk to Square.
 */
export function getSquareClient(): SquareClient {
  if (client) return client;

  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) {
    throw new Error(
      "SQUARE_ACCESS_TOKEN is not set. Add it in Railway -> web service -> Variables."
    );
  }

  const env =
    process.env.SQUARE_ENVIRONMENT?.toLowerCase() === "production"
      ? SquareEnvironment.Production
      : SquareEnvironment.Sandbox;

  client = new SquareClient({ token, environment: env });
  return client;
}

export function getLocationId(): string | undefined {
  return process.env.SQUARE_LOCATION_ID || undefined;
}

export { SquareError };

/** Key for the custom attribute definition that stores each customer's vehicle list. */
export const VEHICLES_ATTRIBUTE_KEY = "sar_vehicles";

/**
 * Make sure the "sar_vehicles" custom attribute definition exists on this
 * seller account. Safe to call repeatedly - checks first, only creates if
 * missing. Square Custom Attribute String values allow up to 1000 UTF-8
 * characters, which is what actually stores our vehicle JSON (the Customer
 * `note` field is limited to ~50-60 characters in practice and isn't
 * reliable for structured data).
 */
export async function ensureVehiclesAttributeDefinition(): Promise<void> {
  const square = getSquareClient();
  try {
    await square.customers.customAttributeDefinitions.get({
      key: VEHICLES_ATTRIBUTE_KEY,
    });
    return; // already exists
  } catch (err) {
    if (!(err instanceof SquareError) || err.statusCode !== 404) {
      throw err;
    }
  }

  await square.customers.customAttributeDefinitions.create({
    customAttributeDefinition: {
      key: VEHICLES_ATTRIBUTE_KEY,
      name: "Vehicles (Square Auto Repair)",
      description: "JSON list of vehicles (VIN + decoded specs) scanned for this customer.",
      visibility: "VISIBILITY_READ_WRITE_VALUES",
      schema: {
        $ref: "https://developer-production-s.squarecdn.com/schemas/v1/common.json#squareup.common.String",
      },
    },
  });
}
