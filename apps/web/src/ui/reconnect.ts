import { createContext } from 'react';

/** Google sign-in that renews a channel. Revenue access must be asked for again, or the new token comes without it. */
export const reconnectHref = (revenueAccess: boolean) => `/auth/google/start?choose=1${revenueAccess ? '&revenue=1' : ''}`;

/** The Reconnect link for the channel on screen, set by the Shell. */
export const ReconnectHref = createContext(reconnectHref(false));
