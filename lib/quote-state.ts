export type QuoteViewState =
  | "open"
  | "expired"
  | "accepted"
  | "declined"
  | "converted"
  | "pending";

export type PublicQuote = {
  id: string;
  status: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  receiver_address: string;
  order_description: string;
  estimated_weight: number;
  state_id: number;
  destination_state_id: number;
  nearest_station_id: string;
  quoted_amount: number | null;
  price_breakdown: unknown;
  expires_at: string | null;
  quote_version: number;
  origin_station_name: string | null;
  destination_station_name: string | null;
};

/**
 * Resolve the customer-facing state of a public quotation.
 * Anything that is not explicitly open and decidable maps to a non-actionable
 * state so the public page never offers actions for an unavailable quote.
 */
export function quoteViewState(
  quote: { status: string; expires_at: string | null },
  now: Date,
): QuoteViewState {
  switch (quote.status) {
    case "quoted": {
      if (!quote.expires_at) return "expired";
      const expiresAt = new Date(quote.expires_at);
      if (Number.isNaN(expiresAt.getTime())) return "expired";
      return expiresAt.getTime() >= now.getTime() ? "open" : "expired";
    }
    case "accepted":
      return "accepted";
    case "declined":
      return "declined";
    case "converted":
      return "converted";
    case "expired":
      return "expired";
    case "pending":
      return "pending";
    default:
      return "pending";
  }
}
