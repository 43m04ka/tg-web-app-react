import {useLinkedPage} from '../shared/hooks/useLinkedPage';
import React, {useEffect, useState} from 'react';
import {Navigate, Route, Routes, useLocation, useParams} from 'react-router-dom';
import SelectPlatform from '../pages/SelectPlatform/SelectPlatform';
import Main from '../pages/Main/Main';
import Catalog from '../pages/Catalog/Catalog';
import Search from '../pages/Search/Search';
import Basket from '../pages/Basket/Basket';
import Checkout from '../pages/Basket/Checkout';
import More from '../pages/More/More';
import Product from '../pages/Product/Product';
import Favorites from '../pages/Account/Favorites';
import OrderHistory from '../pages/Account/OrderHistory';
import OrderChat from '../pages/OrderChat/OrderChat';
import Reviews from '../pages/Reviews/Reviews';
import ReviewForm from '../pages/Reviews/ReviewForm';
import Steam from '../pages/Steam/Steam';
import Services from '../pages/Services/Services';
import Subscription from '../pages/Subscription/Subscription';
import Pay from '../pages/Pay/Pay';
import TextPage from '../pages/TextPages/TextPage';
import Journal from '../pages/Journal/Journal';
import JournalArticle from '../pages/Journal/JournalArticle';
import LegacyPost from '../pages/TextPages/LegacyPost';
import {LEGACY_ROUTES} from '../shared/textPages/textPageModel';
import {readPending} from '../pages/Pay/payModel';
import {useSessionStore} from '../store/useSessionStore';
import {useStructureStore} from '../store/useStructureStore';
import {pageTypeOf, standaloneRoute, pageRoute} from '../shared/lib/pageRoutes';
import {closedSection} from '../shared/lib/maintenance';
import {useStorefrontClosure} from '../shared/hooks/useStorefrontClosure';
import {hiddenStorefront} from '../shared/lib/storefrontMaintenance';
import Maintenance from '../pages/Maintenance/Maintenance';
import style from './AppRoutes.module.scss';

const LEAVE_MS = 150;

function usePageType() {
    const pageId = useSessionStore((state) => state.pageId);
    const pages = useStructureStore((state) => state.pages);

    return pageTypeOf(pages, pageId);
}

function RequirePage({children}) {
    const pageId = useSessionStore((state) => state.pageId);
    return pageId === null ? <Navigate to="/" replace/> : children;
}

function RequireSubscriptionPage({children}) {
    const params = useParams();
    const pageId = useSessionStore((state) => state.pageId);
    const setPageId = useSessionStore((state) => state.setPageId);
    const catalogs = useStructureStore((state) => state.catalogs);
    const targetPageId = (catalogs || []).find((catalog) => catalog.path === params['*'])?.structurePageId ?? null;

    useEffect(() => {
        if (targetPageId !== null && pageId !== targetPageId) setPageId(targetPageId);
    }, [targetPageId, pageId, setPageId]);

    if (!Array.isArray(catalogs)) return null;
    if (targetPageId === null) return <Navigate to="/" replace/>;
    return pageId === targetPageId ? children : null;
}

function RequireCatalogPage({children}) {
    const pageId = useSessionStore((state) => state.pageId);
    const pageType = usePageType();

    if (pageId === null) return <Navigate to="/" replace/>;

    const standalone = standaloneRoute(pageType);
    return standalone ? <Navigate to={standalone} replace/> : children;
}

function RequireStandalonePage({type, children}) {
    const pageId = useSessionStore((state) => state.pageId);
    const pageType = usePageType();

    if (pageId === null) return <Navigate to="/" replace/>;
    return pageType === type ? children : <Navigate to="/main" replace/>;
}

function RequireSearchPage({children}) {
    const pageId = useSessionStore((state) => state.pageId);
    const location = useLocation();

    if (pageId !== null) return children;
    return location.state?.allPages ? children : <Navigate to="/" replace/>;
}

export default function AppRoutes({sections}) {
    const linkedReady = useLinkedPage();
    const pages = useStructureStore(s => s.pages);
    const location = useLocation();
    const [shown, setShown] = useState(location);
    const [isLeaving, setLeaving] = useState(false);

    useEffect(() => {
        if (location.pathname === shown.pathname) {
            if (location.search !== shown.search || location.hash !== shown.hash) setShown(location);
            return undefined;
        }

        if (location.state?.skipLeave) {
            setShown(location);
            setLeaving(false);
            return undefined;
        }

        setLeaving(true);

        const timerId = setTimeout(() => {
            setShown(location);
            setLeaving(false);
        }, LEAVE_MS);

        return () => clearTimeout(timerId);
    }, [location, shown]);

    const storefrontClosed = useStorefrontClosure(sections);
    const closed = closedSection(shown.pathname, sections) || storefrontClosed;

    if (!linkedReady) return null;

    if (closed) {
        if (hiddenStorefront(closed)) return <Navigate to="/" replace/>;
        return (
            <div
                key={`closed-${closed.id}`}
                className={`${style.stage} ${isLeaving ? style.leaving : ''}`}
            >
                <Maintenance until={closed.until} section={closed.title} sectionId={closed.id} platforms={closed.platforms}/>
            </div>
        );
    }

    return (
        <div
            key={shown.pathname}
            className={`${style.stage} ${isLeaving ? style.leaving : ''}`}
        >
            <Routes location={shown}>
                <Route path="/orders/:orderId" element={<OrderChat/>}/>
                {(pages || []).filter(p => !['/', '/main', '/steam', '/services'].includes(pageRoute(p))).map(p => (
                    <Route key={`page-${p.id}`} path={pageRoute(p)} element={p.type === 'steam'
                        ? <RequireStandalonePage type="steam"><Steam/></RequireStandalonePage>
                        : p.type === 'services' ? <RequireStandalonePage type="services"><Services/></RequireStandalonePage>
                            : <RequireCatalogPage><Main/></RequireCatalogPage>}/>
                ))}
                <Route path="/" element={<SelectPlatform sections={sections}/>}/>
                <Route path="/pay" element={<Pay/>}/>
                <Route path="/reviews" element={<Reviews/>}/>
                <Route path="/info/reviews" element={<Navigate to="/reviews" replace/>}/>
                <Route path="/reviews/write" element={<ReviewForm/>}/>
                <Route path="/reviews/write/:orderId" element={<ReviewForm/>}/>
                <Route path="/payment/*" element={<Navigate to={readPending() ? '/pay' : '/'} replace/>}/>
                <Route path="/main" element={<RequireCatalogPage><Main/></RequireCatalogPage>}/>
                <Route path="/steam" element={
                    <RequireStandalonePage type="steam"><Steam/></RequireStandalonePage>
                }/>
                <Route path="/services" element={
                    <RequireStandalonePage type="services"><Services/></RequireStandalonePage>
                }/>
                <Route path="/subscription/*" element={<RequireSubscriptionPage><Subscription/></RequireSubscriptionPage>}/>
                <Route path="/catalog/*" element={<RequirePage><Catalog/></RequirePage>}/>
                <Route path="/card/:id" element={<RequirePage><Product/></RequirePage>}/>
                <Route path="/search" element={<RequireSearchPage><Search/></RequireSearchPage>}/>
                <Route path="/basket" element={<RequirePage><Basket/></RequirePage>}/>
                <Route path="/checkout" element={<RequirePage><Checkout/></RequirePage>}/>
                <Route path="/more" element={<RequirePage><More/></RequirePage>}/>
                <Route path="/favorites" element={<RequirePage><Favorites/></RequirePage>}/>
                <Route path="/history" element={<RequirePage><OrderHistory/></RequirePage>}/>
                <Route path="/info/:slug" element={<TextPage section="page"/>}/>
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
        </div>
    );
}
