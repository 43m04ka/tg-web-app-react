export const CATEGORIES = [{id: '', title: 'Всё'}, {id: 'article', title: 'Статьи'}, {id: 'guide', title: 'Инструкции'}, {id: 'news', title: 'Новости'}];
export const TAG_LABELS = {ps: 'PlayStation', xbox: 'Xbox', general: 'Общее', игры: 'Игры', подписки: 'Подписки', steam: 'Steam'};
export const categoryTitle = (section) => CATEGORIES.find((item) => item.id === section)?.title || 'Статьи';
export const tagsOf = (page) => [...new Set([page.tag, ...(page.tags || [])].filter(Boolean))];
export const tagRoute = (tag) => `/articles?q=${encodeURIComponent(`#${TAG_LABELS[tag] || tag}`)}`;
export const articleRoute = (page) => `${({guide: '/faq', news: '/news', article: '/articles'})[page.section] || '/articles'}/${encodeURIComponent(page.slug)}`;
export const readingTime = (blocks) => Math.max(1, Math.ceil((blocks || []).map((block) => block.text || '').join(' ').split(/\s+/).filter(Boolean).length / 180));
export const shortDate = (value) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('ru-RU', {day: 'numeric', month: 'long'}) : '';
};
export const commentTime = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toDateString() === new Date().toDateString()
        ? date.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'})
        : shortDate(value);
};
export const mergeComments = (current, added) => [...new Map([...current, ...added].map((item) => [item.id, item])).values()];
