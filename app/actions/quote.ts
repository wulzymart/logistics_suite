"use server";

import { freightFetch } from "@/lib/freight-api";
import type { PublicQuote } from "@/lib/quote-state";

export type QuoteActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

type FreightResponse<T> = {
  success?: boolean;
  data?: T;
  error?: string;
};

export async function getQuote(
  token: string,
): Promise<QuoteActionResult<PublicQuote>> {
  try {
    const res = await freightFetch(`/api/quotes/${encodeURIComponent(token)}`);
    if (!res.ok) {
      return { success: false, error: "Quotation not found" };
    }
    const json = (await res.json()) as FreightResponse<PublicQuote>;
    if (!json.success || !json.data) {
      return {
        success: false,
        error: json.error ?? "Quotation not found",
      };
    }
    return { success: true, data: json.data };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unable to load quotation",
    };
  }
}

async function decideQuote(
  token: string,
  action: "accept" | "decline",
): Promise<QuoteActionResult<{ status: string }>> {
  try {
    const res = await freightFetch(`/api/quotes/${encodeURIComponent(token)}`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    const json = (await res.json()) as FreightResponse<{ status: string }>;
    if (!json.success || !json.data) {
      return {
        success: false,
        error:
          json.error ??
          (action === "accept"
            ? "Unable to accept quotation"
            : "Unable to decline quotation"),
      };
    }
    return { success: true, data: json.data };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unable to update quotation",
    };
  }
}

export async function acceptQuote(
  token: string,
): Promise<QuoteActionResult<{ status: string }>> {
  return decideQuote(token, "accept");
}

export async function declineQuote(
  token: string,
): Promise<QuoteActionResult<{ status: string }>> {
  return decideQuote(token, "decline");
}
