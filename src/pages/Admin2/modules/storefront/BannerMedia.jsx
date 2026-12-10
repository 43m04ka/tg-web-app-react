import React, {useState} from 'react';
import {Field, Input, Note} from '../../ui';
import {uploadFiles} from '../media/api';

export default function BannerMedia({value, onChange, onBusy}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const upload = async (event, field) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setError('');
        if (field === 'videoUrl' && (!/\.mp4$/i.test(file.name) || file.size > 50 * 1024 * 1024)) {
            setError('Нужен MP4 (H.264) размером до 50 МБ');
            return;
        }
        setBusy(true);
        onBusy(true);
        try {
            const result = await uploadFiles({files: [file], folder: 'banners'});
            if (!result.files?.[0]?.url) throw new Error('Сервер не вернул адрес файла');
            onChange(field, result.files[0].url);
        } catch (problem) { setError(problem.message || 'Ошибка загрузки'); }
        finally { setBusy(false); onBusy(false); }
    };
    return <>
        <Field label="Видео MP4 (H.264)" hint="Без звука, до 50 МБ. Пусто — обычный баннер">
            <Input value={value.videoUrl || ''} disabled={busy} onChange={(event) => onChange('videoUrl', event.target.value)}/>
            <input aria-label="Загрузить видео баннера" type="file" accept="video/mp4,.mp4" disabled={busy} onChange={(event) => upload(event, 'videoUrl')}/>
        </Field>
        <Field label="Обложка видео" hint="Пусто — используем текущую картинку баннера">
            <Input value={value.poster || ''} disabled={busy} onChange={(event) => onChange('poster', event.target.value)}/>
            <input aria-label="Загрузить обложку баннера" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={(event) => upload(event, 'poster')}/>
        </Field>
        {busy ? <Note>Загружаем файл…</Note> : null}
        {error ? <Note tone="danger">{error}</Note> : null}
        {value.videoUrl ? <video src={value.videoUrl} poster={value.poster || undefined} controls muted playsInline preload="metadata" style={{width: '100%'}}/> : null}
    </>;
}
