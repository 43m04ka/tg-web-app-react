import React, {useEffect, useState} from 'react';
import {http} from '../../platform/http';
import {Button, Field, Input, Panel, Workspace} from '../../ui';
import {usePageHeader} from '../../shell/pageHeader';

export default function LoyaltyScreen() {
    usePageHeader('Кешбэк и рефералы');
    const [data, setData] = useState(null);
    const [fields, setFields] = useState({});
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        http('/loyalty/settings', {signal: controller.signal}).then((result) => {
            setData(result); setFields({purchaseBp: String(result.purchaseBp / 100), referralBp: String(result.referralBp / 100), spendBp: String(result.spendBp / 100)});
        }).catch((error) => {if (!controller.signal.aborted) setMessage(error.message);});
        return () => controller.abort();
    }, [revision]);
    const save = async (event) => {
        event.preventDefault();
        if (busy || !data) return;
        const body = {version: data.version};
        for (const key of ['purchaseBp', 'referralBp', 'spendBp']) {
            const text = fields[key].replace(',', '.');
            if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(text) || Number(text) > 100) {setMessage('Укажите проценты от 0 до 100, до двух знаков после запятой'); return;}
            body[key] = Math.round(Number(text) * 100);
        }
        setBusy(true);
        try {setData(await http('/loyalty/settings', {method: 'PUT', body})); setMessage('Настройки сохранены');}
        catch (error) {setMessage(error.message);}
        finally {setBusy(false);}
    };
    return <Workspace><Panel title="Кешбэк и реферальная программа" scroll>
        <form onSubmit={save} style={{display: 'grid', gap: 16, maxWidth: 560}}>
            {[['purchaseBp', 'Кешбэк за собственные покупки, %'], ['referralBp', 'Кешбэк за покупки приглашённых, %'], ['spendBp', 'Максимальная доля оплаты кешбэком, %']].map(([key, title]) =>
                <Field key={key} label={title}><Input inputMode="decimal" value={fields[key] || ''} disabled={!data || busy}
                    onChange={(event) => setFields((current) => ({...current, [key]: event.target.value}))}/></Field>)}
            <p>Начисление — после выполнения заказа, с суммы, оплаченной деньгами. Списывать можно целые рубли; начисления хранятся с точностью до копейки.</p>
            <p>Новые проценты действуют только для новых заказов. При возврате начисления отменяются. Если полученный кешбэк уже потрачен, отрицательный баланс погашается будущими начислениями.</p>
            <p>Пригласительная ссылка закрепляется за новым пользователем до регистрации. Корректировки баланса доступны в карточке покупателя.</p>
            {message ? <p role="status">{message}</p> : null}
            <div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}><Button type="submit" disabled={!data || busy}>Сохранить</Button>
                <Button type="button" onClick={() => setRevision((value) => value + 1)}>Обновить</Button></div>
        </form>
    </Panel></Workspace>;
}
