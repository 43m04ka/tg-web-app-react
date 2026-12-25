import {useEffect, useState} from 'react';
import {searchProducts} from './api';

export const CONSOLE_FILTERS = [
    {value: '', title: 'Все платформы'},
    {value: 'xbox', title: 'Xbox'},
    {value: 'ps', title: 'PlayStation'},
];

export default function usePopularSearch(query, consoleType) {
    const search = query.trim();
    const key = JSON.stringify([search, consoleType]);
    const [state, setState] = useState({found: [], loading: false, error: null});
    useEffect(() => {
        if (search.length < 2) {
            setState({found: [], loading: false, error: null});
            return undefined;
        }
        const controller = new AbortController();
        setState({key, found: [], loading: true, error: null});
        const timer = setTimeout(async () => {
            try {
                const found = await searchProducts(search, consoleType, controller.signal);
                if (!controller.signal.aborted) setState({key, found, loading: false, error: null});
            } catch (error) {
                if (!controller.signal.aborted) setState({key, found: [], loading: false, error: error.message || 'Ошибка поиска'});
            }
        }, 350);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [search, consoleType, key]);
    return search.length < 2 ? {found: [], loading: false, error: null} : state.key === key ? state : {found: [], loading: true, error: null};
}
