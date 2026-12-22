import React, {act, useLayoutEffect, useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {useChatRead} from './useChatRead';
import {chatRequest} from '../../shared/api/orderChat';

jest.mock('../../shared/api/orderChat', () => ({chatRequest: jest.fn()}));
let root, container, hidden, focused;
const messages = [{id:10,sender:'customer'},{id:11,sender:'manager'}];
function Chat({admin=true, atBottom=true, items=messages}) {
    const scrollRef=useRef(null);
    useLayoutEffect(() => {
        Object.defineProperty(scrollRef.current,'scrollHeight',{configurable:true,value:1000});
        Object.defineProperty(scrollRef.current,'clientHeight',{configurable:true,value:200});
        scrollRef.current.scrollTop=atBottom ? 800 : 0;
    },[atBottom]);
    useChatRead({admin,orderId:1,messages:items,scrollRef,ready:true});
    return <div ref={scrollRef}/>;
}
const render = async (props={}) => {
    await act(async () => root.render(<Chat {...props}/>));
    await act(async () => jest.advanceTimersByTime(350));
};
beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT=true;
    jest.useFakeTimers();hidden=false;focused=true;
    jest.spyOn(document,'hidden','get').mockImplementation(()=>hidden);
    jest.spyOn(document,'hasFocus').mockImplementation(()=>focused);
    chatRequest.mockResolvedValue({ok:true});
    container=document.createElement('div');document.body.appendChild(container);root=createRoot(container);
});
afterEach(()=>{act(()=>root.unmount());container.remove();jest.restoreAllMocks();jest.clearAllMocks();jest.useRealTimers();});

test('открытый видимый чат подтверждает последнее отображённое сообщение покупателя один раз',async()=>{
    await render();expect(chatRequest).toHaveBeenCalledWith('/1/read',expect.objectContaining({admin:true,method:'POST',body:{messageId:10}}));
    await act(async()=>{window.dispatchEvent(new Event('focus'));jest.advanceTimersByTime(350);});
    expect(chatRequest).toHaveBeenCalledTimes(1);
});
test('фоновая вкладка не помечает чтение до возвращения фокуса',async()=>{
    hidden=true;await render();expect(chatRequest).not.toHaveBeenCalled();
    hidden=false;focused=false;await act(async()=>{document.dispatchEvent(new Event('visibilitychange'));jest.advanceTimersByTime(350);});
    expect(chatRequest).not.toHaveBeenCalled();
    focused=true;await act(async()=>{window.dispatchEvent(new Event('focus'));jest.advanceTimersByTime(350);});
    expect(chatRequest).toHaveBeenCalledTimes(1);
});
test('чтение старой истории не помечает новые сообщения до прокрутки вниз',async()=>{
    await render({atBottom:false});expect(chatRequest).not.toHaveBeenCalled();
    container.firstChild.scrollTop=800;
    await act(async()=>{container.firstChild.dispatchEvent(new Event('scroll'));jest.advanceTimersByTime(350);});
    expect(chatRequest).toHaveBeenCalledTimes(1);
});
test('покупатель не отправляет отметку прочтения администратора',async()=>{
    await render({admin:false});expect(chatRequest).not.toHaveBeenCalled();
});
