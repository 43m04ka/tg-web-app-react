import {apiFetch} from './client';
import {http} from '../../pages/Admin2/platform/http';

export const chatRequest = async (path = '', {admin = false, method = 'GET', body, query, signal} = {}) => {
    if (admin) return http(`/order-chats${path}`, {method, body, query, signal});
    const params = new URLSearchParams(query || {});
    const response = await apiFetch(`/api/order/chat${path}${params.size ? `?${params}` : ''}`, {
        method, signal, headers: {'Content-Type': 'application/json'},
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error || 'Не удалось загрузить чат'), {status: response.status});
    return data;
};

export const notifyChatChange = () => window.dispatchEvent(new Event('order-chat-changed'));
