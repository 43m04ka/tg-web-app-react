import React from 'react';
import {Link} from 'react-router-dom';
import {useTextPageLinks} from '../../textPages/useTextPages';
import {textPageRoute} from '../../textPages/textPageModel';

export const PRIVACY_URL = '/info/privacy';
export const OFFER_URL = '/info/terms';

export default function LegalNote({action, className, internal = false}) {
    const legalLink = (url, label) => internal
        ? <Link to={url}>{label}</Link>
        : <a href={url} target="_blank" rel="noreferrer">{label}</a>;
    const pages = useTextPageLinks();
    const returns = pages.find((page) => /возврат/i.test(page.title));
    return (
        <p className={className}>
            Нажимая кнопку «{action}» Вы соглашаетесь с условиями{' '}
            {legalLink(PRIVACY_URL, 'Политики конфиденциальности')}
            {', '}
            {legalLink(OFFER_URL, 'Пользовательского соглашения')}
            {', '}
            {returns ? legalLink(textPageRoute(returns), 'Политики возвратов') : 'Политики возвратов'}
        </p>
    );
}
