import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter, useLocation, useNavigate} from 'react-router-dom';
import {useLinkedPage} from './useLinkedPage';
import {useStorefrontClosure} from './useStorefrontClosure';
import {useStructureStore} from '../../store/useStructureStore';
import {useSessionStore} from '../../store/useSessionStore';
import {pageRoute} from '../lib/pageRoutes';
import {routeStorefront} from '../../desktop/model/routeStorefront';
import {filterStorefrontStructure} from '../lib/storefrontMaintenance';

const pages = [{id: 20, type: 'ps', link: 'ps_tur'}, {id: 35, type: 'ps_india', link: 'ps_ind'}, {id: 37, type: 'services', link: 'services'}];
let root, container, seen, go, closure;
function Probe({sections}) {
    const ready = useLinkedPage();
    const location = useLocation();
    go = useNavigate();
    closure = useStorefrontClosure(sections);
    seen = {path: location.pathname + location.search, ready};
    return null;
}
beforeEach(() => {
    useStructureStore.setState({pages, maintenancePages: pages, catalogs: [], maintenanceCatalogs: []});
    useSessionStore.setState({pageId: null});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});
afterEach(() => {act(() => root.unmount()); container.remove();});
const render = (path, sections = {}) => act(() => root.render(<MemoryRouter initialEntries={[path]}><Probe sections={sections}/></MemoryRouter>));

test.each(['/ps_ind', '/main?page=35', '/?store=35'])('direct and legacy page links select India: %s', path => {
    render(path);
    expect(seen).toEqual({path: '/ps_ind', ready: true});
    expect(useSessionStore.getState().pageId).toBe(35);
});
test('switches page and restores it through browser history', () => {
    render('/ps_ind');
    act(() => go('/ps_tur'));
    expect(useSessionStore.getState().pageId).toBe(20);
    act(() => go(-1));
    expect(seen.path).toBe('/ps_ind');
    expect(useSessionStore.getState().pageId).toBe(35);
});
test('legacy link preserves additional query parameters', () => {
    render('/main?page=35&view=mobile');
    expect(seen.path).toBe('/ps_ind?view=mobile');
});
test('configured paths remain protected by maintenance', () => {
    render('/ps_ind', {ps_india: {enabled: true}});
    expect(closure.id).toBe('ps_india');
    expect(filterStorefrontStructure({pages, banners: [{id: 1, data: {url: '/ps_ind'}}]}, {ps_india: {enabled: true}}).banners).toEqual([]);
});
test('opening maintenance restores the storefront', () => {
    const source = {pages, catalogs: [{id: 1, structurePageId: 35}]};
    expect(filterStorefrontStructure(source, {ps_india: {enabled: true}}).pages).not.toContain(pages[1]);
    expect(filterStorefrontStructure(source, {}).pages).toContain(pages[1]);
    expect(filterStorefrontStructure(source, {}).catalogs).toHaveLength(1);
});
test('desktop scope follows configured path', () => {
    expect(routeStorefront({pathname: '/ps_ind', pages})).toBe(35);
    expect(pageRoute({...pages[1], link: '/india/new/'})).toBe('/india/new');
});
