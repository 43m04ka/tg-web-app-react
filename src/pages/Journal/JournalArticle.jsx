import React, {useEffect, useMemo, useState} from 'react';
import {Link, Navigate, useLocation, useParams} from 'react-router-dom';
import {editorial} from '../../shared/api/editorial';
import TextBlocks from '../../shared/textPages/TextBlocks';
import TextToc from '../../shared/textPages/TextToc';
import {tocEntries} from '../../shared/textPages/tocModel';
import {safeLink} from '../../shared/textPages/richText';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {RatingCard} from './Journal';
import {TAG_LABELS, articleRoute, categoryTitle, readingTime, shortDate, tagsOf, tagRoute} from './journalModel';
import JournalIcon from './JournalIcon';
import Discussion from './Discussion';
import style from './Journal.module.scss';

export default function JournalArticle({section}) {
    const {slug} = useParams();
    const {hash} = useLocation();
    const [page, setPage] = useState(null);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const {contentSafeAreaInset} = useAppInsets();
    useEffect(() => {
        const controller = new AbortController();
        setPage(null); setError(null);
        editorial(`/${encodeURIComponent(slug)}`, {signal: controller.signal}).then((result) => {if (!controller.signal.aborted) setPage(result);})
            .catch((failure) => {if (!controller.signal.aborted) setError(failure);});
        return () => controller.abort();
    }, [slug, attempt]);
    useEffect(() => {
        if (!page || hash !== '#discussion') return undefined;
        const timer = setTimeout(() => document.getElementById('discussion')?.scrollIntoView({block: 'start'}), 120);
        return () => clearTimeout(timer);
    }, [page, hash]);
    const entries = useMemo(() => tocEntries(page?.blocks), [page]);
    if (page && section && page.section !== section) return <Navigate to={`${articleRoute(page)}${hash}`} replace/>;
    return <section className={`${style.screen} ${style.articleScreen}`} style={{'--journal-safe-top': `${contentSafeAreaInset.top}px`}}>
        <div className={style.crumbs}><Link to="/">Геймворд</Link><span>/</span><Link to="/articles">Журнал</Link>{page ? <><span>/</span><Link to={`/articles?section=${page.section}`}>{categoryTitle(page.section)}</Link></> : null}</div>
        {error ? <div className={style.empty} role="alert"><h1>{error.status === 404 ? 'Материал не найден' : 'Не удалось загрузить материал'}</h1><p>{error.status === 404 ? 'Возможно, публикация снята с сайта или её адрес изменился.' : error.message}</p>{error.status !== 404 ? <button className={style.more} onClick={() => setAttempt((value) => value + 1)}>Повторить</button> : null}<Link to="/articles">Перейти в журнал</Link></div> : !page ? <div className={style.skeletons} role="status" aria-label="Загружаем материал"><div/></div> : <>
            <header className={style.articleHeading}><Link className={style.articleCategory} to={`/articles?section=${page.section}`}>{categoryTitle(page.section)}</Link><h1>{page.title}</h1>{page.excerpt ? <p>{page.excerpt}</p> : null}<div className={style.articleMeta}><span className={style.authorMark}>Г</span><strong>Редакция Геймворд</strong><time dateTime={page.publishedAt || page.updatedAt}>{shortDate(page.publishedAt || page.updatedAt)}</time><span>{readingTime(page.blocks)} мин чтения</span><a href="#discussion" onClick={(event) => {event.preventDefault(); document.getElementById('discussion')?.scrollIntoView({behavior: 'smooth'});}}><JournalIcon name="message"/>{page.commentCount || 0}</a></div></header>
            <div className={style.articleLayout}><div className={style.articleMain}>
                <article className={style.articleContent}>{safeLink(page.cover) ? <img className={style.articleCover} src={safeLink(page.cover)} alt=""/> : null}<TextBlocks blocks={page.blocks} anchors={entries}/></article>
                <div className={`${style.cardTags} ${style.articleTags}`} aria-label="Теги публикации">{tagsOf(page).map((tag) => <Link key={tag} to={tagRoute(tag)}>#{TAG_LABELS[tag] || tag}</Link>)}</div>
                <Discussion key={slug} slug={slug} enabled={page.commentsEnabled} count={page.commentCount}/>
            </div><aside className={style.articleAside}>
                {entries.length ? <div className={style.sideBox}><TextToc entries={entries}/></div> : null}
                {page.gameRating ? <div className={style.sideBox}><span className={style.sideEyebrow}>МНЕНИЕ КРИТИКОВ</span><h2>Оценка игры</h2><RatingCard rating={page.gameRating}/></div> : null}
                <div className={style.sideBox}><h2>Есть вопрос?</h2><p>Поделитесь опытом с другими игроками под публикацией.</p><a className={style.discussionLink} href="#discussion" onClick={(event) => {event.preventDefault(); document.getElementById('discussion')?.scrollIntoView({behavior: 'smooth'});}}>К обсуждению <JournalIcon name="arrow"/></a></div>
                <Link className={style.backToFeed} to="/articles">← Все публикации</Link>
            </aside></div>
        </>}
    </section>;
}
