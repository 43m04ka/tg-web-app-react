import React, {useEffect, useRef, useState} from 'react';
import {editorial} from '../../shared/api/editorial';
import {useSessionStore} from '../../store/useSessionStore';
import {commentTime, mergeComments} from './journalModel';
import JournalIcon from './JournalIcon';
import JournalMedia from './JournalMedia';
import ReportForm from './ReportForm';
import style from './Journal.module.scss';

function Composer({slug, parentId, parentName, onSaved, onClosed, onCancel, onRestricted}) {
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const input = useRef(null);
    const [files, setFiles] = useState([]);
    const filesRef = useRef([]);
    const fileInput = useRef(null);
    useEffect(() => () => {filesRef.current.forEach((item) => URL.revokeObjectURL(item.url));}, []);
    const selectFiles = (event) => {
        const added = Array.from(event.target.files || []);
        event.target.value = '';
        if (files.length + added.length > 4 || files.reduce((total, item) => total + item.file.size, 0) + added.reduce((total, file) => total + file.size, 0) > 20 * 1024 * 1024) {setError('До 4 файлов общим размером до 20 МБ'); return;}
        if (added.some((file) => !['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(file.type) || file.size > (file.type.startsWith('image/') ? 5 : 15) * 1024 * 1024)) {setError('Фото: JPG, PNG или WebP до 5 МБ; видео: MP4 или WebM до 15 МБ'); return;}
        const next = [...files, ...added.map((file) => ({file, url: URL.createObjectURL(file)}))];
        filesRef.current = next; setFiles(next); setError('');
    };
    const account = useSessionStore((state) => state.account);
    const openLogin = useSessionStore((state) => state.openLogin);
    useEffect(() => {if (parentId) input.current?.focus();}, [parentId]);
    if (account?.kind !== 'user') return <div className={style.loginPrompt}><span><strong>Присоединяйтесь к обсуждению</strong><small>Войдите, чтобы оставлять комментарии и оценки.</small></span><button className={style.primary} onClick={() => openLogin('discussion')}>Войти</button></div>;
    const submit = async (event) => {
        event.preventDefault();
        if (busy || (!text.trim() && !files.length)) return;
        setBusy(true); setError('');
        try {
            let body = {text: text.trim(), parentId: parentId || null};
            if (files.length) {body = new FormData(); body.append('text', text.trim()); if (parentId) body.append('parentId', parentId); files.forEach((item) => body.append('files', item.file));}
            const result = await editorial(`/${encodeURIComponent(slug)}/comments`, {body});
            setText(''); filesRef.current.forEach((item) => URL.revokeObjectURL(item.url)); filesRef.current = []; setFiles([]); onSaved(result);
        } catch (failure) {
            if (failure.code === 'DISCUSSION_CLOSED') onClosed();
            if (failure.code === 'PARTICIPATION_RESTRICTED') onRestricted(failure.message);
            if (failure.status === 401) openLogin('discussion');
            setError(failure.message);
        } finally {setBusy(false);}
    };
    return <form className={style.composer} onSubmit={submit}>
        <span className={style.composerAvatar} aria-hidden="true">{(account?.username || 'Вы').slice(0, 1).toUpperCase()}</span>
        <div className={style.composerContent}>
        {parentId ? <div className={style.replyingTo}><JournalIcon name="reply"/><span>Ответ для {parentName}</span></div> : null}
        <label><span>{parentId ? 'Ваш ответ' : 'Ваш комментарий'}</span><textarea ref={input} rows={2} maxLength={4000} value={text} onChange={(event) => setText(event.target.value)} placeholder={parentId ? 'Напишите ответ…' : 'Присоединяйтесь к обсуждению…'} disabled={busy}/></label>
        {files.length ? <div className={style.pendingFiles}>{files.map((item) => <div key={item.url}>{item.file.type.startsWith('image/') ? <img src={item.url} alt="Предпросмотр фото"/> : <video src={item.url} muted preload="metadata"/>}<span>{item.file.name}</span><button aria-label={`Убрать вложение ${item.file.name}`} type="button" disabled={busy} onClick={() => {URL.revokeObjectURL(item.url); const next = files.filter((entry) => entry !== item); filesRef.current = next; setFiles(next);}}>×</button></div>)}</div> : null}
        <div className={style.composerBottom}><input ref={fileInput} className={style.fileInput} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple aria-label="Прикрепить фото или видео" onChange={selectFiles} disabled={busy}/><button className={style.attachButton} type="button" aria-label="Добавить фото или видео" title="До 4 файлов: фото до 5 МБ, видео до 15 МБ" disabled={busy || files.length >= 4} onClick={() => fileInput.current?.click()}><JournalIcon name="attach"/><span>Фото / видео</span></button><small>{text.length} / 4000</small>{onCancel ? <button className={style.textButton} type="button" onClick={onCancel}>Отмена</button> : null}<button className={style.primary} disabled={busy || (!text.trim() && !files.length)}>{busy ? 'Отправляем…' : parentId ? 'Ответить' : 'Отправить'}</button></div>
        {error ? <p className={style.formError} role="alert">{error}</p> : null}
        </div>
    </form>;
}

function Comment({item, parent, slug, enabled, onClosed, onAdded, onRestricted}) {
    const [row, setRow] = useState(item);
    const [reply, setReply] = useState(false);
    const [children, setChildren] = useState(null);
    const [busy, setBusy] = useState(false);
    const [voting, setVoting] = useState(false);
    const [error, setError] = useState('');
    const [reportOpen, setReportOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const account = useSessionStore((state) => state.account);
    const openLogin = useSessionStore((state) => state.openLogin);
    useEffect(() => {setRow(item);}, [item]);
    const loadReplies = async () => {
        setBusy(true); setError('');
        try {
            const result = await editorial(`/${encodeURIComponent(slug)}/comments`, {query: {parentId: row.id, offset: children?.items.length || 0}});
            setChildren((old) => ({...result, items: mergeComments(old?.items || [], result.items)}));
            setCollapsed(false);
            if (!result.commentsEnabled) onClosed();
        } catch (failure) {setError(failure.message);} finally {setBusy(false);}
    };
    const vote = async (value) => {
        if (account?.kind !== 'user') {openLogin('discussion'); return;}
        setVoting(true); setError('');
        try {setRow(await editorial(`/${encodeURIComponent(slug)}/comments/${row.id}/vote`, {body: {value: row.myVote === value ? 0 : value}}));}
        catch (failure) {if (failure.code === 'DISCUSSION_CLOSED') onClosed(); if (failure.code === 'PARTICIPATION_RESTRICTED') onRestricted(failure.message); if (failure.status === 401) openLogin('discussion'); setError(failure.message);}
        finally {setVoting(false);}
    };
    return <article id={`comment-${row.id}`} className={style.comment} data-hidden={row.hidden ? '' : undefined} data-depth={row.depth}>
        <span className={style.avatar} aria-hidden="true" data-tone={(row.displayName || '').length % 3}>{(row.displayName || 'У').slice(0, 1).toUpperCase()}</span>
        <div className={style.commentBody}>
        <div className={style.commentHeader}><strong>{row.displayName}</strong><time dateTime={row.createdAt} title={new Date(row.createdAt).toLocaleString('ru-RU')}>{commentTime(row.createdAt)}</time></div>
        {parent ? <a className={style.replyContext} href={`#comment-${parent.id}`} aria-label={`Перейти к сообщению ${parent.displayName}`} title={parent.hidden ? 'Сообщение скрыто модератором' : parent.text}><JournalIcon name="reply"/><span><strong>{parent.hidden ? 'Сообщение скрыто' : parent.displayName}</strong><small>{parent.hidden ? 'Сообщение скрыто модератором' : parent.text || 'Вложение'}</small></span></a> : null}
        {row.hidden ? <p className={style.hiddenMessage}>Сообщение скрыто модератором</p> : <><p className={style.commentText}>{row.text}</p><JournalMedia items={row.attachments}/></>}
        <div className={style.commentActions}>
            {!row.hidden ? <div className={style.voteControls} role="group" aria-label="Оценка комментария"><button type="button" aria-label="Нравится" aria-pressed={row.myVote === 1} disabled={!enabled || voting} onClick={() => vote(1)}><JournalIcon name="like"/>{row.likes}</button>
            <button type="button" aria-label="Не нравится" aria-pressed={row.myVote === -1} disabled={!enabled || voting} onClick={() => vote(-1)}><JournalIcon name="like" className={style.dislike}/>{row.dislikes}</button></div> : null}
            {enabled && !row.hidden && row.depth < 6 ? <button type="button" onClick={() => setReply(!reply)}><JournalIcon name="reply"/>Ответить</button> : null}
            {!row.hidden ? <button className={style.reportButton} type="button" aria-label={row.reported ? 'Жалоба отправлена' : 'Пожаловаться'} title={row.reported ? 'Жалоба отправлена' : 'Пожаловаться'} disabled={row.reported} onClick={() => {if (account?.kind !== 'user') {openLogin('discussion'); return;} setReportOpen(!reportOpen);}}><JournalIcon name="flag"/>{row.reported ? <span>Отправлена</span> : null}</button> : null}
        </div>
        {reportOpen ? <ReportForm slug={slug} id={row.id} onClose={() => setReportOpen(false)} onSent={() => {setReportOpen(false); setRow((old) => ({...old, reported: true}));}}/> : null}
        {error ? <p className={style.formError} role="alert">{error}</p> : null}
        {enabled && !row.hidden && reply ? <Composer slug={slug} parentId={row.id} parentName={row.displayName} onClosed={onClosed} onRestricted={onRestricted} onCancel={() => setReply(false)} onSaved={(created) => {
            setReply(false); setRow((old) => ({...old, replyCount: old.replyCount + 1}));
            setCollapsed(false);
            if (!children && row.replyCount) loadReplies();
            else setChildren((old) => old ? {...old, total: old.total + 1, items: old.items.length >= old.total ? mergeComments(old.items, [created]) : old.items} : {items: [created], total: 1});
            onAdded();
        }}/> : null}
        {collapsed && children?.items.length ? <button className={style.replyMore} type="button" onClick={() => setCollapsed(false)}>Показать ответы · {row.replyCount}</button> : (!children && row.replyCount > 0) || (children && children.items.length < children.total) ? <button className={style.replyMore} type="button" disabled={busy} onClick={loadReplies}>{busy ? 'Загружаем…' : `Показать ответы · ${children ? children.total - children.items.length : row.replyCount}`}</button> : null}
        </div>
        {children?.items.length ? <div className={style.replies} hidden={collapsed}>{children.items.map((child) => <Comment key={child.id} item={child} parent={row} slug={slug} enabled={enabled} onClosed={onClosed} onAdded={onAdded} onRestricted={onRestricted}/>)}{!parent ? <button className={style.collapseReplies} type="button" onClick={() => setCollapsed(true)}><JournalIcon name="up"/>Свернуть ответы</button> : null}</div> : null}
    </article>;
}

export default function Discussion({slug, enabled: initialEnabled, count = 0}) {
    const [enabled, setEnabled] = useState(initialEnabled);
    const [data, setData] = useState(null);
    const [total, setTotal] = useState(count);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [restriction, setRestriction] = useState('');
    const accountId = useSessionStore((state) => state.account?.id);
    useEffect(() => {
        const controller = new AbortController();
        setBusy(true); setError(''); setData(null);
        editorial(`/${encodeURIComponent(slug)}/comments`, {signal: controller.signal}).then((result) => {
            if (controller.signal.aborted) return;
            setData(result); setEnabled(result.commentsEnabled); setTotal(result.commentCount); setRestriction(result.restrictedUntil ? `Возможность писать ограничена до ${new Date(result.restrictedUntil).toLocaleString('ru-RU')}` : '');
        }).catch((failure) => {if (!controller.signal.aborted) setError(failure.message);})
            .finally(() => {if (!controller.signal.aborted) setBusy(false);});
        return () => controller.abort();
    }, [slug, accountId, attempt]);
    const loadMore = async () => {
        setBusy(true); setError('');
        try {
            const result = await editorial(`/${encodeURIComponent(slug)}/comments`, {query: {offset: data.items.length}});
            setData((old) => ({...result, items: mergeComments(old.items, result.items)})); setEnabled(result.commentsEnabled); setTotal(result.commentCount);
        } catch (failure) {setError(failure.message);} finally {setBusy(false);}
    };
    return <section id="discussion" className={style.discussion} aria-label="Обсуждение">
        <header className={style.discussionHead}><h2>Обсуждение <span>{total}</span></h2><span><JournalIcon name={enabled ? 'message' : 'lock'}/>{enabled ? 'Открыто' : 'Закрыто'}</span></header>
        {enabled ? restriction ? <div className={style.closed} role="status"><JournalIcon name="lock"/><div><strong>{restriction}</strong><p>Вы можете читать обсуждения.</p></div></div> : <Composer slug={slug} onClosed={() => setEnabled(false)} onRestricted={setRestriction} onSaved={(created) => {setTotal((old) => old + 1); setData((old) => old ? {...old, total: old.total + 1, items: old.items.length >= old.total ? mergeComments(old.items, [created]) : old.items} : old);}}/> : <div className={style.closed}><JournalIcon name="lock"/><div><strong>Обсуждение закрыто</strong><p>Новые комментарии, ответы и оценки недоступны. Опубликованные сообщения можно читать.</p></div></div>}
        {error ? <div className={style.notice} role="alert">{error}<button onClick={() => setAttempt((value) => value + 1)}>Повторить</button></div> : null}
        <div className={style.comments} aria-busy={busy}>{data?.items.map((item) => <Comment key={`${accountId || 'guest'}-${item.id}`} item={item} slug={slug} enabled={enabled && !restriction} onClosed={() => setEnabled(false)} onRestricted={setRestriction} onAdded={() => setTotal((old) => old + 1)}/>)}</div>
        {!busy && data?.total === 0 ? <p className={style.firstComment}>{enabled ? 'Пока без комментариев. Начните обсуждение.' : 'Комментариев пока нет.'}</p> : null}
        {busy ? <p className={style.firstComment} role="status">Загружаем обсуждение…</p> : null}
        {data && data.items.length < data.total ? <button className={style.more} disabled={busy} onClick={loadMore}>Ещё комментарии</button> : null}
    </section>;
}
