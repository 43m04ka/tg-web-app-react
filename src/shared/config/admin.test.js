import {ADMIN_PATH, adminStartRoute, isAdminPath} from './admin';
import {routeToken} from '../lib/projectLinks';

test('only the configured browser path and its children open the admin', () => {
    expect(ADMIN_PATH).toMatch(/^\/admin_\d{5}$/);
    expect(isAdminPath(ADMIN_PATH)).toBe(true);
    expect(isAdminPath(`${ADMIN_PATH}/orders/501`)).toBe(true);
    for (const path of ['/admin', '/admin/orders', '/admin-panel', '/admin-old', '/admin_00000', `${ADMIN_PATH}0`, '/order-chats']) {
        expect(isAdminPath(path)).toBe(false);
    }
});

test('Telegram start parameters retain access with the new browser base', () => {
    expect(adminStartRoute('admin')).toBe(ADMIN_PATH);
    expect(adminStartRoute('admin_messenger')).toBe(`${ADMIN_PATH}/messenger`);
    expect(adminStartRoute(routeToken('/admin/orders/501'))).toBe(`${ADMIN_PATH}/orders/501`);
    expect(adminStartRoute(routeToken(`${ADMIN_PATH}/loyalty`))).toBe(`${ADMIN_PATH}/loyalty`);
    expect(adminStartRoute(routeToken('/more'))).toBeNull();
    expect(adminStartRoute('catalog_ps_tur_games')).toBeNull();
});
