import {ADMIN_PATH} from '../../../shared/config/admin';
import messenger from '../modules/messenger/module';
import loyalty from '../modules/loyalty/module';
import overview from '../modules/overview/module';
import orders from '../modules/orders/module';
import marketplace from '../modules/marketplace/module';
import customers from '../modules/customers/module';
import steam from '../modules/steam/module';
import playstation from '../modules/playstation/module';
import payments from '../modules/payments/module';
import promo from '../modules/promo/module';
import broadcast from '../modules/broadcast/module';
import storefront from '../modules/storefront/module';
import desktop from '../modules/desktop/module';
import start from '../modules/start/module';
import pages from '../modules/pages/module';
import products from '../modules/products/module';
import catalogs from '../modules/catalogs/module';
import prices from '../modules/prices/module';
import services from '../modules/services/module';
import subscriptions from '../modules/subscriptions/module';
import media from '../modules/media/module';
import settings from '../modules/settings/module';
import access from '../modules/access/module';
import agent from '../modules/agent/module';
import kit from '../modules/kit/module';
import reviews from '../modules/reviews/module';

export const BASE = ADMIN_PATH;

export const GROUPS = [
    {id: 'money', title: 'Деньги'},
    {id: 'goods', title: 'Товар'},
    {id: 'storefront', title: 'Витрина'},
    {id: 'tools', title: 'Инструменты'},
];

const REGISTERED = [messenger, loyalty, overview, orders, marketplace, customers, playstation, steam, payments, promo, products, catalogs, prices, services, subscriptions, desktop, start, storefront, pages, broadcast, media, settings, access, agent, kit, reviews];

export const modules = REGISTERED
    .slice()
    .sort((left, right) => (left.order || 0) - (right.order || 0));

export const moduleById = (id) => modules.find((item) => item.id === id) || null;

export const navigationGroups = () => GROUPS
    .map((group) => ({
        ...group,
        items: modules.filter((item) => item.group === group.id && item.routes?.length && !item.hidden),
    }))
    .filter((group) => group.items.length);

export const moduleRoutes = () => modules.flatMap((item) => (item.routes || []).map((route) => ({
    ...route,
    moduleId: item.id,
})));

export const moduleCommands = () => modules
    .filter((item) => !item.hidden)
    .flatMap((item) => (item.commands || []).map((command) => ({
        ...command,
        moduleId: item.id,
        moduleTitle: item.title,
    })));

export const overviewWidgets = () => modules.flatMap((item) => (item.overview || []).map((widget) => ({
    moduleId: item.id,
    widget,
})));

export const moduleSearchers = () => modules
    .filter((item) => typeof item.search === 'function')
    .map((item) => ({moduleId: item.id, moduleTitle: item.title, search: item.search}));

export const homePath = () => {
    const first = modules.find((item) => item.routes?.length && !item.hidden);
    return first ? first.routes[0].path : '/';
};

export const moduleOfPath = (pathname) => {
    const local = pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname;

    return modules.find((item) => (item.routes || []).some((route) => {
        const base = route.path.split('/:')[0];
        return local === base || local.startsWith(`${base}/`);
    })) || null;
};
