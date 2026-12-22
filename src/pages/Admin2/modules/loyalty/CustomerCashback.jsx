import React, {useEffect, useRef, useState} from 'react';
import {http} from '../../platform/http';
import {Button, Field, Input, InspectorSection, Select} from '../../ui';
import {loyaltyKind, loyaltyMoney} from '../../../../shared/lib/referral';

const requestId = () => window.crypto.randomUUID().replace(/-/g, '');

export default function CustomerCashback({id}) {
    const [data, setData] = useState(null);
    const [amount, setAmount] = useState('');
    const [note, setNote] = useState('');
    const [direction, setDirection] = useState('credit');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [revision, setRevision] = useState(0);
    const pending = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        http(`/loyalty/customers/${id}`, {signal: controller.signal}).then(setData)
            .catch((error) => {if (!controller.signal.aborted) setMessage(error.message);});
        return () => controller.abort();
    }, [id, revision]);
    const submit = async (event) => {
        event.preventDefault();
        if (busy) return;
        const text = amount.replace(',', '.');
        if (!pending.current && (!/^\d+(?:\.\d{1,2})?$/.test(text) || Number(text) <= 0 || !note.trim())) {
            setMessage('Укажите положительную сумму и причину'); return;
        }
        if (!pending.current) pending.current = {requestId: requestId(), deltaKopecks: Math.round(Number(text) * 100) * (direction === 'debit' ? -1 : 1), note: note.trim()};
        setBusy(true);
        try {
            await http(`/loyalty/customers/${id}/adjust`, {method: 'POST', body: pending.current});
            pending.current = null; setAmount(''); setNote(''); setMessage('Операция выполнена'); setRevision((value) => value + 1);
        } catch (error) {
            if (error.status && error.status < 500) pending.current = null;
            setMessage(error.message + (pending.current ? '. Повторите тот же запрос: повтор не спишет средства дважды' : ''));
        } finally {setBusy(false);}
    };
    const more = async () => {
        if (busy || !data?.nextCursor) return;
        setBusy(true);
        try {const result = await http(`/loyalty/customers/${id}`, {query: {before: data.nextCursor}});
            setData((current) => ({...result, history: [...current.history, ...result.history]}));}
        catch (error) {setMessage(error.message);}
        finally {setBusy(false);}
    };
    return <InspectorSection title="Кешбэк" note={data ? `Баланс: ${loyaltyMoney(data.balanceKopecks)} · приглашено ${data.invited}` : 'Загружаем баланс…'}>
        <form onSubmit={submit} style={{display: 'grid', gap: 10}}>
            <Field label="Действие"><Select value={direction} disabled={busy || Boolean(pending.current)} onChange={(event) => setDirection(event.target.value)}
                options={[{value: 'credit', title: 'Начислить'}, {value: 'debit', title: 'Списать'}]}/></Field>
            <Field label="Сумма, ₽"><Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={busy || Boolean(pending.current)}/></Field>
            <Field label="Причина"><Input value={note} onChange={(event) => setNote(event.target.value)} disabled={busy || Boolean(pending.current)}/></Field>
            <Button type="submit" disabled={busy || !data}>{pending.current ? 'Повторить запрос' : 'Выполнить'}</Button>
            {message ? <p role="status">{message}</p> : null}
        </form>
        <div style={{display: 'grid', gap: 10}}>{data?.history.map((item) => <div key={item.id}>
            <strong>{Number(item.deltaKopecks) > 0 ? '+' : ''}{loyaltyMoney(item.deltaKopecks)}</strong> · {loyaltyKind(item.kind, item.deltaKopecks)}
            <div>{new Date(item.createdAt).toLocaleString('ru-RU')}{item.orderId ? ` · заказ №${item.orderId}` : ''}{item.note ? ` · ${item.note}` : ''}</div>
        </div>)}</div>
        {data?.nextCursor ? <Button disabled={busy} onClick={more}>Показать ещё</Button> : null}
    </InspectorSection>;
}
