import { useContext } from 'react';
import type { ApiError } from '@viewproof/core';
import { ReconnectHref } from './reconnect';

export function ErrorNote(props: { error: ApiError }) {
  const { error } = props;
  const reconnect = useContext(ReconnectHref);
  if (error.error === 'reconnect') {
    return <div className="banner"><span style={{ flex: 1 }}>{error.message}</span><a className="btn pri" href={reconnect}>Reconnect</a></div>;
  }
  if (error.error === 'gone') {
    return <div className="banner"><span style={{ flex: 1 }}>{error.message}</span><a className="btn" href="/account">Remove it</a></div>;
  }
  return <p className="empty">Couldn't load this from YouTube: {error.message}</p>;
}
