import type { ReactNode } from 'react';

type Props = {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  size?: 'hero' | 'wide' | 'third' | 'quarter' | 'default';
  children?: ReactNode;
};

/** Kennzahl: Wert dominiert, Beschriftung klein darüber, Kontext klein darunter. */
export function Stat({ label, value, unit, sub, size = 'default', children }: Props) {
  const cls = size === 'default' ? 'stat' : `stat stat--${size}`;
  return (
    <article className={cls}>
      <p className="stat-label">{label}</p>
      <p className="stat-value">
        {value}
        {unit && <span className="stat-unit"> {unit}</span>}
      </p>
      {sub && <p className="stat-sub">{sub}</p>}
      {children}
    </article>
  );
}
