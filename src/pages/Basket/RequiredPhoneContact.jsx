import React from 'react';
import ContactField from './ContactField';
import style from './Basket.module.scss';

export default function RequiredPhoneContact({contact, isTouched, layout = 'auto', className = ''}) {
    if (!contact.required) return null;
    return <section className={`${style.block} ${className}`}>
        <h2 className={style.blockTitle}>Связь с вами</h2>
        <div className={style.card}>
            <ContactField channel={contact.channel} value={contact.value} isTouched={isTouched}
                onChannel={contact.setChannel} onChange={contact.setValue} layout={layout}/>
        </div>
    </section>;
}
