import React, {useEffect, useState} from 'react';
import {useSessionStore} from '../../../store/useSessionStore';
import {fetchLoyalty} from '../../api/loyalty';
import {loyaltyMoney} from '../../lib/referral';
import style from './Loyalty.module.scss';

export function useCashback(total) {
    const account = useSessionStore((state) => state.account);
    const [data, setData] = useState(null);
    const [requested, setRequested] = useState(0);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        setData(null);
        setRequested(0);
        if (account?.kind !== 'user') return undefined;
        const controller = new AbortController();
        fetchLoyalty(null, controller.signal).then((result) => {setData(result); setError('');})
            .catch((failure) => {if (!controller.signal.aborted) setError(failure.message);});
        const refresh = () => setRevision((value) => value + 1);
        window.addEventListener('focus', refresh);
        return () => {controller.abort(); window.removeEventListener('focus', refresh);};
    }, [account?.id, account?.kind, revision]);
    const max = data ? Math.max(0, Math.min(Math.floor(Number(data.balanceKopecks) / 100), Math.floor(total * data.settings.spendBp / 10000), Math.floor(total - 1))) : 0;
    const value = Math.min(requested, max);
    return {data, error, max, value, setValue: setRequested, total: total - value, visible: account?.kind === 'user'};
}

export default function CashbackControl({cashback}) {
    if (!cashback.visible) return null;
    return <section className={style.checkout} aria-label="Оплата кешбэком">
        <label>Оплатить кешбэком
            <input aria-label="Сумма кешбэка в рублях" type="number" inputMode="numeric" min="0" max={cashback.max} step="1"
                disabled={!cashback.data} value={cashback.value} onChange={(event) => cashback.setValue(Math.max(0, Math.min(cashback.max, Math.floor(Number(event.target.value) || 0))))}/>
        </label>
        <span>{cashback.data ? `Баланс: ${loyaltyMoney(cashback.data.balanceKopecks)} · доступно к оплате ${cashback.max} ₽` : cashback.error || 'Загружаем кешбэк…'}</span>
        {cashback.max > 0 ? <button type="button" onClick={() => cashback.setValue(cashback.max)}>Использовать максимум</button> : null}
        {cashback.value > 0 ? <strong>К оплате деньгами: {loyaltyMoney(cashback.total * 100)}</strong> : null}
    </section>;
}
