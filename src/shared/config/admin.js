import {tokenRoute} from '../lib/projectLinks';

export const ADMIN_PATH = '/admin_25880';

export const isAdminPath = (path) => path === ADMIN_PATH || path.startsWith(`${ADMIN_PATH}/`);

export const adminStartRoute = (param) => {
    if (param === 'admin') return ADMIN_PATH;
    if (param === 'admin_messenger') return `${ADMIN_PATH}/messenger`;
    const route = tokenRoute(String(param || ''));
    if (!route) return null;
    if (isAdminPath(route)) return route;
    if (route === '/admin' || route.startsWith('/admin/')) return ADMIN_PATH + route.slice('/admin'.length);
    return null;
};
