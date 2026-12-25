import {ADMIN_PATH} from '../../../../shared/config/admin';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {
    Badge,
    Button,
    EmptyState,
    ErrorState,
    Panel,
    SkeletonRows,
    Tabs,
    Workspace,
} from '../../ui';
import {usePageHeader} from '../../shell/pageHeader';
import {useResource} from '../../platform/useResource';
import {useMutation} from '../../platform/useMutation';
import {keys} from '../../platform/resources';
import {invalidate} from '../../platform/cache';
import {toastFail} from '../../platform/notify';
import {createBrand, fetchTree, updateBrand} from './api';
import BrandForm from './BrandForm';
import OffersMatrix from './OffersMatrix';
import CatalogLinks from './CatalogLinks';
import StockPanel from './StockPanel';
import SupplierPanel from './SupplierPanel';
import BrandPreview from './BrandPreview';
import style from './ServicesScreen.module.scss';
import {brandsForMode, SERVICE_MODES} from '../../../Services/serviceModes';

const TABS = [
    {id: 'brand', title: 'Оформление'},
    {id: 'offers', title: 'Предложения'},
    {id: 'supplier', title: 'PanYanStore'},
    {id: 'links', title: 'Каталоги'},
    {id: 'stock', title: 'Склад'},
];

const stockOf = (brand) => (brand.offers || []).reduce(
    (sum, offer) => sum + (offer.stock?.available || 0),
    0,
);

const emptyStockOf = (brand) => (brand.offers || [])
    .filter((offer) => !offer.fromCatalog && offer.fulfillment === 'code' && !offer.stock?.available)
    .length;

const supplierOf = (brand) => (brand.offers || []).filter((offer) => offer.fulfillment === 'supplier');

const withoutMarkupOf = (brand) => supplierOf(brand)
    .filter((offer) => !offer.markupType || !Number(offer.markupValue))
    .length;

const hasOwnStock = (brand) => (brand.offers || []).some((offer) => !offer.fromCatalog && offer.fulfillment === 'code');

const summaryOf = (brand) => {
    const total = (brand.offers || []).length;
    const supplier = supplierOf(brand).length;

    return [
        supplier === total && total ? '' : `${total} предложений`,
        supplier ? `PanYanStore ${supplier}` : '',
        withoutMarkupOf(brand) ? `без комиссии ${withoutMarkupOf(brand)}` : '',
        hasOwnStock(brand) ? `склад ${stockOf(brand)}` : '',
    ].filter(Boolean).join(' · ');
};

const move = (list, from, to) => {
    const next = list.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
};

export default function ServicesScreen() {
    usePageHeader('Сервисы');

    const navigate = useNavigate();
    const {brandId} = useParams();
    const [params, setParams] = useSearchParams();
    const mode = params.get('mode') === SERVICE_MODES.MANUAL ? SERVICE_MODES.MANUAL : SERVICE_MODES.AUTO;
    const tabs = TABS.filter((item) => mode === SERVICE_MODES.MANUAL
        ? !['supplier', 'stock'].includes(item.id) : item.id !== 'links');
    const requestedTab = params.get('tab') || 'brand';
    const tab = tabs.some((item) => item.id === requestedTab) ? requestedTab : 'brand';
    const search = mode === SERVICE_MODES.MANUAL ? '?mode=manual' : '';

    const tree = useResource(keys.serviceTree, fetchTree);
    const allBrands = useMemo(() => tree.data?.result || [], [tree.data]);
    const loaded = useMemo(() => brandsForMode(allBrands, mode, {includeEmpty: true}), [allBrands, mode]);

    const [brands, setBrands] = useState(loaded);
    const [dragging, setDragging] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setBrands(loaded);
    }, [loaded]);

    const current = useMemo(
        () => brands.find((brand) => String(brand.id) === String(brandId)) || null,
        [brands, brandId],
    );

    const add = useMutation(createBrand, {
        invalidates: [keys.services],
        done: 'Бренд создан',
        onDone: (result) => {
            const id = result?.result?.id;
            if (id) navigate(`${ADMIN_PATH}/services/${id}${search}`);
        },
    });

    const openBrand = useCallback((id) => navigate(`${ADMIN_PATH}/services/${id}${search}`), [navigate, search]);
    const switchMode = (next) => navigate(`${ADMIN_PATH}/services${next === SERVICE_MODES.MANUAL ? "?mode=manual" : ""}`);

    const setTab = useCallback((next) => {
        setParams((current) => {
            const draft = new URLSearchParams(current);
            if (next === 'brand') draft.delete('tab');
            else draft.set('tab', next);
            return draft;
        }, {replace: true});
    }, [setParams]);

    const onCreate = useCallback(() => {
        add.run({
            name: 'Новый бренд',
            glyph: '🎁',
            serialNumber: Math.max(-1, ...allBrands.map((brand) => Number(brand.serialNumber) || 0)) + 1,
            storefrontMode: mode,
            isHidden: true,
            catalogLinks: [],
        });
    }, [add, allBrands, mode]);

    const saveOrder = useCallback(async () => {
        setDragging(null);

        const slots = loaded.map((brand) => brand.serialNumber ?? 0);
        if (brands.every((brand, index) => brand.serialNumber === slots[index])) return;

        setSaving(true);

        try {
            for (let index = 0; index < brands.length; index += 1) {
                const brand = brands[index];
                if (brand.serialNumber === slots[index]) continue;

                await updateBrand({brandId: brand.id, updateData: {serialNumber: slots[index]}});
            }

            invalidate(keys.services);
        } catch (error) {
            toastFail(error.message || 'Порядок не сохранился', error.hint || '');
            setBrands(loaded);
        } finally {
            setSaving(false);
        }
    }, [brands, loaded]);

    return (
        <Workspace>
            <section className={style.list}>
                <div className={style.modeSwitch} role="group" aria-label="Витрина сервисов">
                    <button type="button" aria-pressed={mode === SERVICE_MODES.AUTO} onClick={() => switchMode(SERVICE_MODES.AUTO)}>Автоматическая выдача</button>
                    <button type="button" aria-pressed={mode === SERVICE_MODES.MANUAL} onClick={() => switchMode(SERVICE_MODES.MANUAL)}>Менеджером</button>
                </div>
                <header className={style.listHead}>
                    <span className={style.listTitle}>Бренды</span>
                    <Button size="s" variant="secondary" loading={add.loading || saving} onClick={onCreate}>
                        Добавить
                    </Button>
                </header>

                <div className={style.listBody}>
                    {tree.isLoading ? <div className={style.pad}><SkeletonRows count={6}/></div> : null}

                    {tree.error ? (
                        <div className={style.pad}><ErrorState error={tree.error} onRetry={tree.refresh}/></div>
                    ) : null}

                    {!tree.isLoading && !tree.error && !brands.length ? (
                        <div className={style.pad}>
                            <EmptyState
                                title="Брендов пока нет"
                                text="Бренд — это Steam, PSN, Netflix и подобные. Внутри бренда живут тарифы и номиналы."
                                action={{title: 'Создать первый', run: onCreate}}
                            />
                        </div>
                    ) : null}

                    {brands.map((brand, index) => (
                        <button
                            key={brand.id}
                            type="button"
                            draggable
                            onDragStart={() => setDragging(index)}
                            onDragEnter={() => {
                                if (dragging === null || dragging === index) return;
                                setBrands((current) => move(current, dragging, index));
                                setDragging(index);
                            }}
                            onDragOver={(event) => event.preventDefault()}
                            onDragEnd={saveOrder}
                            onDrop={saveOrder}
                            className={[
                                style.item,
                                String(brand.id) === String(brandId) && style.itemActive,
                                dragging === index && style.itemDragging,
                            ].filter(Boolean).join(' ')}
                            style={{'--brand': brand.accent || 'var(--a2-accent)'}}
                            onClick={() => openBrand(brand.id)}
                        >
                            <span className={style.itemTint}/>

                            {brand.icon
                                ? <img className={style.icon} src={brand.icon} alt=""/>
                                : <span className={style.glyph}>{brand.glyph || '🎁'}</span>}

                            <span className={style.itemBody}>
                                <span className={style.itemName}>
                                    {brand.name}
                                    {brand.isHidden ? <Badge tone="neutral">скрыт</Badge> : null}
                                    {emptyStockOf(brand)
                                        ? <Badge tone="warning">{`без кодов: ${emptyStockOf(brand)}`}</Badge>
                                        : null}
                                </span>
                                <span className={style.itemNote}>{summaryOf(brand)}</span>
                            </span>

                            <span className={style.grip} aria-hidden="true">⠿</span>
                        </button>
                    ))}
                </div>
            </section>

            {!current ? (
                <Panel scroll wide>
                    <EmptyState
                        title="Выберите бренд"
                        text={mode === SERVICE_MODES.MANUAL ? "Слева — бренды витрины «Сервисы — менеджер»." : "Слева — бренды с автоматической выдачей."}
                    />
                </Panel>
            ) : (
                <>
                    <Panel
                        wide
                        title={current.name}
                        subtitle={summaryOf(current)}
                    >
                        <div className={style.tabs}>
                            <Tabs items={tabs} value={tab} onChange={setTab}/>
                        </div>

                        <div className={style.content}>
                            {tab === 'brand' ? <BrandForm brand={current} mode={mode} shared={(allBrands.find((brand) => brand.id === current.id)?.offers || []).length > current.offers.length}/> : null}
                            {tab === 'offers' ? <OffersMatrix key={mode} brand={current} mode={mode}/> : null}
                            {tab === 'supplier' ? <SupplierPanel brand={current}/> : null}
                            {tab === 'links' ? <CatalogLinks brand={current}/> : null}
                            {tab === 'stock' ? <StockPanel brand={current}/> : null}
                        </div>
                    </Panel>

                    <BrandPreview brands={brands} brandId={current.id} onOpenBrand={openBrand}/>
                </>
            )}
        </Workspace>
    );
}
