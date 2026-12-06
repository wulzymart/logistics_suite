'use server'

import { freightFetch } from "@/lib/freight-api"
import { Review } from "@/app/(website)/(routes)/(unprotected)/track/[num]/page"

export const review = async (reviewData: Omit<Review, 'id' | 'created_at'>) => {
    const { order_id, reviewer, reviewer_name, rating, feedback } = reviewData
    try {
        const res = await freightFetch('/api/reviews', {
            method: 'POST',
            body: JSON.stringify({ order_id, reviewer, reviewer_name, rating, feedback }),
        })
        const json = await res.json()
        if (!json.success) return { success: false, error: json.error }
        return { success: true, data: json.data }
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Failed to submit review' }
    }
}

export const getReviews = async ({ orderId, approved }: { orderId?: string, approved?: boolean }) => {
    try {
        const p = new URLSearchParams()
        if (orderId) p.set('order_id', orderId)
        if (approved !== undefined) p.set('approved', String(approved))
        p.set('limit', '5')
        const res = await freightFetch(`/api/reviews?${p.toString()}`)
        const json = await res.json()
        if (!json.success) return { success: false, error: json.error }
        return { success: true, data: json.data }
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Failed to fetch reviews' }
    }
}
