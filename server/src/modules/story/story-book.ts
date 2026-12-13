import type { CharacterDef, ContradictionDef, EvidenceDef, StatementDef, Story, TimelineDef } from './story.schema.js';

/** The authored story without its truth: what the game runs on. */
export type StoryContent = Omit<Story, 'truth'>;
export type StoryTruth = Story['truth'];

export type KeyKind = 'evidence' | 'statement' | 'contradiction' | 'timeline';

export interface BookCharacter extends CharacterDef {
  /** The Character document id, used by calls and transcript turns. */
  id: string;
}

/**
 * One story, indexed for the game engine. Immutable: built once per story and cached.
 * It holds private text (secrets, canonical meanings), so only presenters decide what
 * leaves the server.
 */
export class StoryBook {
  readonly characters: BookCharacter[];
  readonly host: BookCharacter;
  readonly suspects: BookCharacter[];
  readonly evidence: ReadonlyMap<string, EvidenceDef>;
  readonly statements: ReadonlyMap<string, StatementDef>;
  readonly contradictions: ReadonlyMap<string, ContradictionDef>;
  readonly timeline: readonly TimelineDef[];
  /** Briefing evidence and briefing timeline: known from the first call. */
  readonly initiallyKnown: ReadonlySet<string>;
  private readonly bySlug_: Map<string, BookCharacter>;
  private readonly byId_: Map<string, BookCharacter>;
  private readonly kinds: Map<string, KeyKind>;

  constructor(
    readonly id: string,
    readonly content: StoryContent,
    characterIds: Readonly<Record<string, string>>,
  ) {
    this.characters = content.characters.map((c) => {
      const id = characterIds[c.slug];
      if (!id) throw new Error(`story ${content.slug}: no character id for ${c.slug}`);
      return { ...c, id };
    });
    this.bySlug_ = new Map(this.characters.map((c) => [c.slug, c]));
    this.byId_ = new Map(this.characters.map((c) => [c.id, c]));
    this.host = this.characters.find((c) => c.isHost)!;
    this.suspects = this.characters.filter((c) => !c.isHost);
    this.evidence = new Map(content.evidence.map((e) => [e.key, e]));
    this.statements = new Map(content.statements.map((s) => [s.key, s]));
    this.contradictions = new Map(content.contradictions.map((c) => [c.key, c]));
    this.timeline = [...content.timeline].sort((a, b) => a.time.localeCompare(b.time));
    this.kinds = new Map<string, KeyKind>([
      ...content.evidence.map((e) => [e.key, 'evidence'] as const),
      ...content.statements.map((s) => [s.key, 'statement'] as const),
      ...content.contradictions.map((c) => [c.key, 'contradiction'] as const),
      ...content.timeline.map((t) => [t.key, 'timeline'] as const),
    ]);
    this.initiallyKnown = new Set([
      ...content.evidence.filter((e) => e.inBriefing).map((e) => e.key),
      ...content.timeline.filter((t) => t.inBriefing).map((t) => t.key),
    ]);
  }

  character(slug: string): BookCharacter | undefined {
    return this.bySlug_.get(slug);
  }

  characterById(id: string): BookCharacter | undefined {
    return this.byId_.get(id);
  }

  kindOf(key: string): KeyKind | undefined {
    return this.kinds.get(key);
  }

  /** Everything the player knows: the briefing plus what they discovered. */
  known(discovered: Iterable<string>): Set<string> {
    return new Set([...this.initiallyKnown, ...discovered]);
  }

  /** Keys that count towards progress (statements and evidence outside the briefing). */
  discoverableKeys(): string[] {
    return [...this.content.evidence.filter((e) => !e.inBriefing).map((e) => e.key), ...this.content.statements.map((s) => s.key)];
  }
}

/**
 * Checks what the zod schema cannot: one host, unique keys, and every cross reference pointing
 * at something that exists. Returns a list of problems; an empty list means the story is sound.
 */
export function validateStory(story: Story): string[] {
  const problems: string[] = [];
  const slugs = new Set(story.characters.map((c) => c.slug));
  const hosts = story.characters.filter((c) => c.isHost);
  if (hosts.length !== 1) problems.push(`needs exactly one host, found ${hosts.length}`);
  if (slugs.size !== story.characters.length) problems.push('character slugs repeat');

  const keys = new Map<string, KeyKind>();
  const add = (key: string, kind: KeyKind) => {
    if (keys.has(key)) problems.push(`key "${key}" is used twice`);
    keys.set(key, kind);
  };
  story.evidence.forEach((e) => add(e.key, 'evidence'));
  story.statements.forEach((s) => add(s.key, 'statement'));
  story.contradictions.forEach((c) => add(c.key, 'contradiction'));
  story.timeline.forEach((t) => add(t.key, 'timeline'));

  const rooms = new Set(story.rooms.map((r) => r.key));
  if (rooms.size !== story.rooms.length) problems.push('room keys repeat');
  const needRoom = (room: string | undefined, where: string) => {
    if (room && !rooms.has(room)) problems.push(`${where}: unknown room "${room}"`);
  };
  story.evidence.forEach((e) => needRoom(e.room, `evidence ${e.key}`));
  story.statements.forEach((s) => needRoom(s.room, `statement ${s.key}`));
  story.timeline.forEach((t) => needRoom(t.room, `timeline ${t.key}`));
  story.characters.forEach((c) => needRoom(c.claimedRoom, `character ${c.slug}`));
  const cells = new Set<string>();
  for (const r of story.rooms) {
    const cell = `${r.floor}:${r.col}`;
    if (cells.has(cell)) problems.push(`room ${r.key} shares floor ${r.floor} column ${r.col}`);
    cells.add(cell);
  }

  const needKey = (key: string, where: string, kinds?: KeyKind[]) => {
    const kind = keys.get(key);
    if (!kind) problems.push(`${where}: unknown key "${key}"`);
    else if (kinds && !kinds.includes(kind)) problems.push(`${where}: "${key}" is ${kind}, expected ${kinds.join(' or ')}`);
  };
  const needCharacter = (slug: string, where: string) => {
    if (!slugs.has(slug)) problems.push(`${where}: unknown character "${slug}"`);
  };

  const checkTriggers = (owner: string, triggers: { character: string; keywords: string[][]; requires: string[]; presents?: string }[]) => {
    triggers.forEach((t, i) => {
      const where = `${owner} trigger ${i + 1}`;
      needCharacter(t.character, where);
      t.requires.forEach((k) => needKey(k, where));
      if (t.presents) needKey(t.presents, where, ['evidence']);
      if (!t.keywords.length && !t.presents) problems.push(`${where}: needs keywords or presents`);
    });
  };
  for (const e of story.evidence) {
    if (!e.inBriefing && !e.triggers.length) problems.push(`evidence ${e.key}: not in the briefing and has no trigger`);
    checkTriggers(`evidence ${e.key}`, e.triggers);
    e.concerns.forEach((c) => needCharacter(c, `evidence ${e.key}`));
  }
  for (const s of story.statements) {
    needCharacter(s.character, `statement ${s.key}`);
    if (s.triggers.some((t) => t.character !== s.character)) problems.push(`statement ${s.key}: triggered for another character`);
    checkTriggers(`statement ${s.key}`, s.triggers);
    s.concerns.forEach((c) => needCharacter(c, `statement ${s.key}`));
  }
  for (const c of story.contradictions) {
    needKey(c.a, `contradiction ${c.key}`, ['evidence', 'statement']);
    needKey(c.b, `contradiction ${c.key}`, ['evidence', 'statement']);
  }
  for (const t of story.timeline) {
    if (t.character) needCharacter(t.character, `timeline ${t.key}`);
    if (!t.inBriefing && !t.revealedBy.length) problems.push(`timeline ${t.key}: not in the briefing and never revealed`);
    t.revealedBy.forEach((k) => needKey(k, `timeline ${t.key}`, ['evidence', 'statement']));
  }
  story.hints.forEach((h, i) => {
    needKey(h.target, `hint ${i + 1}`);
    h.after.forEach((k) => needKey(k, `hint ${i + 1}`));
  });

  const { truth, accusation } = story;
  needCharacter(truth.culprit, 'truth');
  if (hosts[0] && truth.culprit === hosts[0].slug) problems.push('truth: the host cannot be the culprit');
  const has = (list: { key: string }[], key: string, name: string) => {
    if (!list.some((o) => o.key === key)) problems.push(`truth: ${name} "${key}" is not an accusation option`);
  };
  has(accusation.motives, truth.motive, 'motive');
  has(accusation.methods, truth.method, 'method');
  has(accusation.times, truth.time, 'time');
  truth.keyEvidence.forEach((k) => needKey(k, 'truth keyEvidence', ['evidence', 'statement']));
  if (!story.contradictions.some((c) => c.isKey)) problems.push('no contradiction is marked isKey');
  return problems;
}

export function splitStory(story: Story): { content: StoryContent; truth: StoryTruth } {
  const { truth, ...content } = story;
  return { content, truth };
}
