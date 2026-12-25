export const MANAGER_SERVICES_PATH = '/services-manager';
export const SERVICE_MODES = {AUTO: 'auto', MANUAL: 'manual'};
export const serviceModeOf = (offer) => offer?.fulfillment === 'manual' || offer?.fromCatalog
    ? SERVICE_MODES.MANUAL : SERVICE_MODES.AUTO;

export const isManagerServicesPage = (page) =>
    page?.type === 'services' && String(page.link || '').replace(/^\/+|\/+$/g, '') === MANAGER_SERVICES_PATH.slice(1);

export const servicePageMode = (pathname, pages) => pathname === MANAGER_SERVICES_PATH
    ? SERVICE_MODES.MANUAL
    : (pages || []).some(isManagerServicesPage) ? SERVICE_MODES.AUTO : null;

export const brandsForMode = (brands, mode, {includeEmpty = false} = {}) => {
    if (!Array.isArray(brands) || !mode) return brands;
    return brands.map((brand) => {
        const offers = (brand.offers || []).filter((offer) => serviceModeOf(offer) === mode);
        const emptyMode = brand.storefrontMode || ((brand.catalogLinks || []).length ? SERVICE_MODES.MANUAL : SERVICE_MODES.AUTO);
        return (offers.length || (includeEmpty && !(brand.offers || []).length && emptyMode === mode))
            ? {...brand, offers} : null;
    }).filter(Boolean);
};
