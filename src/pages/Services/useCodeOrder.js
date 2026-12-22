import {useCheckoutRequest} from '../../shared/hooks/useCheckoutRequest';
import {useNavigate} from 'react-router-dom';
import {notifyChatChange} from '../../shared/api/orderChat';
import {useCallback, useEffect, useRef, useState} from 'react';
import {createCodeOrder} from '../../shared/api/codes';
import {cancelOrderPayment, fetchOrderStatus} from '../../shared/api/order';
import {fetchOrderHistory} from '../../shared/api/account';
import {openPaymentLink, paysInVkChat} from '../../shared/lib/paymentLink';
import {vkCommunityChatUrl} from '../../shared/lib/vk';

const POLL_MS = 5000;
const POLL_TIMEOUT_MS = 15 * 60 * 1000;
const CODES_WAIT_MS = 3 * 60 * 1000;

export const SCREEN = {
    NONE: null,
    WAITING: 'waiting',
    DONE: 'done',
    FAIL: 'fail',
    STALLED: 'stalled'
};

const isPendingToday = (order) => {
    if (order.contactChannel === 'chat') return false;
    if (order.type !== 'code_order' || order.status !== 'awaiting_payment') return false;
    if (!order.createdAt) return false;

    return new Date(order.createdAt).toDateString() === new Date().toDateString();
};

const isUserFacing = (message) => /[а-яё]/i.test(String(message || ''));

export function useCodeOrder(userId) {
    const navigate = useNavigate();
    const checkoutRequest = useCheckoutRequest();
    const [screen, setScreen] = useState(SCREEN.NONE);
    const [order, setOrder] = useState(null);
    const [isSending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [isPaymentOpen, setPaymentOpen] = useState(false);
    const [linkSent, setLinkSent] = useState(null);

    const timerRef = useRef(0);
    const startedAtRef = useRef(0);
    const paidAtRef = useRef(0);

    const stopPolling = useCallback(() => {
        if (!timerRef.current) return;
        clearInterval(timerRef.current);
        timerRef.current = 0;
    }, []);

    useEffect(() => stopPolling, [stopPolling]);

    const close = useCallback(() => {
        stopPolling();
        checkoutRequest.clear();
        setScreen(SCREEN.NONE);
        setOrder(null);
        setError('');
        setPaymentOpen(false);
        setLinkSent(null);
    }, [stopPolling]);

    const watch = useCallback((watched, {openLink = true} = {}) => {
        stopPolling();

        const inChat = paysInVkChat();
        setPaymentOpen(openLink && !inChat ? openPaymentLink(watched.paymentUrl) : false);
        setLinkSent(inChat ? watched.paymentLinkSent !== false : null);

        setOrder(watched);
        setScreen(SCREEN.WAITING);
        startedAtRef.current = Date.now();
        paidAtRef.current = 0;

        timerRef.current = window.setInterval(async () => {
            const next = await fetchOrderStatus(watched.orderId).catch(() => null);

            if (next) {
                setOrder((current) => ({...current, ...next, orderId: watched.orderId}));

                if (next.status === 'paid' || next.status === 'completed') {
                    if (!paidAtRef.current) paidAtRef.current = Date.now();
                    setScreen(SCREEN.DONE);
                    const hasCodes = Array.isArray(next.codes) && next.codes.length > 0;
                    if (watched.manual || hasCodes || Date.now() - paidAtRef.current > CODES_WAIT_MS) stopPolling();
                    return;
                }

                if (next.status === 'payment_failed') {
                    stopPolling();
                    setScreen(SCREEN.FAIL);
                    return;
                }

                if (next.status === 'canceled') {
                    close();
                    return;
                }
            }

            if (Date.now() - startedAtRef.current > POLL_TIMEOUT_MS) {
                stopPolling();
                setScreen(SCREEN.STALLED);
            }
        }, POLL_MS);
    }, [close, stopPolling]);

    useEffect(() => {
        if (!userId) return undefined;

        let isAlive = true;

        fetchOrderHistory(userId)
            .then((orders) => {
                if (!isAlive || !Array.isArray(orders)) return;

                const pending = orders.find(isPendingToday);
                if (!pending) return;

                watch({
                    orderId: pending.id,
                    status: pending.status,
                    total: pending.total,
                    title: pending.positions?.[0]?.name || 'Код пополнения',
                    quantity: pending.calc?.quantity || 1,
                    manual: pending.calc?.fulfillment === 'manual',
                    paymentUrl: pending.paymentUrl || null
                }, {openLink: false});
            })
            .catch(() => undefined);

        return () => {
            isAlive = false;
        };
    }, [userId, watch]);

    const submit = useCallback(async (payload, snapshot) => {
        if (isSending) return null;
        const request = checkoutRequest.begin({...payload, userId});
        if (!request) return null;

        setSending(true);
        setError('');

        try {
            const result = await createCodeOrder(request);

            if (!result.ok) {
                const message = typeof result.error === 'string' ? result.error : '';
                setError(isUserFacing(message) ? message : 'Не удалось создать заказ. Попробуйте ещё раз.');
                return null;
            }

            if (payload.contactChannel === 'chat') {
                notifyChatChange();
                navigate(`/orders/${result.orderId}`);
                return result;
            }

            watch({
                orderId: result.orderId,
                status: result.status,
                total: result.total,
                quantity: result.quantity,
                title: snapshot?.title || 'Код пополнения',
                manual: Boolean(snapshot?.manual),
                paymentUrl: result.paymentUrl || null,
                paymentLinkSent: result.paymentLinkSent
            });

            return result;
        } catch (requestError) {
            setError(requestError.message || 'Не удалось создать заказ. Попробуйте ещё раз.');
            return null;
        } finally {
            checkoutRequest.finish();
            setSending(false);
        }
    }, [isSending, userId, watch, navigate]);

    const cancel = useCallback(async () => {
        const orderId = order?.orderId;
        if (!orderId) return null;

        const result = await cancelOrderPayment(orderId, userId);

        if (result.ok) {
            close();
            return null;
        }

        if (result.httpStatus === 409 && (result.status === 'paid' || result.status === 'completed')) {
            stopPolling();
            setScreen(SCREEN.DONE);
            return null;
        }

        return result.error || 'Не удалось отменить оплату';
    }, [close, order, stopPolling, userId]);

    const openAgain = useCallback(() => {
        if (paysInVkChat()) {
            window.open(vkCommunityChatUrl(), '_blank');
            return;
        }

        if (openPaymentLink(order?.paymentUrl)) setPaymentOpen(true);
    }, [order]);

    const reject = useCallback((message) => setError(message), []);

    const paymentChannel = paysInVkChat() ? (linkSent === false ? 'vk_failed' : 'vk') : 'browser';

    return {screen, order, isSending, error, isPaymentOpen, paymentChannel, submit, cancel, close, openAgain, reject};
}
