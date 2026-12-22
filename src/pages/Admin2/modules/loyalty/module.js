import {lazy} from 'react';

export default {id: 'loyalty', title: 'Кешбэк и рефералы', group: 'money', icon: 'promo', order: 45,
    routes: [{path: '/loyalty', element: lazy(() => import('./LoyaltyScreen'))}]};
