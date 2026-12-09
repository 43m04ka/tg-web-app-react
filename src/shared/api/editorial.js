import {apiFetch} from './client';

export async function editorial(path = '', {query, body, signal} = {}) {
    const params = new URLSearchParams(Object.entries(query || {}).filter(([, value]) => value !== '' && value !== undefined && value !== null));
    const response = await apiFetch(`/api/editorial${path}${params.size ? `?${params}` : ''}`, {
        method: body === undefined ? 'GET' : 'POST', signal,
        headers: body instanceof FormData ? {} : {'Content-Type': 'application/json'},
        ...(body === undefined ? {} : {body: body instanceof FormData ? body : JSON.stringify(body)})
    });
    const payload = await response.json();
    if (!response.ok) throw Object.assign(new Error(payload.error || 'Не удалось загрузить. Попробуйте ещё раз.'), {status: response.status, code: payload.code});
    return payload;
}
