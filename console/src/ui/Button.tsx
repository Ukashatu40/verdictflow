import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import styles from './Button.module.css';

type Look = 'main' | 'quiet' | 'danger';
const classes = (look: Look, className?: string) => [styles.button, styles[look], className].filter(Boolean).join(' ');

export function Button({ look = 'main', className, ...rest }: ComponentProps<'button'> & { look?: Look }) {
  return <button type="button" {...rest} className={classes(look, className)} />;
}

/** Goes somewhere but looks like a button. */
export function ButtonLink({ look = 'main', className, ...rest }: ComponentProps<typeof Link> & { look?: Look }) {
  return <Link {...rest} className={classes(look, className)} />;
}
