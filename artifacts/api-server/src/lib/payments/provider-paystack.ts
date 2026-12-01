import {
  initializeTransaction as pskInitialize,
  verifyTransaction as pskVerify,
  listBanks as pskListBanks,
  resolveAccount as pskResolveAccount,
  createTransferRecipient,
  initiateTransfer,
  verifyWebhookSignature,
} from "../paystack";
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

function normalizeStatus(status: string | undefined): VerifyTransactionResult["status"] {
  if (status === "success") return "success";
  if (status === "abandoned") return "abandoned";
  if (status === "failed") return "failed";
  return "pending";
}

export const paystackGateway: PaymentGateway = {
  id: "paystack",
  label: "Paystack",

  isConfigured(): boolean {
    return Boolean(process.env.PAYSTACK_SECRET_KEY);
  },

  missingConfig(): string[] {
    const missing: string[] = [];
    if (!process.env.PAYSTACK_SECRET_KEY) missing.push("PAYSTACK_SECRET_KEY");
    if (!process.env.PAYSTACK_PUBLIC_KEY) missing.push("PAYSTACK_PUBLIC_KEY");
    return missing;
  },

  async initializeTransaction(
    input: InitializeTransactionInput,
  ): Promise<InitializeTransactionResult> {
    const res = await pskInitialize({
      email: input.email,
      amountNaira: input.amountNaira,
      reference: input.reference,
      callbackUrl: input.callbackUrl,
      metadata: input.metadata,
    });
    return {
      provider: "paystack",
      reference: res.reference,
      redirectUrl: res.authorization_url,
      raw: res as unknown as Record<string, unknown>,
    };
  },

  async verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
    const res = await pskVerify(reference);
    return {
      provider: "paystack",
      reference: res.reference,
      status: normalizeStatus(res.status),
      // Paystack returns kobo → convert to naira.
      amountNaira: Math.round(res.amount) / 100,
      currency: res.currency,
      channel: res.channel ?? null,
      paidAt: res.paid_at ?? null,
      raw: res as unknown as Record<string, unknown>,
    };
  },

  async listBanks(country = "nigeria"): Promise<Bank[]> {
    const banks = await pskListBanks(country);
    return banks
      .filter((b) => b.active && b.currency === "NGN")
      .map((b) => ({ name: b.name, code: b.code, slug: b.slug }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async resolveAccount(
    accountNumber: string,
    bankCode: string,
  ): Promise<ResolveAccountResult> {
    const res = await pskResolveAccount(accountNumber, bankCode);
    return { accountNumber: res.account_number, accountName: res.account_name };
  },

  async createPayout(input: CreatePayoutInput): Promise<CreatePayoutResult> {
    let recipientCode = input.recipientCode ?? null;
    if (!recipientCode) {
      const recipient = await createTransferRecipient({
        name: input.accountName,
        accountNumber: input.accountNumber,
        bankCode: input.bankCode,
        currency: "NGN",
      });
      recipientCode = recipient.recipient_code;
    }
    if (!recipientCode) {
      throw new Error("Paystack did not return a transfer recipient code");
    }
    const transfer = await initiateTransfer({
      amountNaira: input.amountNaira,
      recipientCode,
      reason: input.reason,
      reference: input.reference,
    });
    return {
      provider: "paystack",
      transferCode: transfer.transfer_code,
      reference: transfer.reference,
      status: transfer.status,
      recipientCode,
      raw: transfer as unknown as Record<string, unknown>,
    };
  },

  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
    return verifyWebhookSignature(rawBody, signature);
  },
};
