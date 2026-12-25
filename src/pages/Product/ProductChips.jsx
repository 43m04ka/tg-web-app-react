import React, {useLayoutEffect, useRef, useState} from 'react';
import {hapticImpact} from '../../shared/lib/haptic';
import {consoleIcon} from '../../shared/lib/region';
import style from './Product.module.scss';

const VISIBLE_LIMIT = 3;

export default function ProductChips({chips, platformCount = 0}) {
    const [isOpen, setIsOpen] = useState(false);
    const [height, setHeight] = useState(null);

    const innerRef = useRef(null);

    useLayoutEffect(() => {
        setIsOpen(false);
    }, [chips.length]);

    useLayoutEffect(() => {
        setHeight(innerRef.current?.scrollHeight || 0);
    }, [isOpen, chips]);

    if (chips.length === 0) return null;

    const isCollapsible = chips.length > VISIBLE_LIMIT + 1;
    const visible = isCollapsible && !isOpen ? chips.slice(0, VISIBLE_LIMIT) : chips;

    const toggle = () => {
        hapticImpact('light');
        setIsOpen((prev) => !prev);
    };

    return (
        <div className={style.chipsBox} style={height === null ? undefined : {height: `${height}px`}}>
            <div className={style.chips} ref={innerRef}>
                {visible.map((chip, index) => {
                    const isRevealed = isOpen && index >= VISIBLE_LIMIT;
                    const icon = index < platformCount ? consoleIcon(chip) : null;

                    return (
                        <span
                            key={`${chip}-${index}`}
                            className={`${style.chip} ${isRevealed ? style.chipRevealed : ''}`}
                            style={isRevealed
                                ? {animationDelay: `${Math.min(index - VISIBLE_LIMIT, 8) * 32}ms`}
                                : undefined}
                        >
                            {icon ? <img className={style.chipConsoleIcon} src={icon} alt="" aria-hidden="true"/> : null}
                            {chip}
                        </span>
                    );
                })}

                {isCollapsible ? (
                    <button type="button" className={`${style.chip} ${style.chipToggle}`} onClick={toggle}>
                        <span>{isOpen ? 'Свернуть' : `Ещё ${chips.length - VISIBLE_LIMIT}`}</span>
                        <svg
                            className={`${style.chipChevron} ${isOpen ? style.chipChevronUp : ''}`}
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path d="m6 9.5 6 6 6-6" stroke="currentColor" strokeWidth="2.4"
                                  strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                    </button>
                ) : null}
            </div>
        </div>
    );
}
