import * as React from 'react';
import styles from './Avatar.module.scss';

export interface PersonIdentity { id: string; name: string; }

const portraits: ReadonlyArray<readonly [string, string, 'hr' | 'tech', number]> = [
  ['maya', 'Maya Reed', 'hr', 0],
  ['theo', 'Theo Bell', 'hr', 20],
  ['jo', 'Jo Ellis', 'hr', 40],
  ['ren', 'Ren Park', 'hr', 60],
  ['employee', 'Jordan', 'hr', 80],
  ['alex', 'Alex', 'hr', 100],
  ['employee-robin', 'Robin Lake', 'tech', 0],
  ['employee-devon', 'Devon Hale', 'tech', 100 / 3],
  ['employee-fern', 'Fern Wells', 'tech', 200 / 3],
  ['mina', 'Mina', 'tech', 100]
];

export function Avatar({ id, name, size = 'small' }: PersonIdentity & { size?: 'small' | 'medium' | 'large' }): React.ReactElement {
  // Host-provided names can replace fixture display names without replacing the ID.
  const portrait = portraits.find(([key, fixtureName]) => key === id && fixtureName === name);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0] || '').join('').toLocaleUpperCase();
  return <span aria-hidden="true" className={styles.avatar} data-photo={portrait ? true : undefined}
    data-sheet={portrait?.[2]} data-size={size} style={portrait ? { backgroundPosition: `${portrait[3]}% center` } : undefined}>
    {!portrait && (initials || '?')}
  </span>;
}

export function PersonLabel({ person, children }: React.PropsWithChildren<{ person: PersonIdentity }>): React.ReactElement {
  return <span className={styles.label}><Avatar {...person}/><span>{children ?? person.name}</span></span>;
}
