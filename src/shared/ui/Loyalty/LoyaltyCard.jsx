import React, {useEffect, useId, useState} from 'react';
import {useSessionStore} from '../../../store/useSessionStore';
import {fetchInvited, fetchLoyalty} from '../../api/loyalty';
import {loyaltyMoney, referralLink} from '../../lib/referral';
import style from './LoyaltyCard.module.scss';

function Icon({name, className = ''}) {
    const paths = {
        refresh: <><path d="M21 12a9 9 0 1 1-3.1-6.8L21 8"/><path d="M21 3v5h-5"/></>,
        share: <><path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></>,
        info: <><circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/></>,
        chevron: <path d="m8 10 4 4 4-4"/>,
        check: <path d="m5 12 4 4L19 6"/>,
        people: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5"/></>,
        incoming: <path d="M17 7 7 17M7 8v9h9"/>,
        outgoing: <path d="M7 17 17 7M8 7h9v9"/>,
    };
    return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Reveal({open, id, children}) {
    return <div id={id} className={style.reveal} data-open={open} aria-hidden={!open} inert={open ? undefined : ''}>
        <div className={style.revealClip}><div className={style.revealBody}>{children}</div></div>
    </div>;
}

const operationTitle = (item) => ({manual: 'Корректировка', purchase: Number(item.deltaKopecks) < 0 ? 'Отмена кэшбэка' : 'За покупку',
    referral: Number(item.deltaKopecks) < 0 ? 'Отмена за приглашённого' : 'За приглашённого',
    spend: Number(item.deltaKopecks) > 0 ? 'Возврат кэшбэка' : 'Оплата кэшбэком'})[item.kind] || 'Операция';

const operationDate = (value) => new Date(value).toLocaleString('ru-RU', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
const mergeHistory = (current, incoming) => [...new Map([...current, ...incoming].map((item) => [item.id, item])).values()]
    .sort((left, right) => BigInt(left.id) > BigInt(right.id) ? -1 : BigInt(left.id) < BigInt(right.id) ? 1 : 0);

export default function LoyaltyCard() {
    const account = useSessionStore((state) => state.account);
    const [saved, setSaved] = useState(null);
    const data = saved?.owner === account?.id ? saved : null;
    const enabled = Boolean(data && ['purchaseBp', 'referralBp', 'spendBp'].some((key) => Number(data.settings?.[key]) > 0));
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [invitedOpen, setInvitedOpen] = useState(false);
    const [invitedSaved, setInvitedSaved] = useState(null);
    const invited = invitedSaved?.owner === account?.id ? invitedSaved : null;
    const [invitedLoading, setInvitedLoading] = useState(false);
    const [invitedError, setInvitedError] = useState('');
    const [revision, setRevision] = useState(0);
    const id = useId();
    useEffect(() => {
        if (account?.kind !== 'user') return undefined;
        const controller = new AbortController();
        setRefreshing(true);
        fetchLoyalty(null, controller.signal).then((result) => {
            if (!controller.signal.aborted) {
                setSaved((current) => ({...result, owner: account.id, history: current?.owner === account.id ? mergeHistory(current.history, result.history) : result.history}));
                setError('');
            }
        }).catch(() => {if (!controller.signal.aborted) setError('Не удалось обновить баланс');})
            .finally(() => {if (!controller.signal.aborted) setRefreshing(false);});
        return () => controller.abort();
    }, [account?.id, account?.kind, revision]);
    useEffect(() => {
        if (!invitedOpen || !enabled || account?.kind !== 'user') return undefined;
        const controller = new AbortController();
        setInvitedLoading(true);
        fetchInvited(null, controller.signal).then((result) => {
            if (!controller.signal.aborted) {setInvitedSaved({...result, owner: account.id}); setInvitedError('');}
        }).catch(() => {if (!controller.signal.aborted) setInvitedError('Не удалось загрузить приглашённых');})
            .finally(() => {if (!controller.signal.aborted) setInvitedLoading(false);});
        return () => controller.abort();
    }, [account?.id, account?.kind, invitedOpen, enabled]);
    useEffect(() => {
        if (!copied) return undefined;
        const timer = setTimeout(() => setCopied(false), 2200);
        return () => clearTimeout(timer);
    }, [copied]);
    if (account?.kind !== 'user' || !enabled) return null;
    const copy = async () => {
        try {await navigator.clipboard.writeText(referralLink(data.token)); setCopied(true); setError('');}
        catch {setError('Скопируйте ссылку из подробностей'); setInfoOpen(true);}
    };
    const more = async () => {
        if (!data?.nextCursor || historyLoading) return;
        setHistoryLoading(true);
        const owner = account.id;
        try {
            const result = await fetchLoyalty(data.nextCursor);
            setSaved((current) => current?.owner === owner ? {...result, owner, history: mergeHistory(current.history, result.history)} : current);
        } catch {setError('Не удалось загрузить историю');}
        finally {setHistoryLoading(false);}
    };
    const moreInvited = async () => {
        if (!invited?.nextCursor || invitedLoading) return;
        setInvitedLoading(true);
        const owner = account.id;
        try {
            const result = await fetchInvited(invited.nextCursor);
            setInvitedSaved((current) => current?.owner === owner ? {...result, owner, accounts: [...current.accounts, ...result.accounts]} : current);
        } catch {setInvitedError('Не удалось загрузить приглашённых');}
        finally {setInvitedLoading(false);}
    };
    return <section className={style.card} aria-label="Кэшбэк и приглашения">
        <div className={style.heading}><h2>Кэшбэк</h2>
            <button type="button" className={`${style.iconButton} ${refreshing ? style.refreshing : ''}`} aria-label="Обновить кэшбэк" title="Обновить" disabled={refreshing} onClick={() => setRevision((value) => value + 1)}><Icon name="refresh"/></button>
        </div>
        <div className={style.balance} aria-live="polite">{data ? loyaltyMoney(data.balanceKopecks) : '—'}</div>
        {error ? <p className={style.error} role="alert">{error}</p> : null}
        <div className={style.actions}>
            <button type="button" className={style.inviteButton} aria-label="Пригласить друга" onClick={copy}><Icon name="share"/>
                <span className={style.inviteLabel}><span className={copied ? style.labelHidden : ''} aria-hidden={copied}>Пригласить друга</span><span className={!copied ? style.labelHidden : ''} aria-hidden={!copied}>Скопировано</span></span>
            </button>
            <span className={style.announcement} role="status" aria-live="polite">{copied ? 'Ссылка скопирована' : ''}</span>
            <button type="button" className={style.infoButton} aria-label="Подробнее о кэшбэке" title="Подробнее о кэшбэке" aria-expanded={infoOpen} aria-controls={`${id}-info`} onClick={() => setInfoOpen((value) => !value)}><Icon name="info"/></button>
        </div>
        <Reveal open={infoOpen} id={`${id}-info`}>
            {data ? <div className={style.info}>
                <div className={style.rates}>{[[data.settings.purchaseBp, 'За покупки'], [data.settings.referralBp, 'За приглашённых'], [data.settings.spendBp, 'Можно оплатить']].map(([value, title]) =>
                    <div key={title}><strong>{value / 100}%</strong><span>{title}</span></div>)}</div>
                <p>Кэшбэк начисляется после выполнения заказа. При возврате покупки начисление отменяется.</p>
                {Number(data.balanceKopecks) < 0 ? <p>Отрицательный баланс погасится будущими начислениями.</p> : null}
                <input aria-label="Ваша пригласительная ссылка" readOnly value={referralLink(data.token)} onFocus={(event) => event.target.select()}/>
                <span className={style.hint}>Приглашения действуют для новых аккаунтов.</span>
            </div> : null}
        </Reveal>
        <div className={style.bottom}>
            <button type="button" className={style.sectionButton} aria-expanded={invitedOpen} aria-controls={`${id}-invited`} onClick={() => setInvitedOpen((value) => !value)}>
                <span>Приглашённые</span><span className={style.count}>{data?.invited ?? '—'}</span><Icon name="chevron" className={invitedOpen ? style.chevronOpen : ''}/>
            </button>
            <Reveal open={invitedOpen} id={`${id}-invited`}>
                {invitedError ? <p className={style.error} role="alert">{invitedError}</p> : null}
                {!invited && invitedLoading ? <p className={style.empty}>Загружаем…</p> : null}
                {invited?.accounts.length ? <ul className={style.accounts}>{invited.accounts.map((item, index) => <li key={index}><span className={style.avatar}>{Array.from(item.name)[0]?.toUpperCase()}</span><span>{item.name}</span></li>)}</ul>
                    : invited ? <p className={style.empty}>Здесь появятся приглашённые аккаунты.</p> : null}
                {invited?.nextCursor ? <button type="button" className={style.moreButton} disabled={invitedLoading} onClick={moreInvited}>Показать ещё</button> : null}
            </Reveal>
            <button type="button" className={`${style.sectionButton} ${style.historyButton}`} aria-expanded={historyOpen} aria-controls={`${id}-history`} onClick={() => setHistoryOpen((value) => !value)}>
                <span>История кэшбэка</span><Icon name="chevron" className={historyOpen ? style.chevronOpen : ''}/>
            </button>
            <Reveal open={historyOpen} id={`${id}-history`}>
                <div className={style.history}>{data?.history.length ? data.history.map((item) => <div key={item.id} className={style.operation}>
                    <span className={`${style.operationIcon} ${Number(item.deltaKopecks) > 0 ? style.incoming : ''}`}><Icon name={item.kind === 'referral' ? 'people' : Number(item.deltaKopecks) > 0 ? 'incoming' : 'outgoing'}/></span>
                    <span className={style.operationBody}><span>{operationTitle(item)}</span><time dateTime={item.createdAt}>{operationDate(item.createdAt)}</time></span>
                    <strong className={Number(item.deltaKopecks) > 0 ? style.positive : ''}>{Number(item.deltaKopecks) > 0 ? '+' : '−'}{loyaltyMoney(Math.abs(Number(item.deltaKopecks)))}</strong>
                </div>) : <p className={style.empty}>Операций пока нет</p>}</div>
                {data?.nextCursor ? <button type="button" className={style.moreButton} disabled={historyLoading} onClick={more}>Показать ещё</button> : null}
            </Reveal>
        </div>
    </section>;
}
