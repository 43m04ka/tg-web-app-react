import CashbackControl, {useCashback} from '../../shared/ui/Loyalty/CashbackControl';
import {useOrderContact} from '../../shared/hooks/useOrderContact';
import RequiredPhoneContact from '../Basket/RequiredPhoneContact';
import {serviceSelection} from './serviceLinks';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useSessionStore, selectUserId} from '../../store/useSessionStore';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {useBackButton} from '../../shared/hooks/useBackButton';
import {useScrollMemory} from '../../shared/hooks/useScrollMemory';
import {hapticImpact, hapticSelection} from '../../shared/lib/haptic';
import {recallView, rememberView} from '../../shared/lib/viewMemory';
import {isEmailValid, money} from '../Basket/cartModel';
import PaymentPicker from '../../shared/ui/PaymentPicker/PaymentPicker';
import {usePaymentMethods} from '../../shared/hooks/usePaymentMethods';
import {CodeDone, CodeFail, CodeStalled, CodeWaiting} from './ServicesScreens';
import {bestValueOffer, isManual, isSellable, resolveSelection} from './servicesModel';
import ServicesView from './ServicesView';
import {useCodeCatalog} from './useCodeCatalog';
import {SCREEN, useCodeOrder} from './useCodeOrder';
import LegalNote from '../../shared/ui/LegalNote/LegalNote';
import VpnGate, {usePaymentNetwork} from '../../shared/ui/VpnGate/VpnGate';
import style from './Services.module.scss';
import {useVkMessages} from '../../shared/hooks/useVkMessages';
import {VK_CHAT_NEEDS_MESSAGES, paysInVkChat} from '../../shared/lib/paymentLink';
import {useAccountEmail} from '../../shared/hooks/useAccountEmail';







export default function Services() {
    const askMessages = useVkMessages();

    const navigate = useNavigate();
    const location = useLocation();
    const formKey = `services:form:${location.pathname}`;
    const {contentSafeAreaInset, safeAreaInset} = useAppInsets();

    const userId = useSessionStore(selectUserId);
    const user = useSessionStore((state) => state.user);
    const platform = useSessionStore((state) => state.platform);
    const botType = useSessionStore((state) => state.botType);

    const {brands, error, retry} = useCodeCatalog();

    const target = useMemo(() => ({...location.state, ...serviceSelection(location.search)}), [location.state, location.search]);
    const isSingle = Boolean(target.single);

    const saved = useMemo(() => (isSingle || target.brandId != null ? target : recallView(formKey) || {}), [isSingle, target, formKey]);

    const [brandId, setBrandId] = useState(saved.brandId ?? null);
    useEffect(() => {
        const linked = serviceSelection(location.search);
        if (linked.brandId == null) return;
        setBrandId(linked.brandId);
        setKind(linked.kind);
        setRegionName(linked.regionName);
        setGroupName(linked.groupName);
        setOfferId(linked.offerId);
    }, [location.search]);
    const [kind, setKind] = useState(saved.kind ?? null);
    const [regionName, setRegionName] = useState(saved.regionName ?? null);
    const [groupName, setGroupName] = useState(saved.groupName ?? null);
    const [offerId, setOfferId] = useState(saved.offerId ?? null);
    const [email, setEmail] = useState(saved.email || '');
    useAccountEmail(setEmail);
    const orderContact = useOrderContact(user, platform, email);
    const [isTouched, setTouched] = useState(false);

    const flow = useCodeOrder(userId);

    const scrollRef = useScrollMemory('services', {ready: brands !== null});

    const view = useMemo(
        () => resolveSelection(brands, {brandId, kind, regionName, groupName, offerId}),
        [brands, brandId, kind, regionName, groupName, offerId]
    );

    const {brand, offer} = view;

    const cashback = useCashback(offer?.price ?? 0);
    const payment = usePaymentMethods({platform, scenario: 'services', total: offer?.price ?? 0});

    useEffect(() => {
        if (isSingle) return;

        rememberView(formKey, {
            brandId: brand?.id ?? null,
            kind: view.kind,
            regionName: view.regionName,
            groupName: view.groupKey,
            offerId: offer?.id ?? null,
            email
        });
    }, [isSingle, brand, view.kind, view.regionName, view.groupKey, offer, email, formKey]);

    const back = useCallback(() => {
        hapticImpact('light');
        if (isSingle) navigate(-1);
        else navigate('/');
    }, [isSingle, navigate]);

    const hasNativeBack = useBackButton(back, {enabled: flow.screen === SCREEN.NONE});

    const pickBrand = useCallback((item) => {
        hapticSelection();
        setBrandId(item.id);
        setKind(null);
        setRegionName(null);
        setGroupName(null);
        setOfferId(null);
    }, []);

    const pickKind = useCallback((value) => {
        hapticSelection();
        setKind(value);
        setRegionName(null);
        setGroupName(null);
        setOfferId(null);
    }, []);

    const pickRegion = useCallback((value) => {
        hapticSelection();
        setRegionName(value);
        setGroupName(null);
        setOfferId(null);
    }, []);

    const pickGroup = useCallback((value) => {
        hapticSelection();
        setGroupName(value);
        setOfferId(null);
    }, []);

    const pickOffer = useCallback((value) => {
        hapticSelection();
        setOfferId(value.id);
    }, []);

    const isEmailReady = isEmailValid(email);
    const isStockReady = isSellable(offer);
    const isReady = Boolean(userId) && orderContact.valid && isStockReady && isEmailReady;

    const blockReason = useMemo(() => {
        if (!isTouched || isReady) return null;
        if (!userId) return 'Не удалось определить ваш профиль — перезапустите приложение';
        if (!offer) return 'Выберите номинал';
        if (!isStockReady) return 'Этот номинал закончился — выберите другой';
        if (!orderContact.valid) return 'Выберите способ связи и укажите контакт';
        if (!isEmailReady) return 'Укажите почту для чека';

        return null;
    }, [isTouched, isReady, userId, orderContact.valid, offer, isStockReady, isEmailReady]);

    const network = usePaymentNetwork();

    const submit = useCallback(async () => {
        setTouched(true);

        if (!isReady || flow.isSending) return;

        hapticImpact('medium');

        const vkMessagesAllowed = await askMessages();

        if (paysInVkChat() && vkMessagesAllowed !== true) {
            flow.reject(VK_CHAT_NEEDS_MESSAGES);
            return;
        }

        flow.submit({
            cashbackRub: cashback.value,
            platform,
            vkMessagesAllowed,
            contact: orderContact.contact,
            contactChannel: orderContact.channel,
            username: user?.username || undefined,
            email: email.trim(),
            offerId: offer.id,
            paymentMethod: payment.method,
            quantity: 1
        }, {
            title: [brand?.name, offer.groupName, offer.denomination].filter(Boolean).join(' · '),
            manual: isManual(offer)
        });
    }, [askMessages, orderContact.contact, cashback.value, isReady, flow, platform, user, email, offer, brand, payment.method]);

    if (flow.screen === SCREEN.WAITING) {
        return <CodeWaiting order={flow.order} onOpenAgain={flow.openAgain}
            isPaymentOpen={flow.isPaymentOpen} paymentChannel={flow.paymentChannel} onCancel={flow.cancel}/>;
    }

    if (flow.screen === SCREEN.DONE) {
        return <CodeDone order={flow.order} botType={botType} onClose={flow.close}/>;
    }

    if (flow.screen === SCREEN.FAIL) {
        return <CodeFail order={flow.order} onRetry={flow.close} onClose={back}/>;
    }

    if (flow.screen === SCREEN.STALLED) {
        return <CodeStalled order={flow.order} botType={botType} onClose={flow.close}/>;
    }

    return (
        <ServicesView
            scrollRef={scrollRef}
            brands={brands}
            view={view}
            isSingle={isSingle}
            poster={target.poster || null}
            bestOffer={view.kind === 'subscription' ? bestValueOffer(view.offers) : null}
            error={error}
            onRetry={retry}
            onBack={back}
            showBack={!hasNativeBack}
            topInset={contentSafeAreaInset.top}
            bottomInset={safeAreaInset.bottom}
            email={email}
            emailError={isTouched && !isEmailReady ? 'Проверьте адрес почты' : null}
            onEmailChange={setEmail}
            contactField={<><RequiredPhoneContact contact={orderContact} isTouched={isTouched}/><CashbackControl cashback={cashback}/></>}
            paymentPicker={payment.hasChoice ? (
                <PaymentPicker
                    methods={payment.methods}
                    method={payment.method}
                    total={offer?.price ?? 0}
                    money={money}
                    onSelect={payment.setMethod}
                />
            ) : null}
            onPickBrand={pickBrand}
            onPickKind={pickKind}
            onPickRegion={pickRegion}
            onPickGroup={pickGroup}
            onPickOffer={pickOffer}
            action={(
                <>
                    {blockReason ? <p className={style.actionError}>{blockReason}</p> : null}
                    {flow.error ? <p className={style.actionError}>{flow.error}</p> : null}

                    <VpnGate network={network}/>

                    <button
                        type="button"
                        className={style.primary}
                        disabled={flow.isSending}
                        onClick={submit}
                    >
                        {flow.isSending ? 'Создаём заказ…' : 'Оплатить'}
                        {offer && !flow.isSending ? (
                            <span className={style.primaryPrice}>{money(cashback.total)}</span>
                        ) : null}
                    </button>

                    <LegalNote className={style.legal} action="Оплатить"/>
                </>
            )}
        />
    );
}
