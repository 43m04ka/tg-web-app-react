export const routeToken = (route) => 'route_' + btoa(unescape(encodeURIComponent(route))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const tokenRoute = (token) => {
    if (!token.startsWith('route_')) return null;
    try {
        const route = decodeURIComponent(escape(atob(token.slice(6).replace(/-/g, '+').replace(/_/g, '/'))));
        return route.startsWith('/') && !route.startsWith('//') && !/[\\\r\n]/.test(route) ? route : null;
    } catch { return null; }
};
export const projectLink = (route, telegram = false) => {
    const token = routeToken(route);
    if (telegram && token.length > 512) return '';
    return telegram ? `https://t.me/gwstore_bot/app?startapp=${token}` : `https://gwstore.ru${route}`;
};
