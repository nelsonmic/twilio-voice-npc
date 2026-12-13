import type { CaseView, CharacterLook } from '@mystery-inc/shared';
import type { Expression } from '@/lib/toon/draw';
import { expressionFor, formatFoundIn } from '@/lib/format';

/** One thing a character said, ready for the dialogue box. */
export interface Line {
  key: string;
  speaker: string;
  slug: string;
  look: CharacterLook | null;
  text: string;
  expression: Expression;
  note: string;
}

/**
 * What the dialogue box can play back: every statement found so far, newest first. Before
 * anything is found, the inspector explains how to start.
 */
export function dialogueLines(view: CaseView, phone: string | null | undefined): Line[] {
  const lines: Line[] = view.suspects
    .flatMap((s) =>
      s.statements.map((st) => ({
        key: st.key,
        speaker: s.shortName,
        slug: s.slug,
        look: s.look,
        text: st.text,
        expression: expressionFor(st.statementType),
        note: formatFoundIn(st.found, 'On a call'),
        at: st.found?.at ?? '',
      })),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ at: _at, ...line }) => line);
  if (lines.length) return lines;
  const name = view.host.shortName;
  return [
    {
      key: 'host-start',
      speaker: name,
      slug: view.host.slug,
      look: view.host.look,
      text: phone
        ? `Ring me on ${phone}, detective. Ask for Margaret, Daniel or Elise by name and I’ll put you through. Whatever they let slip lands on this board.`
        : 'Ring the line, detective. Ask for anyone by name and I’ll put you through. Whatever they let slip lands on this board.',
      expression: 'smile',
      note: 'Your partner on the case',
    },
  ];
}

/** A suspect's own first words, for when you pick their photo before they've said anything new. */
export function introLine(view: CaseView, slug: string): Line | null {
  const s = view.suspects.find((x) => x.slug === slug);
  if (!s) return null;
  return { key: `intro-${slug}`, speaker: s.shortName, slug, look: s.look, text: s.initialStatement, expression: 'neutral', note: 'First statement to the police' };
}
