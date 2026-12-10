import {useLocation} from 'react-router-dom';
import {useSessionStore} from '../../store/useSessionStore';
import {useStructureStore} from '../../store/useStructureStore';
import {sectionTitleOf} from '../lib/maintenance';
import {pageAtRoute} from '../lib/pageRoutes';

export function useStorefrontClosure(sections) {
    const location = useLocation();
    const selectedId = useSessionStore((s) => s.pageId);
    const pages = useStructureStore((s) => s.maintenancePages);
    const rawCatalogs = useStructureStore((s) => s.maintenanceCatalogs);
    const params = new URLSearchParams(location.search);
    const store = params.get('store') || params.get('page');
    const linkedPage = pageAtRoute(pages, location.pathname);
    if (!store && !linkedPage && !/^\/(main|catalog|card|basket|checkout|subscription)(\/|$)/.test(location.pathname)) return null;
    const catalogId = location.pathname.match(/^\/(?:catalog|subscription)\/([^/]+)/)?.[1];
    const catalogPage = (rawCatalogs || []).find((c) => String(c.id) === catalogId || String(c.path || '').replace(/^\//, '') === catalogId)?.structurePageId;
    const page = linkedPage || (pages || []).find((p) => String(p.id) === String(store || catalogPage || selectedId));
    const id = sections?.[page?.type] ? page.type : linkedPage && ['ps', 'ps_india', 'xbox'].includes(page.type) && sections?.main ? 'main' : null;
    const state = sections?.[id];
    return state ? {id, title: sectionTitleOf(id), until: state.until, platforms: state.platforms} : null;
}
