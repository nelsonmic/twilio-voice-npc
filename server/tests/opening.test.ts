import { describe, expect, it } from 'vitest';
import { harrowHouse } from '../src/content/harrow-house.js';
import { CODE_REMINDER, SWITCH_TIP, openingLine } from '../src/modules/game/opening.js';
import { StoryBook, splitStory } from '../src/modules/story/story-book.js';
import { storySchema } from '../src/modules/story/story.schema.js';

const story = storySchema.parse(harrowHouse);
const { content } = splitStory(story);
const book = new StoryBook('story-1', content, Object.fromEntries(story.characters.map((c) => [c.slug, `id-${c.slug}`])));
const input = { callNumber: 1, discovered: [], caseCode: 'B7DP', textingLink: false };

describe('host opening line', () => {
  it('gives a first caller the case code twice and how to switch, then still ends on the hand-over question', () => {
    const line = openingLine(book, input);
    expect(line).toMatch(
      /Elise, his assistant\. Your case code for the website is B as in Bravo\. 7\. D as in Delta\. P as in Papa\. Once more: B\. 7\. D\. P\. Say a name any time to switch, or ask for me if you get stuck or need your code again\. Who do you want first\?$/,
    );
  });

  it('mentions the text link before the tip when texting is on', () => {
    expect(openingLine(book, { ...input, textingLink: true })).toMatch(/P\. I will also text you a link to the case file after this call\. Say a name/);
  });

  it('reminds a returning caller they can ask for the code, without reading it or the tip', () => {
    const line = openingLine(book, { ...input, callNumber: 2 });
    expect(line).not.toContain(SWITCH_TIP);
    expect(line).not.toContain('B as in Bravo');
    expect(line).toMatch(new RegExp(`${CODE_REMINDER} Who do you want to speak to\\?$`));
  });
});
