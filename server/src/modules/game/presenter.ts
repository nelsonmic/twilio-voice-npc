import {
  redact,
  type AccusationForm,
  type CaseContradiction,
  type CaseEvidence,
  type CaseHouse,
  type CaseResult,
  type CaseSuspect,
  type CaseTimelineEvent,
  type CaseView,
  type FoundIn,
  type InvestigationStatus,
  type StoryPreview,
} from '@mystery-inc/shared';
import type { StoryBook } from '../story/story-book.js';

// Builds what the website may see (PRD 10.1, 11.3). The single place where story text crosses
// to the browser: undiscovered text is replaced by a Redacted bar, and nothing private (secrets,
// canonical meanings, lies, the truth) is ever copied out.

export interface PresentInput {
  book: StoryBook;
  investigationId: string;
  caseCode: string;
  status: InvestigationStatus;
  discovered: readonly string[];
  /** When and from whom each key was found. */
  found: ReadonlyMap<string, FoundIn>;
  spokenTo: ReadonlySet<string>;
  calls: number;
  hintsUsed: number;
  phoneNumber: string | null;
  result: CaseResult | null;
}

/** The case view without accessExpiresAt, which CaseService adds (it depends on settings, not the story). */
export function presentCase(input: PresentInput): Omit<CaseView, 'accessExpiresAt'> {
  const { book } = input;
  const known = book.known(input.discovered);
  const found = (key: string) => input.found.get(key) ?? null;
  const nameOf = (slug: string) => book.character(slug)?.shortName ?? slug;

  const suspects: CaseSuspect[] = book.suspects.map((c) => {
    const all = book.content.statements.filter((s) => s.character === c.slug);
    return {
      slug: c.slug,
      name: c.name,
      shortName: c.shortName,
      role: c.role,
      relationshipToVictim: c.relationshipToVictim,
      description: c.description,
      portraitUrl: c.portraitUrl ?? null,
      look: c.look ?? null,
      initialStatement: c.initialStatement,
      claimedWhereabouts: c.claimedWhereabouts,
      apparentMotive: c.apparentMotive,
      statements: all
        .filter((s) => known.has(s.key))
        .map((s) => ({ key: s.key, text: s.text, statementType: s.statementType, time: s.time ?? null, found: found(s.key) })),
      hiddenStatements: all.filter((s) => !known.has(s.key)).map((s) => ({ ...redact(s.text), ...(s.ask ? { ask: s.ask } : {}) })),
      spokenTo: input.spokenTo.has(c.slug),
    };
  });

  const evidence: CaseEvidence[] = book.content.evidence.map((e) => {
    const isKnown = known.has(e.key);
    return {
      key: isKnown ? e.key : `hidden-${book.content.evidence.indexOf(e)}`,
      title: isKnown ? e.title : redact(e.title),
      description: isKnown ? e.description : redact(e.description),
      evidenceType: isKnown ? e.evidenceType : redact(e.evidenceType),
      source: isKnown ? e.source : null,
      status: isKnown ? e.verification : 'unknown',
      inBriefing: e.inBriefing,
      concerns: isKnown ? e.concerns : [],
      found: isKnown ? found(e.key) : null,
    };
  });

  const label = (key: string): string => {
    const s = book.statements.get(key);
    if (s) return `${nameOf(s.character)}: ${s.text}`;
    return book.evidence.get(key)?.title ?? key;
  };
  const contradictions: CaseContradiction[] = book.content.contradictions.map((c, i) => {
    const isKnown = known.has(c.key);
    return {
      key: isKnown ? c.key : `hidden-${i}`,
      summary: isKnown ? c.summary : redact(c.summary),
      window: isKnown ? c.window : null,
      sides: isKnown ? [label(c.a), label(c.b)] : null,
      found: isKnown ? found(c.key) : null,
    };
  });

  const timeline: CaseTimelineEvent[] = book.timeline
    .filter((t) => known.has(t.key))
    .map((t) => ({
      key: t.key,
      time: t.time,
      description: t.description,
      status: t.status,
      character: t.character ? nameOf(t.character) : null,
      characterSlug: t.character ?? null,
      room: t.room ?? null,
      inBriefing: t.inBriefing,
    }));

  // The house board: found items carry their title; unfound ones only add to a room's count.
  const house: CaseHouse = {
    rooms: book.content.rooms.map((r) => {
      const items = [
        ...book.content.evidence.filter((e) => e.room === r.key).map((e) => ({ key: e.key, kind: 'evidence' as const, title: e.title, by: null as string | null })),
        ...book.content.statements.filter((st) => st.room === r.key).map((st) => ({ key: st.key, kind: 'statement' as const, title: st.text, by: nameOf(st.character) })),
      ];
      return {
        key: r.key,
        name: r.name,
        blurb: r.blurb,
        floor: r.floor,
        col: r.col,
        outside: r.outside,
        found: items.filter((i) => known.has(i.key)),
        hidden: items.filter((i) => !known.has(i.key)).length,
      };
    }),
    pieces: book.suspects.map((c) => ({ slug: c.slug, name: c.shortName, claimedRoom: c.claimedRoom ?? null, look: c.look ?? null })),
  };

  const discoverable = book.discoverableKeys();
  const open = input.status === 'active' || input.status === 'created' || input.status === 'briefing';
  const accusation: AccusationForm | null = open
    ? {
        suspects: book.suspects.map((s) => ({ key: s.slug, label: s.name })),
        motives: book.content.accusation.motives.map(({ key, label }) => ({ key, label })),
        methods: book.content.accusation.methods.map(({ key, label }) => ({ key, label })),
        times: book.content.accusation.times.map(({ key, label }) => ({ key, label })),
        evidence: [
          ...book.content.evidence.filter((e) => known.has(e.key)).map((e) => ({ key: e.key, label: e.title })),
          ...book.content.statements.filter((s) => known.has(s.key)).map((s) => ({ key: s.key, label: `${nameOf(s.character)}: ${s.text}` })),
        ],
        contradictions: book.content.contradictions.filter((c) => known.has(c.key)).map((c) => ({ key: c.key, label: c.summary })),
      }
    : null;

  const { content } = book;
  return {
    investigationId: input.investigationId,
    caseCode: input.caseCode,
    status: input.status,
    title: content.title,
    description: content.description,
    phoneNumber: input.phoneNumber,
    briefing: content.briefing,
    host: { slug: book.host.slug, name: book.host.name, shortName: book.host.shortName, role: book.host.role, look: book.host.look ?? null },
    progress: {
      found: discoverable.filter((k) => known.has(k)).length,
      total: discoverable.length,
      contradictionsFound: content.contradictions.filter((c) => known.has(c.key)).length,
      contradictionsTotal: content.contradictions.length,
      calls: input.calls,
      hintsUsed: input.hintsUsed,
    },
    suspects,
    evidence,
    contradictions,
    timeline,
    hiddenTimelineEvents: book.timeline.length - timeline.length,
    house,
    accusation,
    result: input.result,
  };
}

/** The landing page's view of the published story: briefing basics and an untouched board. */
export function presentPreview(book: StoryBook): StoryPreview {
  const blank = presentCase({
    book,
    investigationId: '',
    caseCode: '',
    status: 'active',
    discovered: [],
    found: new Map(),
    spokenTo: new Set(),
    calls: 0,
    hintsUsed: 0,
    phoneNumber: null,
    result: null,
  });
  const { briefing } = book.content;
  return {
    title: book.content.title,
    description: book.content.description,
    summary: briefing.summary,
    victim: briefing.victim.name,
    story: {
      victimName: briefing.victim.name,
      victimAge: briefing.victim.age,
      victimDescription: briefing.victim.description,
      date: briefing.date,
      location: briefing.location,
      // Not whySuspicious: it names the poison, which players earn by asking.
      background: briefing.background,
    },
    hostName: book.host.name,
    host: { name: book.host.name, role: book.host.role, look: book.host.look ?? null },
    suspects: book.suspects.map((c) => ({ slug: c.slug, name: c.name, shortName: c.shortName, role: c.role, initialStatement: c.initialStatement, look: c.look ?? null })),
    house: blank.house,
  };
}
