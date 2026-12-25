export const MAINTENANCE_SECTIONS = [
    {id: 'ps', title: 'PlayStation Турция', hint: 'Все товары, баннеры и заказы Турции', paths: []},
    {id: 'ps_india', title: 'PlayStation Индия', hint: 'Все товары, баннеры и заказы Индии', paths: []},
    {id: 'xbox', title: 'Xbox', hint: 'Все товары, баннеры и заказы Xbox', paths: []},
    {id: 'main', title: 'Главная и каталоги', hint: 'Витрины PS и Xbox, списки каталогов, карточки товаров', paths: ['/main', '/catalog', '/card']},
    {id: 'steam', title: 'Пополнение Steam', hint: 'Отдельная витрина Steam и её заказы', paths: ['/steam']},
    {id: 'services', title: 'Сервисы', hint: 'Витрина услуг', paths: ['/services', '/services-manager']},
    {id: 'subscription', title: 'Подписки', hint: 'Выбор тарифа Game Pass, PS Plus, EA Play', paths: ['/subscription']},
    {id: 'search', title: 'Поиск', hint: 'Поиск по товарам', paths: ['/search']},
    {id: 'basket', title: 'Корзина и оформление', hint: 'Закрывает покупку, не закрывая просмотр', paths: ['/basket', '/checkout']},
    {id: 'favorites', title: 'Избранное', hint: 'Сохранённые товары покупателя', paths: ['/favorites']},
    {id: 'history', title: 'История заказов', hint: 'Список прошлых заказов покупателя', paths: ['/history']},
    {id: 'more', title: 'Ещё', hint: 'Раздел с информационными блоками', paths: ['/more']}
];

export const MAINTENANCE_DOMAINS = [
    {id: 'gwstorebot.ru', title: 'gwstorebot.ru', hint: 'Telegram-приложение и покупатели с VPN'},
    {id: 'gwstore.ru', title: 'gwstore.ru', hint: 'Основной сайт: браузер, ВК, MAX'},
    {id: 'gwstore.su', title: 'gwstore.su', hint: 'Перенаправляет на gwstore.ru'},
    {id: 'xn--b1abecuspq.xn--p1ai', title: 'геймворд.рф', hint: 'Перенаправляет на gwstore.ru'}
];

export const MAINTENANCE_PLATFORMS = [
    {id: 'tg', title: 'Telegram'},
    {id: 'web', title: 'Сайт'},
    {id: 'vk-ps', title: 'ВК PlayStation'},
    {id: 'vk-xbox', title: 'ВК Xbox'}
];

const PLATFORM_IDS = new Set(MAINTENANCE_PLATFORMS.map((platform) => platform.id));
const SECTION_IDS = new Set(MAINTENANCE_SECTIONS.map((section) => section.id));
const DOMAIN_IDS = new Set(MAINTENANCE_DOMAINS.map((domain) => domain.id));

const covers = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

export const sectionIdOf = (pathname) => {
    const clean = String(pathname || '').split('?')[0];

    return MAINTENANCE_SECTIONS
        .find((section) => section.paths.some((path) => covers(clean, path)))?.id || null;
};

export const sectionTitleOf = (id) =>
    MAINTENANCE_SECTIONS.find((section) => section.id === id)?.title || null;

const pickPlatforms = (raw) => (Array.isArray(raw)
    ? [...new Set(raw.filter((id) => PLATFORM_IDS.has(id)))]
    : []);

const pickEnabled = (raw, allowed, withPlatforms = false) => {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

    return Object.entries(source).reduce((picked, [id, item]) => {
        if (!allowed.has(id)) return picked;

        if (item !== true && item?.enabled !== true) return picked;

        const until = typeof item?.until === 'string' && item.until.trim() ? item.until : null;
        picked[id] = {enabled: true, until};

        const platforms = withPlatforms ? pickPlatforms(item?.platforms) : [];
        if (platforms.length) picked[id].platforms = platforms;

        return picked;
    }, {});
};

export const normalizeSections = (raw) => pickEnabled(raw, SECTION_IDS, true);

export const sectionsFor = (sections, botType) => {
    const platform = PLATFORM_IDS.has(botType) ? botType : 'web';

    return Object.entries(normalizeSections(sections)).reduce((picked, [id, state]) => {
        if (!state.platforms || state.platforms.includes(platform)) picked[id] = state;
        return picked;
    }, {});
};

export const normalizeDomains = (raw) => pickEnabled(raw, DOMAIN_IDS);

export const closedDomain = (hostname, domains) => {
    const id = String(hostname || '').toLowerCase().replace(/^www\./, '');

    return normalizeDomains(domains)[id] || null;
};

export const closedSection = (pathname, sections) => {
    const id = sectionIdOf(pathname);
    if (!id) return null;

    const state = normalizeSections(sections)[id];
    if (!state) return null;

    return {id, title: sectionTitleOf(id), until: state.until, ...(state.platforms?.length ? {platforms: state.platforms} : {})};
};

export const closedCount = (sections) => Object.keys(normalizeSections(sections)).length;

const startOfDay = (stamp) => {
    const date = new Date(stamp);
    date.setHours(0, 0, 0, 0);

    return date.getTime();
};

const timeLabel = (stamp) =>
    new Date(stamp).toLocaleString('ru-RU', {hour: '2-digit', minute: '2-digit'});

const dayLabel = (target, now) => {
    const days = Math.round((startOfDay(target) - startOfDay(now)) / 86400000);

    if (days <= 0) return 'сегодня';
    if (days === 1) return 'завтра';

    return new Date(target).toLocaleString('ru-RU', {day: 'numeric', month: 'long'});
};

export const remainingOf = (until, now = Date.now()) => {
    if (!until) return null;

    const target = new Date(until).getTime();
    if (Number.isNaN(target) || target - now <= 0) return null;

    const totalMinutes = Math.round((target - now) / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    const parts = [];
    if (hours > 0) parts.push(`${hours} ч`);
    if (minutes > 0 || hours === 0) parts.push(`${minutes} мин`);

    return {at: `${dayLabel(target, now)} в ${timeLabel(target)}`, left: parts.join(' ')};
};
