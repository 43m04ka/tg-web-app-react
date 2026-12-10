import {managerStatus} from './managerStatus';

const at = (time) => Date.parse(`2026-12-10T${time}+03:00`);

test('график выдачи меняется строго в 10:00 и 22:00 по Москве', () => {
    expect(managerStatus(null, at('09:59:59')).outsideHours).toBe(true);
    expect(managerStatus(null, at('10:00:00')).outsideHours).toBe(false);
    expect(managerStatus(null, at('21:59:59')).outsideHours).toBe(false);
    expect(managerStatus(null, at('22:00:00')).outsideHours).toBe(true);
});

test('активный менеджер остаётся онлайн ночью, устаревшая активность истекает', () => {
    const now = at('23:30:00');
    const presence = {online: true, lastSeenAt: new Date(now - 44000).toISOString()};
    expect(managerStatus(presence, now)).toEqual({online: true, label: 'Онлайн', outsideHours: true});
    expect(managerStatus(presence, now + 1000).online).toBe(false);
});

test('показывается последнее посещение или оффлайн без выдуманной даты', () => {
    const now = at('15:00:00');
    const status = (age) => managerStatus({online: false, lastSeenAt: new Date(now - age).toISOString()}, now).label;
    expect(status(20000)).toBe('Был только что');
    expect(status(300000)).toBe('Был 5 мин. назад');
    expect(status(7200000)).toBe('Был 2 ч. назад');
    expect(status(172800000)).toMatch(/Был 8 дек/);
    expect(managerStatus({online: true, lastSeenAt: 'invalid'}, now).label).toBe('Оффлайн');
});
