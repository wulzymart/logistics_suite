'use server'
import { pickupRequestSchema } from "@/app/(website)/_components/pickup-form";
import { freightFetch } from "@/lib/freight-api";
import { z } from "zod"

export async function submitPickupRequest(values: z.infer<typeof pickupRequestSchema>) {
    const {
        first_name,
        last_name,
        phone,
        email,
        address,
        nearest_station_id,
        order_description,
        estimated_weight,
        state_id,
        destination_state_id,
        receiver_address,
    } = values
    try {
        const res = await freightFetch('/api/pickup-requests', {
            method: 'POST',
            body: JSON.stringify({
                first_name,
                last_name,
                phone,
                email,
                address,
                nearest_station_id,
                order_description,
                estimated_weight,
                state_id,
                destination_state_id,
                receiver_address,
            }),
        })
        const json = await res.json()
        if (!json.success) return { success: false, error: json.error ?? 'Error submitting pickup request' }
        // TODO: Send email to user
        return { success: true, data: json.data }
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Error submitting pickup request' }
    }
}
