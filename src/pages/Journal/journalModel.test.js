import {articleRoute, mergeComments, readingTime, tagsOf} from './journalModel';
import {toDraft, toPayload, validate} from '../Admin2/modules/pages/pagesModel';

test('маршруты прежних инструкций и новостей остаются прежними', () => {
    expect(articleRoute({section: 'guide', slug: 'setup'})).toBe('/faq/setup');
    expect(articleRoute({section: 'news', slug: 'launch'})).toBe('/news/launch');
    expect(articleRoute({section: 'article', slug: 'games'})).toBe('/articles/games');
});

test('пагинация не дублирует комментарии и сохраняет свежую оценку', () => {
    expect(mergeComments([{id: 'a', myVote: 0}], [{id: 'a', myVote: 1}, {id: 'b'}])).toEqual([{id: 'a', myVote: 1}, {id: 'b'}]);
    expect(tagsOf({tag: 'ps', tags: ['ps', 'игры']})).toEqual(['ps', 'игры']);
    expect(readingTime([])).toBe(1);
});

test('редактор сохраняет закрытое обсуждение, темы и оценку без потерь', () => {
    const original = {title: 'Статья', section: 'article', slug: 'test', tags: ['игры', 'подписки'], commentsEnabled: false, gameRating: {title: 'Game', platform: 'PS5', source: 'Metacritic', score: 90, url: 'https://example.com', checkedAt: '2026-01-01T10:00:00.000Z'}};
    const draft = toDraft(original);
    const payload = toPayload(draft);
    expect(payload.commentsEnabled).toBe(false);
    expect(payload.tags).toEqual(original.tags);
    expect(payload.gameRating).toEqual(original.gameRating);
    expect(validate(draft)).toEqual({});
    expect(toDraft(null, 'article').commentsEnabled).toBe(true);
    expect(toPayload({...draft, section: 'page'}).commentsEnabled).toBe(false);
    expect(validate({...draft, gameRating: {...draft.gameRating, score: 101}}).gameRating).toBeTruthy();
});
