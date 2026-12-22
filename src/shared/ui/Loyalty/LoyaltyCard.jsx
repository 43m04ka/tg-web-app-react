import React, {useEffect, useState} from 'react';
import {useSessionStore} from '../../../store/useSessionStore';
import {fetchLoyalty} from '../../api/loyalty';
import {loyaltyKind, loyaltyMoney, referralLink} from '../../lib/referral';
import style from './Loyalty.module.scss';

export default function LoyaltyCard() {
    const account = useSessionStore((state) => state.account);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const [loading, setLoading] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        if (account?.kind !== 'user') {setData(null); return undefined;}
        const controller = new AbortController();
        setData(null);
        fetchLoyalty(null, controller.signal).then((result) => {setData(result); setError('');})
            .catch((failure) => {if (!controller.signal.aborted) setError(failure.message);});
        return () => controller.abort();
    }, [account?.id, account?.kind, revision]);
    if (account?.kind !== 'user') return null;
    const copy = async () => {
        try {await navigator.clipboard.writeText(referralLink(data.token)); setCopied(true); setError('');}
        catch {setError('Скопируйте ссылку из поля ниже');}
    };
    const more = async () => {
        if (!data?.nextCursor || loading) return;
        setLoading(true);
        try {
            const result = await fetchLoyalty(data.nextCursor);
            setData((current) => ({...result, history: [...current.history, ...result.history]}));
        } catch (failure) {setError(failure.message);}
        finally {setLoading(false);}
    };
    return <section className={style.card} aria-label="Кешбэк и приглашения">
        <div className={style.heading}><h2>Кешбэк и приглашения</h2><button type="button" onClick={() => setRevision((value) => value + 1)}>Обновить</button></div>
        {error ? <p role="alert">{error}</p> : null}
        {!data ? <p>Загружаем баланс…</p> : <>
            <strong className={style.balance}>{loyaltyMoney(data.balanceKopecks)}</strong>
            <p>За ваши покупки — {data.settings.purchaseBp / 100}%, за покупки приглашённых — {data.settings.referralBp / 100}%.
                Кешбэком можно оплатить до {data.settings.spendBp / 100}% заказа.</p>
            <p>Начисляем после выполнения заказа на сумму, оплаченную деньгами. При отмене или возврате начисление отменяется.</p>
            <div className={style.invite}><input aria-label="Ваша пригласительная ссылка" readOnly value={referralLink(data.token)} onFocus={(event) => event.target.select()}/>
                <button type="button" onClick={copy}>{copied ? 'Скопировано' : 'Копировать ссылку'}</button></div>
            <p>Приглашено: {data.invited}. Ссылка действует для новых пользователей.</p>
            <details><summary>История кешбэка</summary><div className={style.history}>
                {data.history.length ? data.history.map((item) => <div key={item.id} className={style.operation}>
                    <span>{loyaltyKind(item.kind, item.deltaKopecks)}<small>{new Date(item.createdAt).toLocaleString('ru-RU')}{item.note ? ` · ${item.note}` : ''}</small></span>
                    <strong>{Number(item.deltaKopecks) > 0 ? '+' : ''}{loyaltyMoney(item.deltaKopecks)}</strong>
                </div>) : <p>Операций пока нет</p>}
                {data.nextCursor ? <button type="button" disabled={loading} onClick={more}>Показать ещё</button> : null}
            </div></details>
        </>}
    </section>;
}
