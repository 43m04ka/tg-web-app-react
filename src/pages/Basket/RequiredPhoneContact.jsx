import React from 'react';
import ContactField from './ContactField';
import {PHONE_CHANNELS} from '../../shared/lib/orderContact';
import style from './Basket.module.scss';

export default function RequiredPhoneContact({contact, isTouched}) {
    if (!contact.required) return null;
    return <section className={style.block}>
        <h2 className={style.blockTitle}>Связь с вами</h2>
        <div className={style.card}>
            <p className={style.hint}>Ваш @username Telegram недоступен. Укажите телефон или WhatsApp для связи с вами.</p>
            <ContactField channel={contact.channel} value={contact.value} isTouched={isTouched}
                allowedChannels={PHONE_CHANNELS} onChannel={contact.setChannel} onChange={contact.setValue}/>
        </div>
    </section>;
}
