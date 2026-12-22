import React, {useEffect, useRef, useState} from 'react';
import {CloseIcon, FileIcon, PaperclipIcon, PhotoIcon} from './ChatIcons';
import style from './AttachmentPicker.module.scss';

export default function AttachmentPicker({disabled, onChange, stacked, resizeButtonRef}) {
    const [open, setOpen] = useState(false);
    const root = useRef(null);
    const trigger = useRef(null);
    const panel = useRef(null);
    const media = useRef(null);
    const files = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const outside = (event) => {
            if (!root.current?.contains(event.target) && !resizeButtonRef?.current?.contains(event.target)) setOpen(false);
        };
        const escape = (event) => {
            if (event.key === 'Escape') {event.preventDefault(); setOpen(false); trigger.current?.focus({preventScroll: true});}
        };
        window.addEventListener('pointerdown', outside);
        window.addEventListener('keydown', escape);
        return () => {window.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', escape);};
    }, [open, resizeButtonRef]);

    useEffect(() => {if (disabled) setOpen(false);}, [disabled]);

    const choose = (input) => {setOpen(false); input.current?.click();};
    const selected = (event) => {setOpen(false); onChange(event);};
    const navigate = (event) => {
        if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
        event.preventDefault();
        const items = Array.from(panel.current.querySelectorAll('[role="menuitem"]'));
        const next = items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
        items[(next + items.length) % items.length]?.focus();
    };

    return <div ref={root} className={style.picker}>
        <button ref={trigger} type="button" className={style.trigger} data-stacked={stacked} data-open={open} disabled={disabled} aria-label="Прикрепить файл"
            aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((value) => !value)} onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {event.preventDefault(); setOpen(true); requestAnimationFrame(() => panel.current?.querySelector('[role="menuitem"]')?.focus({preventScroll: true}));}
            }}><span className={style.clip}><PaperclipIcon/></span><span className={style.cross}><CloseIcon/></span></button>
        <div ref={panel} className={style.panel} data-open={open} role="menu" aria-label="Прикрепить" aria-hidden={!open} onKeyDown={navigate}><div className={style.inner}><div className={style.items}>
            <button type="button" role="menuitem" aria-label="Фото и видео" tabIndex={open ? 0 : -1} className={style.item} onClick={() => choose(media)}>
                <span className={style.icon}><PhotoIcon/></span><span className={style.label}><strong>Фото и видео</strong><small>Выбрать медиа</small></span>
            </button>
            <button type="button" role="menuitem" aria-label="Файлы" tabIndex={open ? 0 : -1} className={style.item} onClick={() => choose(files)}>
                <span className={style.icon}><FileIcon/></span><span className={style.label}><strong>Файлы</strong><small>Документы и архивы</small></span>
            </button>
        </div></div></div>
        <input ref={media} type="file" accept="image/*,video/*" multiple hidden onChange={selected} aria-label="Фото и видео"/>
        <input ref={files} type="file" multiple hidden onChange={selected} aria-label="Файлы"/>
    </div>;
}
