import React, {Suspense, lazy} from 'react';
import {Navigate, Route, Routes, useLocation} from 'react-router-dom';
import './styles/global.css';
import {useBootstrap} from './useBootstrap';
import {useMaintenance} from './useMaintenance';
import {useDeepLink} from './useDeepLink';
import AppRoutes from './AppRoutes';
import Maintenance from '../pages/Maintenance/Maintenance';
import Pay from '../pages/Pay/Pay';
import Marketplace from '../pages/Marketplace/Marketplace';
import {getStartParam} from '../shared/lib/telegram';
import {tokenRoute} from '../shared/lib/projectLinks';
import {readPending} from '../pages/Pay/payModel';
import BackButton from '../shared/ui/BackButton/BackButton';
import NavBar from '../shared/ui/NavBar/NavBar';
import Splash from '../shared/ui/Splash/Splash';
import LoginSheet from '../shared/ui/LoginSheet/LoginSheet';
import {useAccentTheme} from '../shared/hooks/useAccentTheme';
import {useIsDesktop} from '../shared/hooks/useIsDesktop';
import {useSessionStore} from '../store/useSessionStore';
import {useStructureStore} from '../store/useStructureStore';
import {isStandalonePage, pageTypeOf} from '../shared/lib/pageRoutes';
import style from './App.module.scss';
import {useChatActivity} from '../shared/hooks/useChatActivity';

// Админка грузится отдельным чанком: она весит больше самой витрины, а покупателю
// не нужна никогда.
const Admin2 = lazy(() => import('../pages/Admin2'));

const DesktopShell = lazy(() => import('../desktop/DesktopShell'));
const StandalonePay = lazy(() => import('../desktop/StandalonePay'));

export default function App() {
    useChatActivity();
    const {isReady} = useBootstrap();
    const {isMaintenance, maintenanceUntil, maintenanceSections, maintenancePlatforms} = useMaintenance();
    const {pathname, search} = useLocation();
    const pageId = useSessionStore((state) => state.pageId);
    const pages = useStructureStore((state) => state.pages);

    const isStandalone = isStandalonePage(pageTypeOf(pages, pageId));
    const isDesktop = useIsDesktop();

    useAccentTheme(!isDesktop);
    useDeepLink(isReady && !isMaintenance);

    // Раньше /admin проваливался в общий catch-all и уезжал на выбор витрины.
    // Ветка стоит до техработ и до сплеша намеренно: админка нужна именно тогда,
    // когда витрина выключена или данные не грузятся.
    if (pathname === '/order-chats') return <Navigate to={`/admin/messenger${search}`} replace/>;

    const start = getStartParam() || '';
    const adminStart = start === 'admin' ? '/admin' : start === 'admin_messenger' ? '/admin/messenger' : tokenRoute(start);
    if (pathname === '/' && adminStart?.startsWith('/admin')) return <Navigate to={adminStart} replace/>;

    if (pathname.startsWith('/admin')) {
        return (
            <Suspense fallback={<Splash/>}>
                <Routes>
                    <Route path="/admin/*" element={<Admin2/>}/>
                    <Route path="*" element={<Navigate to={`/admin${pathname.replace(/^\/admin[^/]*/, '')}${search}`} replace/>}/>
                </Routes>
            </Suspense>
        );
    }

    if (pathname.startsWith('/payment') && readPending()) return <Navigate to="/pay" replace/>;

    if (pathname === '/pay' || pathname === '/activate') {
        const page = pathname.slice(1);

        if (isDesktop && page === 'activate') {
            return isReady ? (
                <Suspense fallback={<Splash/>}>
                    <DesktopShell sections={maintenanceSections}/>
                </Suspense>
            ) : <Splash/>;
        }

        return isDesktop ? (
            <Suspense fallback={<Splash/>}>
                <StandalonePay/>
            </Suspense>
        ) : (
            <div className={style.app}>
                <main className={style.content}>
                    {page === 'activate' ? <Marketplace/> : <Pay/>}
                </main>
            </div>
        );
    }

    if (isMaintenance) return <Maintenance until={maintenanceUntil} platforms={maintenancePlatforms}/>;

    if (!isReady) return <Splash/>;

    if (isDesktop) {
        return (
            <Suspense fallback={<Splash/>}>
                <DesktopShell sections={maintenanceSections}/>
                <LoginSheet/>
            </Suspense>
        );
    }

    return (
        <div className={style.app}>
            <BackButton/>
            <main className={style.content}>
                <AppRoutes sections={maintenanceSections}/>
            </main>
            {pathname.startsWith('/orders/') || (pageId === null || isStandalone) && !/^\/(orders\/|history$|more$)/.test(pathname) || pathname === '/pay' ? null : <NavBar/>}
            <LoginSheet/>
        </div>
    );
}
