import { describe, expect, it } from 'vitest';
import { harrowHouse } from '../src/content/harrow-house.js';
import { discover, nextHint } from '../src/modules/game/engine.js';
import { confirmation, detectIntent, matchOption } from '../src/modules/game/intent.js';
import { presentCase } from '../src/modules/game/presenter.js';
import { checkAccusation, scoreAccusation } from '../src/modules/game/scoring.js';
import { StoryBook, splitStory, validateStory } from '../src/modules/story/story-book.js';
import { storySchema } from '../src/modules/story/story.schema.js';

const story = storySchema.parse(harrowHouse);
const { content, truth } = splitStory(story);
const book = new StoryBook('story-1', content, Object.fromEntries(story.characters.map((c) => [c.slug, `id-${c.slug}`])));

/** Plays one line to a character and returns what it unlocked. */
function ask(known: Set<string>, character: string, line: string): string[] {
  const { revealed, derived } = discover(book, known, character, line);
  for (const k of [...revealed, ...derived]) known.add(k);
  return revealed;
}

describe('the Harrow House story', () => {
  it('passes schema and cross reference checks', () => {
    expect(validateStory(story)).toEqual([]);
  });

  it('can be solved by asking natural questions', () => {
    const known = book.known([]);
    expect(ask(known, 'margaret-crane', 'Where were you this evening?')).toEqual(['m-alibi']);
    expect(ask(known, 'margaret-crane', 'Tell me about his heart medication')).toEqual(['pills']);
    expect(ask(known, 'margaret-crane', "I don't think you're telling the truth")).toEqual(['m-sighting']);
    expect(ask(known, 'daniel-reyes', 'Where were you after dinner?')).toEqual(['d-alibi']);
    expect(ask(known, 'daniel-reyes', 'When did you last see Victor?')).toEqual(['d-study']);
    expect(ask(known, 'inspector', 'Can you check his phone records?')).toEqual(['call-record']);
    expect(ask(known, 'elise-moreau', 'What was Victor working on this week?')).toEqual(['audit']);
    expect(ask(known, 'elise-moreau', 'Somebody forced the study window. Was it you?')).toEqual(['e-window']);
    expect(ask(known, 'elise-moreau', 'What did you see on the desk?')).toEqual(['e-no-papers']);
    expect(ask(known, 'daniel-reyes', 'Elise says the desk was clear at 21:40. Explain the board papers.')).toEqual(['d-papers']);
    expect(['c-daniel-seen', 'c-daniel-calls', 'c-daniel-study', 'c-margaret-room', 't-papers', 't-calls-end'].filter((k) => !known.has(k))).toEqual([]);
  });

  it('does not reveal a fact to the wrong character or before its prerequisite', () => {
    const known = book.known([]);
    expect(ask(known, 'daniel-reyes', 'Tell me about his heart medication')).toEqual([]);
    expect(ask(known, 'elise-moreau', 'What did you see on the desk?')).toEqual([]);
    expect(ask(known, 'inspector', 'Check the phone records')).toEqual([]);
  });

  it('gives hints in order', () => {
    expect(nextHint(book, book.known([]))).toMatch(/medicine/);
    expect(nextHint(book, book.known(['pills']))).toMatch(/audit/);
  });

  it('scores the right accusation 100 and checks the evidence was found', () => {
    const known = book.known([...truth.keyEvidence, 'c-daniel-seen', 'c-daniel-study']);
    const answer = {
      culprit: 'daniel-reyes', motive: 'hide-fraud', method: 'digoxin-decanter', time: 't2150',
      evidence: truth.keyEvidence, contradictions: ['c-daniel-seen', 'c-daniel-study'], explanation: '',
    };
    checkAccusation(book, known, answer);
    expect(scoreAccusation(book, truth, answer).score).toBe(100);
    expect(() => checkAccusation(book, book.known([]), answer)).toThrow(/evidence/);
    const wrong = scoreAccusation(book, truth, { ...answer, culprit: 'elise-moreau', evidence: ['latch'], contradictions: [] });
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.score).toBeLessThan(50);
  });

  it('never sends private text to the website', () => {
    const view = presentCase({
      book, investigationId: 'inv', caseCode: 'K7MQ2P', status: 'active', discovered: [], found: new Map(),
      spokenTo: new Set(), calls: 0, hintsUsed: 0, phoneNumber: null, result: null,
    });
    const json = JSON.stringify(view);
    for (const secret of ['digoxin tablets from', 'Halden', 'Victor was her father', 'canonical', 'isLie', 'forty thousand', 'size six. Her']) {
      expect(json).not.toContain(secret);
    }
    expect(view.progress.total).toBeGreaterThan(10);
    const study = view.house.rooms.find((r) => r.key === 'study')!;
    expect(study.found.map((c) => c.key).sort()).toEqual(['board-papers', 'decanter', 'locked-door', 'voicemail']);
    expect(study.hidden).toBe(4);
    expect(JSON.stringify(view.house)).not.toContain('audit');
    expect(view.house.pieces.find((p) => p.slug === 'daniel-reyes')?.claimedRoom).toBe('guest-room');
    expect(view.evidence.filter((e) => typeof e.title === 'string')).toHaveLength(5);
  });
});

describe('intent detection', () => {
  const intent = (active: string, line: string) => {
    const i = detectIntent(book, active, line);
    return i.kind === 'switch' ? `switch:${i.to.slug}` : i.kind;
  };
  it('switches on natural requests', () => {
    expect(intent('inspector', 'Can I speak to Margaret please')).toBe('switch:margaret-crane');
    expect(intent('inspector', 'put me through to the assistant')).toBe('switch:elise-moreau');
    expect(intent('inspector', 'Daniel')).toBe('switch:daniel-reyes');
    expect(intent('daniel-reyes', 'take me back to the inspector')).toBe('switch:inspector');
    expect(intent('daniel-reyes', 'let me talk to his wife')).toBe('switch:margaret-crane');
  });
  it('treats mentions inside questions as questions', () => {
    expect(intent('margaret-crane', 'Did you see Daniel near the study?')).toBe('question');
    expect(intent('margaret-crane', "Who went into Daniel's room?")).toBe('question');
    expect(intent('elise-moreau', 'I want to know about Margaret and the will')).toBe('question');
    expect(intent('elise-moreau', 'talk to me about the letter')).toBe('question');
  });
  it('handles people outside the case, hints, repeats and goodbyes', () => {
    expect(intent('inspector', 'Can I speak to the butler?')).toBe('switch-unknown');
    expect(intent('inspector', "I'm stuck, any ideas?")).toBe('hint');
    expect(intent('margaret-crane', 'Sorry, say that again?')).toBe('repeat');
    expect(intent('inspector', "OK that's all for now, goodbye")).toBe('end');
    expect(intent('inspector', "What's my case code?")).toBe('case-code');
  });
  it('hears a request to start over only from the inspector, and only as a short request', () => {
    expect(intent('inspector', 'I want to start over')).toBe('restart');
    expect(intent('inspector', 'Can I get a new case please')).toBe('restart');
    expect(intent('margaret-crane', 'Start over, from the beginning')).toBe('question');
    expect(intent('inspector', 'Tell me again from the start what happened in the study before Victor locked himself in that night')).toBe('question');
  });
  it('hears an accusation only when it is made to the inspector, not when it is asked', () => {
    expect(intent('inspector', 'I think it was Daniel')).toBe('accuse');
    expect(intent('inspector', 'Daniel did it')).toBe('accuse');
    expect(intent('inspector', 'I want to accuse someone')).toBe('accuse');
    expect(intent('inspector', 'Arrest Margaret')).toBe('accuse');
    expect(intent('inspector', 'Who killed Victor?')).toBe('question');
    expect(intent('inspector', 'Is Daniel the killer?')).toBe('question');
    expect(intent('inspector', 'Put me through to Daniel')).toBe('switch:daniel-reyes');
    expect(intent('margaret-crane', 'Daniel did it')).toBe('question');
  });
  it('every suggested question on a blacked-out line really draws it out', () => {
    const all = [...book.content.statements.map((s) => s.key), ...book.content.evidence.map((e) => e.key)];
    for (const st of book.content.statements) {
      const question = /“(.+)”/.exec(st.ask ?? '')?.[1];
      expect(question, st.key).toBeTruthy();
      const known = new Set(all.filter((k) => k !== st.key));
      expect(discover(book, known, st.character, question!).revealed, st.key).toContain(st.key);
    }
  });
  it('matches what the caller says to the why, how and when answers', () => {
    const { motives, methods, times } = book.content.accusation;
    expect(matchOption(motives, 'He was stealing from the company and Victor found out')).toBe('hide-fraud');
    expect(matchOption(motives, 'She wanted the money before he changed his will')).toBe('inheritance');
    expect(matchOption(methods, 'He crushed the tablets into the brandy')).toBe('digoxin-decanter');
    expect(matchOption(methods, 'She climbed in through the window')).toBe('window-entry');
    expect(matchOption(times, 'Just before Victor locked the door')).toBe('t2150');
    expect(matchOption(times, 'At 9:50 PM')).toBe('t2150');
    expect(matchOption(times, 'I have no idea')).toBeNull();
  });
  it('reads a yes or a no to "are you sure?", with no winning a tie', () => {
    expect(confirmation('Yes please')).toBe('yes');
    expect(confirmation('yeah go ahead')).toBe('yes');
    expect(confirmation("No, let's carry on")).toBe('no');
    expect(confirmation("No don't")).toBe('no');
    expect(confirmation('yes, no, wait')).toBe('no');
    expect(confirmation('Who had the key?')).toBeNull();
  });
});
