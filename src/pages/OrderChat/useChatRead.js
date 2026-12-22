import {useEffect, useRef} from 'react';
import {chatRequest} from '../../shared/api/orderChat';

export const useChatRead = ({admin, orderId, messages, scrollRef, ready}) => {
    const acknowledged = useRef({orderId, id: 0});
    useEffect(() => {
        if (!admin || !ready) return undefined;
        if (acknowledged.current.orderId !== orderId) acknowledged.current = {orderId, id: 0};
        const node = scrollRef.current;
        let stopped = false;
        let pending = false;
        const aborter = new AbortController();
        const read = async () => {
            if (stopped || pending || document.hidden || !document.hasFocus() || !node
                || node.scrollHeight - node.scrollTop - node.clientHeight >= 70) return;
            const id = Math.max(0, ...messages.filter((message) => message.sender === 'customer').map((message) => message.id));
            if (id <= acknowledged.current.id) return;
            pending = true;
            try {
                await chatRequest(`/${orderId}/read`, {admin: true, method: 'POST', body: {messageId: id}, signal: aborter.signal});
                if (!stopped) acknowledged.current.id = id;
            } catch {}
            finally {pending = false;}
        };
        let timer;
        const schedule = () => {clearTimeout(timer); timer = setTimeout(read, 300);};
        schedule();
        node?.addEventListener('scroll', schedule);
        window.addEventListener('focus', schedule);
        document.addEventListener('visibilitychange', schedule);
        return () => {
            stopped = true;
            aborter.abort();
            clearTimeout(timer);
            node?.removeEventListener('scroll', schedule);
            window.removeEventListener('focus', schedule);
            document.removeEventListener('visibilitychange', schedule);
        };
    }, [admin, orderId, messages, scrollRef, ready]);
};
