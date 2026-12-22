import {useState} from 'react';
import {formatContact, isContactValid} from '../../pages/Basket/cartModel';

export const useOrderContact = (user, platform, email) => {
    const [channel, setChannel] = useState('chat');
    const [value, setValue] = useState(user?.username || '');
    const required = true;
    const valid = isContactValid(channel, value);
    const contact = formatContact(channel, value);
    return {required, valid, contact, channel, value, setChannel, setValue};
};
