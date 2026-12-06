import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import styles from './Button.module.css';

export type ButtonVariant = 'truth' | 'dare' | 'accent' | 'success' | 'ghost';

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size'> {
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  block?: boolean;
  icon?: ComponentChildren;
}

export function Button({
  variant = 'ghost',
  size = 'lg',
  block = false,
  icon,
  children,
  class: className,
  type = 'button',
  ...rest
}: ButtonProps) {
  const cls = [styles.btn, styles[variant], styles[size], block && styles.block, className]
    .filter(Boolean)
    .join(' ');
  return (
    <button type={type} class={cls} {...rest}>
      {icon && <span class={styles.icon} aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
