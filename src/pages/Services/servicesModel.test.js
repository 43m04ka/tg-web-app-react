import {groupsOf, kindsOf, offersOf, regionsOf, resolveSelection} from './servicesModel';

const brand = {id: 7, offers: [
    {id: 1, kind: 'gift_card', regionName: 'Empty', groupName: '', stock: 0},
    {id: 2, kind: 'gift_card', regionName: 'Mixed', groupName: 'Empty group', stock: 0},
    {id: 3, kind: 'gift_card', regionName: 'Mixed', groupName: 'Available', stock: 0},
    {id: 4, kind: 'gift_card', regionName: 'Mixed', groupName: 'Available', stock: '2'},
    {id: 5, kind: 'subscription', regionName: 'Manual', groupName: 'Plan', fulfillment: 'manual', stock: null},
    {id: 6, kind: 'other', regionName: 'Empty', groupName: '', stock: -1},
    {id: 7, kind: 'gift_card', regionName: 'Empty', groupName: '', stock: null}
]};

test('hides unavailable denominations, empty regions, groups and product types', () => {
    expect(kindsOf(brand)).toEqual(['gift_card', 'subscription']);
    expect(regionsOf(brand, 'gift_card').map(item => item.name)).toEqual(['Mixed']);
    expect(groupsOf(brand, 'gift_card', 'Mixed').map(item => item.key)).toEqual(['Available']);
    expect(offersOf(brand, 'gift_card', 'Mixed', 'Available').map(item => item.id)).toEqual([4]);
});

test('keeps manual subscriptions available without code stock', () => {
    const view = resolveSelection([brand], {brandId: 7, kind: 'subscription'});
    expect(view.regionName).toBe('Manual');
    expect(view.offer.id).toBe(5);
});

test.each([
    {brandId: 7, kind: 'gift_card', regionName: 'Empty', offerId: 1},
    {brandId: 7, kind: 'gift_card', regionName: 'Mixed', groupName: 'Empty group', offerId: 2},
    {brandId: 7, kind: 'gift_card', regionName: 'Mixed', groupName: 'Available', offerId: 3}
])('selects an available replacement for saved or shared unavailable selection %o', selection => {
    const view = resolveSelection([brand], selection);
    expect(view.regionName).toBe('Mixed');
    expect(view.groupKey).toBe('Available');
    expect(view.offer.id).toBe(4);
});

test('clears selection when the last denomination runs out', () => {
    const unavailable = {...brand, offers: [{id: 4, kind: 'gift_card', regionName: 'Mixed', stock: 0}]};
    const view = resolveSelection([unavailable], {brandId: 7, kind: 'gift_card', regionName: 'Mixed', offerId: 4});
    expect(view.regions).toEqual([]);
    expect(view.offers).toEqual([]);
    expect(view.regionName).toBeNull();
    expect(view.offer).toBeNull();
});

test('does not modify source stock data', () => {
    const before = JSON.stringify(brand);
    resolveSelection([brand]);
    expect(JSON.stringify(brand)).toBe(before);
});
