import React from 'react';
import AdminShell from './shell/AdminShell';
import LoginScreen from './shell/LoginScreen';
import {useAppInsets} from '../../shared/hooks/useAppInsets';
import {useChatViewport} from '../OrderChat/useChatViewport';
import Toaster from './ui/Toaster';
import ConfirmHost from './ui/ConfirmHost';
import {useSession} from './platform/session';
import {useTheme} from './shell/theme/useTheme';
import './shell/theme/tokens.scss';
import style from './Admin2.module.scss';

export default function Admin2() {
    const session = useSession();
    const {contentSafeAreaInset, safeAreaInset} = useAppInsets();
    const viewport = useChatViewport();
    const {theme, toggle} = useTheme();

    return (
        <div className={style.root} data-a2-root data-a2-theme={theme} style={{...viewport, '--a2-safe-top': `${contentSafeAreaInset.top}px`, '--a2-safe-bottom': `${safeAreaInset.bottom}px`}}>

                {session && !session.reconfirm
                    ? <AdminShell theme={theme} onToggleTheme={toggle}/>
                    : <LoginScreen key={session?.reconfirm ? 'reconfirm' : 'login'} reconfirm={Boolean(session?.reconfirm)}/>}

                <Toaster/>
                <ConfirmHost/>

        </div>
    );
}
