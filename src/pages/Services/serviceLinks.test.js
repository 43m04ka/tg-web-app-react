import {serviceRoute, serviceSelection} from './serviceLinks';
import {resolveSelection} from './servicesModel';
import {projectLink, tokenRoute} from '../../shared/lib/projectLinks';

const brands = [{id: 7, offers: [
    {id: 1, kind: 'gift_card', regionName: 'Global', groupName: '', stock: 10},
    {id: 2, kind: 'subscription', regionName: 'Турция & Европа', groupName: 'Тариф + Extra', stock: 10},
    {id: 3, kind: 'subscription', regionName: 'Турция & Европа', groupName: 'Тариф + Extra', stock: 10}
]}];

test('restores every selected field from web and Telegram links after catalog loading', () => {
    const view = resolveSelection(brands, {brandId: 7, kind: 'subscription', regionName: 'Турция & Европа', groupName: 'Тариф + Extra', offerId: 3});
    const route = serviceRoute(view);
    const telegramRoute = tokenRoute(new URL(projectLink(route, true)).searchParams.get('startapp'));
    [route, telegramRoute].forEach((value) => {
        const selection = serviceSelection(new URL(value, 'https://gwstore.ru').search);
        resolveSelection(null, selection);
        const restored = resolveSelection(brands, selection);
        expect(restored.brand.id).toBe(7);
        expect(restored.kind).toBe(view.kind);
        expect(restored.regionName).toBe(view.regionName);
        expect(restored.groupKey).toBe(view.groupKey);
        expect(restored.offer.id).toBe(3);
    });
});

test('preserves an ungrouped offer and excludes personal fields', () => {
    const route = serviceRoute({...resolveSelection(brands), email: 'private@example.com'});
    const selection = serviceSelection(new URL(route, 'https://gwstore.ru').search);
    expect(selection.groupName).toBe('');
    expect(resolveSelection(brands, selection).offer.id).toBe(1);
    expect(route).not.toContain('email');
});

test('old brand links and unavailable selections retain catalog fallbacks', () => {
    expect(resolveSelection(brands, serviceSelection('?brand=7')).offer.id).toBe(1);
    expect(resolveSelection(brands, serviceSelection('?brand=7&kind=missing&offer=999')).offer.id).toBe(1);
});

test.each(['', '?brand=no', '?brand=-1', '?brand=0', '?brand=Infinity', '?brand=9007199254740992'])('ignores invalid brand %s', (search) => {
    expect(serviceSelection(search)).toEqual({});
});
