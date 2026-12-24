import React from "react";
import { PickupRequestForm, type PickupRequestFormData } from "@/app/(website)/_components/pickup-form";
import Header1 from "@/components/Header1";
import { getQuote } from "@/app/actions/quote";
import { quoteViewState, type PublicQuote } from "@/lib/quote-state";

function toPickupDefaults(quote: PublicQuote): Partial<PickupRequestFormData> {
  return {
    first_name: quote.first_name,
    last_name: quote.last_name,
    email: quote.email,
    phone: quote.phone,
    address: quote.address,
    receiver_address: quote.receiver_address,
    order_description: quote.order_description,
    estimated_weight: quote.estimated_weight,
    state_id: quote.state_id,
    destination_state_id: quote.destination_state_id,
    nearest_station_id: quote.nearest_station_id,
  };
}

const page = async ({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) => {
  const resolvedSearchParams = await searchParams;
  const quoteParam = resolvedSearchParams.quote;
  const quoteToken =
    typeof quoteParam === "string" && quoteParam.trim().length > 0
      ? quoteParam
      : undefined;

  let quotationToken: string | undefined;
  let defaultValues: Partial<PickupRequestFormData> | undefined;
  let quoteNote: string | undefined;

  if (quoteToken) {
    const result = await getQuote(quoteToken);
    if (!result.success) {
      quoteNote =
        "We could not load that quotation. You can still fill out and submit a pickup request below.";
    } else {
      const quote = result.data;
      const state = quoteViewState(
        { status: quote.status, expires_at: quote.expires_at },
        new Date(),
      );
      if (state === "accepted") {
        quotationToken = quoteToken;
        defaultValues = toPickupDefaults(quote);
      } else if (state === "open") {
        quoteNote =
          "This quotation has not been accepted yet. Accept it first to convert it into a pickup request, or submit a new pickup request below.";
      } else if (state === "expired") {
        quoteNote =
          "This quotation has expired and cannot be converted. You can still submit a new pickup request below.";
      } else if (state === "declined") {
        quoteNote =
          "This quotation was declined and cannot be converted. You can still submit a new pickup request below.";
      } else if (state === "converted") {
        quoteNote =
          "This quotation has already been converted into a pickup request. You can still submit a new pickup request below.";
      } else {
        quoteNote =
          "This quotation is not available for conversion. You can still fill out and submit a pickup request below.";
      }
    }
  }

  return (
    <div className="w-full space-y-10">
      <Header1 title="Pickup Request" />
      {quoteNote && (
        <div
          role="status"
          className="mx-auto w-[80%] rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          {quoteNote}
        </div>
      )}
      <PickupRequestForm
        quotationToken={quotationToken}
        defaultValues={defaultValues}
      />
    </div>
  );
};

export default page;
