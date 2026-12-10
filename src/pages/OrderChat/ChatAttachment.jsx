import React, {useCallback, useEffect, useRef, useState} from 'react';
import {chatRequest} from '../../shared/api/orderChat';
import {CloseIcon, DownloadIcon, FileIcon, PhotoIcon, PlayIcon} from './ChatIcons';
import style from './ChatAttachment.module.scss';

export const fileSize = (bytes) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} МБ`
    : bytes >= 1024 ? `${Math.ceil(bytes / 1024)} КБ` : `${bytes} Б`;

export default function ChatAttachment({file, orderId, admin, onLoad}) {
    const [url, setUrl] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [preview, setPreview] = useState(false);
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
        if (file.kind !== 'image') return undefined;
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

    return <div ref={element} className={style.attachment}>
        {file.kind === 'image' ? <>
            <button type="button" className={style.photo} aria-label={`Открыть фото ${file.name}`} onClick={async () => {if (url || await load()) setPreview(true);}}>
                {url ? <img src={url} alt={file.name} onLoad={onLoad}/> : <span><PhotoIcon/>{busy ? 'Загрузка…' : 'Загрузить фото'}</span>}
            </button>
            <dialog ref={dialog} className={style.dialog} aria-label={`Просмотр фото ${file.name}`} onCancel={() => setPreview(false)} onClose={() => setPreview(false)}>
                <header><span>{file.name}</span><button type="button" aria-label="Скачать фото" onClick={download}><DownloadIcon/></button><button type="button" aria-label="Закрыть фото" onClick={() => setPreview(false)}><CloseIcon/></button></header>
                {url ? <img src={url} alt={file.name}/> : null}
            </dialog>
        </> : file.kind === 'video' ? <div className={style.video}>
            {url ? <video src={url} controls playsInline autoPlay preload="metadata" onLoadedMetadata={onLoad}/>
                : <button type="button" onClick={load} disabled={busy} aria-label={`Открыть видео ${file.name}`}><PlayIcon/><span>{busy ? 'Загружаем видео…' : file.name}<small>{fileSize(file.size)}</small></span></button>}
            {url ? <button type="button" className={style.videoDownload} onClick={download} aria-label={`Скачать ${file.name}`}><DownloadIcon/></button> : null}
        </div> : <button type="button" className={style.file} onClick={download} disabled={busy} aria-label={`Скачать ${file.name}`}>
            <span className={style.fileIcon}><FileIcon/></span><span className={style.fileInfo}><strong>{file.name}</strong><small>{busy ? 'Загрузка…' : fileSize(file.size)}</small></span><DownloadIcon/>
        </button>}
        {error ? <button type="button" className={style.error} onClick={load} role="alert">{error} · Повторить</button> : null}
    </div>;
}
