import {discountPercent, isSubscription} from '../Main/catalogSections';
import {membershipPlaque} from '../../shared/lib/membership';

const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 24 * 60 * 60 * 1000;

export const hasValue = (value) => {
    if (value === null || value === undefined) return false;
    if (typeof value === 'number') return !Number.isNaN(value);

    const text = String(value).trim().toLowerCase();
    return text !== '' && text !== 'null' && text !== 'none' && text !== 'undefined';
};

export const parseReleaseDate = (value) => {
    if (!hasValue(value)) return null;

    const text = String(value).trim();
    // В импортах встречается дата, записанная в российском формате.
    const localized = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (localized) {
        const [, day, month, year] = localized.map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        return year >= 1980 && year < 2100 && date.getUTCDate() === day
            && date.getUTCMonth() === month - 1 ? date : null;
    }
    const numeric = typeof value === 'number' || /^\d+(?:\.\d+)?$/.test(text);
    const serial = Number(value);
    let date = numeric
        ? new Date(serial >= 100000000000 ? serial : serial >= 1000000000 ? serial * 1000 : EXCEL_EPOCH + serial * DAY_MS)
        : new Date(value);
    if (!numeric && date.getUTCFullYear() === 1970 && date.getTime() > 0 && date.getTime() < 10000000) {
        date = new Date(EXCEL_EPOCH + date.getTime() * DAY_MS);
    }
    return Number.isNaN(date.getTime()) || date.getUTCFullYear() < 1980 || date.getUTCFullYear() >= 2100 ? null : date;
};

const RELEASE_FORMAT = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'
});

export const isPreorderCatalog = (...values) => values.some((value) =>
    /предзаказ|pre[-_ ]?orders?/i.test(String(value || '')));

export const releaseInfo = (product, preorderCatalog = false) => {
    const date = parseReleaseDate(product?.releaseDate);
    if (!date) {
        const isPreOrder = preorderCatalog || isPreorderCatalog(product?.typeLabel);
        return {date: null, isPreOrder, label: isPreOrder ? 'Дата уточняется' : null};
    }

    return {
        date,
        isPreOrder: date.getTime() > Date.now(),
        label: RELEASE_FORMAT.format(date)
    };
};

export const preorderOfProduct = (product, catalogs, blocks) => {
    const catalog = (catalogs || []).find((item) => item.id === product?.catalogId);
    return Boolean(catalog && isPreorderCatalog(catalog.path,
        (blocks || []).find((item) => String(item.path || '').replace(/^\/+/, '') === catalog.path)?.name));
};

export const promotionEnd = (product) => {
    const raw = product?.endDatePromotion;
    if (!hasValue(raw)) return null;

    const asNumber = Number(raw);
    const date = Number.isNaN(asNumber) ? new Date(raw) : new Date(asNumber);

    return Number.isNaN(date.getTime()) || date.getUTCFullYear() >= 2100 ? null : date;
};

export const promotionLabel = (product) => {
    const raw = product?.endDatePromotion;
    if (!hasValue(raw)) return null;

    const date = promotionEnd(product);

    return date ? date.toLocaleDateString('ru-RU') : null;
};

const FEATURE_TRANSLATIONS = [
    [/^Xbox local co-op(?=\s*(?:\(|$))/i, 'Локальная совместная игра'],
    [/^(?:Xbox )?Online co-op(?=\s*(?:\(|$))/i, 'Совместная игра по сети'],
    [/^Xbox cross-platform co-op(?=\s*(?:\(|$))/i, 'Совместная игра между платформами'],
    [/^Xbox local multiplayer(?=\s*(?:\(|$))/i, 'Локальная многопользовательская игра'],
    [/^(?:Xbox )?online multiplayer(?=\s*(?:\(|$))/i, 'Многопользовательская игра по сети'],
    [/^Xbox cross-platform multiplayer(?=\s*(?:\(|$))/i, 'Многопользовательская игра между платформами'],
    [/^Xbox One X Enhanced$/i, 'Улучшено для Xbox One X'],
    [/^Optimized for Xbox Series X\|S$/i, 'Оптимизировано для Xbox Series X|S'],
    [/^Smart Delivery$/i, 'Умная доставка'],
    [/^Single player$/i, 'Один игрок'],
    [/^Shared\/split screen$/i, 'Общий или разделённый экран'],
    [/^Xbox achievements$/i, 'Достижения Xbox'],
    [/^Xbox cloud saves$/i, 'Облачные сохранения Xbox'],
    [/^Xbox presence$/i, 'Присутствие в Xbox'],
    [/^Xbox clubs$/i, 'Клубы Xbox'],
    [/^Cloud enabled$/i, 'Облачная игра'],
    [/^Ray Tracing$/i, 'Трассировка лучей'],
    [/^Variable Refresh Rate$/i, 'Переменная частота обновления'],
    [/^Console Keyboard & Mouse$/i, 'Клавиатура и мышь на консоли']
];

export const localizeFeature = (value) => {
    const text = String(value).trim().replace(/\bGB\b/g, 'ГБ');
    const match = FEATURE_TRANSLATIONS.find(([pattern]) => pattern.test(text));
    return match ? text.replace(match[0], match[1]) : text;
};

export const isRussianLanguage = (language) =>
    String(language || '').includes('Русск');

export const buildChips = (product) => {
    const chips = [];

    if (hasValue(product.platform)) {
        String(product.platform)
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
            .forEach((item) => chips.push(item));
    }

    if (hasValue(product.numberPlayers)) {
        const players = String(product.numberPlayers).trim();
        chips.push(`${players} ${players.includes('-') ? 'игрока' : 'игрок'}`);
    }

    if (hasValue(product.language)) {
        chips.push(isRussianLanguage(product.language) ? 'Русский текст' : 'На английском');
    }

    (product.bubbles || []).filter(hasValue).forEach((bubble) => chips.push(localizeFeature(bubble)));

    return chips;
};

export const buildSpecs = (product, preorderCatalog = false) => {
    const release = releaseInfo(product, preorderCatalog);

    return [
        {label: 'Регион активации', value: product.regionActivate},
        {label: 'Жанр', value: product.genre},
        {label: 'Язык в игре', value: product.language},
        {label: 'Издатель', value: product.publisherName},
        {label: 'Тип', value: product.typeLabel},
        {label: 'Срок подписки', value: isSubscription(product) ? product.choiceRow : null},
        {label: 'Дата выхода', value: release.label}
    ].filter((row) => hasValue(row.value));
};

export const eyebrow = (product) =>
    [product.typeLabel, product.publisherName].filter(hasValue).join(' · ');

const WRAPPING_QUOTES = [['"', '"'], ['«', '»'], ['“', '”']];

const unwrapQuotes = (lines) => {
    if (!lines.length) return lines;

    const text = lines.join('');
    const last = lines.length - 1;
    const pair = WRAPPING_QUOTES.find(([open, close]) =>
        lines[0].startsWith(open) && lines[last].endsWith(close)
        && text.split(open).length - 1 === (open === close ? 2 : 1)
        && text.split(close).length - 1 === (open === close ? 2 : 1));

    if (!pair) return lines;

    const result = [...lines];
    result[0] = result[0].slice(pair[0].length).trim();
    result[last] = result[last].slice(0, -pair[1].length).trim();
    return result.filter(Boolean);
};

const ENTITIES = {
    nbsp: ' ',
    amp: '&',
    quot: '"',
    apos: "'",
    lt: '<',
    gt: '>',
    laquo: '«',
    raquo: '»',
    mdash: '—',
    ndash: '–',
    hellip: '…'
};

const decodeEntities = (text) => text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (entity, code) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? entity;
    const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return Number.isFinite(value) ? String.fromCodePoint(value) : entity;
});

export const descriptionLines = (description) =>
    unwrapQuotes(String(description || '')
        .split(/<br\s*\/?>|<\/?p\b[^>]*>|\r?\n/i)
        .map((line) => decodeEntities(line.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim())
        .filter(Boolean));

export const editionContents = (product) => (Array.isArray(product?.editionFeatures)
    ? product.editionFeatures.map((item) => String(item || '').trim()).filter(Boolean)
    : []);

export const subscriptionOffer =(product) => membershipPlaque(product);

export const isPurchasable = (product) =>
    Boolean(product?.onSale) && Number(product?.price) > 0;

const BOT_APP_URL = 'https://t.me/gwstore_bot/app';

export const productLink = (product, isTg) => (isTg
    ? `${BOT_APP_URL}?startapp=${product.id}`
    : `${window.location.origin}/card/${product.id}`);

export const shareText = (product, specs, link) => {
    const price = Number(product.price);
    const lines = [price > 0 ? `${product.name} — ${price.toLocaleString('ru-RU')} ₽` : product.name];

    const percent = discountPercent(product.price, product.oldPrice);
    if (percent > 0) {
        const until = promotionLabel(product);
        lines.push(until ? `Скидка −${percent}% до ${until}` : `Скидка −${percent}%`);
    }

    lines.push('');
    specs.forEach((row) => lines.push(`${row.label}: ${row.value}`));
    lines.push('', `Купить можно в приложении Геймворд — ${link}`);

    return lines.join('\n');
};
