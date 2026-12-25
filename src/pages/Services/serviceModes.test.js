import {brandsForMode, servicePageMode, SERVICE_MODES} from './serviceModes';

const mixed = {id: 1, offers: [{id: 1, fulfillment: 'code'}, {id: 2, fulfillment: 'supplier'}, {id: 3, fulfillment: 'manual'}, {id: 4, fromCatalog: true}]};
const empty = {id: 2, storefrontMode: 'manual', offers: []};

test('витрины не смешивают способы выдачи, связанные каталоги принадлежат менеджеру', () => {
    expect(brandsForMode([mixed, empty], SERVICE_MODES.AUTO)[0].offers.map(o => o.id)).toEqual([1, 2]);
    expect(brandsForMode([mixed, empty], SERVICE_MODES.MANUAL)[0].offers.map(o => o.id)).toEqual([3, 4]);
    expect(brandsForMode([mixed, empty], SERVICE_MODES.MANUAL, {includeEmpty:true}).map(b => b.id)).toEqual([1,2]);
    expect(mixed.offers).toHaveLength(4);
});

test('прежняя витрина сохраняет ручные позиции до публикации новой страницы', () => {
    expect(servicePageMode('/services', [])).toBeNull();
    expect(servicePageMode('/services', [{type:'services', link:'services-manager'}])).toBe('auto');
    expect(servicePageMode('/services-manager', [])).toBe('manual');
});
