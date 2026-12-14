import {projectLink, routeToken, tokenRoute} from './projectLinks';
test.each(['/', '/main?page=20', '/catalog/ps_tur_games', '/card/42', '/services?brand=7', '/faq/инструкция'])('route round trip %s', route => {
    expect(tokenRoute(routeToken(route))).toBe(route);
    expect(projectLink(route)).toBe(`https://gwstore.ru${route}`);
    const token = new URL(projectLink(route, true)).searchParams.get('startapp');
    expect(token).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(tokenRoute(token)).toBe(route);
});
test('rejects external and malformed destinations', () => {
    expect(tokenRoute(routeToken('//other.test'))).toBeNull();
    expect(tokenRoute(routeToken('https://other.test'))).toBeNull();
    expect(tokenRoute('route_!')).toBeNull();
    expect(projectLink('/' + 'x'.repeat(600), true)).toBe('');
});
