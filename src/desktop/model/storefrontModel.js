import {cleanPath, isCatalogBlock} from '../../pages/Main/catalogSections';

const FAMILIES = {
    ps: 'ps',
    ps_india: 'ps',
    xbox: 'xbox',
    steam: 'steam',
    services: 'services'
};

export const familyOf = (pageType) => FAMILIES[pageType] || String(pageType || 'other');

const normalize = (text) => String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');

const priceOf = (product) => {
    const price = Number(product?.price);
    return Number.isFinite(price) && price > 0 ? price : null;
};

export const offerKey = (product, family) => [
    family,
    normalize(product?.name),
    normalize(product?.choiceRow),
    normalize(product?.choiceColumn)
].join('|');

export const mergeOffers = (products, originOf) => {
    const offers = new Map();

    (products || []).forEach((product) => {
        if (!product) return;

        const origin = originOf?.(product) || null;
        const key = offerKey(product, familyOf(origin?.type));
        const price = priceOf(product);
        const current = offers.get(key);

        if (!current) {
            offers.set(key, {
                key,
                product,
                price,
                oldPrice: product.oldPrice ?? null,
                origins: origin ? [{...origin, price, product}] : []
            });
            return;
        }

        if (origin && !current.origins.some((item) => item.pageId === origin.pageId)) {
            current.origins.push({...origin, price, product});
        }

        if (price !== null && (current.price === null || price < current.price)) {
            current.product = product;
            current.price = price;
            current.oldPrice = product.oldPrice ?? null;
        }
    });

    return [...offers.values()].map((offer) => ({
        ...offer,
        origins: [...offer.origins].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
    }));
};

export const buildShelves = ({
    structureBlocks,
    catalogs,
    mainPageProducts,
    originOf,
    pageIds,
    scopeId = null,
    mainPageId = null
} = {}) => {
    if (!Array.isArray(structureBlocks) || !Array.isArray(catalogs)) return null;

    const catalogByPath = new Map(catalogs.map((catalog) => [catalog.path, catalog]));
    const storefronts = new Set(pageIds || []);

    const useMain = scopeId === null && mainPageId !== null && structureBlocks.some((block) =>
        block.structurePageId === mainPageId && isCatalogBlock(block)
        && storefronts.has(catalogByPath.get(cleanPath(block.path))?.structurePageId));

    const allowed = new Set(useMain ? [mainPageId] : (scopeId === null ? (pageIds || []) : [scopeId]));

    const productsByCatalog = new Map();
    (mainPageProducts || []).forEach((product) => {
        const list = productsByCatalog.get(product.catalogId);
        if (list) list.push(product);
        else productsByCatalog.set(product.catalogId, [product]);
    });

    const groups = new Map();

    structureBlocks
        .filter(isCatalogBlock)
        .filter((block) => allowed.has(block.structurePageId))
        .forEach((block) => {
            const title = String(block.name || '').trim();
            if (!title) return;

            const catalog = catalogByPath.get(cleanPath(block.path));
            if (!catalog) return;
            if (useMain && !storefronts.has(catalog.structurePageId)) return;

            const catalogId = catalog.id;
            const pageId = useMain ? catalog.structurePageId : block.structurePageId;

            const key = normalize(title);
            const order = block.serialNumber ?? 0;

            if (!groups.has(key)) {
                groups.set(key, {key, title, icon: block.icon || null, order, pages: [], products: []});
            }

            const group = groups.get(key);
            group.order = Math.min(group.order, order);
            if (!group.icon && block.icon) group.icon = block.icon;
            group.pages.push({pageId, path: cleanPath(block.path), type: block.type});
            group.products.push(...(productsByCatalog.get(catalogId) || []));
        });

    return [...groups.values()]
        .map((group) => ({...group, offers: mergeOffers(group.products, originOf)}))
        .filter((group) => group.offers.length > 0)
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'ru'));
};

const isFilterRow = (row) => row?.kind === 'filter';

const groupByCatalog = (products) => {
    const productsByCatalog = new Map();
    (products || []).forEach((product) => {
        const list = productsByCatalog.get(product.catalogId);
        if (list) list.push(product);
        else productsByCatalog.set(product.catalogId, [product]);
    });
    return productsByCatalog;
};

export const buildSummaryShelves = ({desktopShelves, catalogs, mainPageProducts, originOf, pageIds} = {}) => {
    const rows = (Array.isArray(desktopShelves) ? desktopShelves : []).filter((row) => !isFilterRow(row));
    if (!rows.length || !Array.isArray(catalogs)) return null;

    const catalogById = new Map(catalogs.map((catalog) => [Number(catalog.id), catalog]));
    const storefronts = new Set(pageIds || []);
    const productsByCatalog = groupByCatalog(mainPageProducts);

    return rows
        .filter((shelf) => !shelf.isHidden && String(shelf.title || '').trim())
        .sort((a, b) => (a.serialNumber ?? 0) - (b.serialNumber ?? 0) || a.id - b.id)
        .map((shelf, index) => {
            const attached = (shelf.catalogIds || [])
                .map((id) => catalogById.get(Number(id)))
                .filter((catalog) => catalog && storefronts.has(catalog.structurePageId));

            return {
                key: `summary:${shelf.id}`,
                title: String(shelf.title).trim(),
                icon: null,
                order: index,
                pages: attached.map((catalog) => ({pageId: catalog.structurePageId, path: catalog.path, type: 'ordinary'})),
                offers: mergeOffers(attached.flatMap((catalog) => productsByCatalog.get(catalog.id) || []), originOf)
            };
        })
        .filter((shelf) => shelf.offers.length > 0);
};

const text = (value) => String(value ?? '').trim();

export const heroItem = (banner, {originOf, productById, originByPage} = {}) => {
    const data = banner?.data || {};
    const override = data.override || {};

    const title = text(override.title) || text(data.title);
    const image = text(override.image) || text(data.image);
    if (!title && !image) return null;

    const productId = data.productId ?? null;
    const product = productId === null ? null : (productById?.get(String(productId)) || null);
    const origin = (product ? originOf?.(product) : null) || originByPage?.get(banner.pageId) || null;

    return {
        id: banner.id,
        pageId: banner.pageId,
        origin,
        title,
        subtitle: text(data.subtitle),
        note: text(data.note),
        image: text(data.poster) || image,
        videoUrl: text(data.videoUrl),
        imageFit: text(override.imageFit) || text(data.imageFit) || 'banner',
        price: data.price ?? null,
        oldPrice: data.oldPrice ?? null,
        promoEndDate: data.promoEndDate || null,
        productId,
        product,
        url: text(data.url),
        slot: data.slot === 'side' ? 'side' : 'main',
        cover: text(override.image) || text(data.cover) || text(product?.image) || image,
        gradient: text(data.gradient),
        shade: data.shade !== false,
        buttons: (Array.isArray(data.buttons) ? data.buttons : [])
            .map((button) => ({label: text(button?.label), url: text(button?.url)}))
            .filter((button) => button.label)
            .slice(0, 2)
    };
};

const HERO_TYPES = new Set(['product', 'custom']);

const regionalPromotion = (banner) => {
    if (banner.type !== 'custom') return null;
    const match = text(banner.data?.url).match(/^\/catalog\/ps_(tur|ind)_(deals(?:_[^/?#]+)?)(?:[?#].*)?$/);
    const image = text(banner.data?.override?.image) || text(banner.data?.image);
    return match && image ? {region: match[1], key: `${match[2]}|${image}`} : null;
};

export const buildHero = ({
    banners,
    mainPageProducts,
    originOf,
    originByPage,
    pageIds,
    scopeId = null,
    mainPageId = null,
    limit = 3
} = {}) => {
    if (!Array.isArray(banners)) return [];

    const useMain = scopeId === null && mainPageId !== null
        && banners.some((banner) => HERO_TYPES.has(banner.type) && !banner.isHidden && banner.pageId === mainPageId && banner.data?.device !== 'mobile');

    const allowed = new Set(useMain ? [mainPageId] : (scopeId === null ? (pageIds || []) : [scopeId]));
    const productById = new Map((mainPageProducts || []).map((product) => [String(product.id), product]));
    if (scopeId === null) allowed.add(null);

    const picked = [];
    const usedOffers = new Set();

    const visible = banners.filter((banner) => !banner.isHidden && HERO_TYPES.has(banner.type)
        && banner.data?.device !== 'mobile');
    const ordered = [...visible]
        .sort((a, b) => (a.serialNumber ?? 0) - (b.serialNumber ?? 0));
    const promotions = scopeId === null ? ordered.filter((banner) => (pageIds || []).includes(banner.pageId)
        && regionalPromotion(banner)?.region === 'tur') : [];
    const promotionKeys = new Set(promotions.map((banner) => regionalPromotion(banner).key));
    const candidates = [...promotions, ...ordered.filter((banner) => allowed.has(banner.pageId)
        && !promotionKeys.has(regionalPromotion(banner)?.key))];

    const take = (banner) => {
        const item = heroItem(banner, {originOf, productById, originByPage});
        if (!item) return;

        const key = item.productId === null
            ? (scopeId === null && regionalPromotion(banner)?.key) || `banner|${item.id}`
            : [familyOf(item.origin?.type), normalize(item.title)].join('|');
        if (usedOffers.has(key)) return;

        picked.push(item);
        usedOffers.add(key);
    };

    candidates.forEach((banner) => {
        if (picked.length >= limit) return;
        if (picked.some((item) => item.id === banner.id)) return;
        take(banner);
    });

    return picked;
};

export const splitHero = (items) => {
    return {main: items || [], side: []};
};

const PLATFORM_FILTERS = [
    {key: 'ps5', label: 'PS5', test: (offer) => /ps\s?5/i.test(offer.product?.platform)},
    {key: 'ps4', label: 'PS4', test: (offer) => /ps\s?4/i.test(offer.product?.platform)},
    {key: 'xbox', label: 'Xbox', test: (offer) => offer.origins.some((origin) => familyOf(origin.type) === 'xbox')}
];

const REGION_FILTERS = [
    {key: 'ps', label: 'PS Турция', flag: 'tr'},
    {key: 'ps_india', label: 'PS Индия', flag: 'in'}
];

export const SHELF_SORTS = [
    {key: 'default', label: 'По умолчанию'},
    {key: 'priceAsc', label: 'Сначала дешевле'},
    {key: 'priceDesc', label: 'Сначала дороже'}
];

export const buildCategories = ({desktopShelves, catalogs, mainPageProducts, originOf, pageIds} = {}) => {
    const rows = (Array.isArray(desktopShelves) ? desktopShelves : [])
        .filter((row) => isFilterRow(row) && !row.isHidden && String(row.title || '').trim());
    if (!rows.length) return null;

    const catalogById = new Map((catalogs || []).map((catalog) => [Number(catalog.id), catalog]));
    const storefronts = new Set(pageIds || []);
    const productsByCatalog = groupByCatalog(mainPageProducts);

    return rows
        .sort((a, b) => (a.serialNumber ?? 0) - (b.serialNumber ?? 0) || a.id - b.id)
        .map((row) => {
            const options = row.options || {};
            const attached = (row.catalogIds || [])
                .map((id) => catalogById.get(Number(id)))
                .filter((catalog) => catalog && storefronts.has(catalog.structurePageId));

            return {
                key: `category:${row.id}`,
                label: String(row.title).trim(),
                flag: options.flag || null,
                platform: options.platform || null,
                region: options.region || null,
                offers: attached.length
                    ? mergeOffers(attached.flatMap((catalog) => productsByCatalog.get(catalog.id) || []), originOf)
                    : null
            };
        });
};

const PLATFORM_TESTS = {ps5: /ps\s?5/i, ps4: /ps\s?4/i};

const applyCategory = (offers, category) => {
    let list = category.offers || offers || [];

    if (category.region) list = list.map((offer) => narrowToRegion(offer, category.region)).filter(Boolean);

    const test = PLATFORM_TESTS[category.platform];
    if (test) list = list.filter((offer) => test.test(offer.product?.platform));

    return list;
};

export const shelfFilters = (offers, categories = null) => {
    const list = offers || [];

    if (categories) {
        return categories
            .filter((category) => applyCategory(list, category).length)
            .map(({key, label, flag}) => ({key, label, flag}));
    }

    const platforms = PLATFORM_FILTERS
        .filter((filter) => list.some(filter.test))
        .map(({key, label}) => ({key, label}));

    const regions = REGION_FILTERS
        .filter((filter) => list.some((offer) => offer.origins.some((origin) => origin.type === filter.key)))
        .map(({key, label, flag}) => ({key: `region:${key}`, label, flag}));

    return [...platforms, ...regions];
};

const narrowToRegion = (offer, type) => {
    const origin = offer.origins.find((item) => item.type === type);
    if (!origin) return null;

    return {
        ...offer,
        product: origin.product || offer.product,
        price: origin.price,
        oldPrice: origin.product?.oldPrice ?? null,
        origins: [origin]
    };
};

export const filterOffers = (offers, key, categories = null) => {
    const list = offers || [];
    if (!key || key === 'all') return list;

    if (key.startsWith('category:')) {
        const category = (categories || []).find((item) => item.key === key);
        return category ? applyCategory(list, category) : list;
    }

    if (key.startsWith('region:')) {
        const type = key.slice('region:'.length);
        return list.map((offer) => narrowToRegion(offer, type)).filter(Boolean);
    }

    const filter = PLATFORM_FILTERS.find((item) => item.key === key);
    return filter ? list.filter(filter.test) : list;
};

const priceValue = (offer) => {
    const price = Number(offer.price);
    return offer.price !== null && Number.isFinite(price) ? price : null;
};

const byPrice = (direction) => (a, b) => {
    const left = priceValue(a);
    const right = priceValue(b);

    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return (left - right) * direction;
};

export const sortOffers = (offers, sorting) => {
    const list = [...(offers || [])];

    if (sorting === 'priceAsc') return list.sort(byPrice(1));
    if (sorting === 'priceDesc') return list.sort(byPrice(-1));
    return list;
};
