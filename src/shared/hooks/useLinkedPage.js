import {useEffect} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {pageAtRoute, pageRoute} from '../lib/pageRoutes';
import {useStructureStore} from '../../store/useStructureStore';
import {useSessionStore} from '../../store/useSessionStore';
export function useLinkedPage() {
    const navigate = useNavigate();
    const {pathname, search} = useLocation();
    const pages = useStructureStore(s => s.pages);
    const catalogs = useStructureStore(s => s.catalogs);
    const pageId = useSessionStore(s => s.pageId);
    const setPageId = useSessionStore(s => s.setPageId);
    const explicit = Number(new URLSearchParams(search).get('page') || new URLSearchParams(search).get('store'));
    const type = pathname === '/services' ? 'services' : pathname === '/steam' ? 'steam' : null;
    const catalogPath = /^\/(catalog|subscription)\/(.+)/.exec(pathname)?.[2];
    const linkedPage = pageAtRoute(pages, pathname)
        || pages?.find(p => explicit ? p.id === explicit : type ? p.type === type : pathname === '/main' ? p.id === pageId : false);
    const target = linkedPage?.id
        ?? (catalogPath ? catalogs?.find(c => c.path === catalogPath)?.structurePageId : null)
        ?? (pageId == null && /^\/(card|basket|favorites|history)(\/|$)/.test(pathname) ? pages?.find(p => !['services', 'steam'].includes(p.type))?.id : null);
    useEffect(() => {
        if (target != null && target !== pageId) setPageId(target);
    }, [target, pageId, setPageId]);
    useEffect(() => {
        if (!linkedPage) return;
        const params = new URLSearchParams(search);
        const canonical = pageRoute(linkedPage);
        if (pathname === canonical && !explicit) return;
        if (explicit && !['/', '/main', canonical].includes(pathname)) return;
        params.delete('page');
        params.delete('store');
        const query = params.toString();
        if (canonical !== pathname || explicit) navigate(canonical + (query ? `?${query}` : ''), {replace: true, state: {skipLeave: true}});
    }, [linkedPage, pathname, search, explicit, navigate]);
    return target == null || target === pageId;
}
