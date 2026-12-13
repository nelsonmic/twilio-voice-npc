import { randomInt } from 'node:crypto';
import { loadEnv } from '../../config/env.js';
import { harrowHouse } from '../../content/harrow-house.js';
import { splitStory, validateStory } from '../../modules/story/story-book.js';
import { storySchema } from '../../modules/story/story.schema.js';
import { generateCaseCode } from '../../modules/players/phone.js';
import { connectDatabase, disconnectDatabase, ensureIndexes } from './connection.js';
import { Character, Investigation, StoryTemplate, StoryTruth } from './models.js';

/**
 * Seeds the published story: validates it (schema and cross references), then writes the story
 * content, its characters and its truth. Safe to re-run: a story nobody has played yet is replaced;
 * once an investigation uses it, it is left as is (bump `version` in the content to publish a change).
 * Older stories (the placeholder) are retired so new calls start on this one.
 */
async function main() {
  const story = storySchema.parse(harrowHouse);
  const problems = validateStory(story);
  if (problems.length) throw new Error(`story "${story.slug}" is invalid:\n- ${problems.join('\n- ')}`);
  const { content, truth } = splitStory(story);

  const { env } = loadEnv();
  await connectDatabase(env.MONGODB_URI, env.ALLOW_REMOTE_DATABASE === 'true');
  try {
    // Investigations from before case codes moved onto them get one, so the unique index can build.
    const uncoded = await Investigation.find({ caseCode: { $exists: false } }).select('_id').lean();
    for (const inv of uncoded) {
      await Investigation.updateOne({ _id: inv._id }, { $set: { caseCode: generateCaseCode(() => randomInt(0, 2 ** 32) / 2 ** 32) } });
    }
    if (uncoded.length) console.log(`gave ${uncoded.length} older investigations a case code`);
    await ensureIndexes();
    const existing = await StoryTemplate.findOne({ slug: story.slug, version: story.version }).lean();
    if (existing) {
      if (await Investigation.exists({ storyTemplateId: existing._id })) {
        console.log(`story "${story.slug}" v${story.version} is in use by investigations; left as is`);
        return;
      }
      await Promise.all([Character.deleteMany({ storyTemplateId: existing._id }), StoryTruth.deleteMany({ storyTemplateId: existing._id })]);
      await StoryTemplate.deleteOne({ _id: existing._id });
    }

    const template = await StoryTemplate.create({ slug: story.slug, version: story.version, title: story.title, description: story.description, status: 'draft', content });
    const characters = await Character.insertMany(
      story.characters.map((c) => ({ storyTemplateId: template._id, slug: c.slug, name: c.name, role: c.role, isHost: c.isHost, voice: c.voice })),
    );
    const culprit = characters.find((c) => c.slug === truth.culprit)!;
    await StoryTruth.create({ storyTemplateId: template._id, culpritCharacterId: culprit._id, truth });
    // Publish last, so no call ever starts on a story without its characters and truth.
    await StoryTemplate.updateMany({ _id: { $ne: template._id }, status: 'published' }, { $set: { status: 'retired' } });
    await StoryTemplate.updateOne({ _id: template._id }, { $set: { status: 'published' } });
    console.log(`seeded and published "${story.slug}" v${story.version}: ${characters.length} characters, ${story.evidence.length} evidence, ${story.statements.length} statements`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
