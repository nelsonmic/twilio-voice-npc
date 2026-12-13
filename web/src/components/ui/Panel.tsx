import type { ReactNode } from 'react';

type Tone = 'cream' | 'night' | 'paper';

/**
 * The illustrated panel every screen is built from: cream paper, thick ink line, and an optional
 * gold label tab sitting on its top edge (like "Case objectives" in the reference).
 */
export function Panel({
  title,
  titleId,
  icon,
  tone = 'cream',
  className = '',
  bodyClassName = '',
  children,
  as: Tag = 'section',
}: {
  title?: ReactNode;
  titleId?: string;
  icon?: ReactNode;
  tone?: Tone;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
  as?: 'section' | 'div' | 'article' | 'aside';
}) {
  const fill = tone === 'night' ? 'bg-night-deep text-cream' : tone === 'paper' ? 'bg-paper' : 'bg-cream';
  return (
    <Tag aria-labelledby={title && titleId ? titleId : undefined} className={`relative ${title ? 'mt-5' : ''} ${className}`}>
      {title ? (
        <h2
          id={titleId}
          className="absolute -top-5 left-4 z-10 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-control border-[3px] border-ink bg-gold px-4 py-1 text-[1.25rem] text-ink shadow-[0_3px_0_var(--ink)] sm:text-[1.375rem]"
        >
          {icon}
          <span className="truncate">{title}</span>
        </h2>
      ) : null}
      <div className={`rounded-card border-[3px] border-ink shadow-[0_5px_0_var(--ink)] ${fill} ${title ? 'pt-8' : ''} ${bodyClassName || 'p-4 sm:p-5'}`}>{children}</div>
    </Tag>
  );
}
