import { loadEnv } from '../config/env.js';
import { connectDatabase, disconnectDatabase, ensureIndexes } from '../infrastructure/database/connection.js';
import {
  CallSession,
  Character,
  ConversationTurn,
  Investigation,
  InvestigationEvent,
  InvestigationSubmission,
  Player,
  StoryTemplate,
} from '../infrastructure/database/models.js';

const DEMO_PHONE = '+15005550099';
const DEMO_CASE_CODE = 'K7MQ2P';

/**
 * Creates or resets a local development investigation with realistic calls, turns,
 * and partial discoveries so you can test the full website immediately with code K7MQ2P.
 * Also prints every case code currently in the local database.
 */
async function main() {
  const { env } = loadEnv();
  if (env.NODE_ENV === 'production') {
    throw new Error('case:demo refuses to run when NODE_ENV=production');
  }

  const reset = process.argv.includes('--reset');
  await connectDatabase(env.MONGODB_URI, env.ALLOW_REMOTE_DATABASE === 'true');
  try {
    await ensureIndexes();
    const story = await StoryTemplate.findOne({ status: 'published' }).lean();
    if (!story) {
      throw new Error('No published story found. Run `npm run db:seed` first.');
    }

    const characters = await Character.find({ storyTemplateId: story._id }).lean();
    const bySlug = new Map(characters.map((c) => [c.slug, c]));
    const inspector = bySlug.get('inspector');
    const margaret = bySlug.get('margaret-crane');
    const daniel = bySlug.get('daniel-reyes');
    if (!inspector || !margaret || !daniel) {
      throw new Error('Published story is missing expected characters.');
    }

    let existing = await Investigation.findOne({ caseCode: DEMO_CASE_CODE });
    if (existing && reset) {
      await Promise.all([
        CallSession.deleteMany({ investigationId: existing._id }),
        ConversationTurn.deleteMany({ investigationId: existing._id }),
        InvestigationEvent.deleteMany({ investigationId: existing._id }),
        InvestigationSubmission.deleteMany({ investigationId: existing._id }),
        Investigation.deleteOne({ _id: existing._id }),
      ]);
      existing = null;
    }

    if (!existing) {
      let player = await Player.findOne({ phoneNumber: DEMO_PHONE });
      if (!player) {
        player = await Player.create({ phoneNumber: DEMO_PHONE, displayName: 'Local Detective', isGuest: true });
      } else {
        // Respect one-open-investigation-per-player index if resetting.
        await Investigation.updateMany({ playerId: player._id, isOpen: true }, { $set: { status: 'abandoned', isOpen: false } });
      }

      const started = new Date(Date.now() - 25 * 60_000);
      const discoveredKeys = ['pills', 'm-alibi', 'm-sighting', 'd-alibi', 'c-daniel-seen'];
      const inv = await Investigation.create({
        playerId: player._id,
        storyTemplateId: story._id,
        status: 'active',
        isOpen: true,
        caseCode: DEMO_CASE_CODE,
        discoveredKeys,
        hintsUsed: 0,
        startedAt: started,
      });

      const call1Start = new Date(Date.now() - 22 * 60_000);
      const call1 = await CallSession.create({
        playerId: player._id,
        investigationId: inv._id,
        twilioCallSid: `CAdemo1${Date.now()}`.slice(0, 34),
        activeCharacterId: margaret._id,
        status: 'ended',
        holdsLock: false,
        startedAt: call1Start,
        endedAt: new Date(call1Start.getTime() + 185_000),
        durationSeconds: 185,
        disconnectReason: 'completed',
      });

      const call2Start = new Date(Date.now() - 9 * 60_000);
      const call2 = await CallSession.create({
        playerId: player._id,
        investigationId: inv._id,
        twilioCallSid: `CAdemo2${Date.now()}`.slice(0, 34),
        activeCharacterId: daniel._id,
        status: 'ended',
        holdsLock: false,
        startedAt: call2Start,
        endedAt: new Date(call2Start.getTime() + 142_000),
        durationSeconds: 142,
        disconnectReason: 'completed',
      });

      const t = (base: Date, offsetSec: number) => new Date(base.getTime() + offsetSec * 1000);
      await ConversationTurn.insertMany([
        {
          investigationId: inv._id,
          callSessionId: call1._id,
          characterId: inspector._id,
          speaker: 'character',
          content: 'Detective, Inspector Okafor. Victor Crane is dead in a locked study, poisoned. Three people were in the house: Margaret, Daniel and Elise. Who do you want first?',
          createdAt: t(call1Start, 2),
        },
        {
          investigationId: inv._id,
          callSessionId: call1._id,
          characterId: inspector._id,
          speaker: 'player',
          content: 'Put me through to Margaret Crane.',
          createdAt: t(call1Start, 14),
        },
        {
          investigationId: inv._id,
          callSessionId: call1._id,
          characterId: margaret._id,
          speaker: 'character',
          content: 'Yes? Margaret Crane. Please make this quick, it has been a dreadful night.',
          createdAt: t(call1Start, 20),
        },
        {
          investigationId: inv._id,
          callSessionId: call1._id,
          characterId: margaret._id,
          speaker: 'player',
          content: 'Where were you all evening, and did Victor take heart medication?',
          createdAt: t(call1Start, 35),
        },
        {
          investigationId: inv._id,
          callSessionId: call1._id,
          characterId: margaret._id,
          speaker: 'character',
          content:
            'I was in the drawing room all evening, until I heard the glass break. As for his heart tablets—digoxin—I collected twenty-eight on Friday, and when the police counted this morning there were only eight left.',
          createdAt: t(call1Start, 46),
        },
        {
          investigationId: inv._id,
          callSessionId: call1._id,
          characterId: margaret._id,
          speaker: 'player',
          content: 'Be honest with me—did you leave the drawing room or see anyone upstairs?',
          createdAt: t(call1Start, 88),
        },
        {
          investigationId: inv._id,
          callSessionId: call1._id,
          characterId: margaret._id,
          speaker: 'character',
          content:
            'Very well. I went upstairs just before ten. On the landing I saw Daniel coming out of the corridor to the study. He said he was looking for a phone charger. That corridor only goes to the study.',
          createdAt: t(call1Start, 102),
        },
        {
          investigationId: inv._id,
          callSessionId: call2._id,
          characterId: inspector._id,
          speaker: 'character',
          content: 'Welcome back, detective. You spoke to Margaret about Victor’s tablets and saw Daniel near the study. Who do you want to speak to?',
          createdAt: t(call2Start, 2),
        },
        {
          investigationId: inv._id,
          callSessionId: call2._id,
          characterId: inspector._id,
          speaker: 'player',
          content: 'Connect me to Daniel Reyes.',
          createdAt: t(call2Start, 11),
        },
        {
          investigationId: inv._id,
          callSessionId: call2._id,
          characterId: daniel._id,
          speaker: 'character',
          content: 'Daniel Reyes speaking. I want to help however I can.',
          createdAt: t(call2Start, 18),
        },
        {
          investigationId: inv._id,
          callSessionId: call2._id,
          characterId: daniel._id,
          speaker: 'player',
          content: 'Where were you after dinner tonight?',
          createdAt: t(call2Start, 31),
        },
        {
          investigationId: inv._id,
          callSessionId: call2._id,
          characterId: daniel._id,
          speaker: 'character',
          content: 'After dinner I was in the guest room on calls with Singapore until I heard the commotion.',
          createdAt: t(call2Start, 42),
        },
      ]);

      await InvestigationEvent.insertMany([
        { investigationId: inv._id, callSessionId: call1._id, eventType: 'discovery', eventData: { key: 'm-alibi', from: 'margaret-crane' }, createdAt: t(call1Start, 45) },
        { investigationId: inv._id, callSessionId: call1._id, eventType: 'discovery', eventData: { key: 'pills', from: 'margaret-crane' }, createdAt: t(call1Start, 46) },
        { investigationId: inv._id, callSessionId: call1._id, eventType: 'discovery', eventData: { key: 'm-sighting', from: 'margaret-crane' }, createdAt: t(call1Start, 102) },
        { investigationId: inv._id, callSessionId: call2._id, eventType: 'discovery', eventData: { key: 'd-alibi', from: 'daniel-reyes' }, createdAt: t(call2Start, 42) },
        { investigationId: inv._id, callSessionId: call2._id, eventType: 'discovery', eventData: { key: 'c-daniel-seen', from: 'daniel-reyes' }, createdAt: t(call2Start, 43) },
      ]);

      console.log(`Created demo investigation with case code ${DEMO_CASE_CODE} (2 calls, 5 discoveries).`);
    } else {
      console.log(`Demo investigation ${DEMO_CASE_CODE} already exists (pass --reset to recreate it).`);
    }

    const all = await Investigation.find().sort({ createdAt: -1 }).limit(10).select('caseCode status discoveredKeys createdAt').lean();
    console.log('\nLocal investigations:');
    for (const item of all) {
      console.log(`- ${item.caseCode} | ${item.status} | ${(item.discoveredKeys ?? []).length} discoveries`);
    }
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
