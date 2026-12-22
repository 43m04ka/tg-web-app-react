import {useCallback, useEffect, useLayoutEffect, useState} from 'react';

export const useScrollEdges = (ref, axis, content, enabled) => {
    const [edges, setEdges] = useState({before: false, after: false});
    const update = useCallback(() => {
        const node = ref.current;
        if (!node) return;
        const position = axis === 'x' ? node.scrollLeft : node.scrollTop;
        const extent = axis === 'x' ? node.scrollWidth - node.clientWidth : node.scrollHeight - node.clientHeight;
        const before = position > 1;
        const after = extent - position > 1;
        setEdges((current) => current.before === before && current.after === after ? current : {before, after});
    }, [ref, axis]);

    useLayoutEffect(update, [update, content, enabled]);
    useEffect(() => {
        const node = ref.current;
        if (!enabled || !node) return undefined;
        node.addEventListener('scroll', update, {passive: true});
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
        observer?.observe(node);
        window.addEventListener('resize', update);
        update();
        return () => {node.removeEventListener('scroll', update); observer?.disconnect(); window.removeEventListener('resize', update);};
    }, [update, enabled, ref]);
    return {...edges, update};
};
