import React, {useState} from 'react';
import {editorial} from '../../shared/api/editorial';
import style from './Journal.module.scss';

export default function ReportForm({slug, id, onSent, onClose}) {
    const [reason, setReason] = useState('spam');
    const [details, setDetails] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const submit = async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true); setError('');
        try {await editorial(`/${encodeURIComponent(slug)}/comments/${id}/report`, {body: {reason, details}}); onSent();}
        catch (failure) {setError(failure.message);} finally {setBusy(false);}
    };
    return <form className={style.reportForm} role="dialog" aria-label="Пожаловаться на сообщение" onSubmit={submit}>
        <strong>Что не так с сообщением?</strong>
        <label>Причина<select value={reason} onChange={(event) => setReason(event.target.value)}><option value="spam">Спам или реклама</option><option value="abuse">Оскорбления или травля</option><option value="other">Другое</option></select></label>
        <label>Комментарий к жалобе<textarea rows={2} maxLength={500} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Необязательно"/></label>
        <div><button className={style.textButton} type="button" onClick={onClose}>Отмена</button><button className={style.primary} disabled={busy}>{busy ? 'Отправляем…' : 'Отправить жалобу'}</button></div>
        {error ? <p className={style.formError} role="alert">{error}</p> : null}
    </form>;
}
