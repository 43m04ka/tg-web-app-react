import {useState} from 'react';
import {formatContact, isContactValid} from '../../pages/Basket/cartModel';
import {nativeContact, needsPhoneContact} from '../lib/orderContact';

export const useOrderContact = (user, platform, email) => {
    const [channel, setChannel] = useState('whatsapp');
    const [value, setValue] = useState('');
    const required = needsPhoneContact(user, platform);
    const valid = !required || (['whatsapp', 'phone'].includes(channel) && isContactValid(channel, value));
    const contact = required ? formatContact(channel, value) : nativeContact(user) || `Почта: ${email.trim()}`;
    return {required, valid, contact, channel, value, setChannel, setValue};
};
