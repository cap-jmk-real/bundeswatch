import type { ReactNode } from 'react';

type Props = {
  label: string;
  children: ReactNode;
  open?: boolean;
  wide?: boolean;
};

/** Aufklappbarer Zusatztext (Fortschreitende Offenlegung): Erklärungen bleiben erreichbar, ohne die Seite zu füllen. */
export function Disclosure({ label, children, open, wide }: Props) {
  return (
    <details className="more" open={open}>
      <summary>{label}</summary>
      <div className={wide ? 'more-body more-body--wide' : 'more-body'}>{children}</div>
    </details>
  );
}
