import { describe, expect, it } from 'vitest';
import type { CaseSuspect, CaseView } from '@mystery-inc/shared';
import { nextStep } from '../../web/src/lib/next-step.js';

const suspect = (shortName: string, over: Partial<CaseSuspect> = {}): CaseSuspect =>
  ({ slug: shortName.toLowerCase(), shortName, name: shortName, spokenTo: false, hiddenStatements: [], statements: [], ...over }) as CaseSuspect;

const view = (over: Partial<CaseView> = {}): CaseView =>
  ({
    host: { shortName: 'Okafor' },
    progress: { found: 2, total: 9, contradictionsFound: 0, contradictionsTotal: 2, calls: 0, hintsUsed: 0 },
    suspects: [suspect('Margaret'), suspect('Daniel'), suspect('Elise')],
    result: null,
    ...over,
  }) as CaseView;

const redacted = { redacted: true, lengthHint: 20 } as never;

describe('next step on the case page', () => {
  it('starts by telling a new player to call, naming who to ask for', () => {
    const step = nextStep(view());
    expect(step.kind).toBe('call');
    expect(step.title).toBe('Call the line');
    expect(step.kind === 'call' && step.say).toBe('Margaret, please.');
  });

  it('points at the first suspect not questioned yet', () => {
    const step = nextStep(view({ progress: { ...view().progress, calls: 1 }, suspects: [suspect('Margaret', { spokenTo: true }), suspect('Daniel'), suspect('Elise')] }));
    expect(step.title).toBe('Question Daniel');
  });

  it('asks for a lie once everyone has talked, steering to whoever has most left', () => {
    const step = nextStep(
      view({
        progress: { ...view().progress, calls: 2 },
        suspects: [suspect('Margaret', { spokenTo: true }), suspect('Daniel', { spokenTo: true, hiddenStatements: [redacted, redacted] }), suspect('Elise', { spokenTo: true, hiddenStatements: [redacted] })],
      }),
    );
    expect(step.title).toBe('Catch someone in a lie');
    expect(step.body).toContain('Daniel still has more');
  });

  it('sends the player to name the killer on the call once a lie is caught', () => {
    const step = nextStep(
      view({
        progress: { ...view().progress, calls: 2, contradictionsFound: 1 },
        suspects: [suspect('Margaret', { spokenTo: true }), suspect('Daniel', { spokenTo: true, hiddenStatements: [redacted] }), suspect('Elise', { spokenTo: true })],
      }),
    );
    expect(step.kind).toBe('call');
    expect(step.title).toBe('Name the killer');
    expect(step.body).toContain('2 of 9 clues');
    expect(step.body).toContain('why, how and when');
  });

  it('shows the verdict once the case is closed', () => {
    expect(nextStep(view({ result: { isCorrect: true } as CaseView['result'] })).kind).toBe('closed');
  });
});
