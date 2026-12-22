import {useOrderContact} from '../../shared/hooks/useOrderContact';
import RequiredPhoneContact from '../Basket/RequiredPhoneContact';
import CashbackControl, {useCashback} from '../../shared/ui/Loyalty/CashbackControl';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useSessionStore, selectUserId} from '../../store/useSessionStore';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {useBackButton} from '../../shared/hooks/useBackButton';
import {useScrollMemory} from '../../shared/hooks/useScrollMemory';
import {hapticImpact, hapticSelection} from '../../shared/lib/haptic';
import {recallView, rememberView} from '../../shared/lib/viewMemory';
import BackPill from '../../shared/ui/BackPill/BackPill';
import PaymentPicker from '../../shared/ui/PaymentPicker/PaymentPicker';
import {usePaymentMethods} from '../../shared/hooks/usePaymentMethods';
import {isEmailValid, money} from '../Basket/cartModel';
import {SteamCrediting, SteamDone, SteamFail, SteamStalled, SteamWaiting} from './SteamScreens';
import {
    MIN_AMOUNT,
    PRESETS,
    STEAM_FAQ,
    amountError,
    cleanAmount,
    cleanLogin,
    feeOf,
    feePercent,
    isAmountValid,
    isLoginValid
} from './steamModel';
import {SCREEN, useSteamOrder} from './useSteamOrder';
import {useSteamQuote} from './useSteamQuote';
import LegalNote from '../../shared/ui/LegalNote/LegalNote';
import VpnGate, {usePaymentNetwork} from '../../shared/ui/VpnGate/VpnGate';
import style from './Steam.module.scss';
import {useVkMessages} from '../../shared/hooks/useVkMessages';
import {VK_CHAT_NEEDS_MESSAGES, paysInVkChat} from '../../shared/lib/paymentLink';
import {useAccountEmail} from '../../shared/hooks/useAccountEmail';

const FORM_KEY = 'steam:form';



export default function Steam() {
    const askMessages = useVkMessages();

    const navigate = useNavigate();
    const {contentSafeAreaInset, safeAreaInset} = useAppInsets();

    const userId = useSessionStore(selectUserId);
    const user = useSessionStore((state) => state.user);
    const platform = useSessionStore((state) => state.platform);
    const botType = useSessionStore((state) => state.botType);

    const saved = useMemo(() => recallView(FORM_KEY) || {}, []);

    const [login, setLogin] = useState(saved.login || '');
    const [email, setEmail] = useState(saved.email || '');
    useAccountEmail(setEmail);
    const orderContact = useOrderContact(user, platform, email);
    const [amountText, setAmountText] = useState(saved.amountText || '');
    const [isTouched, setTouched] = useState(false);

    const flow = useSteamOrder(userId);


    const scrollRef = useScrollMemory('steam');

    const amount = Number(amountText);

    const {quote, isLoading, error: quoteError} = useSteamQuote(amount);
    const cashback = useCashback(quote?.total ?? 0);

    const payment = usePaymentMethods({platform, scenario: 'steam', total: quote?.total ?? 0});

    useEffect(() => {
        rememberView(FORM_KEY, {login, email, amountText});
    }, [login, email, amountText]);

    const back = useCallback(() => {
        hapticImpact('light');
        navigate('/');
    }, [navigate]);

    const hasNativeBack = useBackButton(back, {enabled: flow.screen === SCREEN.NONE});

    const isLoginReady = isLoginValid(login);
    const isEmailReady = isEmailValid(email);
    const isAmountReady = isAmountValid(amount);
    const isReady = Boolean(userId) && orderContact.valid && isLoginReady && isEmailReady && isAmountReady
        && Boolean(quote) && !isLoading && !quoteError;

    const blockReason = useMemo(() => {
        if (!isTouched || isReady) return null;
        if (!userId) return 'Не удалось определить ваш профиль — перезапустите приложение';
        if (!isLoginReady) return 'Укажите логин Steam';
        if (!orderContact.valid) return 'Выберите способ связи и укажите контакт';
        if (!isEmailReady) return 'Укажите почту для чека';
        if (!isAmountReady) return amountError(amountText);
        if (quoteError) return quoteError;

        return null;
    }, [isTouched, isReady, userId, orderContact.valid, isLoginReady, isEmailReady, isAmountReady, quoteError, amountText]);

    const pickPreset = useCallback((value) => {
        hapticSelection();
        setAmountText(String(value));
    }, []);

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
            steamLogin: login.trim(),
            email: email.trim(),
            paymentMethod: payment.method,
            amount
        });
    }, [askMessages, orderContact.contact, cashback.value, isReady, flow, platform, user, email, login, amount, payment.method]);

    if (flow.screen === SCREEN.WAITING) {
        return <SteamWaiting order={flow.order} onOpenAgain={flow.openAgain}
            isPaymentOpen={flow.isPaymentOpen} paymentChannel={flow.paymentChannel} onCancel={flow.cancel}/>;
    }

    if (flow.screen === SCREEN.CREDITING) {
        return <SteamCrediting order={flow.order} botType={botType}/>;
    }

    if (flow.screen === SCREEN.DONE) {
        return <SteamDone order={flow.order} botType={botType} onClose={flow.close}/>;
    }

    if (flow.screen === SCREEN.FAIL) {
        return <SteamFail order={flow.order} onRetry={flow.close} onClose={back}/>;
    }

    if (flow.screen === SCREEN.STALLED) {
        return <SteamStalled order={flow.order} botType={botType} onClose={flow.close}/>;
    }

    const fee = feeOf(quote);
    const percent = feePercent(quote);

    return (
        <div ref={scrollRef} className={style.screen}>
            <div
                className={style.header}
                style={{paddingTop: `calc(${contentSafeAreaInset.top}px + 14 * var(--u))`}}
            >
                {hasNativeBack ? null : <BackPill className={style.back} onClick={back}/>}
                <h1 className={style.title}>Пополнение <span className={style.brand}>Steam</span></h1>
            </div>

            <div
                className={style.content}
                style={{paddingBottom: `calc(${safeAreaInset.bottom}px + 20 * var(--u))`}}
            >
                <section className={style.block}>
                    <h2 className={style.blockTitle}>Логин Steam</h2>

                    <input
                        className={`${style.input} ${(isTouched && !isLoginReady) || flow.loginError ? style.inputBad : ''}`}
                        value={login}
                        placeholder="gameword_player"
                        autoComplete="off"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck="false"
                        onChange={(event) => {
                            setLogin(cleanLogin(event.target.value));
                            flow.clearLoginError();
                        }}
                    />

                    <span className={style.blockNote}>
                        {flow.loginError
                            ? flow.loginError
                            : isTouched && !isLoginReady
                                ? 'Логин от 3 символов: латиница, цифры, дефис и подчёркивание'
                                : 'Именно логин для входа — не ник в профиле и не почта'}
                    </span>
                </section>

                <section className={style.block}>
                    <h2 className={style.blockTitle}>E-mail для чека</h2>

                    <input
                        className={`${style.input} ${isTouched && !isEmailReady ? style.inputBad : ''}`}
                        type="email"
                        value={email}
                        placeholder="player@mail.ru"
                        autoComplete="email"
                        autoCapitalize="none"
                        onChange={(event) => setEmail(event.target.value)}
                    />

                    {isTouched && !isEmailReady ? (
                        <span className={`${style.blockNote} ${style.blockNoteBad}`}>Проверьте адрес почты</span>
                    ) : null}
                </section>

                <RequiredPhoneContact contact={orderContact} isTouched={isTouched}/>

                <section className={`${style.block} ${style.amountBlock}`}>
                    <h2 className={style.blockTitle}>Сумма пополнения</h2>

                    <div className={`${style.amountField} ${isTouched && !isAmountReady ? style.amountFieldBad : ''}`}>
                        <input
                            className={style.amountInput}
                            value={amountText}
                            inputMode="numeric"
                            placeholder={`от ${MIN_AMOUNT} ₽`}
                            onChange={(event) => setAmountText(cleanAmount(event.target.value))}
                        />
                        <span className={style.amountCurrency} aria-hidden="true">₽</span>
                    </div>

                    <div className={style.presets}>
                        {PRESETS.map((value) => (
                            <button
                                key={value}
                                type="button"
                                className={`${style.preset} ${amount === value ? style.presetActive : ''}`}
                                aria-pressed={amount === value}
                                onClick={() => pickPreset(value)}
                            >
                                {money(value)}
                            </button>
                        ))}
                    </div>

                    <span className={style.blockNote}>Введите свою сумму или выберите быстрый вариант</span>
                </section>

                {payment.hasChoice ? (
                    <section className={style.block}>
                        <h2 className={style.blockTitle}>Способ оплаты</h2>
                        <PaymentPicker
                            methods={payment.methods}
                            method={payment.method}
                            total={quote?.total ?? 0}
                            money={money}
                            onSelect={(key) => {
                                hapticSelection();
                                payment.setMethod(key);
                            }}
                        />
                    </section>
                ) : null}

                <CashbackControl cashback={cashback}/>
                    <div className={style.summary}>
                    <div className={style.summaryRow}>
                        <span>Зачислим на баланс</span>
                        <span className={style.summaryValue}>
                            {isAmountReady ? money(amount) : '—'}
                        </span>
                    </div>

                    <div className={style.summaryRow}>
                        <span>{percent > 0 ? `Комиссия сервиса ${percent}%` : 'Комиссия сервиса'}</span>
                        <span className={style.summaryValue}>{quote ? money(fee) : '—'}</span>
                    </div>

                    <div className={style.summaryLine} aria-hidden="true"/>

                    <div className={style.summaryRow}>
                        <span className={style.summaryTotalLabel}>К оплате</span>
                        <span key={quote?.total} className={style.summaryTotal}>
                            {quote ? money(cashback.total) : isLoading ? '…' : '—'}
                        </span>
                    </div>

                    {quoteError ? <span className={style.summaryError}>{quoteError}</span> : null}
                </div>

                {isEmailReady ? (
                    <div className={style.receipt}>
                        <span className={style.receiptIcon} aria-hidden="true">✉</span>

                        <span className={style.receiptBody}>
                            <span className={style.receiptTitle}>Чек придёт на почту</span>
                            <span className={style.receiptValue}>{email.trim()}</span>
                        </span>
                    </div>
                ) : null}

                <section className={style.block}>
                    <h2 className={style.blockTitle}>Часто спрашивают</h2>
                    <Faq items={STEAM_FAQ}/>
                </section>

            </div>

            <div className={style.actionBar}>
                {blockReason ? <p className={style.actionError}>{blockReason}</p> : null}
                {flow.error ? <p className={style.actionError}>{flow.error}</p> : null}

                <VpnGate network={network}/>

                <button
                    type="button"
                    className={style.primary}
                    disabled={flow.isSending || isLoading}
                    onClick={submit}
                >
                    {flow.isSending
                        ? 'Создаём заказ…'
                        : quote ? `Пополнить на ${money(quote.topupAmount)}` : 'Пополнить баланс'}
                </button>

                <LegalNote className={style.legal} action="Пополнить баланс"/>
            </div>
        </div>
    );
}

function Faq({items}) {
    const [openIndex, setOpenIndex] = useState(null);

    return (
        <div className={style.faq}>
            {items.map((item, index) => {
                const isOpen = openIndex === index;

                return (
                    <div key={item.question} className={style.faqItem}>
                        <button
                            type="button"
                            className={style.faqHead}
                            aria-expanded={isOpen}
                            onClick={() => {
                                hapticImpact('light');
                                setOpenIndex(isOpen ? null : index);
                            }}
                        >
                            <span className={style.faqQuestion}>{item.question}</span>
                            <span className={`${style.faqSign} ${isOpen ? style.faqSignOpen : ''}`} aria-hidden="true">+</span>
                        </button>

                        <div className={`${style.reveal} ${isOpen ? style.revealOpen : ''}`}>
                            <div className={style.revealInner}>
                                <p className={style.faqAnswer}>{item.answer}</p>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
