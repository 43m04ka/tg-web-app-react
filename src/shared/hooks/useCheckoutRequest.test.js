import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {useCheckoutRequest} from './useCheckoutRequest';

let root, node, request;
function Probe() {request = useCheckoutRequest(); return null;}
beforeEach(() => {
    let counter = 0;
    Object.defineProperty(window, 'crypto', {configurable: true, value: {randomUUID: () => `00000000-0000-0000-0000-${String(++counter).padStart(12, '0')}`}});
    node = document.createElement('div');
    document.body.appendChild(node);
    root = createRoot(node);
    act(() => root.render(<Probe/>));
});
afterEach(() => {act(() => root.unmount()); node.remove();});

test('double click is blocked and retry preserves the order key across rerenders', () => {
    const body = {cashbackRub: 100, pageId: 20};
    const first = request.begin(body);
    expect(request.begin(body)).toBeNull();
    request.finish();
    act(() => root.render(<Probe/>));
    expect(request.begin(body)).toEqual(first);
});

test('editing the order or closing a completed flow starts a new request', () => {
    const first = request.begin({cashbackRub: 100});
    request.finish();
    const second = request.begin({cashbackRub: 50});
    expect(second.checkoutKey).not.toBe(first.checkoutKey);
    request.finish(); request.clear();
    expect(request.begin({cashbackRub: 50}).checkoutKey).not.toBe(second.checkoutKey);
});
