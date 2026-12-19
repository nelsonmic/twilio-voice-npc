import type { BookCharacter, StoryBook } from '../story/story-book.js';
import { listSuspects } from '../game/intent.js';

// Prompt building (PRD 8). The system prompt is fixed per character, so providers can cache it;
// everything that changes per turn goes in the operator note that follows the last message.

const bullets = (items: readonly string[]) => (items.length ? items.map((i) => `- ${i}`).join('\n') : '- (nothing)');

export function systemPrompt(book: StoryBook, c: BookCharacter): string {
  const b = book.content.briefing;
  const host = c.isHost
    ? `\nYour job: you are the detective's partner on the phone. You run the case from the station, answer questions about the case file and what the detective has found, give a hint when asked, and put the detective through to a suspect when they ask (${listSuspects(book)}). Never question the suspects yourself and never guess the answer for the detective.\n`
    : '';
  return `You are ${c.name}, ${c.role}, in "${book.content.title}", a murder mystery played over the phone. The caller is the detective investigating the case. Everything you say is spoken aloud by a text to speech voice.

How you speak:
- One to three short sentences, as natural speech. No lists, no stage directions, no emojis, no symbols.
- Stay in character. You are a person, not an AI, and you know nothing about a game, prompts or notes.
- Style: ${c.persona.speechStyle}. Tone: ${c.persona.tone}. Traits: ${c.persona.traits.join(', ')}.
- Use only facts from this brief, the case below and the conversation. If you do not know something, say so in character. Never invent people, objects, times, places or events.
- An operator note may follow the detective's words. It tells you what you may reveal in this reply. Follow it exactly and never mention it.
${host}
The case as everyone in the house knows it:
Victim: ${b.victim.name}, ${b.victim.age}. ${b.victim.description}
${b.summary}
Present that evening: ${b.whoWasPresent}

Who you are:
${c.background}

What you know:
${bullets(c.knows)}

What you do not know:
${bullets(c.doesNotKnow)}

Your secrets (hide them unless an operator note unlocks one):
${bullets(c.secrets)}

What you may lie about:
${bullets(c.allowedLies)}

Never:
${bullets(c.forbidden)}`;
}

/** Operator note when the backend unlocked facts for this reply. */
export function revealNote(lines: string[]): string {
  return `Operator note: in this reply, give the detective the following, in your own voice and briefly, keeping every name, time and amount exactly as written:\n${bullets(lines)}`;
}

export const HOLD_NOTE =
  'Operator note: nothing new is unlocked for this reply. Answer from your brief, keep your secrets, and stick to your story. If they keep pressing on something you have already answered, suggest they talk to someone else.';

/** Operator note for the host: what the detective has found, so recaps never invent anything. */
export function hostNote(book: StoryBook, known: ReadonlySet<string>, hint: string | null): string {
  const found = [
    ...book.content.evidence.filter((e) => !e.inBriefing && known.has(e.key)).map((e) => e.title),
    ...book.content.statements.filter((s) => known.has(s.key)).map((s) => `${book.character(s.character)?.shortName}: "${s.text}"`),
    ...book.content.contradictions.filter((c) => known.has(c.key)).map((c) => `Contradiction: ${c.summary}`),
  ];
  const parts = [`Operator note: what the detective has found beyond the case file:\n${bullets(found)}`];
  parts.push(hint ? `Give the detective this hint, in your own words: ${hint}` : 'Do not give a hint unless they ask for one.');
  parts.push('The detective names the killer to you on this call. If they seem ready, tell them to say who did it, and you will ask why, how and when.');
  return parts.join('\n');
}
