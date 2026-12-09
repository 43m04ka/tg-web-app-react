import React, {useEffect, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {editorial} from '../../shared/api/editorial';
import {safeLink} from '../../shared/textPages/richText';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {CATEGORIES, TAG_LABELS, articleRoute, categoryTitle, shortDate, tagsOf} from './journalModel';
import JournalIcon from './JournalIcon';
import style from './Journal.module.scss';

function Card({item, featured}) {
    const cover = safeLink(item.cover);
    return <article className={`${style.card} ${featured ? style.featured : ''}`}>
        <Link to={articleRoute(item)} className={style.cardCover} tabIndex={-1} aria-hidden="true" data-category={item.section}>
            {cover ? <img src={cover} alt="" loading={featured ? 'eager' : 'lazy'}/> : <div className={style.coverPattern}><JournalIcon name="book"/><span>{categoryTitle(item.section)}</span></div>}
            <span className={style.coverLabel}>{categoryTitle(item.section)}</span>
        </Link>
        <div className={style.cardBody}>
            <div className={style.cardMeta}><time dateTime={item.publishedAt || undefined}>{shortDate(item.publishedAt || item.updatedAt)}</time>{featured ? <span className={style.editorPick}>В центре внимания</span> : null}</div>
            <h2><Link to={articleRoute(item)}>{item.title}</Link></h2>
            {item.excerpt ? <p>{item.excerpt}</p> : null}
            <div className={style.cardBottom}><div className={style.cardTags}>{tagsOf(item).slice(0, 3).map((tag) => <Link key={tag} to={`/articles?tag=${encodeURIComponent(tag)}`}>#{TAG_LABELS[tag] || tag}</Link>)}</div>
                <Link className={style.commentCount} to={`${articleRoute(item)}#discussion`} aria-label={`Обсуждение: ${item.commentCount || 0}`}><JournalIcon name={item.commentsEnabled ? 'message' : 'lock'}/>{item.commentCount || 0}</Link>
            </div>
        </div>
    </article>;
}

export function RatingCard({rating}) {
    if (!rating || !/^https:\/\//i.test(rating.url || '')) return null;
    return <a className={style.rating} href={safeLink(rating.url)} target="_blank" rel="noopener noreferrer">
        <span className={style.ratingScore}>{rating.score}<small>/ 100</small></span><span><strong>{rating.title || 'Оценка игры'}</strong><span>{rating.source}{rating.platform ? ` · ${rating.platform}` : ''}</span><small>Проверено {shortDate(rating.checkedAt)} <span aria-hidden="true">↗</span></small></span>
    </a>;
}

export default function Journal({section = ''}) {
    const [params, setParams] = useSearchParams();
    const category = section || (CATEGORIES.some((item) => item.id === params.get('section')) ? params.get('section') || '' : '');
    const tag = params.get('tag') || '';
    const q = params.get('q') || '';
    const sort = params.get('sort') === 'discussed' ? 'discussed' : 'new';
    const [search, setSearch] = useState(q);
    const [data, setData] = useState(null);
    const [side, setSide] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [offset, setOffset] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const {contentSafeAreaInset} = useAppInsets();
    const filterKey = JSON.stringify([category, tag, q, sort]);
    const [loadedKey, setLoadedKey] = useState(filterKey);

    useEffect(() => {setSearch(q);}, [q]);
    useEffect(() => {
        const controller = new AbortController();
        Promise.all([editorial('/facets', {signal: controller.signal}), editorial('', {query: {sort: 'discussed', limit: 3}, signal: controller.signal})])
            .then(([facets, popular]) => setSide({facets, popular: popular.items})).catch(() => {});
        return () => controller.abort();
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        const changed = loadedKey !== filterKey;
        if (changed) {setOffset(0); setLoadedKey(filterKey); setData(null); return () => controller.abort();}
        setBusy(true); setError('');
        editorial('', {query: {section: category, tag, q, sort, offset, limit: 9}, signal: controller.signal})
            .then((result) => {if (!controller.signal.aborted) setData((old) => ({...result, items: offset ? [...(old?.items || []), ...result.items] : result.items}));})
            .catch((failure) => {if (!controller.signal.aborted) setError(failure.message);})
            .finally(() => {if (!controller.signal.aborted) setBusy(false);});
        return () => controller.abort();
    }, [category, tag, q, sort, offset, attempt, filterKey, loadedKey]);
    const patch = (key, value) => {const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next);};
    const rating = (data?.items || []).find((item) => item.gameRating)?.gameRating;
    const resetTo = section ? section === 'guide' ? '/faq' : '/news' : '/articles';

    return <section className={style.screen} style={{'--journal-safe-top': `${contentSafeAreaInset.top}px`}}>
        <div className={style.crumbs}><Link to="/">Геймворд</Link><span>/</span><span>Журнал</span></div>
        <header className={style.heading}><div><span className={style.eyebrow}>ЖУРНАЛ ГЕЙМВОРД</span><h1>Больше об играх.<br/><span>Ближе к сообществу.</span></h1><p>Новости, полезные инструкции и статьи. Читайте, делитесь опытом и обсуждайте.</p></div><div className={style.headingMark} aria-hidden="true"><JournalIcon name="message"/><span>#на связи</span></div></header>
        <div className={style.toolbar}>
            <nav className={style.categories} aria-label="Категории журнала">{CATEGORIES.map((item) => <Link key={item.id} to={item.id ? `/articles?section=${item.id}` : '/articles'} aria-current={category === item.id ? 'page' : undefined}>{item.title}{side?.facets ? <small>{item.id ? side.facets.categories[item.id] || 0 : side.facets.total}</small> : null}</Link>)}</nav>
            <form className={style.search} role="search" onSubmit={(event) => {event.preventDefault(); patch('q', search.trim());}}><JournalIcon name="search"/><input aria-label="Поиск по журналу" placeholder="Найти в журнале" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={120}/><button type="submit" aria-label="Найти"><JournalIcon name="arrow"/></button></form>
        </div>
        <div className={style.layout}><div className={style.feed}>
            <div className={style.feedHead}><h2>{q ? `Поиск: ${q}` : tag ? `#${TAG_LABELS[tag] || tag}` : category ? categoryTitle(category) : 'Свежее в журнале'}</h2><label className={style.sort}>Показать<select aria-label="Сортировка материалов" value={sort} onChange={(event) => patch('sort', event.target.value)}><option value="new">Сначала новые</option><option value="discussed">Обсуждаемые</option></select></label></div>
            {tag || q ? <Link className={style.reset} to={resetTo}>Сбросить фильтры ×</Link> : null}
            {error ? <div className={style.notice} role="alert">{error}<button onClick={() => setAttempt((value) => value + 1)}>Повторить</button></div> : null}
            {!data && busy ? <div className={style.skeletons} role="status" aria-label="Загружаем журнал">{[1, 2, 3].map((n) => <div key={n}/>)}</div> : null}
            {data?.items.length ? <div className={style.cards}>{data.items.map((item, index) => <Card key={item.id} item={item} featured={index === 0 && !tag && !q}/>)}</div> : data && !error ? <div className={style.empty}><JournalIcon name="book"/><h3>{q || tag ? 'Материалы не найдены' : 'Здесь скоро появятся публикации'}</h3><p>{q || tag ? 'Попробуйте другой запрос или сбросьте фильтры.' : 'Статьи, инструкции и новости будут собраны здесь.'}</p>{q || tag ? <Link to={resetTo}>Все материалы</Link> : null}</div> : null}
            {data && data.items.length < data.total ? <button className={style.more} disabled={busy} onClick={() => setOffset(data.items.length)}>{busy ? 'Загружаем…' : 'Показать ещё'}</button> : null}
        </div><aside className={style.sidebar}>
            {side?.facets.tags.length ? <section className={style.sideBox}><span className={style.sideEyebrow}>НАЙДИТЕ СВОЁ</span><h2>По темам</h2><div className={style.topics}>{side.facets.tags.map((item) => <Link key={item.tag} to={`/articles?tag=${encodeURIComponent(item.tag)}`} aria-current={tag === item.tag ? 'page' : undefined}>#{TAG_LABELS[item.tag] || item.tag}<small>{item.count}</small></Link>)}</div></section> : null}
            {side?.popular.length ? <section className={style.sideBox}><span className={style.sideEyebrow}>ЕСТЬ ЧТО ОБСУДИТЬ</span><h2>В фокусе</h2><ol className={style.popular}>{side.popular.map((item, index) => <li key={item.id}><span>0{index + 1}</span><div><Link to={articleRoute(item)}>{item.title}</Link><small><JournalIcon name="message"/>{item.commentCount || 0} в обсуждении</small></div></li>)}</ol></section> : null}
            {rating ? <section className={style.sideBox}><span className={style.sideEyebrow}>МНЕНИЕ КРИТИКОВ</span><h2>Оценка игры</h2><RatingCard rating={rating}/></section> : null}
            <section className={`${style.sideBox} ${style.shopBox}`}><JournalIcon name="book"/><h2>Нашли свою игру?</h2><p>Игры, подписки и пополнения — в одном месте.</p><Link to="/">Перейти в магазин <JournalIcon name="arrow"/></Link></section>
        </aside></div>
    </section>;
}
