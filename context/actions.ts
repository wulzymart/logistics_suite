"use server";
import { freightFetch } from "@/lib/freight-api";

export async function getStations() {
    try {
        const res = await freightFetch("/api/stations");
        const json = await res.json();
        if (!json.success) {
            return {
                success: false,
                error: json.error || "Something went wrong",
            };
        }
        return { success: true, data: json.data };
    } catch (err) {
        return {
            success: false,
            error: err instanceof Error ? err.message : "Something went wrong",
        };
    }
}
export async function getHeadquarters() {
    try {
        const res = await freightFetch("/api/stations/hq");
        const json = await res.json();
        if (!json.success) {
            return {
                success: false,
                error: json.error || "Something went wrong",
            };
        }
        return { success: true, data: json.data };
    } catch (err) {
        return {
            success: false,
            error: err instanceof Error ? err.message : "Something went wrong",
        };
    }
}
export async function getStatesAndCities() {
    try {
        const res = await freightFetch("/api/states");
        const json = await res.json();

        if (!json.success) {
            return {
                success: false,
                error: json.error || "Something went wrong",
            };
        }
        return {
            success: true,
            states: json.states ?? [],
        };
    } catch (err) {
        return {
            success: false,
            error: err instanceof Error ? err.message : "Something went wrong",
        };
    }
}
