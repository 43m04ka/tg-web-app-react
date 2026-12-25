const positiveId = (value) => /^\d+$/.test(value || '') && Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;

export const serviceSelection = (search) => {
    const params = new URLSearchParams(search);
    const brandId = positiveId(params.get('brand'));
    if (brandId === null) return {};

    return {
        brandId,
        kind: params.get('kind'),
        regionName: params.get('region'),
        groupName: params.get('group'),
        offerId: positiveId(params.get('offer'))
    };
};

export const serviceRoute = (view, pathname = '/services') => {
    const params = new URLSearchParams({brand: view.brand.id});
    const values = {kind: view.kind, region: view.regionName, group: view.groupKey, offer: view.offer?.id};
    Object.entries(values).forEach(([key, value]) => {
        if (value !== null && value !== undefined) params.set(key, value);
    });
    return `${pathname}?${params}`;
};
