import React from 'react';
import {Inbox} from '../../../OrderChat/OrderChats';
import {usePageHeader} from '../../shell/pageHeader';

export default function MessengerScreen() {
    usePageHeader('Мессенджер');
    return <Inbox embedded/>;
}
