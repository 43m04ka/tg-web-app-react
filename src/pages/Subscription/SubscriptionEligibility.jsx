import React from 'react';
import {Link} from 'react-router-dom';
import style from './SubscriptionEligibility.module.scss';

export default function SubscriptionEligibility({checked, disabled, error, onChange}) {
    return (
        <label className={style.choice}>
            <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)}/>
            <span className={style.copy}>
                <span className={style.title}>У меня нет активной подписки и действует скидка.</span>
                <span className={style.note}>
                    Скидка доступна только без активной PS Plus. Проверить наличие скидки можно по инструкции.{' '}
                    <Link className={style.link} to="/faq/kak-proverit-nalichie-skidki-na-ps-plus-na-svoem-tureckom-indijskom-akkaunte-psn">Ссылка</Link>
                    <br/>
                    Если подписка есть — снимите галочку.
                </span>
                {error ? <span className={style.error} role="alert">{error}</span> : null}
            </span>
        </label>
    );
}
