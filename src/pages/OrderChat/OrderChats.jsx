import {ADMIN_PATH} from '../../shared/config/admin';
import React, {useEffect, useRef, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import LoginScreen from '../Admin2/shell/LoginScreen';
import {signOut, useSession} from '../Admin2/platform/session';
import {useTheme} from '../Admin2/shell/theme/useTheme';
import Toaster from '../Admin2/ui/Toaster';
import '../Admin2/shell/theme/tokens.scss';
import adminStyle from '../Admin2/Admin2.module.scss';
import {chatRequest} from '../../shared/api/orderChat';
import ChatIndicator from '../../shared/ui/ChatIndicator/ChatIndicator';
import {OrderConversation} from './OrderChat';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {BubbleIcon, ChevronIcon} from './ChatIcons';
import {useChatViewport} from './useChatViewport';
import style from './OrderChats.module.scss';

export default function OrderChats() {
    const session = useSession();
    const {theme} = useTheme();
    const viewport = useChatViewport();
    const {contentSafeAreaInset, safeAreaInset} = useAppInsets();
    return <div className={adminStyle.root} data-a2-root data-a2-theme={theme}
        style={{...viewport, '--chat-safe-top': `${contentSafeAreaInset.top}px`, '--chat-safe-bottom': `${safeAreaInset.bottom}px`}}>
        {session && !session.reconfirm ? <Inbox/> : <LoginScreen key={session?.reconfirm ? 'reconfirm' : 'login'}
            reconfirm={Boolean(session?.reconfirm)} title="Чаты заказов"/>}
        <Toaster/>
    </div>;
}

export function Inbox({embedded = false}) {
    const [params, setParams] = useSearchParams();
    const selected = /^\d+$/.test(params.get('order') || '') ? params.get('order') : null;
    const [state, setState] = useState('active');
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [refresh, setRefresh] = useState(0);
    const [number, setNumber] = useState('');
    const changeTimer = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        let alive = true;
        let busy = false;
        const load = async () => {
            if (busy || document.hidden) return;
            busy = true;
            try {
                const result = await chatRequest('', {admin: true, signal: controller.signal, query: {state, page}});
                if (alive) {setData(result); setError('');}
            } catch (failure) {if (alive) setError(failure.message);}
            finally {busy = false;}
        };
        load();
        const timer = setInterval(load, 5000);
        document.addEventListener('visibilitychange', load);
        return () => {alive = false; controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', load);};
    }, [state, page, refresh]);
    useEffect(() => () => clearTimeout(changeTimer.current), []);
    const changed = () => {
        clearTimeout(changeTimer.current);
        changeTimer.current = setTimeout(() => setRefresh((value) => value + 1), 200);
    };
    const select = (id) => setParams(id ? {order: String(id)} : {});
    return <div className={`${style.screen} ${embedded ? style.embedded : ''} ${selected ? style.selected : ''}`}>
        {!embedded ? <header className={style.header}><span className={style.logo}><BubbleIcon/></span><strong>Чаты заказов</strong><a href={`${ADMIN_PATH}/orders`}>Админка</a>
            <button type="button" onClick={signOut}>Выйти</button></header> : null}
        <aside className={style.sidebar}>
            <div className={style.toolbar}><div className={style.filters}>{[{key: 'active', label: 'Активные'}, {key: 'all', label: 'Все'}].map((item) =>
                <button key={item.key} type="button" aria-pressed={state === item.key}
                    onClick={() => {setState(item.key); setPage(1); setData(null);}}>{item.label}</button>)}</div>
            <form className={style.search} onSubmit={(event) => {event.preventDefault(); if (/^\d+$/.test(number)) select(number);}}>
                <input aria-label="Номер заказа" placeholder="Номер заказа" inputMode="numeric" value={number}
                    onChange={(event) => setNumber(event.target.value.replace(/\D/g, ''))}/><button type="submit" aria-label="Открыть заказ"><ChevronIcon/></button>
            </form></div>
            <nav className={style.ordersList} aria-label="Список чатов">
            {error ? <p className={style.error} role="alert">{error}<button type="button" onClick={() => setRefresh((value) => value + 1)}>Повторить</button></p> : null}
            {!data && !error ? <p className={style.empty}>Загружаем чаты…</p> : null}
            {data?.orders.map((order) => {
                const customer = order.customer?.label || order.email || `Пользователь №${order.userId}`;
                const region = {ps: 'Турция', ps_india: 'Индия', xbox: 'Xbox', steam: 'Steam', services: 'Сервисы'}[order.pageType] || order.pageTitle;
                const stamp = new Date(order.updatedAt || order.createdAt);
                const time = stamp.toDateString() === new Date().toDateString()
                    ? stamp.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'})
                    : stamp.toLocaleDateString('ru-RU', {day: 'numeric', month: 'short'});
                return <button key={order.id} type="button" className={`${style.order} ${String(order.id) === selected ? style.current : ''}`}
                    aria-current={String(order.id) === selected ? 'page' : undefined} onClick={() => select(order.id)}>
                    <span className={style.avatar} style={{'--avatar-hue': 205 + Number(order.userId || order.id) % 5 * 14}}>{customer.replace(/^@/, '').slice(0, 1).toUpperCase()}</span>
                    <span className={style.rowMain}><span className={style.rowTop}><strong>{customer}</strong><time>{time}</time></span>
                        <span className={style.rowBottom}><span>№{order.id}{region ? ` · ${region}` : ''}</span>{order.chatActive ? <ChatIndicator/> : <small>Закрыт</small>}</span>
                    </span>
                </button>;
            })}
            {data && !data.orders.length ? <p className={style.empty}>{state === 'active' ? 'Активных чатов пока нет' : 'Чатов пока нет'}</p> : null}
            </nav>
            {data ? <div className={style.paging}><button type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>‹</button>
                <span>{page} · всего {data.count}</span><button type="button" disabled={!data.hasMore} onClick={() => setPage((value) => value + 1)}>›</button></div> : null}
        </aside>
        <main className={style.content}>{selected ? <OrderConversation key={selected} orderId={selected} admin onChange={changed} onBack={() => select(null)} backLabel="Все чаты"/>
            : <div className={style.placeholder}><BubbleIcon/><h1>Переписка по заказам</h1><p>Выберите чат или откройте заказ по номеру.</p></div>}</main>
    </div>;
}
