import React from 'react';
import style from './ChatIndicator.module.scss';

export default function ChatIndicator({floating = false}) {
    return <span className={`${style.dot} ${floating ? style.floating : ''}`} role="img" aria-label="Есть активный чат"/>;
}
