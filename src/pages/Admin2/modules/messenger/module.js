import {lazy} from 'react';

export default {id: 'messenger', title: 'Мессенджер', group: 'money', icon: 'broadcast', order: 21,
    routes: [{path: '/messenger', element: lazy(() => import('./MessengerScreen'))}]};
