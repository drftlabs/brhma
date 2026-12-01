import { Fragment } from 'react';
/** A new line typed in the editor becomes a new line on the page. */
export const lines = (value) => String(value || '').split('\n').map((part, i) => <Fragment key={i}>{i > 0 && <br />}{part}</Fragment>);
