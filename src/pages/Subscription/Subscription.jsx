import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {selectUserId, useSessionStore} from '../../store/useSessionStore';
import {useStructureStore} from '../../store/useStructureStore';
import {selectCartCount, useCartStore} from '../../store/useCartStore';
import {selectIsFavorite, useFavoriteStore} from '../../store/useFavoriteStore';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {usePlatform} from '../../shared/hooks/usePlatform';
import {useBackButton} from '../../shared/hooks/useBackButton';
import {hapticImpact, hapticSelection} from '../../shared/lib/haptic';
import {regionIcon, regionTitle} from '../../shared/lib/region';
import {catalogRoute} from '../../shared/lib/pageRoutes';
import BackPill from '../../shared/ui/BackPill/BackPill';
import EmptyState from '../../shared/ui/EmptyState/EmptyState';
import {cleanPath} from '../Main/catalogSections';
import ProductShare from '../Product/ProductShare';
import {themeOf} from '../Services/servicesModel';
import SubscriptionBar from './SubscriptionBar';
import SubscriptionHero from './SubscriptionHero';
import SubscriptionInfo, {showsPlayStationInfo} from './SubscriptionInfo';
import SubscriptionContents from './SubscriptionContents';
import SubscriptionDescription from './SubscriptionDescription';
import SubscriptionEligibility from './SubscriptionEligibility';
import {useSubscriptionEligibility} from './useSubscriptionEligibility';
import SubscriptionGames from './SubscriptionGames';
import SubscriptionPeriods from './SubscriptionPeriods';
import SubscriptionTiers from './SubscriptionTiers';
import {buildPlan, defaultSelection, locate} from './subscriptionModel';
import {subscriptionShare} from './subscriptionShare';
import {useSubscriptionInfo} from './useSubscriptionInfo';
import {useSubscriptionProducts} from './useSubscriptionProducts';
import style from './Subscription.module.scss';

const themeVars = (theme) => ({
    '--sub': theme.base,
    '--sub-edge': theme.edge,
    '--sub-ink': theme.ink,
    '--sub-text': theme.text,
    '--sub-ring': theme.ring,
    '--sub-glow': theme.glow
});

const monthsMatch = (one, two) => one.months !== null && one.months === two.months;

export default function Subscription() {
    const params = useParams();
    const navigate = useNavigate();
    const [search, setSearch] = useSearchParams();
    const screenRef = useRef(null);
    const gamesView = search.get('games');
    const {contentSafeAreaInset, safeAreaInset} = useAppInsets();
    const {isTg} = usePlatform();

    const path = cleanPath(params['*'] || '');
    const option = search.get('option');

    const userId = useSessionStore(selectUserId);
    const pageId = useSessionStore((state) => state.pageId);
    const pages = useStructureStore((state) => state.pages);
    const startPages = useStructureStore((state) => state.startPages);
    const catalogs = useStructureStore((state) => state.catalogs);
    const structureBlocks = useStructureStore((state) => state.structureBlocks);
    const mainPageProducts = useStructureStore((state) => state.mainPageProducts);

    const catalogId = useMemo(
        () => (catalogs || []).find((catalog) => catalog.path === path)?.id ?? null,
        [catalogs, path]
    );

    const title = useMemo(
        () => (structureBlocks || []).find((block) => cleanPath(block.path) === path)?.name || null,
        [structureBlocks, path]
    );

    const seed = useMemo(
        () => (mainPageProducts || []).filter((product) => product.catalogId === catalogId),
        [mainPageProducts, catalogId]
    );

    const {items, error, retry} = useSubscriptionProducts(catalogId, seed);
    const info = useSubscriptionInfo(catalogId);
    const eligibility = useSubscriptionEligibility(catalogId, items);

    const plan = useMemo(
        () => buildPlan(eligibility.pricedItems, {catalogPath: path, title}),
        [eligibility.pricedItems, path, title]
    );

    const region = useMemo(() => {
        const page = (pages || []).find((item) => item.id === pageId) || null;
        const startPage = (startPages || []).find((item) => item.structurePageId === pageId) || null;
        if (!page && !startPage) return null;

        return {title: regionTitle(page, startPage), icon: regionIcon(page, startPage)};
    }, [pages, startPages, pageId]);

    const [selection, setSelection] = useState(null);

    useEffect(() => {
        if (!plan) return;

        setSelection((prev) => {
            const stillThere = prev
                && plan.tiers.some((tier) => tier.periods.some((period) => period.id === prev.periodId));

            return stillThere ? prev : (locate(plan, option) || defaultSelection(plan));
        });
    }, [plan, option]);

    const tier = useMemo(
        () => plan?.tiers.find((item) => item.key === selection?.tierKey) || plan?.tiers[0] || null,
        [plan, selection]
    );

    const period = useMemo(
        () => tier?.periods.find((item) => item.id === selection?.periodId) || null,
        [tier, selection]
    );

    const productId = period?.id ?? null;

    useEffect(() => {
        if (productId === null || search.get('option') === String(productId)) return;
        const next = new URLSearchParams(search);
        next.set('option', String(productId));
        setSearch(next, {replace: true});
    }, [productId, search, setSearch]);

    const loadCart = useCartStore((state) => state.load);
    const addToCart = useCartStore((state) => state.add);
    const setCartCount = useCartStore((state) => state.setCount);
    const cartCount = useCartStore(selectCartCount(productId));

    const loadFavorites = useFavoriteStore((state) => state.load);
    const toggleFavorite = useFavoriteStore((state) => state.toggle);
    const isFavorite = useFavoriteStore(selectIsFavorite(productId));

    const [isAdding, setIsAdding] = useState(false);

    useEffect(() => {
        loadCart(userId);
        loadFavorites(userId);
    }, [userId, loadCart, loadFavorites]);

    const handleFavorite = useCallback(() => {
        if (productId === null) return;

        hapticImpact('light');
        toggleFavorite(userId, productId);
    }, [productId, toggleFavorite, userId]);

    const goBack = useCallback(() => {
        hapticImpact('light');
        if (window.history.length > 1) navigate(-1);
        else navigate('/main');
    }, [navigate]);

    const hasNativeBack = useBackButton(goBack);

    const selectTier = useCallback((key) => {
        hapticSelection();

        setSelection((prev) => {
            const next = plan?.tiers.find((item) => item.key === key);
            if (!next) return prev;

            const current = tier?.periods.find((item) => item.id === prev?.periodId) || null;
            const twin = current ? next.periods.find((item) => monthsMatch(item, current)) : null;
            const fallback = next.periods.find((item) => item.isAvailable) || next.periods[0];

            return {tierKey: key, periodId: (twin || fallback)?.id ?? null};
        });
    }, [plan, tier]);

    const selectPeriod = useCallback((id) => {
        hapticSelection();
        setSelection((prev) => ({tierKey: prev?.tierKey ?? tier?.key ?? null, periodId: id}));
    }, [tier]);

    const addProduct = useCallback(async () => {
        if (!period?.product || isAdding || eligibility.isUpdating) return;

        hapticImpact('medium');
        setIsAdding(true);

        try {
            await addToCart(userId, period.product);
        } finally {
            setIsAdding(false);
        }
    }, [period, isAdding, eligibility.isUpdating, addToCart, userId]);

    const changeCount = useCallback((next) => {
        if (productId === null) return;
        hapticSelection();
        setCartCount(userId, productId, next);
    }, [setCartCount, userId, productId]);

    const openBasket = useCallback(() => {
        hapticImpact('light');
        navigate('/basket');
    }, [navigate]);

    const openCatalog = useCallback(() => {
        hapticImpact('light');
        navigate(catalogRoute(path));
    }, [navigate, path]);

    const switchGames = useCallback((section) => {
        hapticImpact('light');
        const next = new URLSearchParams(search);
        if (section) next.set('games', section);
        else next.delete('games');
        setSearch(next);
    }, [search, setSearch]);

    useEffect(() => {
        screenRef.current?.scrollTo({top: 0});
    }, [gamesView]);

    const isMissing = Array.isArray(catalogs) && catalogId === null;
    const isEmpty = items !== null && plan === null;

    const head = (
        <div
            className={style.header}
            style={{paddingTop: `calc(${contentSafeAreaInset.top}px + 12 * var(--u))`}}
        >
            {hasNativeBack ? null : <BackPill className={style.back} onClick={goBack}/>}
            <h1 className={style.title}>{plan?.title || title || 'Подписки'}</h1>

            {region ? (
                <span className={style.region}>
                    {region.icon ? <img className={style.regionIcon} src={region.icon} alt=""/> : null}
                    {region.title}
                </span>
            ) : null}
        </div>
    );

    if (isMissing || isEmpty || error) {
        return (
            <div className={style.screen}>
                {head}

                <div className={style.content}>
                    <EmptyState
                        icon={error ? '📡' : '🗂'}
                        title={error ? 'Не удалось загрузить' : 'Подписок пока нет'}
                        text={error
                            ? 'Проверьте связь и попробуйте ещё раз.'
                            : 'В этом разделе пока не заведено ни одной подписки.'}
                        actionLabel={error ? 'Повторить' : 'Открыть каталог'}
                        onAction={error ? retry : openCatalog}
                    />
                </div>
            </div>
        );
    }

    if (!plan || !tier) {
        return (
            <div className={style.screen}>
                {head}

                <div className={style.content}>
                    <div className={style.skeletonHero}/>
                    <div className={style.skeletonBlock}/>
                    <div className={style.skeletonBlock}/>
                </div>
            </div>
        );
    }

    const theme = tier.theme || themeOf({accent: tier.accent}, 0);
    const summary = [tier.name, period?.label].filter(Boolean).join(' · ');
    const share = subscriptionShare({tier, period, region, isTg});

    return (
        <div ref={screenRef} className={style.screen} style={themeVars(theme)}>
            {head}

            <div
                className={style.content}
                style={{paddingBottom: `calc(${safeAreaInset.bottom}px + 16 * var(--u))`}}
            >
                {gamesView && info ? (
                    <SubscriptionGames
                        info={info}
                        tierName={tier.name}
                        initialSection={gamesView}
                        onOpenProduct={(id) => navigate(`/card/${id}`)}
                        onBack={() => switchGames(null)}
                    />
                ) : (
                    <>
                        <SubscriptionHero
                            brandName={plan.brand.name}
                            tier={tier}
                            period={period}
                            region={region}
                            isFavorite={isFavorite}
                            onToggleFavorite={productId === null ? null : handleFavorite}
                        />

                        {eligibility.isVisible ? (
                            <SubscriptionEligibility checked={eligibility.noActiveSubscription} disabled={eligibility.isUpdating || isAdding} error={eligibility.error} onChange={eligibility.changeEligibility}/>
                        ) : null}

                        <SubscriptionTiers tiers={plan.tiers} activeKey={tier.key} onSelect={selectTier}/>

                        <SubscriptionPeriods tier={tier} activeId={period?.id ?? null} onSelect={selectPeriod}/>

                        <SubscriptionDescription product={period?.product}/>

                        {info ? (
                            <SubscriptionContents info={info} tierName={tier.name} onOpenGames={switchGames}/>
                        ) : null}

                        {showsPlayStationInfo(plan.brand.key, path) ? <SubscriptionInfo withAbout={!info}/> : null}

                        {share ? (
                            <ProductShare productId={share.productId} text={share.text} link={share.link}/>
                        ) : null}

                        <button type="button" className={style.toCatalog} onClick={openCatalog}>
                            Посмотреть все позиции
                        </button>
                    </>
                )}
            </div>

            <SubscriptionBar
                period={period}
                summary={summary}
                count={cartCount}
                isBusy={isAdding || eligibility.isUpdating}
                bottomInset={safeAreaInset.bottom}
                onAdd={addProduct}
                onChangeCount={changeCount}
                onOpenBasket={openBasket}
            />
        </div>
    );
}
