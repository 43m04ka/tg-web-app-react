import {useRef} from 'react';

export const useCheckoutRequest = () => {
    const current = useRef(null);
    const busy = useRef(false);
    return {
        begin(payload) {
            if (busy.current) return null;
            busy.current = true;
            const signature = JSON.stringify(payload);
            if (!current.current || current.current.signature !== signature) current.current = {signature, key: window.crypto.randomUUID().replace(/-/g, '')};
            return {...payload, checkoutKey: current.current.key};
        },
        finish() {busy.current = false;},
        clear() {current.current = null;},
    };
};
