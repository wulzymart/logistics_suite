'use server'

import { freightFetch } from "@/lib/freight-api"

export const track = async (trackingNumber: string) => {
    try {
        const res = await freightFetch('/api/orders/tracking/' + encodeURIComponent(trackingNumber))
        const json = await res.json()
        if (!json.success) return { success: false, error: json.error ?? 'Order not found' }
        return { success: true, data: json.data }
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Order not found' }
    }
}
