"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CheckCircle,
  Clock,
  Loader2,
  MapPin,
  Package,
  XCircle,
} from "lucide-react";
import Header1 from "@/components/Header1";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { acceptQuote, declineQuote, getQuote } from "@/app/actions/quote";
import { quoteViewState, type PublicQuote } from "@/lib/quote-state";

type BreakdownRow = {
  key: string;
  label: string;
  value: string;
  isTotal?: boolean;
};

const BREAKDOWN_FIELDS: {
  key: string;
  label: string;
  format: "currency" | "factor";
  isTotal?: boolean;
}[] = [
  { key: "baseFreight", label: "Base freight", format: "currency" },
  { key: "weightFactor", label: "Weight factor", format: "factor" },
  { key: "distanceFactor", label: "Distance factor", format: "factor" },
  { key: "itemTypeFactor", label: "Item type factor", format: "factor" },
  { key: "deliveryTypeFactor", label: "Delivery type factor", format: "factor" },
  { key: "volumeFactor", label: "Volume factor", format: "factor" },
  { key: "valueFactor", label: "Value factor", format: "factor" },
  { key: "totalFreight", label: "Total freight", format: "currency" },
  { key: "insurance", label: "Insurance", format: "currency" },
  { key: "vat", label: "VAT", format: "currency" },
  {
    key: "grandTotal",
    label: "Grand total",
    format: "currency",
    isTotal: true,
  },
];

const STATUS_MESSAGES: Record<
  ReturnType<typeof quoteViewState>,
  { title: string; description: string }
> = {
  open: {
    title: "Quotation ready",
    description:
      "Review the details below, then accept this quotation to schedule a pickup or decline it.",
  },
  accepted: {
    title: "Quotation accepted",
    description:
      "You accepted this quotation. Schedule a pickup to continue with your shipment.",
  },
  declined: {
    title: "Quotation declined",
    description: "You declined this quotation. No further action is required.",
  },
  expired: {
    title: "Quotation expired",
    description:
      "This quotation has expired. Please request a new quotation to get updated pricing.",
  },
  converted: {
    title: "Quotation converted",
    description:
      "This quotation has already been converted into a pickup request.",
  },
  pending: {
    title: "Quotation unavailable",
    description: "This quotation is not currently available for a decision.",
  },
};

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (
    typeof value === "string" &&
    value.trim() !== "" &&
    Number.isFinite(Number(value))
  ) {
    return Number(value);
  }
  return null;
}

function formatNaira(value: number): string {
  return `₦${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function humanizeKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function getBreakdownRows(breakdown: unknown): BreakdownRow[] {
  if (!breakdown || typeof breakdown !== "object" || Array.isArray(breakdown)) {
    return [];
  }
  const raw = breakdown as Record<string, unknown>;
  const rows: BreakdownRow[] = [];
  const seen = new Set<string>();

  for (const field of BREAKDOWN_FIELDS) {
    const numeric = toFiniteNumber(raw[field.key]);
    if (numeric === null) continue;
    rows.push({
      key: field.key,
      label: field.label,
      value:
        field.format === "currency"
          ? formatNaira(numeric)
          : `${numeric.toLocaleString("en-US", { maximumFractionDigits: 2 })}x`,
      isTotal: field.isTotal,
    });
    seen.add(field.key);
  }

  for (const [key, value] of Object.entries(raw)) {
    if (seen.has(key)) continue;
    const numeric = toFiniteNumber(value);
    if (numeric !== null) {
      rows.push({
        key,
        label: humanizeKey(key),
        value: numeric.toLocaleString("en-US", { maximumFractionDigits: 2 }),
      });
    } else if (typeof value === "string" && value.trim() !== "") {
      rows.push({ key, label: humanizeKey(key), value: value.trim() });
    }
  }

  return rows;
}

function formatExpiry(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function QuotePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [quote, setQuote] = useState<PublicQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acting, setActing] = useState<"accept" | "decline" | null>(null);

  useEffect(() => {
    let cancelled = false;

    getQuote(token)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setQuote(null);
          setLoadError(result.error || "Quotation not found");
          return;
        }
        setQuote(result.data);
        setLoadError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setQuote(null);
        setLoadError(
          err instanceof Error ? err.message : "Unable to load quotation",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleDecision = async (action: "accept" | "decline") => {
    setActing(action);
    setActionError(null);
    try {
      const result =
        action === "accept" ? await acceptQuote(token) : await declineQuote(token);
      if (!result.success) {
        setActionError(result.error || "Unable to update quotation");
        const refreshed = await getQuote(token);
        if (refreshed.success) setQuote(refreshed.data);
        return;
      }
      setQuote((current) =>
        current ? { ...current, status: result.data.status } : current,
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update quotation",
      );
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <div className="w-full">
        <Header1 title="Your Quotation" />
        <div className="container mx-auto px-4 py-16">
          <Card className="mx-auto max-w-3xl">
            <CardContent className="flex items-center justify-center gap-3 p-10 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading your quotation...</span>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="w-full">
        <Header1 title="Your Quotation" />
        <div className="container mx-auto px-4 py-16">
          <Card className="mx-auto max-w-3xl">
            <CardContent className="space-y-3 p-10 text-center">
              <XCircle className="mx-auto h-10 w-10 text-red-500" />
              <h2 className="text-xl font-semibold">Quotation not found</h2>
              <p className="text-muted-foreground">
                {loadError ||
                  "This quotation link is invalid or no longer available."}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const viewState = quoteViewState(
    { status: quote.status, expires_at: quote.expires_at },
    new Date(),
  );
  const statusMessage = STATUS_MESSAGES[viewState];
  const expiryLabel = formatExpiry(quote.expires_at);
  const breakdownRows = getBreakdownRows(quote.price_breakdown);
  const fullName = `${quote.first_name} ${quote.last_name}`.trim();

  return (
    <div className="w-full">
      <Header1 title="Your Quotation" />
      <div className="container mx-auto space-y-6 px-4 py-10 pb-20">
        <Card className="mx-auto max-w-3xl">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Quoted amount</p>
              <p className="text-3xl font-bold">
                {quote.quoted_amount !== null
                  ? formatNaira(quote.quoted_amount)
                  : "Price unavailable"}
              </p>
            </div>
            {expiryLabel && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Valid until {expiryLabel}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mx-auto max-w-3xl">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              {viewState === "open" ? (
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
              ) : viewState === "accepted" ? (
                <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              )}
              <div>
                <h2 className="text-lg font-semibold">{statusMessage.title}</h2>
                <p className="text-muted-foreground">
                  {statusMessage.description}
                </p>
              </div>
            </div>

            {actionError && (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {actionError}
              </p>
            )}

            {viewState === "open" && (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  onClick={() => handleDecision("accept")}
                  disabled={acting !== null}
                >
                  {acting === "accept" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Accepting...
                    </>
                  ) : (
                    "Accept Quote"
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleDecision("decline")}
                  disabled={acting !== null}
                >
                  {acting === "decline" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Declining...
                    </>
                  ) : (
                    "Decline Quote"
                  )}
                </Button>
              </div>
            )}

            {viewState === "accepted" && (
              <Button asChild>
                <Link href={`/pickup-request?quote=${encodeURIComponent(token)}`}>
                  Schedule Pickup
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Customer Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Name</p>
                <p className="font-medium">{fullName || "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Email</p>
                <p className="font-medium">{quote.email}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Phone</p>
                <p className="font-medium">{quote.phone}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Package className="h-5 w-5" />
                Shipment Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Item description</p>
                <p className="font-medium">{quote.order_description}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Estimated weight</p>
                <p className="font-medium">{quote.estimated_weight} kg</p>
              </div>
              <div>
                <p className="text-muted-foreground">Quote reference</p>
                <p className="font-medium break-all">{quote.id}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MapPin className="h-5 w-5" />
                Route & Addresses
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <div>
                <p className="text-muted-foreground">Origin station</p>
                <p className="font-medium">
                  {quote.origin_station_name ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Destination station</p>
                <p className="font-medium">
                  {quote.destination_station_name ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Pickup address</p>
                <p className="font-medium">{quote.address}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Receiver address</p>
                <p className="font-medium">{quote.receiver_address}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {breakdownRows.length > 0 && (
          <Card className="mx-auto max-w-3xl">
            <CardHeader>
              <CardTitle className="text-lg">Price Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {breakdownRows.map((row) => (
                <div
                  key={row.key}
                  className={`flex items-center justify-between gap-4 ${
                    row.isTotal
                      ? "border-t pt-2 text-base font-semibold"
                      : "text-muted-foreground"
                  }`}
                >
                  <span>{row.label}</span>
                  <span className={row.isTotal ? "text-foreground" : "text-foreground"}>
                    {row.value}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
