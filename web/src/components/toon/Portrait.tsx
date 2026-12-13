import type { CharacterLook } from '@mystery-inc/shared';
import { useId } from 'react';
import { drawCharacter, type Expression } from '@/lib/toon/draw';

/**
 * A still cartoon portrait drawn from the character's look (no WebGL, so a page can show many).
 * Without a look it falls back to a flat silhouette with the first letter of their name.
 */
export function Portrait({ look, name, expression = 'neutral', className = '', decorative = false }: { look: CharacterLook | null; name: string; expression?: Expression; className?: string; decorative?: boolean }) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  if (!look) {
    return (
      <span role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : name} className={`grid place-items-center bg-lilac ${className}`}>
        <span className="display text-[2.5rem] text-ink">{name[0]}</span>
      </span>
    );
  }
  // Markup comes from our own drawer: enums and colours checked against a hex pattern, no user text.
  const svg = drawCharacter(look, { expression, id: `p${id}`, title: decorative ? undefined : name });
  return <span className={`block [&>svg]:h-full [&>svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
