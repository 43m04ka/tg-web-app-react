const SHORT_TITLES = {
    ps: 'Турция',
    ps_india: 'Индия',
    xbox: 'Xbox',
    steam: 'Steam',
    services: 'Сервисы'
};

const FULL_TITLES = {
    ps: 'PS Турция',
    ps_india: 'PS Индия',
    xbox: 'Xbox',
    steam: 'Steam',
    services: 'Сервисы'
};

const ICON_FILES = {
    ps: 'ps.png',
    ps_india: 'ps-india.png',
    xbox: 'xbox.png',
    steam: 'steam.png',
    services: 'services.png'
};

const iconUrl = (file) => `${process.env.PUBLIC_URL || ''}/regions/${file}`;

export const WIDEST_REGION_TITLE = Object.values(SHORT_TITLES).reduce(
    (widest, title) => (title.length > widest.length ? title : widest),
    ''
);

export const regionTitle = (page, startPage) =>
    SHORT_TITLES[page?.type] || startPage?.title || page?.title || 'Витрина';

export const regionLabel = (page, startPage) =>
    FULL_TITLES[page?.type] || startPage?.title || page?.title || 'Витрина';

export const regionIcon = (page, startPage) => {
    const file = ICON_FILES[page?.type];
    if (file) return iconUrl(file);
    return startPage?.icon || page?.barIcon || null;
};

// Те же иконки, что в центральном переключателе мобильного бара.
// Не подставляем логотип консоли в островки совместимости с ПК/другие характеристики.
export const consoleIcon = (platform) => {
    const value = String(platform || '').trim();
    if (/^(?:PS\s*[345]|PlayStation(?:\s*[345])?)(?:\s*(?:и|&|\/|\+)\s*(?:PS\s*)?[345])?$/i.test(value)) return regionIcon({type: 'ps'});
    if (/^(?:Xbox(?:\s+(?:One(?:\s+[XS])?|Series(?:\s+[XS](?:[|/][XS])?)?|360))?|One|Series(?:\s+[XS](?:[|/][XS])?)?)$/i.test(value)) return regionIcon({type: 'xbox'});
    return null;
};
