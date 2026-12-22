import React, {useEffect, useState} from 'react';
import {useSessionStore} from '../../../store/useSessionStore';
import {fetchLoyalty} from '../../api/loyalty';
import {loyaltyMoney} from '../../lib/referral';
import style from './Loyalty.module.scss';

export function useCashback(total, {promo, onSelect} = {}) {
    const account = useSessionStore((state) => state.account);
    const [data, setData] = useState(null);
    const [enabled, setEnabled] = useState(false);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    useEffect(() => {if (promo) setEnabled(false);}, [promo]);
    useEffect(() => {
        setData(null);
        setEnabled(false);
        if (account?.kind !== 'user') return undefined;
        const controller = new AbortController();
        fetchLoyalty(null, controller.signal).then((result) => {setData(result); setError('');})
            .catch((failure) => {if (!controller.signal.aborted) setError(failure.message);});
        const refresh = () => setRevision((value) => value + 1);
        window.addEventListener('focus', refresh);
        return () => {controller.abort(); window.removeEventListener('focus', refresh);};
    }, [account?.id, account?.kind, revision]);
    const max = data ? Math.max(0, Math.min(Math.floor(Number(data.balanceKopecks) / 100), Math.floor(total * data.settings.spendBp / 10000), Math.floor(total - 1))) : 0;
    const value = enabled && !promo ? max : 0;
    const select = (checked) => {
        if (checked && onSelect) onSelect();
        setEnabled(checked);
    };
    return {data, error, max, value, setEnabled: select, total: total - value,
        visible: account?.kind === 'user' && Number(data?.balanceKopecks) > 0};
}

export default function CashbackControl({cashback}) {
    if (!cashback.visible) return null;
    return <section className={`${style.checkout} ${cashback.value > 0 ? style.applied : ''}`} aria-label="Оплата кешбэком">
        <div className={style.balanceRow}>
            <span>Баланс кешбэка</span>
            <strong>{loyaltyMoney(cashback.data.balanceKopecks)}</strong>
        </div>
        <label className={style.spend}>
            <span>Списать <strong>{loyaltyMoney(cashback.max * 100)}</strong></span>
            <input type="checkbox" checked={cashback.value > 0} disabled={cashback.max === 0}
                aria-label="Списать кешбэк" onChange={(event) => cashback.setEnabled(event.target.checked)}/>
            <span className={style.check} aria-hidden="true"><svg viewBox="0 0 20 20" fill="none"><path d="m5 10 3.2 3.2L15 6.5"/></svg></span>
        </label>
    </section>;
}
