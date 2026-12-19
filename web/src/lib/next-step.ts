import type { CaseView } from '@mystery-inc/shared';

/** The one thing the player should do next, worked out from the real case state. */
export type NextStep = { kind: 'call'; title: string; body: string; say: string } | { kind: 'closed'; title: string; body: string };

export function nextStep(view: CaseView): NextStep {
  if (view.result) {
    return { kind: 'closed', title: view.result.isCorrect ? 'Case closed' : 'The case is closed', body: 'Your accusation is in. Here is how it ended and what really happened.' };
  }
  const host = view.host.shortName || 'the inspector';
  const unheard = view.suspects.find((s) => !s.spokenTo);
  if (view.progress.calls === 0) {
    const first = unheard ?? view.suspects[0];
    return {
      kind: 'call',
      title: 'Call the line',
      body: `${host} picks up, tells you what happened and puts you through to anyone in the house. Start with ${first?.shortName ?? 'a suspect'}.`,
      say: first ? `${first.shortName}, please.` : 'Who are the suspects?',
    };
  }
  if (unheard) {
    return {
      kind: 'call',
      title: `Question ${unheard.shortName}`,
      body: `You haven’t heard ${unheard.shortName}’s side yet. Call and ask for them by name.`,
      say: `Put me through to ${unheard.shortName}.`,
    };
  }
  const talkative = [...view.suspects].sort((a, b) => b.hiddenStatements.length - a.hiddenStatements.length)[0];
  if (view.progress.contradictionsFound === 0 && talkative && talkative.hiddenStatements.length > 0) {
    return {
      kind: 'call',
      title: 'Catch someone in a lie',
      body: `Ask each of them where they were and when, then check their answers against each other. ${talkative.shortName} still has more to tell you. Stuck? Ask ${host} for a hint.`,
      say: `${talkative.shortName}, where were you at the time?`,
    };
  }
  const { found, total } = view.progress;
  return {
    kind: 'call',
    title: 'Name the killer',
    body: `${
      found < total ? `You have ${found} of ${total} clues and caught a lie. That is enough to accuse, or dig for the rest first.` : 'You have every clue.'
    } Call and tell ${host} who did it. They will ask you why, how and when, then make the arrest.`,
    say: 'Inspector, I think it was …',
  };
}
