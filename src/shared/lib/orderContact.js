export const PHONE_CHANNELS = ['whatsapp', 'phone'];

export const nativeContact = (user) => {
    if (!user?.id || user.isGuest) return null;
    if (user.platform === 'vk') {
        const name = `${user.first_name || ''} ${user.last_name || ''}`.trim();
        return `https://vk.com/im/convo/${user.id} \n${name}`.trim();
    }
    if (user.platform === 'tg' && user.username?.trim()) return `@${user.username.trim()}`;
    return null;
};

export const needsPhoneContact = (user, platform) => platform === 'tg' && !nativeContact(user);

export const orderContactChannel = (channel, phoneOnly) => phoneOnly && !PHONE_CHANNELS.includes(channel)
    ? 'whatsapp' : channel;
