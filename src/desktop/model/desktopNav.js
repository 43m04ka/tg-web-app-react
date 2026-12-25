import {isManagerServicesPage} from '../../pages/Services/serviceModes';
import {STANDALONE_PAGES, standaloneRoute, pageRoute} from '../../shared/lib/pageRoutes';
import {fallbackBotType} from '../../shared/lib/platform';
import {regionIcon, regionLabel, regionTitle} from '../../shared/lib/region';

const NAV_TITLES = {
    ps: 'PlayStation Турция',
    ps_india: 'PlayStation Индия',
    xbox: 'Xbox',
    steam: 'Steam',
    services: 'Сервисы'
};

export const storefrontRoute = (page) => page && typeof page === 'object'
    ? page.link ? pageRoute(page) : storefrontRoute(page.id)
    : (page == null ? '/' : `/?store=${page}`);

export const storefrontParam = (search) => {
    const value = Number(new URLSearchParams(search).get('store'));
    return Number.isInteger(value) && value > 0 ? value : null;
};

export const navLabel = (type, fallback) => NAV_TITLES[type] || fallback || 'Витрина';

const SECTION_ORDER = Object.keys(STANDALONE_PAGES);

const bySerial = (a, b) => (a.serialNumber ?? 0) - (b.serialNumber ?? 0);

const pageEntries = (startPages, platform) => (startPages || [])
    .filter((item) => item.platform === platform && item.type === 'page' && item.structurePageId !== null)
    .sort(bySerial);

export const resolveBotType = (startPages, botType) => {
    if (pageEntries(startPages, botType).length) return botType;

    const fallback = fallbackBotType(botType);
    return fallback && pageEntries(startPages, fallback).length ? fallback : botType;
};

const entriesOf = (startPages, botType) => pageEntries(startPages, resolveBotType(startPages, botType));

const decorate = (entry, pages) => {
    const page = (pages || []).find((candidate) => candidate.id === entry.structurePageId) || null;

    return {
        id: entry.structurePageId,
        link: page?.link || '',
        type: page?.type || null,
        label: regionLabel(page, entry),
        title: regionTitle(page, entry),
        icon: regionIcon(page, entry),
        color: entry.color || null
    };
};

export const storefrontList = (startPages, pages, botType) =>
    entriesOf(startPages, botType)
        .map((entry) => decorate(entry, pages))
        .filter((item) => item.id !== null && !standaloneRoute(item.type));

const sectionFromPages = (pages, type) => {
    const page = (pages || []).find((candidate) => candidate.type === type && candidate.id != null && !isManagerServicesPage(candidate));
    return page ? decorate({structurePageId: page.id}, pages) : null;
};

export const sectionList = (startPages, pages, botType) => {
    const decorated = entriesOf(startPages, botType).map((entry) => decorate(entry, pages));

    const sections = SECTION_ORDER
        .map((type) => {
            const item = decorated.find((candidate) => candidate.type === type && !isManagerServicesPage(candidate))
                || sectionFromPages(pages, type);

            if (!item) return null;

            return {
                key: type,
                pageId: item.id,
                route: pageRoute(item),
                label: navLabel(type, item.label),
                note: item.label,
                icon: item.icon
            };
        })
        .filter(Boolean);
    const manager = decorated.find(isManagerServicesPage);
    if (manager) sections.push({key: 'services-manager', pageId: manager.id, route: pageRoute(manager),
        label: 'Сервисы — менеджер', note: manager.label, icon: manager.icon});
    return sections;
};

export const originIndex = (startPages, pages, botType) => new Map(
    entriesOf(startPages, botType)
        .map((entry) => decorate(entry, pages))
        .filter((item) => item.id !== null)
        .map((item) => [item.id, {...item, pageId: item.id}])
);

export const defaultStorefrontId = (startPages, pages, botType) =>
    storefrontList(startPages, pages, botType)[0]?.id ?? null;

export const pageIdOfType = (pages, type) =>
    (pages || []).find((page) => page.type === type && !isManagerServicesPage(page))?.id ?? null;
