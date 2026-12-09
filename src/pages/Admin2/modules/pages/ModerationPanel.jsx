import React, {useEffect, useState} from 'react';
import {Badge, Button, Field, Select, Note} from '../../ui';
import {http, httpGet, httpPost} from '../../platform/http';
import {askConfirm} from '../../platform/notify';
import {articleRoute} from '../../../Journal/journalModel';
import style from './ModerationPanel.module.scss';

const reasons = {spam: 'Спам или реклама', abuse: 'Оскорбления или травля', other: 'Другое'};

function Media({item}) {
    const [url, setUrl] = useState('');
    const [error, setError] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        let objectUrl;
        http(`/editorial/media/${item.id}`, {as: 'blob', signal: controller.signal}).then(({blob}) => {
            if (controller.signal.aborted) return;
            objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
        }).catch(() => {if (!controller.signal.aborted) setError(true);});
        return () => {controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl);};
    }, [item.id]);
    return error ? <small>Вложение недоступно</small> : url ? item.kind === 'video' ? <video src={url} controls preload="metadata" playsInline aria-label="Видео из жалобы"/> : <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Фото из жалобы"/></a> : <small>Загружаем вложение…</small>;
}

function Report({item, onDone}) {
    const [hours, setHours] = useState('0');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const act = async (action) => {
        const title = {keep: 'Оставить сообщение?', hide: 'Убрать это сообщение из обсуждения?', hideUser: `Убрать все сообщения автора (${item.authorCount})?`, ban: 'Ограничить участие автора?', unban: 'Снять ограничение с автора?'}[action];
        if (action === 'ban' && !Number(hours)) {setError('Выберите срок ограничения'); return;}
        const text = action === 'hideUser' ? 'Сообщения автора перестанут отображаться. Ответы других участников сохранятся.' : action === 'hide' ? 'Текст и вложения сообщения перестанут отображаться. Ответы сохранятся.' : action === 'keep' ? 'Жалоба будет рассмотрена, сообщение останется в обсуждении.' : action === 'unban' ? 'Автор снова сможет писать и оценивать сообщения.' : 'Автор временно не сможет писать и оценивать сообщения.';
        if (!await askConfirm({title, text, consequence: Number(hours) && action !== 'unban' ? `Запрет писать: ${hours} ч.` : '', confirmText: 'Подтвердить', tone: action === 'keep' || action === 'unban' ? 'neutral' : 'danger'})) return;
        setBusy(true); setError('');
        try {await httpPost(`/editorial/reports/${item.id}`, {action, banHours: action === 'keep' || action === 'unban' ? 0 : Number(hours)}); onDone();}
        catch (failure) {setError(failure.message);} finally {setBusy(false);}
    };
    return <article className={style.report}>
        <header><span><Badge tone={item.status === 'open' ? 'warning' : 'positive'}>{item.status === 'open' ? 'Новая жалоба' : 'Рассмотрена'}</Badge><strong>{reasons[item.reason] || item.reason}</strong></span><time>{new Date(item.createdAt).toLocaleString('ru-RU')}</time></header>
        <a className={style.publication} href={`${articleRoute(item.page)}#discussion`} target="_blank" rel="noreferrer">{item.page.title} ↗</a>
        <div className={style.message}><strong>{item.comment.displayName}</strong>{item.comment.hiddenAt ? <Badge>скрыто</Badge> : null}<p>{item.comment.text}</p>{item.comment.attachments?.length ? <div className={style.media}>{item.comment.attachments.map((media) => <Media key={media.id} item={media}/>)}</div> : null}</div>
        {item.details ? <p className={style.details}>Пояснение: {item.details}</p> : null}
        {item.restrictedUntil ? <Note tone="warning">Автору запрещено писать до {new Date(item.restrictedUntil).toLocaleString('ru-RU')}</Note> : null}
        {item.status === 'open' ? <div className={style.actions}><Field label="Запрет писать"><Select value={hours} onChange={(event) => setHours(event.target.value)} options={[{value: '0', title: 'Без ограничения'}, {value: '1', title: 'На 1 час'}, {value: '24', title: 'На сутки'}, {value: '168', title: 'На 7 дней'}, {value: '720', title: 'На 30 дней'}]}/></Field><Button size="s" disabled={busy} onClick={() => act('keep')}>Оставить сообщение</Button><Button size="s" disabled={busy} onClick={() => act('hide')}>Убрать сообщение</Button><Button size="s" variant="danger" disabled={busy} onClick={() => act('hideUser')}>Убрать все сообщения автора</Button><Button size="s" disabled={busy || !Number(hours)} onClick={() => act('ban')}>Ограничить автора</Button></div> : null}
        {item.restrictedUntil ? <Button size="s" disabled={busy} onClick={() => act('unban')}>Снять ограничение</Button> : null}
        {error ? <Note tone="danger">{error}</Note> : null}
    </article>;
}

export default function ModerationPanel() {
    const [status, setStatus] = useState('open');
    const [offset, setOffset] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        setBusy(true); setError('');
        httpGet('/editorial/reports', {query: {status, offset}, signal: controller.signal}).then((result) => {if (!controller.signal.aborted) setData((old) => ({...result, items: offset ? [...(old?.items || []), ...result.items] : result.items}));})
            .catch((failure) => {if (!controller.signal.aborted) setError(failure.message);}).finally(() => {if (!controller.signal.aborted) setBusy(false);});
        return () => controller.abort();
    }, [status, offset, attempt]);
    const refresh = () => {setOffset(0); setAttempt((value) => value + 1);};
    return <section className={style.screen}><div className={style.toolbar}><h2>Жалобы на сообщения {data ? <small>· {data.openCount} новых</small> : null}</h2><Select value={status} aria-label="Статус жалоб" onChange={(event) => {setStatus(event.target.value); setOffset(0); setData(null);}} options={[{value: 'open', title: 'Новые'}, {value: 'resolved', title: 'Рассмотренные'}, {value: 'all', title: 'Все жалобы'}]}/><Button size="s" onClick={refresh} disabled={busy}>Обновить</Button></div>
        {error ? <Note tone="danger">{error}</Note> : null}{busy && !data ? <Note>Загружаем жалобы…</Note> : null}
        {data?.items.map((item) => <Report key={item.id} item={item} onDone={refresh}/>)}
        {!busy && data?.total === 0 ? <div className={style.empty}>Жалоб пока нет</div> : null}
        {data && data.items.length < data.total ? <Button onClick={() => setOffset(data.items.length)} loading={busy}>Показать ещё</Button> : null}
    </section>;
}
