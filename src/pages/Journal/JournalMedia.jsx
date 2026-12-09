import React from 'react';
import {API_BASE_URL} from '../../shared/config/env';
import style from './Journal.module.scss';

export const attachmentUrl = (media) => `${API_BASE_URL}${media.url}`;

export default function JournalMedia({items = []}) {
    if (!items.length) return null;
    return <div className={style.attachments} data-count={items.length}>{items.map((item) => item.kind === 'video'
        ? <video key={item.id} src={attachmentUrl(item)} controls playsInline preload="metadata" aria-label="Видео в комментарии"/>
        : <a key={item.id} href={attachmentUrl(item)} target="_blank" rel="noopener noreferrer" aria-label="Открыть фото"><img src={attachmentUrl(item)} alt="Фото в комментарии" loading="lazy"/></a>)}</div>;
}
