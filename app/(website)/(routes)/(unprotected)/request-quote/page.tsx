import React from "react";
import { QuotationRequestForm } from "@/app/(website)/_components/quotation-form";
import Header1 from "@/components/Header1";

const page = async () => {
  return (
    <div className="w-full space-y-10">
      <Header1 title="Request a Quotation" />
      <QuotationRequestForm />
    </div>
  );
};

export default page;
