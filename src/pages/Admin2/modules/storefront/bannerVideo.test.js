import {toDraft, toPayload} from './bannerModel';
import {toFormValues, toBlockPayload} from './blockKinds';

test.each(['product', 'custom'])('video and poster survive editing %s banner', (type) => {
    const banner = {type, data: {productId: 12, videoUrl: '/movie.mp4', poster: '/cover.webp'}};
    const payload = toPayload(toDraft(banner));
    expect(payload.data.videoUrl).toBe('/movie.mp4');
    expect(payload.data.poster).toBe('/cover.webp');
});
test('body banner keeps video, poster and original image', () => {
    const block = {type: 'banner-clickable', url: '/old.jpg', videoUrl: '/movie.mp4', poster: '/cover.webp', path: '/catalog/games'};
    const payload = toBlockPayload(toFormValues(block));
    expect(payload).toMatchObject(block);
});
