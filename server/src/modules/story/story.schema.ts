import { z } from 'zod';

// The authored shape of one mystery (PRD 13.2). A story is written as data, validated here, seeded
// into MongoDB and read back as an immutable StoryBook. The LLM never changes any of it: the
// backend decides what is discovered, and the model only puts the allowed facts into words.

const key = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase-dash keys');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:MM');

/**
 * When something is discovered. All keyword groups must match the player's words (any one word of a
 * group). `character` is who must be on the line; `requires` lists keys already discovered;
 * `presents` means the player mentions that evidence in the same sentence (a keyword of it).
 */
export const triggerSchema = z.object({
  character: key,
  keywords: z.array(z.array(z.string().min(2)).min(1)).default([]),
  requires: z.array(key).default([]),
  presents: key.optional(),
});
export type Trigger = z.infer<typeof triggerSchema>;

export const voiceSchema = z.object({
  ttsProvider: z.enum(['Google', 'Amazon', 'ElevenLabs']),
  voice: z.string().min(1),
  language: z.string().min(2),
});

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
/** How a character is drawn on the website: public, like their photo would be. */
export const lookSchema = z.object({
  skin: hex,
  hair: hex,
  hairStyle: z.enum(['crop', 'bob', 'slick', 'ponytail', 'bun', 'bald']),
  eyes: hex,
  outfit: z.enum(['trench', 'suit', 'cardigan', 'blouse']),
  outfitColor: hex,
  shirtColor: hex,
  /** Tie, scarf or trim colour. */
  accent: hex,
  accessories: z.array(z.enum(['glasses', 'pearls', 'earrings', 'tie', 'scarf', 'moustache'])).default([]),
});
export type CharacterLook = z.infer<typeof lookSchema>;

export const characterSchema = z.object({
  slug: key,
  name: z.string().min(1),
  /** Short name the host and the website use ("Margaret"). */
  shortName: z.string().min(1),
  /** How the host introduces them in the opening ("Margaret, his wife"). */
  introduction: z.string().optional(),
  role: z.string().min(1),
  isHost: z.boolean().default(false),
  relationshipToVictim: z.string().default(''),
  /** Ways a caller might ask for them ("the wife", "Mrs Crane"). Lower case. */
  aliases: z.array(z.string().min(2)).default([]),
  voice: voiceSchema,
  portraitUrl: z.string().optional(),
  look: lookSchema.optional(),
  // Public: in the briefing from the start.
  description: z.string().min(1),
  initialStatement: z.string().default(''),
  claimedWhereabouts: z.string().default(''),
  apparentMotive: z.string().default(''),
  /** Room they say they were in: where their piece starts on the house board. */
  claimedRoom: key.optional(),
  // Private: only this character's prompt ever sees these.
  persona: z.object({ traits: z.array(z.string()), tone: z.string(), speechStyle: z.string() }),
  background: z.string(),
  knows: z.array(z.string()).default([]),
  doesNotKnow: z.array(z.string()).default([]),
  secrets: z.array(z.string()).default([]),
  allowedLies: z.array(z.string()).default([]),
  forbidden: z.array(z.string()).default([]),
  /** First line when the call is put through to them. */
  greeting: z.string().min(1),
  /** Said when the LLM fails or times out, so the call never goes silent (PRD 20.1). */
  fallbackLine: z.string().min(1),
});
export type CharacterDef = z.infer<typeof characterSchema>;

export const evidenceSchema = z.object({
  key,
  /** Room on the house board. Found items show there; unfound ones count as "still to find". */
  room: key.optional(),
  title: z.string().min(1),
  description: z.string().min(1),
  evidenceType: z.enum(['physical', 'document', 'testimony', 'record', 'forensic']),
  /** Where it came from, shown on the board ("Briefing", "Margaret"). */
  source: z.string().min(1),
  inBriefing: z.boolean().default(false),
  /** Words a caller would use to mention it, for `presents` triggers. Lower case. */
  keywords: z.array(z.string().min(2)).default([]),
  /** What it really means. Private until the case is closed. */
  canonicalMeaning: z.string().min(1),
  /** What the character says as they reveal it. */
  reveal: z.string().optional(),
  /** Any one of these discovers it. Briefing evidence has none. */
  triggers: z.array(triggerSchema).default([]),
  verification: z.enum(['confirmed', 'reported']).default('confirmed'),
  /** Who it points at, for the suspect cards and the board. */
  concerns: z.array(key).default([]),
});
export type EvidenceDef = z.infer<typeof evidenceSchema>;

export const statementSchema = z.object({
  key,
  /** Room the statement is about, for the house board. */
  room: key.optional(),
  character: key,
  /** The claim as it appears on the board, in the character's words. */
  text: z.string().min(1),
  statementType: z.enum(['alibi', 'sighting', 'admission', 'claim']),
  /** The time it is about, when there is one. */
  time: time.optional(),
  /** Any one of these makes the character say it. */
  triggers: z.array(triggerSchema).min(1),
  /** What the character says as they make it; defaults to `text`. */
  reveal: z.string().optional(),
  /** Shown under the blacked-out line until it is found: what to ask to get it. Never the answer. */
  ask: z.string().min(1).optional(),
  /** True when this claim is false in the canonical story. Private. */
  isLie: z.boolean().default(false),
  concerns: z.array(key).default([]),
});
export type StatementDef = z.infer<typeof statementSchema>;

export const contradictionSchema = z.object({
  key,
  /** Two statement or evidence keys that cannot both be true. */
  a: key,
  b: key,
  window: z.string().min(1),
  /** Shown once both sides are known. */
  summary: z.string().min(1),
  isKey: z.boolean().default(false),
});
export type ContradictionDef = z.infer<typeof contradictionSchema>;

export const timelineSchema = z.object({
  /** Where it happened: moves the character's piece when the board is scrubbed to this time. */
  room: key.optional(),
  key,
  time,
  description: z.string().min(1),
  character: key.optional(),
  inBriefing: z.boolean().default(false),
  /** Discovered as soon as any of these keys is discovered. */
  revealedBy: z.array(key).default([]),
  /** How sure the case file is once it shows: a claim stays reported until something confirms it. */
  status: z.enum(['confirmed', 'reported', 'disputed']),
  /** Whether it really happened. Private. */
  canonical: z.boolean().default(true),
});
export type TimelineDef = z.infer<typeof timelineSchema>;

export const hintSchema = z.object({
  /** The hint is offered while this key is undiscovered (and everything in `after` is). */
  target: key,
  after: z.array(key).default([]),
  text: z.string().min(1),
});

/** An answer to "why", "how" or "when". `keywords` are what a caller might say for it on the call. */
const option = z.object({ key, label: z.string().min(1), keywords: z.array(z.string().min(1)).default([]) });

/** One room of the house board. Layout only: a grid cell per floor, nothing secret. */
export const roomSchema = z.object({
  key,
  name: z.string().min(1),
  /** One line shown when the room is tapped. Public, like the briefing. */
  blurb: z.string().min(1),
  floor: z.number().int().min(0).max(2),
  /** Column on its floor, left to right. Outside rooms (the garden) sit beside the house. */
  col: z.number().int().min(-1).max(4),
  outside: z.boolean().default(false),
});
export type RoomDef = z.infer<typeof roomSchema>;

export const storySchema = z.object({
  slug: key,
  version: z.number().int().positive(),
  title: z.string().min(1),
  description: z.string().min(1),
  briefing: z.object({
    caseNumber: z.string().min(1),
    crimeType: z.string().min(1),
    location: z.string().min(1),
    date: z.string().min(1),
    timeWindow: z.string().min(1),
    victim: z.object({ name: z.string(), age: z.number().int(), description: z.string() }),
    summary: z.string().min(1),
    background: z.array(z.string().min(1)).min(1),
    whoWasPresent: z.string().min(1),
    whySuspicious: z.string().min(1),
    objective: z.array(z.string().min(1)).min(1),
  }),
  /** The host's opening, one or two sentences (PRD 9.1a). `{suspects}` is filled in. */
  opening: z.object({ firstCall: z.string(), returning: z.string() }),
  characters: z.array(characterSchema).min(2),
  evidence: z.array(evidenceSchema).min(1),
  statements: z.array(statementSchema).default([]),
  contradictions: z.array(contradictionSchema).default([]),
  timeline: z.array(timelineSchema).min(1),
  rooms: z.array(roomSchema).default([]),
  hints: z.array(hintSchema).default([]),
  accusation: z.object({
    motives: z.array(option).min(2),
    methods: z.array(option).min(2),
    times: z.array(option).min(2),
  }),
  /** Canonical truth (PRD 13.3). Never returned by a public route before the case is closed. */
  truth: z.object({
    culprit: key,
    motive: key,
    method: key,
    time: key,
    keyEvidence: z.array(key).min(1),
    solution: z.string().min(1),
    sequence: z.array(z.object({ time, event: z.string() })).min(1),
  }),
});
export type Story = z.infer<typeof storySchema>;

/** What a stored story template holds (everything but the truth). Parsing applies the defaults, so stories saved by an older version still load. */
export const storyContentSchema = storySchema.omit({ truth: true });
export type StoryInput = z.input<typeof storySchema>;
