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
import {formatMoney} from '../Account/orderStatus';
import style from './OrderChats.module.scss';

export default function OrderChats() {
    const session = useSession();
    const {theme} = useTheme();
    return <div className={adminStyle.root} data-a2-root data-a2-theme={theme}>
        {session && !session.reconfirm ? <Inbox/> : <LoginScreen key={session?.reconfirm ? 'reconfirm' : 'login'}
            reconfirm={Boolean(session?.reconfirm)} title="Чаты заказов"/>}
        <Toaster/>
    </div>;
}

function Inbox() {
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
    return <div className={`${style.screen} ${selected ? style.selected : ''}`}>
        <header className={style.header}><strong>Чаты заказов</strong><a href="/admin/orders">Админка</a>
            <button type="button" onClick={signOut}>Выйти</button></header>
        <aside className={style.sidebar}>
            <div className={style.filters}>{[{key: 'active', label: 'Активные'}, {key: 'all', label: 'Все'}].map((item) =>
                <button key={item.key} type="button" aria-pressed={state === item.key}
                    onClick={() => {setState(item.key); setPage(1); setData(null);}}>{item.label}</button>)}</div>
            <form className={style.search} onSubmit={(event) => {event.preventDefault(); if (/^\d+$/.test(number)) select(number);}}>
                <input aria-label="Номер заказа" placeholder="Номер заказа" inputMode="numeric" value={number}
                    onChange={(event) => setNumber(event.target.value.replace(/\D/g, ''))}/><button type="submit">Открыть</button>
            </form>
            {error ? <p className={style.error} role="alert">{error}<button type="button" onClick={() => setRefresh((value) => value + 1)}>Повторить</button></p> : null}
            {!data && !error ? <p className={style.empty}>Загружаем чаты…</p> : null}
            {data?.orders.map((order) => <button key={order.id} type="button" className={`${style.order} ${String(order.id) === selected ? style.current : ''}`}
                onClick={() => select(order.id)}><span><strong>№{order.id}</strong>{order.chatActive ? <ChatIndicator/> : <small>Закрыт</small>}</span>
                <strong>{order.pageTitle}</strong><span className={style.preview}>{order.contact || `Аккаунт ${order.userId}`}</span>
                <span className={style.preview}>{formatMoney(order.total)}</span></button>)}
            {data && !data.orders.length ? <p className={style.empty}>{state === 'active' ? 'Активных чатов пока нет' : 'Чатов пока нет'}</p> : null}
            {data ? <div className={style.paging}><button type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>‹</button>
                <span>{page} · всего {data.count}</span><button type="button" disabled={!data.hasMore} onClick={() => setPage((value) => value + 1)}>›</button></div> : null}
        </aside>
        <main className={style.content}>{selected ? <><button type="button" className={style.back} onClick={() => select(null)}>‹ Все чаты</button>
            <OrderConversation key={selected} orderId={selected} admin onChange={changed}/></>
            : <div className={style.placeholder}><span>✉</span><h1>Переписка по заказам</h1><p>Выберите чат или откройте заказ по номеру.</p></div>}</main>
    </div>;
}
