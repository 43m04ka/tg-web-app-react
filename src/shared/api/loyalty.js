import {request} from './client';

export const fetchLoyalty = (before, signal) => request('/api/loyalty', {query: {before}, signal, retries: 0});
export const fetchInvited = (before, signal) => request('/api/loyalty/invited', {query: {before}, signal, retries: 0});
export const captureReferral = (token, signal) => request('/api/loyalty/referral', {method: 'POST', body: {token}, signal, retries: 0});
