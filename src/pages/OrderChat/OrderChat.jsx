import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {chatRequest, notifyChatChange} from '../../shared/api/orderChat';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {useSessionStore} from '../../store/useSessionStore';
import OrderCodes from '../../shared/ui/OrderCodes/OrderCodes';
import ChatIndicator from '../../shared/ui/ChatIndicator/ChatIndicator';
import {formatMoney, statusOf} from '../Account/orderStatus';
import style from './OrderChat.module.scss';

export const mergeMessages = (previous, incoming) => [...new Map([...previous, ...incoming]
    .map((message) => [message.id, message])).values()].sort((a, b) => a.id - b.id);

const messageKey = () => window.crypto?.randomUUID?.() || `chat_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const timeOf = (value) => new Date(value).toLocaleString('ru-RU', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});

export function OrderConversation({orderId, admin = false, onChange}) {
    const [data, setData] = useState(null);
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const [historyBusy, setHistoryBusy] = useState(false);
    const [closing, setClosing] = useState(false);
    const [hasOlder, setHasOlder] = useState(false);
    const [retry, setRetry] = useState(0);
    const scrollRef = useRef(null);
    const bottomRef = useRef(true);
    const lastId = useRef(0);
    const alive = useRef(true);
    const controller = useRef(null);
    const sendKey = useRef(null);
    const sendingRef = useRef(false);
    const changeRef = useRef(onChange);
    changeRef.current = onChange;

    const accept = (result, initial = false) => {
        setData(result);
        setMessages((previous) => mergeMessages(previous, result.messages || []));
        for (const message of result.messages || []) lastId.current = Math.max(lastId.current, message.id);
        if (initial) setHasOlder(result.hasOlder);
    };

    useEffect(() => {
        alive.current = true;
        const aborter = new AbortController();
        controller.current = aborter;
        let timer;
        let stopped = false;
        let busy = false;
        let loaded = false;
        const poll = async () => {
            if (busy || stopped || document.hidden) return;
            busy = true;
            clearTimeout(timer);
            try {
                let result;
                do {
                    result = await chatRequest(`/${orderId}`, {admin, signal: aborter.signal,
                        query: loaded ? {afterId: lastId.current} : undefined});
                    if (stopped) return;
                    accept(result, !loaded);
                    loaded = true;
                } while (result.hasMore);
                setError('');
            } catch (failure) {
                if (!stopped) setError(failure.message);
            } finally {
                busy = false;
                if (!stopped) timer = setTimeout(poll, 4000);
            }
        };
        poll();
        document.addEventListener('visibilitychange', poll);
        return () => {
            stopped = true;
            alive.current = false;
            aborter.abort();
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', poll);
        };
    }, [orderId, admin, retry]);

    useLayoutEffect(() => {
        if (bottomRef.current && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages]);

    const loadOlder = async () => {
        if (historyBusy || !messages.length) return;
        setHistoryBusy(true);
        const element = scrollRef.current;
        const height = element?.scrollHeight || 0;
        const top = element?.scrollTop || 0;
        try {
            const result = await chatRequest(`/${orderId}`, {admin, signal: controller.current.signal, query: {beforeId: messages[0].id}});
            if (!alive.current) return;
            bottomRef.current = false;
            setMessages((previous) => mergeMessages(previous, result.messages));
            setHasOlder(result.hasOlder);
            requestAnimationFrame(() => {if (element) element.scrollTop = top + element.scrollHeight - height;});
        } catch (failure) {if (alive.current) setError(failure.message);}
        finally {if (alive.current) setHistoryBusy(false);}
    };

    const send = async (event) => {
        event.preventDefault();
        const text = draft.trim();
        if (!text || text.length > 4000 || sendingRef.current) return;
        sendingRef.current = true;
        setSending(true);
        setError('');
        if (sendKey.current?.text !== text) sendKey.current = {text, key: messageKey()};
        try {
            const result = await chatRequest(`/${orderId}/messages`, {admin, method: 'POST', signal: controller.current.signal,
                body: {text, clientKey: sendKey.current.key}});
            if (!alive.current) return;
            bottomRef.current = true;
            setMessages((previous) => mergeMessages(previous, [result.message]));
            setData((previous) => ({...previous, closed: false,
                order: {...previous.order, chatEnabled: true, chatClosed: false, chatActive: true}}));
            setDraft((current) => current.trim() === text ? '' : current);
            sendKey.current = null;
            notifyChatChange();
            changeRef.current?.();
        } catch (failure) {if (alive.current) setError(failure.message);}
        finally {sendingRef.current = false; if (alive.current) setSending(false);}
    };

    const close = async () => {
        if (closing) return;
        setClosing(true);
        try {
            const result = await chatRequest(`/${orderId}/close`, {admin, method: 'POST', signal: controller.current.signal});
            if (!alive.current) return;
            setData((previous) => ({...previous, ...result}));
            notifyChatChange();
            changeRef.current?.();
        } catch (failure) {if (alive.current) setError(failure.message);}
        finally {if (alive.current) setClosing(false);}
    };

    if (!data) return <div className={style.loading} role="status">{error || 'Загружаем заказ…'}
        {error ? <button type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button> : null}</div>;

    const order = data.order;
    const status = statusOf(order);
    const mine = admin ? 'manager' : 'customer';
    return <div className={style.conversation}>
        <section className={style.summary}>
            <div className={style.orderHeading}><span>Заказ №{order.id}</span><span className={style.status}>{status.label}</span></div>
            <h1>{order.pageTitle || 'Ваш заказ'}</h1>
            <div className={style.positions}>{data.positions?.map((position) => <div key={position.id}>
                <span>{position.name}{position.quantity > 1 ? ` × ${position.quantity}` : ''}</span><span>{formatMoney(position.sum)}</span>
            </div>)}</div>
            <div className={style.total}><span>Итого</span><strong>{formatMoney(order.total)}</strong></div>
            {order.status === 'awaiting_payment' && order.paymentUrl ? <a className={style.pay} href={order.paymentUrl}
                target="_blank" rel="noreferrer">Оплатить заказ</a> : null}
            <OrderCodes codes={data.codes}/>
            {admin ? <details className={style.contactDetails}><summary>Данные заказа и покупателя</summary>
                <p>ID аккаунта: {order.userId}</p><p>{order.contact}</p><p>{order.email}</p><p>{order.accountData}</p>
            </details> : null}
        </section>
        <section className={style.chat} aria-label="Чат заказа">
            <header className={style.chatHead}><div><strong>Чат заказа</strong><span>{data.closed
                ? 'Общение закрыто' : <>{order.chatActive ? <ChatIndicator/> : null}{admin ? 'Покупатель' : 'Менеджер Геймворд'}</>}</span></div>
                {admin && !data.closed ? <button type="button" disabled={closing} onClick={close}>{closing ? 'Закрываем…' : 'Закрыть общение'}</button> : null}
            </header>
            <div className={style.messages} ref={scrollRef} role="log" aria-label="Сообщения"
                onScroll={(event) => {const node = event.currentTarget; bottomRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 70;}}>
                {hasOlder ? <button type="button" className={style.older} disabled={historyBusy} onClick={loadOlder}>{historyBusy ? 'Загружаем…' : 'Более ранние сообщения'}</button> : null}
                {!messages.length ? <div className={style.empty}><span className={style.emptyIcon}>✉</span><strong>Обсудим ваш заказ здесь</strong>
                    <p>{admin ? 'Напишите покупателю — сообщение появится у него в заказе.' : 'Напишите менеджеру. Вся переписка сохранится в заказе.'}</p></div> : null}
                {messages.map((message) => <article key={message.id} className={`${style.message} ${message.sender === mine ? style.mine : ''}`}>
                    <span className={style.author}>{message.sender === mine ? 'Вы' : message.sender === 'manager' ? 'Менеджер' : 'Покупатель'}</span>
                    <p>{message.text}</p><time dateTime={message.createdAt}>{timeOf(message.createdAt)}</time>
                </article>)}
            </div>
            {data.closed ? <p className={style.closedNote}>Новое сообщение снова откроет общение. Статус заказа сохранится.</p> : null}
            {error ? <p className={style.error} role="alert">{error}</p> : null}
            <form className={style.composer} onSubmit={send}>
                <textarea aria-label="Сообщение" placeholder="Напишите сообщение…" value={draft} maxLength={4000} rows={2}
                    onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
                        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {event.preventDefault(); send(event);}
                    }}/>
                <button type="submit" disabled={sending || !draft.trim()} aria-label="Отправить сообщение">{sending ? '…' : '↑'}</button>
            </form>
        </section>
    </div>;
}

export default function OrderChat() {
    const {orderId} = useParams();
    const navigate = useNavigate();
    const {contentSafeAreaInset, safeAreaInset} = useAppInsets();
    const isGuest = useSessionStore((state) => state.account?.kind !== 'user');
    const openLogin = useSessionStore((state) => state.openLogin);
    return <main className={style.page} style={{paddingTop: `calc(${contentSafeAreaInset.top}px + 24px)`, paddingBottom: `calc(${safeAreaInset.bottom}px + 100px)`}}>
        <button type="button" className={style.back} onClick={() => navigate('/history')}>‹ Мои заказы</button>
        {isGuest ? <div className={style.loading}>Войдите, чтобы открыть заказ.<button type="button" onClick={() => openLogin('order')}>Войти</button></div>
            : <OrderConversation key={orderId} orderId={orderId}/>}
    </main>;
}
