import React, {useEffect, useRef, useState} from 'react';

export default function BannerVideo({src, poster, fit = 'cover', position = 'center'}) {
    const ref = useRef(null);
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const video = ref.current;
        if (!video || !src) return undefined;
        let disposed = false;
        let visible = false;
        let loaded = document.readyState === 'complete';
        let timer;
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => {
            if (disposed) return;
            if (!loaded || !visible || document.hidden || motion.matches) {
                video.pause();
                setReady(false);
                return;
            }
            if (!video.getAttribute('src')) video.src = src;
            video.play().catch(() => { if (!disposed) setReady(false); });
        };
        const afterLoad = () => { timer = window.setTimeout(() => { loaded = true; sync(); }, 1200); };
        if (loaded) { loaded = false; afterLoad(); }
        else window.addEventListener('load', afterLoad, {once: true});
        const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting && entry.intersectionRatio >= 0.5; sync(); }, {threshold: [0, 0.5]});
        observer.observe(video);
        document.addEventListener('visibilitychange', sync);
        motion.addEventListener('change', sync);
        return () => {
            disposed = true;
            clearTimeout(timer);
            window.removeEventListener('load', afterLoad);
            document.removeEventListener('visibilitychange', sync);
            motion.removeEventListener('change', sync);
            observer.disconnect();
            video.pause();
        };
    }, [src]);
    if (!src) return null;
    return <video key={src} ref={ref} muted loop playsInline preload="none" poster={poster || undefined}
        aria-hidden="true" onPlaying={() => setReady(true)} onError={() => setReady(false)}
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: fit,
            objectPosition: position, opacity: ready ? 1 : 0, transition: 'opacity 450ms ease', pointerEvents: 'none'}}/>;
}
