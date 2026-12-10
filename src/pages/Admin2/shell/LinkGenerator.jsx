import React, {useEffect, useRef, useState} from 'react';
import {useStructureStore} from '../../../store/useStructureStore';
import {fetchCodeCatalog} from '../../../shared/api/codes';
import {searchProducts} from '../modules/storefront/api';
import {projectLink} from '../../../shared/lib/projectLinks';
import {pageRoute, productRoute} from '../../../shared/lib/pageRoutes';
import {copyText} from '../../../shared/lib/shareProduct';
import style from './LinkGenerator.module.scss';

const extras = [['/reviews', 'Отзывы'], ['/reviews/write', 'Оставить отзыв'], ['/faq', 'База знаний'], ['/news', 'Новости'], ['/favorites', 'Избранное'], ['/basket', 'Корзина'], ['/history', 'Мои заказы']];
export default function LinkGenerator() {
    const [open, setOpen] = useState(false);
    const [mini, setMini] = useState(false);
    const [type, setType] = useState('page');
    const [telegram, setTelegram] = useState(false);
    const [value, setValue] = useState('');
    const [query, setQuery] = useState('');
    const [found, setFound] = useState([]);
    const [brands, setBrands] = useState([]);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const [position, setPosition] = useState(null);
    const box = useRef(null);
    const pages = useStructureStore(s => s.pages) || [];
    const catalogs = useStructureStore(s => s.catalogs) || [];
    useEffect(() => {
        if (!open) return;
        let alive = true;
        fetchCodeCatalog().then(items => { if (alive) setBrands(items || []); }).catch(() => { if (alive) setError('Не удалось загрузить бренды'); });
        return () => { alive = false; };
    }, [open]);
    useEffect(() => {
        if (type !== 'product' || query.trim().length < 2) { setFound([]); return; }
        let alive = true;
        const timer = setTimeout(() => {
            setError('');
            searchProducts(query.trim()).then(data => { if (alive) setFound(data.items || data.result || []); }).catch(() => { if (alive) setError('Не удалось найти товары'); });
        }, 300);
        return () => { alive = false; clearTimeout(timer); };
    }, [type, query]);
    useEffect(() => { setStatus(''); }, [value, telegram]);
    useEffect(() => {
        if (!open) return;
        const key = e => { if (e.key === 'Escape') setMini(true); };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [open]);
    const drag = e => {
        if (e.target.closest('button')) return;
        const rect = box.current.getBoundingClientRect();
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.onpointermove = event => setPosition({left: Math.max(0, Math.min(window.innerWidth - rect.width, event.clientX - x)), top: Math.max(0, Math.min(window.innerHeight - 60, event.clientY - y))});
        e.currentTarget.onpointerup = event => { event.currentTarget.onpointermove = null; };
    };
    const link = value ? projectLink(value, telegram) : '';
    return <>
        <button className={style.launch} type="button" title="Генератор ссылок" aria-label="Генератор ссылок" onClick={() => {setOpen(!open); setMini(false);}}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m8 13 7-7a3 3 0 0 1 4 4L9 20a5 5 0 0 1-7-7L13 2m-7 13 9-9"/></svg>
        </button>
        {open ? <>
            {!mini ? <div className={style.shade}/> : null}
            <section ref={box} className={`${style.window} ${mini ? style.mini : ''}`} style={position || undefined} role="dialog" aria-label="Генератор ссылок">
                <header onPointerDown={drag}><strong>Генератор ссылок</strong><button type="button" aria-label={mini ? 'Развернуть' : 'Свернуть'} onClick={() => setMini(!mini)}>{mini ? 'Развернуть' : '−'}</button><button type="button" aria-label="Закрыть" onClick={() => setOpen(false)}>×</button></header>
                {!mini ? <div className={style.body}>
                    <p>Одна ссылка для телефона и ПК. Перетащите окно или сверните его, чтобы вставить ссылку в админку.</p>
                    <label>Открывать в<select value={telegram ? 'tg' : 'web'} onChange={e => setTelegram(e.target.value === 'tg')}><option value="web">Браузере</option><option value="tg">Telegram</option></select></label>
                    <label>Куда ведёт ссылка<select value={type} onChange={e => {setType(e.target.value); setValue(''); setQuery(''); setError('');}}><option value="page">Главная витрины</option><option value="product">Карточка товара</option><option value="catalog">Каталог</option><option value="brand">Бренд в сервисах</option><option value="extra">Раздел сайта</option><option value="custom">Другая страница</option></select></label>
                    {type === 'page' ? <label>Витрина<select value={value} onChange={e => setValue(e.target.value)}><option value="">Выберите витрину</option><option value="/">Общая главная</option>{pages.map(p => <option key={p.id} value={pageRoute(p)}>{p.name || p.title || p.type}</option>)}</select></label> : null}
                    {type === 'catalog' ? <label>Каталог<select value={value} onChange={e => setValue(e.target.value)}><option value="">Выберите каталог</option>{catalogs.map(c => <option key={c.id} value={`/catalog/${c.path}`}>{c.name || c.title || c.path}</option>)}</select></label> : null}
                    {type === 'brand' ? <label>Бренд<select value={value} onChange={e => setValue(e.target.value)}><option value="">Выберите бренд</option>{brands.map(b => <option key={b.id} value={`/services?brand=${b.id}`}>{b.name}</option>)}</select></label> : null}
                    {type === 'extra' ? <label>Раздел<select value={value} onChange={e => setValue(e.target.value)}><option value="">Выберите раздел</option>{extras.map(([path, name]) => <option key={path} value={path}>{name}</option>)}</select></label> : null}
                    {type === 'custom' ? <label>Путь страницы<input value={value} placeholder="/faq/название-инструкции" onChange={e => setValue(e.target.value)}/></label> : null}
                    {type === 'product' ? <><label>Название товара<input value={query} onChange={e => {setQuery(e.target.value); setValue('');}} placeholder="Введите минимум 2 символа"/></label><div className={style.results}>{found.map(p => <button type="button" key={p.id} aria-pressed={value === productRoute(p, catalogs)} onClick={() => setValue(productRoute(p, catalogs))}>{p.name || p.title} · №{p.id}</button>)}</div></> : null}
                    {error ? <p role="alert">{error}</p> : null}
                    <label>Готовая ссылка<input readOnly value={link} onFocus={e => e.target.select()} placeholder="Выберите назначение"/></label>
                    <button className={style.copy} disabled={!link || !value.startsWith('/') || value.startsWith('//')} onClick={async () => setStatus(await copyText(link) ? 'Скопировано' : 'Не удалось скопировать: выделите ссылку вручную')}>Скопировать</button>
                    <span role="status">{status || (value && !link ? 'Ссылка слишком длинная для Telegram' : '')}</span>
                </div> : null}
            </section>
        </> : null}
    </>;
}
