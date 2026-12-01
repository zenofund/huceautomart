// Vendor-neutral payment gateway contract. Each provider (Paystack,
// Flutterwave, ...) implements this interface so the rest of the API layer can
// stay agnostic about which gateway is active. Amounts are ALWAYS expressed in
// naira (major unit) at this boundary — each provider converts to its own unit
// internally (e.g. Paystack multiplies by 100 to get kobo).

export type PaymentProviderId = "paystack" | "flutterwave";

export interface InitializeTransactionInput {
  email: string;
  /** Amount in naira. */
  amountNaira: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}

export interface InitializeTransactionResult {
  provider: PaymentProviderId;
  reference: string;
  /** Hosted checkout URL to redirect the customer to. */
  redirectUrl: string;
  raw: Record<string, unknown>;
}

export type NormalizedPaymentStatus =
  | "success"
  | "failed"
  | "abandoned"
  | "pending";

export interface VerifyTransactionResult {
  provider: PaymentProviderId;
  reference: string;
  /** Normalized status across providers. */
  status: NormalizedPaymentStatus;
  /** Amount in naira (already converted from the provider's unit). */
  amountNaira: number;
  currency: string;
  channel: string | null;
  paidAt: string | null;
  raw: Record<string, unknown>;
}

export interface Bank {
  name: string;
  code: string;
  slug?: string;
}

export interface ResolveAccountResult {
  accountNumber: string;
  accountName: string;
}

export interface CreatePayoutInput {
  /** Amount in naira. */
  amountNaira: number;
  accountNumber: string;
  bankCode: string;
  accountName: string;
  reason?: string;
  reference: string;
  /** Paystack recipient code to reuse, if one was already created. */
  recipientCode?: string | null;
}

export interface CreatePayoutResult {
  provider: PaymentProviderId;
  /** Gateway-side transfer id/code. */
  transferCode: string;
  reference: string;
  status: string;
  /** Provider-specific recipient handle (Paystack only) to persist for reuse. */
  recipientCode?: string | null;
  raw: Record<string, unknown>;
}

export interface PaymentGateway {
  readonly id: PaymentProviderId;
  /** Human label for admin UI. */
  readonly label: string;
  isConfigured(): boolean;
  /** Names of missing env vars, for admin diagnostics. */
  missingConfig(): string[];
  initializeTransaction(
    input: InitializeTransactionInput,
  ): Promise<InitializeTransactionResult>;
  verifyTransaction(reference: string): Promise<VerifyTransactionResult>;
  listBanks(country?: string): Promise<Bank[]>;
  resolveAccount(
    accountNumber: string,
    bankCode: string,
  ): Promise<ResolveAccountResult>;
  createPayout(input: CreatePayoutInput): Promise<CreatePayoutResult>;
  /**
   * Verify the authenticity of an inbound webhook. `signature` is the value of
   * the provider's signature header (Paystack: x-paystack-signature HMAC;
   * Flutterwave: verif-hash static value).
   */
  verifyWebhookSignature(
    rawBody: Buffer,
    signature: string | undefined,
  ): boolean;
}
