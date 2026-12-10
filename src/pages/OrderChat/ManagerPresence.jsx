import React, {useEffect, useMemo, useState} from 'react';
import {managerStatus} from './managerStatus';
import style from './ManagerPresence.module.scss';

export default function ManagerPresence({presence}) {
    const [now, setNow] = useState(Date.now);
    const clock = useMemo(() => ({receivedAt: Date.now(), serverAt: Date.parse(presence?.serverTime)}), [presence]);
    useEffect(() => {const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer);}, []);
    const current = Math.max(Date.now(), now);
    const status = managerStatus(presence, Number.isFinite(clock.serverAt) ? clock.serverAt + current - clock.receivedAt : current);
    return <div className={style.presence} role="status" aria-label="Статус менеджера">
        <span className={style.state} data-online={status.online}><i/>{status.label}</span>
        {status.outsideHours && !status.online ? <span className={style.hours}>Выдаём с 10:00 до 22:00 МСК</span> : null}
    </div>;
}
