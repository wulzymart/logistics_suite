const base = (process.env.FREIGHT_API_URL ?? '').replace(/\/$/, '');
const key = process.env.FREIGHT_API_KEY;

export async function freightFetch(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    if (key) headers.set('x-freight-api-key', key);
    return fetch(`${base}${path}`, { ...init, headers });
}
