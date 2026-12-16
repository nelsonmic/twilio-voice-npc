import { describe, expect, it } from 'vitest';
import { harrowHouse } from '../src/content/harrow-house.js';
import { SWITCH_TIP, openingLine } from '../src/modules/game/opening.js';
import { StoryBook, splitStory } from '../src/modules/story/story-book.js';
import { storySchema } from '../src/modules/story/story.schema.js';

const story = storySchema.parse(harrowHouse);
const { content } = splitStory(story);
const book = new StoryBook('story-1', content, Object.fromEntries(story.characters.map((c) => [c.slug, `id-${c.slug}`])));
const input = { callNumber: 1, discovered: [], anonymous: false, caseCode: 'ABC123', textingLink: false };

describe('host opening line', () => {
  it('tells a first caller how to switch, then still ends on the hand-over question', () => {
    const line = openingLine(book, input);
    expect(line).toContain(SWITCH_TIP);
    expect(line).toMatch(/Elise, his assistant\. Say a name any time to switch, or ask for me if you get stuck\. Who do you want first\?$/);
  });

  it('leaves the tip out for a returning caller', () => {
    expect(openingLine(book, { ...input, callNumber: 2 })).not.toContain(SWITCH_TIP);
  });
});
