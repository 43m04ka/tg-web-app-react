export const managerStatus = (presence, now = Date.now()) => {
    const last = Date.parse(presence?.lastSeenAt);
    const age = Number.isFinite(last) ? Math.max(0, now - last) : null;
    const online = Boolean(presence?.online) && age !== null && age < 45000;
    const hour = Number(new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Moscow', hour: '2-digit', hourCycle: 'h23'}).format(now));
    let label = online ? 'Онлайн' : 'Оффлайн';
    if (!online && age !== null) {
        const minutes = Math.floor(age / 60000);
        label = minutes < 1 ? 'Был только что' : minutes < 60 ? `Был ${minutes} мин. назад`
            : minutes < 1440 ? `Был ${Math.floor(minutes / 60)} ч. назад`
                : `Был ${new Date(last).toLocaleDateString('ru-RU', {timeZone: 'Europe/Moscow', day: 'numeric', month: 'short'})}`;
    }
    return {online, label, outsideHours: hour < 10 || hour >= 22};
};
