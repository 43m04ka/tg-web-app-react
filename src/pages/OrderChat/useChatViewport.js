import {useEffect, useState} from 'react';

const viewport = () => ({height: window.visualViewport?.height || window.innerHeight, top: window.visualViewport?.offsetTop || 0});

export const useChatViewport = () => {
    const [size, setSize] = useState(viewport);
    useEffect(() => {
        let frame;
        const update = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => setSize(viewport()));
        };
        window.addEventListener('resize', update);
        window.visualViewport?.addEventListener('resize', update);
        window.visualViewport?.addEventListener('scroll', update);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', update);
            window.visualViewport?.removeEventListener('resize', update);
            window.visualViewport?.removeEventListener('scroll', update);
        };
    }, []);
    return {'--chat-viewport-height': `${size.height}px`, '--chat-viewport-top': `${size.top}px`};
};
