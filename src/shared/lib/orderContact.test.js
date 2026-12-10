import {nativeContact, needsPhoneContact, orderContactChannel} from './orderContact';

const telegram = {id: 1024487555, platform: 'tg', first_name: 'Ilia', last_name: 'Koltakov'};

test.each([undefined, null, '', '   '])('Telegram without username %p requires phone', (username) => {
    const user = {...telegram, username};
    expect(nativeContact(user)).toBeNull();
    expect(needsPhoneContact(user, 'tg')).toBe(true);
    expect(orderContactChannel('telegram', true)).toBe('whatsapp');
});

test('Telegram with username uses public contact', () => {
    const user = {...telegram, username: 'ilia_test'};
    expect(nativeContact(user)).toBe('@ilia_test');
    expect(needsPhoneContact(user, 'tg')).toBe(false);
});

test.each(['phone', 'whatsapp'])('phone choice %s stays selected', (channel) => {
    expect(orderContactChannel(channel, true)).toBe(channel);
});

test('VK and website keep their contact flow', () => {
    const user = {...telegram, platform: 'vk'};
    expect(nativeContact(user)).toBe('https://vk.com/im/convo/1024487555 \nIlia Koltakov');
    expect(needsPhoneContact(user, 'vk')).toBe(false);
    expect(needsPhoneContact(null, 'web')).toBe(false);
    expect(orderContactChannel('telegram', false)).toBe('telegram');
});

test('unavailable Telegram profile cannot bypass phone requirement', () => {
    expect(needsPhoneContact(null, 'tg')).toBe(true);
    expect(needsPhoneContact({...telegram, username: 'test_name', isGuest: true}, 'tg')).toBe(true);
});
