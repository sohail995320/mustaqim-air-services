/** Integration contracts only. Secrets and webhook verification belong in Edge Functions. */
export interface NotificationProvider {
  send(event: {
    eventId: string;
    channel: "email" | "sms" | "whatsapp";
    recipient: string;
    template: string;
    data: Record<string, string>;
  }): Promise<{ providerMessageId: string; status: "accepted" | "rejected" }>;
}
export interface PaymentProvider {
  createCheckout(input: {
    bookingId: string;
    amountMinor: number;
    currency: "PKR";
    idempotencyKey: string;
  }): Promise<{ checkoutUrl: string; providerReference: string }>;
  verifyWebhook(
    body: Uint8Array,
    headers: Headers,
  ): Promise<{
    verified: true;
    providerReference: string;
    eventId: string;
    amountMinor: number;
    currency: string;
    status: "paid" | "failed" | "refunded";
  }>;
}
export interface InventoryProvider {
  search(input: {
    origin?: string;
    destination: string;
    from: string;
    to?: string;
    travelers: number;
  }): Promise<{ offers: unknown[]; expiresAt: string }>;
  reserve(
    offerId: string,
    idempotencyKey: string,
  ): Promise<{ providerReference: string; status: "held" | "confirmed" }>;
}
export const integrations = {
  whatsappBusiness: "not_connected",
  sms: "not_connected",
  transactionalEmail: "not_connected",
  paymentGateway: "not_connected",
  flightInventory: "not_connected",
  hotelInventory: "not_connected",
} as const;
// A provider adapter must verify amount, currency, booking, signature and replay protection
// server-side before calling a privileged transactional settlement function. Never call
// agency_command from an unauthenticated webhook or treat checkout redirects as payment proof.
