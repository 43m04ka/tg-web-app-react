import {useEffect} from 'react';
import {create} from 'zustand';
import {selectUserId, useSessionStore} from '../../store/useSessionStore';
import {chatRequest} from '../api/orderChat';

const useChatActivityStore = create(() => ({userId: null, ids: []}));

export const useActiveChatIds = () => {
    const userId = useSessionStore(selectUserId);
    const state = useChatActivityStore();
    return state.userId === userId ? state.ids : [];
};

export const useChatActivity = () => {
    const userId = useSessionStore(selectUserId);
    const isUser = useSessionStore((state) => state.account?.kind === 'user');
    useEffect(() => {
        useChatActivityStore.setState({userId, ids: []});
        if (!userId || !isUser) return undefined;
        const controller = new AbortController();
        let alive = true;
        let busy = false;
        const refresh = async () => {
            if (busy || document.hidden) return;
            busy = true;
            try {
                const data = await chatRequest('/summary', {signal: controller.signal});
                if (alive) useChatActivityStore.setState({userId, ids: data.activeOrderIds || []});
            } catch (error) {
                if (alive && error.status === 401) useChatActivityStore.setState({userId, ids: []});
            } finally {busy = false;}
        };
        refresh();
        const timer = setInterval(refresh, 15000);
        window.addEventListener('order-chat-changed', refresh);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            alive = false;
            controller.abort();
            clearInterval(timer);
            window.removeEventListener('order-chat-changed', refresh);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [userId, isUser]);
};
