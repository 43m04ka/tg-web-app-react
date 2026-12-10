import {buildHero} from './storefrontModel';

const turkey = {id: 52, pageId: 20, type: 'custom', serialNumber: 10,
    data: {device: 'pc', image: '/new-year.png', url: '/catalog/ps_tur_deals_december'}};
const india = {id: 54, pageId: 35, type: 'custom', serialNumber: 0,
    data: {device: 'pc', image: '/new-year.png', url: '/catalog/ps_ind_deals_december'}};
const news = {id: 87, pageId: 38, type: 'custom', serialNumber: -1,
    data: {device: 'pc', image: '/news.png', url: '/news'}};
const options = {banners: [india, news, turkey], pageIds: [20, 35, 28], limit: Infinity};

test.each([null, 38])('главная %s показывает одну региональную акцию первой с турецкой ссылкой', (mainPageId) => {
    const hero = buildHero({...options, mainPageId});
    expect(hero[0]).toMatchObject({id: 52, pageId: 20, url: '/catalog/ps_tur_deals_december'});
    expect(hero.filter((item) => item.image === '/new-year.png')).toHaveLength(1);
    expect(hero.some((item) => item.id === 54)).toBe(false);
    if (mainPageId) expect(hero.map((item) => item.id)).toEqual([52, 87]);
});

test.each([[20, 52, 'tur'], [35, 54, 'ind']])('раздел %s сохраняет свой баннер и ссылку', (scopeId, id, region) => {
    expect(buildHero({...options, mainPageId: 38, scopeId})).toEqual([
        expect.objectContaining({id, url: `/catalog/ps_${region}_deals_december`})
    ]);
});

test.each([
    {...turkey, isHidden: 1},
    {...turkey, data: {...turkey.data, device: 'mobile'}}
])('скрытый или мобильный баннер не подменяет индийскую акцию', (banner) => {
    const hero = buildHero({...options, banners: [india, banner]});
    expect(hero.map((item) => item.id)).toEqual([54]);
});

test('баннер закрытого региона не появляется на главной', () => {
    expect(buildHero({...options, pageIds: [35, 28]}).map((item) => item.id)).toEqual([54]);
});

test('другие акции и товарные баннеры сохраняются', () => {
    const other = {...india, id: 90, data: {...india.data, image: '/other.png'}};
    const game = {id: 91, pageId: 20, type: 'product', data: {productId: 100, title: 'Игра', image: '/game.png'}};
    expect(buildHero({...options, banners: [...options.banners, other, game]}).map((item) => item.id))
        .toEqual([52, 90, 91]);
});

test('повтор турецкого баннера не создаёт вторую копию акции', () => {
    expect(buildHero({...options, banners: [...options.banners, {...turkey, id: 92}]}).map((item) => item.id))
        .toEqual([52]);
});
