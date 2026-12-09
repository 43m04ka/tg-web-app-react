import React, {useEffect, useRef, useState} from 'react';
import {editorial} from '../../shared/api/editorial';
import {useSessionStore} from '../../store/useSessionStore';
import {mergeComments, shortDate} from './journalModel';
import JournalIcon from './JournalIcon';
import style from './Journal.module.scss';

function Composer({slug, parentId, onSaved, onClosed, onCancel}) {
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const input = useRef(null);
    const account = useSessionStore((state) => state.account);
    const openLogin = useSessionStore((state) => state.openLogin);
    useEffect(() => {if (parentId) input.current?.focus();}, [parentId]);
    if (account?.kind !== 'user') return <div className={style.loginPrompt}><span><strong>Присоединяйтесь к обсуждению</strong><small>Войдите, чтобы оставлять комментарии и оценки.</small></span><button className={style.primary} onClick={() => openLogin('discussion')}>Войти</button></div>;
    const submit = async (event) => {
        event.preventDefault();
        if (busy || !text.trim()) return;
        setBusy(true); setError('');
        try {
            const result = await editorial(`/${encodeURIComponent(slug)}/comments`, {body: {text: text.trim(), parentId: parentId || null}});
            setText(''); onSaved(result);
        } catch (failure) {
            if (failure.code === 'DISCUSSION_CLOSED') onClosed();
            if (failure.status === 401) openLogin('discussion');
            setError(failure.message);
        } finally {setBusy(false);}
    };
    return <form className={style.composer} onSubmit={submit}>
        <label><span>{parentId ? 'Ваш ответ' : 'Ваш комментарий'}</span><textarea ref={input} rows={3} maxLength={4000} value={text} onChange={(event) => setText(event.target.value)} placeholder={parentId ? 'Поделитесь своим мнением…' : 'Что вы думаете? Поделитесь опытом или задайте вопрос.'} disabled={busy}/></label>
        <div className={style.composerBottom}><small>{text.length} / 4000</small>{onCancel ? <button className={style.textButton} type="button" onClick={onCancel}>Отмена</button> : null}<button className={style.primary} disabled={busy || !text.trim()}>{busy ? 'Отправляем…' : parentId ? 'Ответить' : 'Отправить'}</button></div>
        {error ? <p className={style.formError} role="alert">{error}</p> : null}
    </form>;
}

function Comment({item, slug, enabled, onClosed, onAdded}) {
    const [row, setRow] = useState(item);
    const [reply, setReply] = useState(false);
    const [children, setChildren] = useState(null);
    const [busy, setBusy] = useState(false);
    const [voting, setVoting] = useState(false);
    const [error, setError] = useState('');
    const account = useSessionStore((state) => state.account);
    const openLogin = useSessionStore((state) => state.openLogin);
    useEffect(() => {setRow(item);}, [item]);
    const loadReplies = async () => {
        setBusy(true); setError('');
        try {
            const result = await editorial(`/${encodeURIComponent(slug)}/comments`, {query: {parentId: row.id, offset: children?.items.length || 0}});
            setChildren((old) => ({...result, items: mergeComments(old?.items || [], result.items)}));
            if (!result.commentsEnabled) onClosed();
        } catch (failure) {setError(failure.message);} finally {setBusy(false);}
    };
    const vote = async (value) => {
        if (account?.kind !== 'user') {openLogin('discussion'); return;}
        setVoting(true); setError('');
        try {setRow(await editorial(`/${encodeURIComponent(slug)}/comments/${row.id}/vote`, {body: {value: row.myVote === value ? 0 : value}}));}
        catch (failure) {if (failure.code === 'DISCUSSION_CLOSED') onClosed(); if (failure.status === 401) openLogin('discussion'); setError(failure.message);}
        finally {setVoting(false);}
    };
    return <article className={style.comment}>
        <div className={style.commentHeader}><span className={style.avatar} aria-hidden="true">{(row.displayName || 'У').slice(0, 1).toUpperCase()}</span><strong>{row.displayName}</strong><time dateTime={row.createdAt}>{shortDate(row.createdAt)}</time></div>
        <p className={style.commentText}>{row.text}</p>
        <div className={style.commentActions}>
            <button type="button" aria-label="Нравится" aria-pressed={row.myVote === 1} disabled={!enabled || voting} onClick={() => vote(1)}><JournalIcon name="like"/>{row.likes}</button>
            <button type="button" aria-label="Не нравится" aria-pressed={row.myVote === -1} disabled={!enabled || voting} onClick={() => vote(-1)}><JournalIcon name="like" className={style.dislike}/>{row.dislikes}</button>
            {enabled && row.depth < 6 ? <button type="button" onClick={() => setReply(!reply)}>Ответить</button> : null}
        </div>
        {error ? <p className={style.formError} role="alert">{error}</p> : null}
        {enabled && reply ? <Composer slug={slug} parentId={row.id} onClosed={onClosed} onCancel={() => setReply(false)} onSaved={(created) => {
            setReply(false); setRow((old) => ({...old, replyCount: old.replyCount + 1}));
            setChildren((old) => old ? {...old, total: old.total + 1, items: old.items.length >= old.total ? mergeComments(old.items, [created]) : old.items} : {items: [], total: row.replyCount + 1});
            onAdded();
        }}/> : null}
        {children?.items.length ? <div className={style.replies}>{children.items.map((child) => <Comment key={child.id} item={child} slug={slug} enabled={enabled} onClosed={onClosed} onAdded={onAdded}/>)}</div> : null}
        {(!children && row.replyCount > 0) || (children && children.items.length < children.total) ? <button className={style.replyMore} type="button" disabled={busy} onClick={loadReplies}>{busy ? 'Загружаем…' : `Показать ответы · ${children ? children.total - children.items.length : row.replyCount}`}</button> : null}
    </article>;
}

export default function Discussion({slug, enabled: initialEnabled, count = 0}) {
    const [enabled, setEnabled] = useState(initialEnabled);
    const [data, setData] = useState(null);
    const [total, setTotal] = useState(count);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const accountId = useSessionStore((state) => state.account?.id);
    useEffect(() => {
        const controller = new AbortController();
        setBusy(true); setError(''); setData(null);
        editorial(`/${encodeURIComponent(slug)}/comments`, {signal: controller.signal}).then((result) => {
            if (controller.signal.aborted) return;
            setData(result); setEnabled(result.commentsEnabled); setTotal(result.commentCount);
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
        {enabled ? <Composer slug={slug} onClosed={() => setEnabled(false)} onSaved={(created) => {setTotal((old) => old + 1); setData((old) => old ? {...old, total: old.total + 1, items: old.items.length >= old.total ? mergeComments(old.items, [created]) : old.items} : old);}}/> : <div className={style.closed}><JournalIcon name="lock"/><div><strong>Обсуждение закрыто</strong><p>Новые комментарии, ответы и оценки недоступны. Опубликованные сообщения можно читать.</p></div></div>}
        {error ? <div className={style.notice} role="alert">{error}<button onClick={() => setAttempt((value) => value + 1)}>Повторить</button></div> : null}
        <div className={style.comments} aria-busy={busy}>{data?.items.map((item) => <Comment key={`${accountId || 'guest'}-${item.id}`} item={item} slug={slug} enabled={enabled} onClosed={() => setEnabled(false)} onAdded={() => setTotal((old) => old + 1)}/>)}</div>
        {!busy && data?.total === 0 ? <p className={style.firstComment}>{enabled ? 'Пока без комментариев. Начните обсуждение.' : 'Комментариев пока нет.'}</p> : null}
        {busy ? <p className={style.firstComment} role="status">Загружаем обсуждение…</p> : null}
        {data && data.items.length < data.total ? <button className={style.more} disabled={busy} onClick={loadMore}>Ещё комментарии</button> : null}
    </section>;
}
