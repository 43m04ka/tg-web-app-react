import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {chatRequest, notifyChatChange} from '../../shared/api/orderChat';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {useSessionStore} from '../../store/useSessionStore';
import OrderCodes from '../../shared/ui/OrderCodes/OrderCodes';
import ChatIndicator from '../../shared/ui/ChatIndicator/ChatIndicator';
import {formatMoney, statusOf} from '../Account/orderStatus';
import {BackIcon, BubbleIcon, CheckIcon, ChevronIcon, SendIcon, FileIcon, CloseIcon, ExpandInputIcon, CollapseInputIcon, ReplyIcon} from './ChatIcons';
import {useChatViewport} from './useChatViewport';
import ChatAttachment, {fileSize} from './ChatAttachment';
import AttachmentPicker from './AttachmentPicker';
import style from './OrderChat.module.scss';
import ManagerPresence from './ManagerPresence';
import {useScrollEdges} from './useScrollEdges';
import {regionIcon} from '../../shared/lib/region';
import {useChatRead} from './useChatRead';

export const mergeMessages = (previous, incoming) => [...new Map([...previous, ...incoming]
    .map((message) => [message.id, message])).values()].sort((a, b) => a.id - b.id);

const messageKey = () => window.crypto?.randomUUID?.() || `chat_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const timeOf = (value) => new Date(value).toLocaleString('ru-RU', {hour: '2-digit', minute: '2-digit'});
const excerpt = (message) => Array.from(message.text || message.attachments?.map((file) => file.name).join(', ') || 'Вложение').slice(0, 180).join('');

function ReplyDraft({target, mine, admin, onJump, onCancel}) {
    const [lastTarget, setLastTarget] = useState(target);
    useLayoutEffect(() => {if (target) setLastTarget(target);}, [target]);
    const reply = target || lastTarget;
    return <div className={style.replySlot} data-open={Boolean(target)} aria-hidden={!target}>
        <div className={style.replyClip}>
            {reply ? <div className={style.replyDraft} role="region" aria-label="Ответ на сообщение">
                <button type="button" className={style.replyPreview} tabIndex={target ? 0 : -1} onClick={() => onJump(reply.id)}><ReplyIcon/><span><strong>Ответ {reply.sender === mine ? 'на ваше сообщение' : admin ? 'покупателю' : 'менеджеру'}</strong><small>{reply.text}</small></span></button>
                <button type="button" className={style.cancelReply} tabIndex={target ? 0 : -1} aria-label="Отменить ответ" onClick={onCancel}><CloseIcon/></button>
            </div> : null}
        </div>
    </div>;
}

export function OrderConversation({orderId, admin = false, onChange, onBack, backLabel = 'Мои заказы'}) {
    const [data, setData] = useState(null);
    const [summaryOpen, setSummaryOpen] = useState(false);
    const textareaRef = useRef(null);
    const measureRef = useRef(null);
    const resizeButtonRef = useRef(null);
    const [stacked, setStacked] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [canExpand, setCanExpand] = useState(false);
    const [replyTarget, setReplyTarget] = useState(null);
    const composeExtrasRef = useRef(null);
    const [highlighted, setHighlighted] = useState(null);
    const highlightTimer = useRef(null);
    const shrinkTimer = useRef(null);
    const jumpBusy = useRef(false);
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [pendingFiles, setPendingFiles] = useState([]);
    const [composeError, setComposeError] = useState('');
    const pendingRef = useRef([]);
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const [historyBusy, setHistoryBusy] = useState(false);
    const [closing, setClosing] = useState(false);
    const [hasOlder, setHasOlder] = useState(false);
    const [retry, setRetry] = useState(0);
    const scrollRef = useRef(null);
    const bottomRef = useRef(true);
    const lastId = useRef(0);
    const alive = useRef(true);
    const controller = useRef(null);
    const sendKey = useRef(null);
    const sendingRef = useRef(false);
    const changeRef = useRef(onChange);
    changeRef.current = onChange;
    const ready = Boolean(data);
    useChatRead({admin, orderId, messages, scrollRef, ready});
    const draftsRef = useRef(null);
    const textEdges = useScrollEdges(textareaRef, 'y', draft, ready);
    const draftEdges = useScrollEdges(draftsRef, 'x', pendingFiles.length, pendingFiles.length > 0);
    const updateTextEdges = textEdges.update;
    const messageEdges = useScrollEdges(scrollRef, 'y', messages, ready);

    useEffect(() => () => {clearTimeout(highlightTimer.current); clearTimeout(shrinkTimer.current);}, []);

    useEffect(() => () => {
        for (const item of pendingRef.current) if (item.preview) URL.revokeObjectURL(item.preview);
    }, []);

    useEffect(() => {
        const node = scrollRef.current;
        if (!node || typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(() => {if (bottomRef.current) node.scrollTop = node.scrollHeight;});
        observer.observe(node);
        return () => observer.disconnect();
    }, [ready, orderId]);

    const pickFiles = (event) => {
        const selected = Array.from(event.target.files || []);
        event.target.value = '';
        if (!selected.length || sendingRef.current) return;
        if (pendingRef.current.length + selected.length > 6) {setComposeError('В одном сообщении — до 6 файлов'); return;}
        if (selected.some((item) => !item.size || item.size > 25 * 1024 * 1024)) {setComposeError('Выберите непустые файлы до 25 МБ каждый'); return;}
        if ([...pendingRef.current.map((item) => item.file), ...selected].reduce((sum, item) => sum + item.size, 0) > 50 * 1024 * 1024) {setComposeError('Общий размер вложений — до 50 МБ'); return;}
        const next = [...pendingRef.current, ...selected.map((item) => ({key: messageKey(), file: item,
            preview: /^(image|video)\//.test(item.type) ? URL.createObjectURL(item) : ''}))];
        pendingRef.current = next; setPendingFiles(next); setComposeError('');
    };

    const discardFile = (key) => {
        if (sendingRef.current) return;
        const item = pendingRef.current.find((entry) => entry.key === key);
        if (item?.preview) URL.revokeObjectURL(item.preview);
        pendingRef.current = pendingRef.current.filter((entry) => entry.key !== key);
        setPendingFiles(pendingRef.current); setComposeError('');
    };

    const mediaLoaded = () => {
        if (bottomRef.current && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    };

    const accept = (result, initial = false) => {
        setData(result);
        setMessages((previous) => mergeMessages(previous, result.messages || []));
        for (const message of result.messages || []) lastId.current = Math.max(lastId.current, message.id);
        if (initial) setHasOlder(result.hasOlder);
    };

    useEffect(() => {
        alive.current = true;
        const aborter = new AbortController();
        controller.current = aborter;
        let timer;
        let stopped = false;
        let busy = false;
        let loaded = false;
        const poll = async () => {
            if (busy || stopped || document.hidden) return;
            busy = true;
            clearTimeout(timer);
            try {
                let result;
                do {
                    result = await chatRequest(`/${orderId}`, {admin, signal: aborter.signal,
                        query: loaded ? {afterId: lastId.current} : undefined});
                    if (stopped) return;
                    accept(result, !loaded);
                    loaded = true;
                } while (result.hasMore);
                setError('');
            } catch (failure) {
                if (!stopped) setError(failure.message);
            } finally {
                busy = false;
                if (!stopped) timer = setTimeout(poll, 4000);
            }
        };
        poll();
        document.addEventListener('visibilitychange', poll);
        return () => {
            stopped = true;
            alive.current = false;
            aborter.abort();
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', poll);
        };
    }, [orderId, admin, retry]);

    useLayoutEffect(() => {
        if (bottomRef.current && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages]);

    const loadOlder = async () => {
        if (historyBusy || !messages.length) return;
        setHistoryBusy(true);
        const element = scrollRef.current;
        const height = element?.scrollHeight || 0;
        const top = element?.scrollTop || 0;
        try {
            const result = await chatRequest(`/${orderId}`, {admin, signal: controller.current.signal, query: {beforeId: messages[0].id}});
            if (!alive.current) return;
            bottomRef.current = false;
            setMessages((previous) => mergeMessages(previous, result.messages));
            setHasOlder(result.hasOlder);
            requestAnimationFrame(() => {if (element) element.scrollTop = top + element.scrollHeight - height;});
        } catch (failure) {if (alive.current) setError(failure.message);}
        finally {if (alive.current) setHistoryBusy(false);}
    };

    const jumpToMessage = async (id) => {
        if (jumpBusy.current) return;
        jumpBusy.current = true;
        bottomRef.current = false;
        try {
            let before = messages[0]?.id;
            while (alive.current && !scrollRef.current?.querySelector(`[data-message-id="${id}"]`) && before > id) {
                const result = await chatRequest(`/${orderId}`, {admin, signal: controller.current.signal, query: {beforeId: before}});
                if (!alive.current) return;
                setMessages((previous) => mergeMessages(previous, result.messages));
                setHasOlder(result.hasOlder);
                const next = result.messages[0]?.id;
                if (!next || next >= before) break;
                before = next;
                await new Promise((resolve) => requestAnimationFrame(resolve));
            }
            requestAnimationFrame(() => {
                const node = scrollRef.current?.querySelector(`[data-message-id="${id}"]`);
                if (!node) return;
                node.scrollIntoView({block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
                clearTimeout(highlightTimer.current);
                setHighlighted(id);
                highlightTimer.current = setTimeout(() => setHighlighted(null), 1800);
            });
        } catch (failure) {if (alive.current) setComposeError(failure.message);}
        finally {jumpBusy.current = false;}
    };

    const send = async (event) => {
        event.preventDefault();
        const text = draft.trim();
        const files = pendingRef.current.slice();
        const filesKey = files.map((item) => item.key).join('|');
        const replyToId = replyTarget?.id || null;
        if ((!text && !files.length) || text.length > 4000 || sendingRef.current) return;
        sendingRef.current = true;
        setSending(true);
        setComposeError('');
        if (sendKey.current?.text !== text || sendKey.current?.filesKey !== filesKey || sendKey.current?.replyToId !== replyToId) sendKey.current = {text, filesKey, replyToId, key: messageKey()};
        try {
            let form;
            if (files.length) {
                form = new FormData();
                form.append('text', text); form.append('clientKey', sendKey.current.key);
                if (replyToId) form.append('replyToId', String(replyToId));
                for (const item of files) form.append('files', item.file, item.file.name);
            }
            const result = await chatRequest(`/${orderId}/messages`, {admin, method: 'POST', signal: controller.current.signal,
                form, body: form ? undefined : {text, clientKey: sendKey.current.key, replyToId}});
            if (!alive.current) return;
            bottomRef.current = true;
            setMessages((previous) => mergeMessages(previous, [result.message]));
            setData((previous) => ({...previous, closed: false,
                order: {...previous.order, chatEnabled: true, chatClosed: false, chatActive: true}}));
            setDraft((current) => current.trim() === text ? '' : current);
            setReplyTarget((current) => current?.id === replyToId ? null : current);
            setExpanded(false);
            if (textareaRef.current?.form) {
                textareaRef.current.form.dataset.shrink = 'true';
                clearTimeout(shrinkTimer.current);
                shrinkTimer.current = setTimeout(() => {if (textareaRef.current?.form) textareaRef.current.form.dataset.shrink = 'false';}, 160);
            }
            for (const item of files) if (item.preview) URL.revokeObjectURL(item.preview);
            pendingRef.current = pendingRef.current.filter((entry) => !files.some((item) => item.key === entry.key));
            setPendingFiles(pendingRef.current);
            sendKey.current = null;
            notifyChatChange();
            changeRef.current?.();
        } catch (failure) {if (alive.current) setComposeError(failure.message);}
        finally {sendingRef.current = false; if (alive.current) setSending(false);}
    };

    const close = async () => {
        if (closing) return;
        setClosing(true);
        try {
            const result = await chatRequest(`/${orderId}/close`, {admin, method: 'POST', signal: controller.current.signal});
            if (!alive.current) return;
            setData((previous) => ({...previous, ...result}));
            notifyChatChange();
            changeRef.current?.();
        } catch (failure) {if (alive.current) setError(failure.message);}
        finally {if (alive.current) setClosing(false);}
    };

    const resizeInput = useCallback(() => {
        const node = textareaRef.current;
        if (!node) return;
        const measure = measureRef.current;
        if (!measure) return;
        measure.style.width = `${node.getBoundingClientRect().width}px`;
        measure.value = node.value;
        measure.style.height = '0px';
        const nextStacked = expanded || measure.scrollHeight > 62;
        setStacked(nextStacked);
        const naturalHeight = measure.scrollHeight > 62 ? Math.min(146, measure.scrollHeight + 4) : Math.max(42, measure.scrollHeight);
        const chat = scrollRef.current?.parentElement;
        const form = node.form;
        const formStyle = getComputedStyle(form);
        const padding = parseFloat(formStyle.paddingTop) + parseFloat(formStyle.paddingBottom);
        if (chat) chat.style.setProperty('--chat-preview-height', chat.clientHeight < 450 ? '40px' : '76px');
        const otherHeight = chat ? [...chat.children].filter((child) => child !== form && child !== scrollRef.current)
            .reduce((sum, child) => sum + child.getBoundingClientRect().height, 0) : 0;
        const panelHeight = form.querySelector('[role="menu"]')?.getBoundingClientRect().height || 0;
        const budget = chat ? chat.clientHeight - otherHeight - padding - panelHeight : 540;
        const available = Math.max(88, budget - 40);
        form.style.setProperty('--input-max-height', `${available}px`);
        const controls = available < 128 ? (available < 108 ? [24, 4, 28] : [28, 6, 34]) : [32, 8, 40];
        form.style.setProperty('--chat-control-size', `${controls[0]}px`);
        form.style.setProperty('--chat-control-inset', `${controls[1]}px`);
        form.style.setProperty('--chat-control-step', `${controls[2]}px`);
        setCanExpand(expanded || naturalHeight >= 126);
        const desired = expanded ? (window.visualViewport?.height || window.innerHeight) * 2 / 3 - 2 : naturalHeight;
        const height = expanded ? Math.max(86, desired) : naturalHeight;
        form.style.setProperty('--input-target-height', `${height + 2}px`);
        node.style.overflowY = node.scrollHeight > Math.min(height, available - 2) ? 'auto' : 'hidden';
        updateTextEdges();
        if (bottomRef.current && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [updateTextEdges, expanded]);

    useLayoutEffect(resizeInput, [draft, ready, stacked, pendingFiles.length, replyTarget, error, composeError, resizeInput]);
    useEffect(() => {
        const node = textareaRef.current;
        if (!node || !ready || typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(resizeInput);
        const panel = node.form.querySelector('[role="menu"]');
        if (panel) observer.observe(panel);
        if (composeExtrasRef.current) observer.observe(composeExtrasRef.current);
        if (scrollRef.current?.parentElement) observer.observe(scrollRef.current.parentElement);
        return () => observer.disconnect();
    }, [ready, resizeInput]);
    useEffect(() => {
        window.addEventListener('resize', resizeInput);
        window.visualViewport?.addEventListener('resize', resizeInput);
        return () => {
            window.removeEventListener('resize', resizeInput);
            window.visualViewport?.removeEventListener('resize', resizeInput);
        };
    }, [resizeInput]);

    if (!data) return <div className={style.loading} role="status">{error || 'Загружаем заказ…'}
        {error ? <button type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button> : null}</div>;

    const order = data.order;
    const status = statusOf(order);
    const mine = admin ? 'manager' : 'customer';
    const peer = admin ? order.customer?.label || order.email || `Пользователь №${order.userId}` : 'Менеджер Геймворд';
    const platformIcon = regionIcon({type: order.pageType || (order.type === 'steam_topup' ? 'steam' : null)});
    return <div className={style.conversation} data-customer={!admin}>
        <header className={style.workspaceHead}>
            <button type="button" className={style.back} onClick={onBack} aria-label={backLabel}><BackIcon/><span>{backLabel}</span></button>
            <div className={style.workspaceTitle}><strong>Заказ №{order.id}</strong><span>{order.pageTitle || status.label}</span></div>
            <button type="button" className={style.detailsToggle} aria-expanded={summaryOpen} aria-controls={`order-summary-${order.id}`}
                onClick={() => setSummaryOpen((value) => !value)}>К составу<ChevronIcon/></button>
        </header>
        {summaryOpen ? <button type="button" className={style.summaryShade} aria-label="Скрыть состав заказа" onClick={() => setSummaryOpen(false)}/> : null}
        <section id={`order-summary-${order.id}`} aria-label="Состав заказа" className={`${style.summary} ${summaryOpen ? style.summaryOpen : ''}`}>
            <div className={style.orderHeading}><span>Заказ №{order.id}</span><span className={style.status}>{status.label}</span></div>
            <div className={style.summaryBrand}><span className={style.brandMark}>{platformIcon ? <img src={platformIcon} alt=""/> : <BubbleIcon/>}</span><h1>{order.pageTitle || 'Ваш заказ'}</h1></div>
            <div className={style.positions}>{data.positions?.map((position) => <div key={position.id}>
                <span>{position.name}{position.quantity > 1 ? ` × ${position.quantity}` : ''}</span><strong>{formatMoney(position.sum)}</strong>
            </div>)}</div>
            <div className={style.total}><span>Итого</span><strong>{formatMoney(order.total)}</strong></div>
            {order.status === 'awaiting_payment' && order.paymentUrl ? <a className={style.pay} href={order.paymentUrl}
                target="_blank" rel="noreferrer">Перейти к оплате</a> : null}
            <OrderCodes codes={data.codes}/>
            {admin ? <details className={style.contactDetails}><summary>Данные заказа и покупателя</summary>
                <p>{peer}</p><p>ID аккаунта: {order.userId}</p>{order.contactChannel !== 'chat' ? <p>{order.contact}</p> : null}
                <p>{order.customer?.email || order.email}</p><p>{order.accountData}</p>
            </details> : null}
        </section>
        <section className={style.chat} aria-label="Чат заказа">
            <header className={style.chatHead}>
                <span className={style.peerAvatar}><BubbleIcon/></span>
                <div className={style.peer}><strong>{peer}</strong>{!admin ? <ManagerPresence presence={data.managerPresence}/> : <span>{order.chatActive ? <ChatIndicator/> : null}{data.closed ? 'Общение закрыто' : 'Чат заказа'}</span>}</div>
                {order.status === 'awaiting_payment' && order.paymentUrl && !admin ? <a className={style.quickPay} href={order.paymentUrl} target="_blank" rel="noreferrer">Оплатить заказ</a> : null}
                {admin && !data.closed ? <button type="button" className={style.closeButton} disabled={closing} onClick={close} aria-label="Закрыть общение"><CheckIcon/>{closing ? 'Закрываем…' : 'Закрыть'}</button> : null}
            </header>
            <div className={style.messages} ref={scrollRef} role="log" aria-label="Сообщения" data-before={messageEdges.before} data-after={messageEdges.after}
                onScroll={(event) => {const node = event.currentTarget; bottomRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 70;}}>
                <div className={style.messageFlow}>
                    {hasOlder ? <button type="button" className={style.older} disabled={historyBusy} onClick={loadOlder}>{historyBusy ? 'Загружаем…' : 'Более ранние сообщения'}</button> : null}
                    {!messages.length ? <div className={style.empty}><BubbleIcon className={style.emptyIcon}/><strong>Всё по заказу — в одном чате</strong>
                        <p>{admin ? 'Напишите покупателю — сообщение появится у него в заказе.' : 'Задайте вопрос менеджеру. Переписка останется здесь.'}</p></div> : null}
                    {messages.map((message, index) => {
                        const previous = messages[index - 1];
                        const next = messages[index + 1];
                        const day = new Date(message.createdAt).toDateString();
                        const newDay = !previous || new Date(previous.createdAt).toDateString() !== day;
                        const groupStart = newDay || previous.sender !== message.sender || new Date(message.createdAt) - new Date(previous.createdAt) > 300000;
                        const groupEnd = !next || next.sender !== message.sender || new Date(next.createdAt) - new Date(message.createdAt) > 300000 || new Date(next.createdAt).toDateString() !== day;
                        const dayLabel = day === new Date().toDateString() ? 'Сегодня' : new Date(message.createdAt).toLocaleDateString('ru-RU', {day: 'numeric', month: 'long'});
                        const media = (message.attachments || []).filter((item) => item.kind !== 'file');
                        const files = (message.attachments || []).filter((item) => item.kind === 'file');
                        const meta = <span className={style.messageMeta}><time dateTime={message.createdAt}>{timeOf(message.createdAt)}</time>{message.sender === mine ? <CheckIcon aria-hidden="true"/> : null}</span>;
                        return <React.Fragment key={message.id}>
                            {newDay ? <div className={style.day}><span>{dayLabel}</span></div> : null}
                            <article data-message-id={message.id} data-highlight={highlighted === message.id} className={`${style.message} ${message.sender === mine ? style.mine : ''} ${groupStart ? style.groupStart : ''} ${groupEnd ? style.groupEnd : ''} ${message.attachments?.length ? style.withAttachments : ''}`}>
                                <button type="button" className={style.replyButton} aria-label={`Ответить на сообщение ${message.id}`} onClick={() => {
                                    setReplyTarget({id: message.id, sender: message.sender, text: excerpt(message)});
                                    requestAnimationFrame(() => textareaRef.current?.focus({preventScroll: true}));
                                }}><ReplyIcon/></button>
                                {message.replyTo ? <button type="button" className={style.quote} aria-label={`Перейти к сообщению ${message.replyTo.id}`} onClick={() => jumpToMessage(message.replyTo.id)}>
                                    <strong>{message.replyTo.sender === mine ? 'Вы' : admin ? 'Покупатель' : 'Менеджер'}</strong><span>{message.replyTo.text}</span>
                                </button> : null}
                                {media.length ? <div className={`${style.attachments} ${media.length > 1 ? style.gallery : ''}`} data-count={media.length}>
                                    {media.map((item) => <ChatAttachment key={item.id} file={item} orderId={orderId} admin={admin} onLoad={mediaLoaded} compact={media.length > 1}/>)}
                                </div> : null}
                                {message.text ? <p><span>{message.text}</span>{!files.length ? meta : null}</p> : null}
                                {files.length ? <div className={style.documents}>{files.map((item) => <ChatAttachment key={item.id} file={item} orderId={orderId} admin={admin} onLoad={mediaLoaded}/>)}</div> : null}
                                {!message.text || files.length ? <p className={files.length ? style.attachmentFooter : style.onlyMeta}>{meta}</p> : null}
                            </article>
                        </React.Fragment>;
                    })}
                </div>
            </div>
            {data.closed ? <p className={style.closedNote}>Общение закрыто. Новое сообщение снова откроет общение.</p> : null}
            {error || composeError ? <p className={style.error} role="alert">{composeError || error}</p> : null}
            <div ref={composeExtrasRef} className={style.composeExtras} data-active={Boolean(replyTarget || pendingFiles.length)}>
                <ReplyDraft target={replyTarget} mine={mine} admin={admin} onJump={jumpToMessage} onCancel={() => setReplyTarget(null)}/>
                {pendingFiles.length ? <div className={style.attachmentTray}><div ref={draftsRef} className={style.attachmentDrafts} aria-label="Выбранные вложения" data-before={draftEdges.before} data-after={draftEdges.after}>
                    {pendingFiles.map((item) => <div key={item.key} className={style.attachmentDraft}>
                        {item.preview ? (item.file.type.startsWith('video/') ? <video src={item.preview} muted playsInline preload="metadata"/> : <img src={item.preview} alt=""/>) : <FileIcon/>}
                        <span><strong>{item.file.name}</strong><small>{fileSize(item.file.size)}</small></span>
                        <button type="button" disabled={sending} aria-label={`Убрать из сообщения ${item.file.name}`} onClick={() => discardFile(item.key)}><CloseIcon/></button>
                    </div>)}
                </div></div> : null}
            </div>
            <form className={style.composer} data-stacked={stacked} data-expanded={expanded} data-extras={Boolean(replyTarget || pendingFiles.length)} onSubmit={send}>
                <AttachmentPicker stacked={stacked} disabled={sending} onChange={pickFiles} resizeButtonRef={resizeButtonRef}/>
                <textarea ref={measureRef} className={style.measure} aria-hidden="true" tabIndex={-1} readOnly/>
                <div className={style.inputSurface}><textarea ref={textareaRef} id={`order-composer-${orderId}`} className={style.textInput} data-before={textEdges.before} data-after={textEdges.after} aria-label="Сообщение" placeholder="Сообщение…" value={draft} maxLength={4000} rows={1}
                    onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing
                            && (document.documentElement.dataset.view === 'desktop' || event.ctrlKey || event.metaKey)) {event.preventDefault(); send(event);}
                    }}/></div>
                <button type="submit" disabled={sending || !draft.trim() && !pendingFiles.length} aria-label="Отправить сообщение" className={style.sendButton}>{sending ? '…' : <SendIcon/>}</button>
                {canExpand ? <button ref={resizeButtonRef} type="button" className={style.expandButton} aria-label={expanded ? 'Свернуть поле ввода' : 'Развернуть поле ввода'} aria-expanded={expanded} aria-controls={`order-composer-${orderId}`}
                    onClick={() => {setExpanded((value) => !value); requestAnimationFrame(() => textareaRef.current?.focus({preventScroll: true}));}}>{expanded ? <CollapseInputIcon/> : <ExpandInputIcon/>}</button> : null}
            </form>
        </section>
    </div>;
}

export default function OrderChat() {
    const {orderId} = useParams();
    const navigate = useNavigate();
    const viewport = useChatViewport();
    const {contentSafeAreaInset, safeAreaInset} = useAppInsets();
    const isGuest = useSessionStore((state) => state.account?.kind !== 'user');
    const openLogin = useSessionStore((state) => state.openLogin);
    return <div className={style.page} style={{...viewport, '--chat-safe-top': `${contentSafeAreaInset.top}px`, '--chat-safe-bottom': `${safeAreaInset.bottom}px`}}>
        {isGuest ? <div className={style.loading}>Войдите, чтобы открыть заказ.<button type="button" onClick={() => openLogin('order')}>Войти</button></div>
            : <OrderConversation key={orderId} orderId={orderId} onBack={() => navigate('/history')}/>}
    </div>;
}
