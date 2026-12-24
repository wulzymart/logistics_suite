'use server'
import { pickupRequestSchema } from "@/app/(website)/_components/pickup-form";
import { freightFetch } from "@/lib/freight-api";
import { z } from "zod"

export async function submitQuotationRequest(values: unknown) {
    const parsed = pickupRequestSchema.safeParse(values);
    if (!parsed.success) {
        return { success: false, error: "Invalid quotation request" };
    }
    try {
        const res = await freightFetch('/api/quotation-requests', {
            method: 'POST',
            body: JSON.stringify(parsed.data),
        })
        const json = await res.json()
        if (!json.success) return { success: false, error: json.error ?? 'Error submitting quotation request' }
        return { success: true, data: json.data }
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Error submitting quotation request' }
    }
}
