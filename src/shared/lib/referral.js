const TOKEN = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const KEY = 'gw.referral';

export const pendingReferral = () => {
    const fromQuery = new URLSearchParams(window.location.search).get('ref');
    const start = window.Telegram?.WebApp?.initDataUnsafe?.start_param || new URLSearchParams(window.location.search).get('tgWebAppStartParam') || '';
    const incoming = fromQuery || (start.startsWith('ref_') ? start.slice(4) : '');
    try {
        const saved = window.localStorage.getItem(KEY);
        if (saved && TOKEN.test(saved)) return saved;
        if (TOKEN.test(incoming)) {window.localStorage.setItem(KEY, incoming); return incoming;}
    } catch {return TOKEN.test(incoming) ? incoming : null;}
    return null;
};

export const forgetReferral = () => {
    try {window.localStorage.removeItem(KEY);} catch {return;}
};

export const referralLink = (token) => `https://gwstore.ru/?ref=${encodeURIComponent(token)}`;

export const loyaltyMoney = (kopecks) => (Number(kopecks || 0) / 100).toLocaleString('ru-RU', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ₽';

export const loyaltyKind = (kind, delta) => ({manual: 'Корректировка администратором', purchase: Number(delta) < 0 ? 'Отмена кешбэка за покупку' : 'Кешбэк за покупку',
    referral: Number(delta) < 0 ? 'Отмена реферального кешбэка' : 'Покупка приглашённого', spend: Number(delta) > 0 ? 'Возврат кешбэка' : 'Оплата кешбэком'})[kind] || 'Операция';
