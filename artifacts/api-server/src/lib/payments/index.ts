import { eq } from "drizzle-orm";
import { db, platformSettingsTable } from "@workspace/db";
import { flutterwaveGateway } from "./provider-flutterwave";
import { paystackGateway } from "./provider-paystack";
import type { PaymentGateway, PaymentProviderId } from "./types";

export type {
  PaymentGateway,
  PaymentProviderId,
  VerifyTransactionResult,
} from "./types";

export const GATEWAYS: Record<PaymentProviderId, PaymentGateway> = {
  paystack: paystackGateway,
  flutterwave: flutterwaveGateway,
};

export const DEFAULT_PAYMENT_GATEWAY: PaymentProviderId = "paystack";
export const ACTIVE_PAYMENT_GATEWAY_KEY = "active_payment_gateway";

export function isPaymentProviderId(value: unknown): value is PaymentProviderId {
  return value === "paystack" || value === "flutterwave";
}

export function listGateways(): Array<{
  id: PaymentProviderId;
  label: string;
  configured: boolean;
  missing: string[];
}> {
  return (Object.keys(GATEWAYS) as PaymentProviderId[]).map((id) => {
    const gw = GATEWAYS[id];
    return {
      id,
      label: gw.label,
      configured: gw.isConfigured(),
      missing: gw.missingConfig(),
    };
  });
}

/**
 * Resolves the active gateway id from platform_settings, falling back to the
 * default when unset, unreadable, or when the stored gateway is no longer
 * configured (e.g. its keys were removed) — so a misconfiguration cannot take
 * payments offline as long as the default gateway is available.
 */
export async function getActiveGatewayId(): Promise<PaymentProviderId> {
  let stored: PaymentProviderId | null = null;
  try {
    const row = await db
      .select()
      .from(platformSettingsTable)
      .where(eq(platformSettingsTable.key, ACTIVE_PAYMENT_GATEWAY_KEY))
      .limit(1)
      .then((r) => r[0]);
    if (row && isPaymentProviderId(row.value)) stored = row.value;
  } catch {
    // Reading settings must never break a payment flow.
    stored = null;
  }

  if (!stored) return DEFAULT_PAYMENT_GATEWAY;

  if (!GATEWAYS[stored].isConfigured()) {
    const fallback = GATEWAYS[DEFAULT_PAYMENT_GATEWAY];
    if (fallback.isConfigured()) return DEFAULT_PAYMENT_GATEWAY;
  }
  return stored;
}

export async function getActiveGateway(): Promise<PaymentGateway> {
  return GATEWAYS[await getActiveGatewayId()];
}

export function getGateway(id: PaymentProviderId): PaymentGateway {
  return GATEWAYS[id];
}

export async function setActiveGatewayId(
  id: PaymentProviderId,
  updatedBy: number,
): Promise<void> {
  const now = new Date();
  await db
    .insert(platformSettingsTable)
    .values({
      key: ACTIVE_PAYMENT_GATEWAY_KEY,
      value: id,
      updatedBy,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: platformSettingsTable.key,
      set: { value: id, updatedBy, updatedAt: now },
    });
}
