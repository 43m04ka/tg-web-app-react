import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import CashbackControl, {useCashback} from './CashbackControl';
import {fetchLoyalty} from '../../api/loyalty';
import {useSessionStore} from '../../../store/useSessionStore';
import {activeContacts, additionalContactsText, additionalContactsValid} from '../../../pages/Basket/AdditionalContacts';

jest.mock('../../api/loyalty', () => ({fetchLoyalty: jest.fn()}));
jest.mock('../../../store/useSessionStore', () => ({useSessionStore: jest.fn()}));

let root, container, current;
let account;
const summary = (balance = '123450', spendBp = 5000) => ({balanceKopecks: balance, settings: {spendBp}});
function Checkout({total = 1590, promo, onSelect}) {
    current = useCashback(total, {promo, onSelect});
    return <CashbackControl cashback={current}/>;
}
const render = async (total = 1590) => act(async () => root.render(<Checkout total={total}/>));
const toggle = () => act(() => container.querySelector('input').click());

test('применение промокода снимает кешбэк, выбор кешбэка убирает промокод', async () => {
    const clear = jest.fn();
    await render();
    toggle();
    expect(current.value).toBe(795);
    await act(async () => root.render(<Checkout promo={{name: 'SALE'}} onSelect={clear}/>));
    expect(current.value).toBe(0);
    expect(container.querySelector('input').checked).toBe(false);
    toggle();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(current.value).toBe(0);
    await act(async () => root.render(<Checkout onSelect={clear}/>));
    expect(current.value).toBe(795);
});

beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    account = {id: 10, kind: 'user'};
    useSessionStore.mockImplementation((selector) => selector({account}));
    fetchLoyalty.mockResolvedValue(summary());
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});
afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.clearAllMocks();
});

test('checkbox applies and cancels allowed cashback', async () => {
    await render();
    expect(current.value).toBe(0);
    toggle();
    expect(current.value).toBe(795);
    expect(current.total).toBe(795);
    expect(container.querySelector('input').checked).toBe(true);
    toggle();
    expect(current.value).toBe(0);
    expect(current.total).toBe(1590);
});

test('checked cashback follows a changing order total and keeps at least one ruble payable', async () => {
    fetchLoyalty.mockResolvedValue(summary('123450', 10000));
    await render();
    toggle();
    expect(current.value).toBe(1234);
    await render(400);
    expect(current.value).toBe(399);
    expect(current.total).toBe(1);
    await render(900);
    expect(current.value).toBe(899);
});

test.each(['0', '-100'])('nonpositive balance %s hides the block', async (balance) => {
    fetchLoyalty.mockResolvedValue(summary(balance));
    await render();
    expect(container.querySelector('section')).toBeNull();
    expect(current.value).toBe(0);
});

test('zero spending limit disables the checkbox', async () => {
    fetchLoyalty.mockResolvedValue(summary('123450', 0));
    await render();
    expect(container.querySelector('input').disabled).toBe(true);
    expect(current.value).toBe(0);
});

test('guest does not load or spend cashback', async () => {
    account = {id: 11, kind: 'guest'};
    await render();
    expect(fetchLoyalty).not.toHaveBeenCalled();
    expect(container.querySelector('section')).toBeNull();
});

test('hidden unfinished additional contacts do not invalidate or enter chat orders', () => {
    const contacts = [{channel: 'phone', value: ''}];
    expect(activeContacts(contacts, 'chat')).toEqual([]);
    expect(additionalContactsValid(contacts, 'chat')).toBe(true);
    expect(additionalContactsText(contacts, 'chat')).toEqual([]);
    expect(additionalContactsValid(contacts, 'telegram')).toBe(false);
});
