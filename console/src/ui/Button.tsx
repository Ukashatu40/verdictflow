import type { ComponentProps } from 'react';
import styles from './Button.module.css';

export function Button({ look = 'main', className, ...rest }: ComponentProps<'button'> & { look?: 'main' | 'quiet' }) {
  return <button type="button" {...rest} className={[styles.button, styles[look], className].filter(Boolean).join(' ')} />;
}
