import {lazy} from 'react';
import {fetchTree} from './api';
import {brandsForMode, SERVICE_MODES} from '../../../Services/serviceModes';

const screen = lazy(() => import('./ServicesScreen'));

export default {
    id: 'services',
    title: 'Сервисы',
    group: 'storefront',
    icon: 'services',
    order: 65,
    routes: [
        {path: '/services', element: screen},
        {path: '/services/:brandId', element: screen},
    ],
    commands: [],
    search: async (query) => {
        const answer = await fetchTree();
        const needle = query.toLowerCase();

        const brands = answer?.result || [];
        const automatic = new Set(brandsForMode(brands, SERVICE_MODES.AUTO, {includeEmpty: true}).map((brand) => brand.id));
        return brands
            .filter((brand) => String(brand.name || '').toLowerCase().includes(needle))
            .slice(0, 5)
            .map((brand) => ({
                id: String(brand.id),
                title: brand.name,
                hint: `${(brand.offers || []).length} предложений`,
                icon: 'services',
                path: `/services/${brand.id}${automatic.has(brand.id) ? "" : "?mode=manual"}`,
            }));
    },
};
