import { timingSafeEqual } from "node:crypto";
import type {
  Bank,
  CreatePayoutInput,
  CreatePayoutResult,
  InitializeTransactionInput,
  InitializeTransactionResult,
  PaymentGateway,
  ResolveAccountResult,
  VerifyTransactionResult,
} from "./types";

// Thin wrapper around the Flutterwave v3 REST API
// (https://developer.flutterwave.com). Amounts here are in the major unit
// (naira) — unlike Paystack there is NO ×100 conversion.

const FLW_BASE = "https://api.flutterwave.com/v3";

// Flutterwave documents that its API can take ~25–28s before it gives up, and
// recommends tolerating (ideally retrying) slow responses rather than failing
// fast, so this deadline must sit above that window or we abort requests that
// would have succeeded. Override with FLW_TIMEOUT_MS if needed.
const FLW_TIMEOUT_MS = Number(process.env.FLW_TIMEOUT_MS ?? 30_000);

function getSecret(): string {
  const secret = process.env.FLW_SECRET_KEY;
  if (!secret) throw new Error("FLW_SECRET_KEY is not configured");
  return secret;
}

interface FlwEnvelope<T> {
  status: "success" | "error" | string;
  message: string;
  data: T;
}

type RetryableError = Error & { retryable?: boolean };

interface FlwFetchOptions extends RequestInit {
  /** Extra attempts on transient (timeout / network / 429 / 5xx) failures. */
  retries?: number;
}

function markRetryable(err: Error, retryable: boolean): RetryableError {
  (err as RetryableError).retryable = retryable;
  return err;
}

async function flwFetchOnce<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, FLW_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${FLW_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${getSecret()}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    // A timeout or transport error is transient, so callers may retry it.
    const message = timedOut
      ? `Flutterwave ${path} timed out after ${FLW_TIMEOUT_MS}ms`
      : `Flutterwave ${path} request failed: ${err instanceof Error ? err.message : String(err)}`;
    throw markRetryable(new Error(message), true);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let body: FlwEnvelope<T> | undefined;
  try {
    body = JSON.parse(text) as FlwEnvelope<T>;
  } catch {
    body = undefined;
  }

  if (!res.ok || !body || body.status !== "success") {
    const detail = body?.message || text.slice(0, 300) || res.statusText;
    // A non-429 4xx means the request itself was rejected, so a retry would
    // fail identically; only server-side / rate-limit failures are retryable.
    throw markRetryable(
      new Error(`Flutterwave ${path} failed (HTTP ${res.status}): ${detail}`),
      res.status >= 500 || res.status === 429,
    );
  }
  return body.data;
}

async function flwFetch<T>(path: string, init?: FlwFetchOptions): Promise<T> {
  const { retries = 0, ...rest } = init ?? {};
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await flwFetchOnce<T>(path, rest);
    } catch (err) {
      const retryable = (err as RetryableError).retryable === true;
      if (!retryable || attempt >= retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
}

function normalizeStatus(status: string | undefined): VerifyTransactionResult["status"] {
  const s = (status ?? "").toLowerCase();
  if (s === "successful" || s === "success" || s === "completed") return "success";
  if (s === "failed") return "failed";
  if (s === "cancelled" || s === "canceled") return "abandoned";
  return "pending";
}

/** Constant-time string comparison for the verif-hash header. */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export const flutterwaveGateway: PaymentGateway = {
  id: "flutterwave",
  label: "Flutterwave",

  isConfigured(): boolean {
    return Boolean(process.env.FLW_SECRET_KEY);
  },

  missingConfig(): string[] {
    const missing: string[] = [];
    if (!process.env.FLW_SECRET_KEY) missing.push("FLW_SECRET_KEY");
    if (!process.env.FLW_PUBLIC_KEY) missing.push("FLW_PUBLIC_KEY");
    if (!process.env.FLW_SECRET_HASH) missing.push("FLW_SECRET_HASH");
    return missing;
  },

  async initializeTransaction(
    input: InitializeTransactionInput,
  ): Promise<InitializeTransactionResult> {
    const data = await flwFetch<{ link: string }>(`/payments`, {
      method: "POST",
      body: JSON.stringify({
        // Flutterwave expects the major unit (naira), not kobo.
        amount: Math.round(input.amountNaira),
        tx_ref: input.reference,
        currency: "NGN",
        redirect_url: input.callbackUrl,
        customer: { email: input.email },
        meta: input.metadata,
      }),
    });
    return {
      provider: "flutterwave",
      reference: input.reference,
      redirectUrl: data.link,
      raw: data as unknown as Record<string, unknown>,
    };
  },

  async verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
    const data = await flwFetch<
      | Record<string, unknown>
      | Array<Record<string, unknown>>
    >(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`, {
      retries: 1,
    });

    // The endpoint has historically returned either an object or a list.
    const tx = (Array.isArray(data) ? data[0] : data) as
      | Record<string, unknown>
      | undefined;
    if (!tx) {
      throw new Error(`Flutterwave could not find transaction ${reference}`);
    }
    return {
      provider: "flutterwave",
      reference: String(tx.tx_ref ?? reference),
      status: normalizeStatus(tx.status as string | undefined),
      amountNaira: Number(tx.amount ?? 0),
      currency: String(tx.currency ?? "NGN"),
      channel: (tx.payment_type as string | undefined) ?? null,
      paidAt: (tx.created_at as string | undefined) ?? null,
      raw: tx,
    };
  },

  async listBanks(country = "NG"): Promise<Bank[]> {
    const codes: Record<string, string> = {
      nigeria: "NG",
      ghana: "GH",
      kenya: "KE",
      "south africa": "ZA",
    };
    const cc = codes[country.toLowerCase()] ?? country.toUpperCase();
    const data = await flwFetch<Array<{ name: string; code: string }>>(
      `/banks/${cc}`,
      { retries: 2 },
    );
    return (data ?? [])
      .map((b) => ({ name: b.name, code: String(b.code) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async resolveAccount(
    accountNumber: string,
    bankCode: string,
  ): Promise<ResolveAccountResult> {
    const data = await flwFetch<{ account_number: string; account_name: string }>(
      `/accounts/resolve`,
      {
        method: "POST",
        retries: 1,
        body: JSON.stringify({
          account_number: accountNumber,
          account_bank: bankCode,
        }),
      },
    );
    return { accountNumber: data.account_number, accountName: data.account_name };
  },

  async createPayout(input: CreatePayoutInput): Promise<CreatePayoutResult> {
    const data = await flwFetch<{
      id?: number | string;
      reference?: string;
      status?: string;
    }>(`/transfers`, {
      method: "POST",
      body: JSON.stringify({
        account_bank: input.bankCode,
        account_number: input.accountNumber,
        amount: Math.round(input.amountNaira),
        narration: input.reason ?? "Wallet withdrawal payout",
        currency: "NGN",
        reference: input.reference,
      }),
    });
    return {
      provider: "flutterwave",
      transferCode: String(data.id ?? data.reference ?? input.reference),
      reference: String(data.reference ?? input.reference),
      status: String(data.status ?? "pending"),
      recipientCode: null,
      raw: data as unknown as Record<string, unknown>,
    };
  },

  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
    const secretHash = process.env.FLW_SECRET_HASH;
    if (!secretHash || !signature) return false;
    return safeEqual(signature, secretHash);
  },
};
