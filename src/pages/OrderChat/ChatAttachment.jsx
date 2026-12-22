import React, {useCallback, useEffect, useRef, useState} from 'react';
import {chatRequest} from '../../shared/api/orderChat';
import {CloseIcon, DownloadIcon, FileIcon, PhotoIcon, PlayIcon} from './ChatIcons';
import style from './ChatAttachment.module.scss';

export const fileSize = (bytes) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} МБ`
    : bytes >= 1024 ? `${Math.ceil(bytes / 1024)} КБ` : `${bytes} Б`;

export default function ChatAttachment({file, orderId, admin, onLoad, compact = false}) {
    const [url, setUrl] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [preview, setPreview] = useState(false);
    const [dimensions, setDimensions] = useState(null);
    const element = useRef(null);
    const dialog = useRef(null);
    const alive = useRef(true);
    const resource = useRef('');
    const pending = useRef(null);
    const aborter = useRef(null);

    useEffect(() => {
        alive.current = true;
        return () => {alive.current = false; aborter.current?.abort(); if (resource.current) URL.revokeObjectURL(resource.current);};
    }, []);

    const load = useCallback(async () => {
        if (resource.current) return resource.current;
        if (pending.current) return pending.current;
        const controller = new AbortController();
        aborter.current = controller;
        setBusy(true); setError('');
        pending.current = chatRequest(`/${orderId}/attachments/${file.id}`, {admin, as: 'blob', signal: controller.signal})
            .then(({blob}) => {
                if (!alive.current) return '';
                resource.current = URL.createObjectURL(blob);
                setUrl(resource.current);
                return resource.current;
            }).catch((failure) => {if (alive.current) setError(failure.message); return '';})
            .finally(() => {pending.current = null; if (alive.current) setBusy(false);});
        return pending.current;
    }, [file.id, orderId, admin]);

    useEffect(() => {
        if (!['image', 'video'].includes(file.kind)) return undefined;
        if (!window.IntersectionObserver) {load(); return undefined;}
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {observer.disconnect(); load();}
        }, {rootMargin: '150px'});
        if (element.current) observer.observe(element.current);
        return () => observer.disconnect();
    }, [file.kind, load]);

    useEffect(() => {
        const node = dialog.current;
        if (preview && node && !node.open) node.showModal();
        if (!preview && node?.open) node.close();
    }, [preview]);

    const download = async () => {
        const location = await load();
        if (!location || !alive.current) return;
        const link = document.createElement('a');
        link.href = location; link.download = file.name; link.rel = 'noopener'; link.click();
    };

    const loaded = (event) => {
        const node = event.currentTarget;
        const width = node.naturalWidth || node.videoWidth;
        const height = node.naturalHeight || node.videoHeight;
        if (width && height) {
            const ratio = Math.max(.6, Math.min(2.4, width / height));
            setDimensions({'--media-aspect': ratio, '--media-width': `${Math.min(360, width, 360 * ratio)}px`});
        }
        onLoad?.();
    };

    return <div ref={element} className={`${style.attachment} ${compact ? style.compact : ''}`} style={dimensions}>
        {file.kind === 'image' ? <>
            <button type="button" className={style.photo} aria-label={`Открыть фото ${file.name}`} onClick={async () => {if (url || await load()) setPreview(true);}}>
                {url ? <img src={url} alt={file.name} onLoad={loaded}/> : <span><PhotoIcon/>{busy ? 'Загрузка…' : 'Загрузить фото'}</span>}
            </button>
            <dialog ref={dialog} className={style.dialog} aria-label={`Просмотр фото ${file.name}`} onCancel={() => setPreview(false)} onClose={() => setPreview(false)}>
                <header><span>{file.name}</span><button type="button" aria-label="Скачать фото" onClick={download}><DownloadIcon/></button><button type="button" aria-label="Закрыть фото" onClick={() => setPreview(false)}><CloseIcon/></button></header>
                {url ? <img src={url} alt={file.name}/> : null}
            </dialog>
        </> : file.kind === 'video' ? <>
            <button type="button" className={style.video} onClick={async () => {if (url || await load()) setPreview(true);}} aria-label={`Открыть видео ${file.name}`}>
                {url ? <video src={url} muted playsInline preload="metadata" onLoadedMetadata={loaded}/> : null}
                <span className={style.play}><PlayIcon/></span><small>{busy ? 'Загрузка…' : fileSize(file.size)}</small>
            </button>
            <dialog ref={dialog} className={style.dialog} aria-label={`Просмотр видео ${file.name}`} onCancel={() => setPreview(false)} onClose={() => setPreview(false)}>
                <header><span>{file.name}</span><button type="button" aria-label={`Скачать ${file.name}`} onClick={download}><DownloadIcon/></button><button type="button" aria-label="Закрыть видео" onClick={() => setPreview(false)}><CloseIcon/></button></header>
                {preview && url ? <video src={url} controls playsInline autoPlay preload="metadata"/> : null}
            </dialog>
        </> : <button type="button" className={style.file} onClick={download} disabled={busy} aria-label={`Скачать ${file.name}`}>
            <span className={style.fileIcon}><FileIcon/></span><span className={style.fileInfo}><strong>{file.name}</strong><small>{busy ? 'Загрузка…' : fileSize(file.size)}</small></span><DownloadIcon/>
        </button>}
        {error ? <button type="button" className={style.error} onClick={load} role="alert">{error} · Повторить</button> : null}
    </div>;
}
