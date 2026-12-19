import { Types } from 'mongoose';
import type { InvestigationStatus } from '@mystery-inc/shared';
import { CallSession, Character, ConversationTurn, Investigation, InvestigationEvent, StoryTemplate, StoryTruth } from '../../infrastructure/database/models.js';
import { StoryBook, type StoryContent, type StoryTruth as Truth } from '../story/story-book.js';
import { storyContentSchema } from '../story/story.schema.js';
import type { GameStore, InvestigationState, MemoryTurn, PendingAccusation, StoryCatalog } from './game.store.js';

const oid = (id: string) => new Types.ObjectId(id);

export class MongoGameStore implements GameStore {
  async investigation(id: string): Promise<InvestigationState | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const inv = await Investigation.findById(id).select('playerId storyTemplateId status caseCode discoveredKeys hintsUsed pendingAccusation').lean();
    if (!inv) return null;
    return {
      id,
      playerId: inv.playerId.toString(),
      storyTemplateId: inv.storyTemplateId.toString(),
      status: inv.status as InvestigationStatus,
      caseCode: inv.caseCode,
      discovered: inv.discoveredKeys ?? [],
      hintsUsed: inv.hintsUsed ?? 0,
      pendingAccusation: (inv.pendingAccusation as PendingAccusation | null | undefined) ?? null,
    };
  }

  async addDiscoveries(input: { investigationId: string; callSessionId: string; characterSlug: string; keys: string[] }): Promise<void> {
    if (!input.keys.length) return;
    const before = await Investigation.findOneAndUpdate(
      { _id: input.investigationId },
      { $addToSet: { discoveredKeys: { $each: input.keys } } },
      { new: false, projection: { discoveredKeys: 1 } },
    ).lean();
    const had = new Set(before?.discoveredKeys ?? []);
    const fresh = input.keys.filter((k) => !had.has(k));
    if (!fresh.length) return;
    await InvestigationEvent.insertMany(
      fresh.map((key) => ({
        investigationId: input.investigationId,
        callSessionId: input.callSessionId,
        eventType: 'discovery',
        eventData: { key, from: input.characterSlug },
      })),
    );
  }

  async recentTurns(input: { investigationId: string; characterId: string; limit: number }): Promise<MemoryTurn[]> {
    const rows = await ConversationTurn.find({
      investigationId: input.investigationId,
      characterId: input.characterId,
      speaker: { $in: ['player', 'character'] },
    })
      .sort({ createdAt: -1, _id: -1 })
      .limit(input.limit)
      .select('speaker content')
      .lean();
    return rows.reverse().map((r) => ({ speaker: r.speaker as MemoryTurn['speaker'], content: r.content }));
  }

  async setActiveCharacter(input: { callSessionId: string; investigationId: string; characterId: string }): Promise<void> {
    await CallSession.updateOne({ _id: input.callSessionId, holdsLock: true }, { $set: { activeCharacterId: input.characterId } });
    await InvestigationEvent.create({
      investigationId: input.investigationId,
      callSessionId: input.callSessionId,
      eventType: 'character_switch',
      eventData: { characterId: input.characterId, via: 'config' },
    });
  }

  async useHint(investigationId: string): Promise<void> {
    await Investigation.updateOne({ _id: investigationId }, { $inc: { hintsUsed: 1 } });
  }

  async setPendingAccusation(investigationId: string, pending: PendingAccusation | null): Promise<void> {
    await Investigation.updateOne({ _id: investigationId }, { $set: { pendingAccusation: pending } });
  }

  async abandon(investigationId: string): Promise<void> {
    const res = await Investigation.updateOne({ _id: investigationId, status: 'active', isOpen: true }, { $set: { status: 'abandoned', isOpen: false } });
    if (res.modifiedCount) await InvestigationEvent.create({ investigationId, eventType: 'investigation_restarted' });
  }
}

export class MongoStoryCatalog implements StoryCatalog {
  private readonly books = new Map<string, Promise<StoryBook | null>>();

  book(storyTemplateId: string): Promise<StoryBook | null> {
    let cached = this.books.get(storyTemplateId);
    if (!cached) {
      cached = this.load(storyTemplateId);
      this.books.set(storyTemplateId, cached);
      cached.then((b) => b ?? this.books.delete(storyTemplateId)).catch(() => this.books.delete(storyTemplateId));
    }
    return cached;
  }

  async truth(storyTemplateId: string): Promise<Truth | null> {
    const row = await StoryTruth.findOne({ storyTemplateId: oid(storyTemplateId) }).select('truth').lean();
    return (row?.truth as Truth | undefined) ?? null;
  }

  async published(): Promise<StoryBook | null> {
    const story = await StoryTemplate.findOne({ status: 'published' }).sort({ updatedAt: -1 }).select('_id').lean();
    return story ? this.book(story._id.toString()) : null;
  }

  private async load(storyTemplateId: string): Promise<StoryBook | null> {
    if (!Types.ObjectId.isValid(storyTemplateId)) return null;
    const story = await StoryTemplate.findById(storyTemplateId).select('content').lean();
    if (!story?.content) return null;
    const characters = await Character.find({ storyTemplateId }).select('_id slug').lean();
    const ids = Object.fromEntries(characters.map((c) => [c.slug, c._id.toString()]));
    // Parse so fields added after this story was saved (rooms, looks) get their defaults.
    const parsed = storyContentSchema.safeParse(story.content);
    const content = parsed.success ? (parsed.data as StoryContent) : ({ rooms: [], ...(story.content as object) } as unknown as StoryContent);
    return new StoryBook(storyTemplateId, content, ids);
  }
}
