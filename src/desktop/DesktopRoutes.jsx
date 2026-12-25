import {useLinkedPage} from '../shared/hooks/useLinkedPage';
import React, {useEffect, useMemo} from 'react';
import {Navigate, Route, Routes, useLocation} from 'react-router-dom';
import DesktopCatalog from './pages/Catalog/DesktopCatalog';
import DesktopSearch from './pages/Search/DesktopSearch';
import DesktopBasket from './pages/Basket/DesktopBasket';
import DesktopCheckout from './pages/Basket/DesktopCheckout';
import DesktopMore from './pages/Account/DesktopMore';
import OrderChat from '../pages/OrderChat/OrderChat';
import DesktopFavorites from './pages/Account/DesktopFavorites';
import DesktopHistory from './pages/Account/DesktopHistory';
import Reviews from '../pages/Reviews/Reviews';
import ReviewForm from '../pages/Reviews/ReviewForm';
import DesktopSteam from './pages/Steam/DesktopSteam';
import DesktopServices from './pages/Services/DesktopServices';
import DesktopSubscription from './pages/Subscription/DesktopSubscription';
import DesktopProduct from './pages/Product/DesktopProduct';
import DesktopPay from './pages/Pay/DesktopPay';
import DesktopMarketplace from './pages/Marketplace/DesktopMarketplace';
import DesktopTextPage from './pages/TextPages/DesktopTextPage';
import Journal from '../pages/Journal/Journal';
import JournalArticle from '../pages/Journal/JournalArticle';
import LegacyPost from '../pages/TextPages/LegacyPost';
import {LEGACY_ROUTES} from '../shared/textPages/textPageModel';
import {readPending} from '../pages/Pay/payModel';
import Maintenance from '../pages/Maintenance/Maintenance';
import {useSessionStore} from '../store/useSessionStore';
import {useStructureStore} from '../store/useStructureStore';
import {usePlatform} from '../shared/hooks/usePlatform';
import {closedSection} from '../shared/lib/maintenance';
import {useStorefrontClosure} from '../shared/hooks/useStorefrontClosure';
import {hiddenStorefront} from '../shared/lib/storefrontMaintenance';
import {isStandalonePage, pageTypeOf, pageRoute} from '../shared/lib/pageRoutes';
import {defaultStorefrontId, pageIdOfType} from './model/desktopNav';
import Storefront from './pages/Storefront/Storefront';

function useDefaultPageId() {
    const {botType} = usePlatform();
    const pages = useStructureStore((store) => store.pages);
    const startPages = useStructureStore((store) => store.startPages);

    return useMemo(
        () => defaultStorefrontId(startPages, pages, botType),
        [startPages, pages, botType]
    );
}

function EnsurePage({children}) {
    const pages = useStructureStore((store) => store.pages);
    const pageId = useSessionStore((store) => store.pageId);
    const setPageId = useSessionStore((store) => store.setPageId);

    const fallbackId = useDefaultPageId();
    const needsStorefront = pageId === null || isStandalonePage(pageTypeOf(pages, pageId));

    useEffect(() => {
        if (needsStorefront && fallbackId !== null) setPageId(fallbackId);
    }, [fallbackId, needsStorefront, setPageId]);

    if (!needsStorefront) return children;
    return fallbackId === null ? <Navigate to="/" replace/> : null;
}

function EnsureStandalone({type, targetPageId, children}) {
    const pages = useStructureStore((store) => store.pages);
    const setPageId = useSessionStore((store) => store.setPageId);
    const pageId = useSessionStore((store) => store.pageId);

    const targetId = useMemo(() => targetPageId ?? pageIdOfType(pages, type), [pages, type, targetPageId]);

    useEffect(() => {
        if (targetId !== null && pageId !== targetId) setPageId(targetId);
    }, [pageId, setPageId, targetId]);

    if (targetId === null) return <Navigate to="/" replace/>;
    return pageId === targetId ? children : null;
}

export default function DesktopRoutes({sections}) {
    const linkedReady = useLinkedPage();
    const pages = useStructureStore(s => s.pages);
    const location = useLocation();
    const storefrontClosed = useStorefrontClosure(sections);
    const closed = closedSection(location.pathname, sections) || storefrontClosed;

    if (!linkedReady) return null;

    if (closed) {
        if (hiddenStorefront(closed)) return <Navigate to="/" replace/>;
        return <Maintenance until={closed.until} section={closed.title} sectionId={closed.id} platforms={closed.platforms}/>;
    }

    return (
        <Routes location={location}>
            {(pages || []).filter(p => !['/', '/main', '/steam', '/services'].includes(pageRoute(p))).map(p => (
                <Route key={`page-${p.id}`} path={pageRoute(p)} element={p.type === 'steam'
                    ? <EnsureStandalone type="steam"><DesktopSteam/></EnsureStandalone>
                    : p.type === 'services' ? <EnsureStandalone type="services" targetPageId={p.id}><DesktopServices/></EnsureStandalone>
                        : <Storefront/>}/>
            ))}
            <Route path="/" element={<Storefront/>}/>
            <Route path="/main" element={<Navigate to={`/${location.search}`} replace/>}/>
            <Route path="/pay" element={<DesktopPay/>}/>
            <Route path="/reviews" element={<Reviews/>}/>
            <Route path="/info/reviews" element={<Navigate to="/reviews" replace/>}/>
            <Route path="/reviews/write" element={<ReviewForm/>}/>
            <Route path="/reviews/write/:orderId" element={<ReviewForm/>}/>
            <Route path="/activate" element={<DesktopMarketplace/>}/>
            <Route path="/payment/*" element={<Navigate to={readPending() ? '/pay' : '/'} replace/>}/>
            <Route path="/steam" element={<EnsureStandalone type="steam"><DesktopSteam/></EnsureStandalone>}/>
            <Route path="/services" element={<EnsureStandalone type="services"><DesktopServices/></EnsureStandalone>}/>
            <Route path="/subscription/*" element={<EnsurePage><DesktopSubscription/></EnsurePage>}/>
            <Route path="/catalog/*" element={<EnsurePage><DesktopCatalog/></EnsurePage>}/>
            <Route path="/card/:id" element={<EnsurePage><DesktopProduct/></EnsurePage>}/>
            <Route path="/search" element={<EnsurePage><DesktopSearch/></EnsurePage>}/>
            <Route path="/basket" element={<EnsurePage><DesktopBasket/></EnsurePage>}/>
            <Route path="/checkout" element={<EnsurePage><DesktopCheckout/></EnsurePage>}/>
            <Route path="/orders/:orderId" element={<OrderChat/>}/>
            <Route path="/more" element={<EnsurePage><DesktopMore/></EnsurePage>}/>
            <Route path="/favorites" element={<EnsurePage><DesktopFavorites/></EnsurePage>}/>
            <Route path="/history" element={<DesktopHistory/>}/>
            <Route path="/info/:slug" element={<DesktopTextPage section="page"/>}/>
            <Route path="/articles" element={<Journal/>}/>
            <Route path="/articles/:slug" element={<JournalArticle section="article"/>}/>
            <Route path="/faq" element={<Journal section="guide"/>}/>
            <Route path="/faq/:slug" element={<JournalArticle section="guide"/>}/>
            <Route path="/news" element={<Journal section="news"/>}/>
            <Route path="/news/:slug" element={<JournalArticle section="news"/>}/>
            <Route path="/tpost/:legacy" element={<LegacyPost/>}/>
            {LEGACY_ROUTES.map((route) => (
                <Route key={route.path} path={route.path} element={<Navigate to={route.to} replace/>}/>
            ))}
            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    );
}
