import React from 'react';
import {useNavigate} from 'react-router-dom';
import ChatIndicator from '../../shared/ui/ChatIndicator/ChatIndicator';
import {BubbleIcon, ChevronIcon} from './ChatIcons';
import style from './OrderChatLink.module.scss';

export default function OrderChatLink({orderId, active}) {
    const navigate = useNavigate();
    return <button type="button" className={style.link} data-active={active} aria-label={`В чат заказа №${orderId}`} onClick={() => navigate(`/orders/${orderId}`)}>
        <span className={style.icon}><BubbleIcon/></span><strong>В чат заказа</strong>
        {active ? <span className={style.active}><ChatIndicator/><span>Активен</span></span> : null}
        <ChevronIcon className={style.arrow}/>
    </button>;
}
