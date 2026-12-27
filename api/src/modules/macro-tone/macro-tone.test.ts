import { describe, expect, it } from 'vitest';

import { DEFAULT_TONE_INSTRUCTIONS, parseAiTone, toneRequest } from './ai-tone';
import { htmlToText } from './html-text';
import { DEFAULT_DOVISH, DEFAULT_HAWKISH, lexiconReader } from './tone-lexicon';

const lexiconTone = lexiconReader({
  hawkish: DEFAULT_HAWKISH,
  dovish: DEFAULT_DOVISH,
});

describe('html text', () => {
  it('keeps the article and drops navigation and scripts', () => {
    const article = 'The Committee decided to raise rates. '.repeat(20);
    const html = `<html><body><nav>Menu</nav><script>var x=1</script><article><p>${article}</p></article><footer>Contact</footer></body></html>`;
    const text = htmlToText(html, 10_000);
    expect(text).toContain('raise rates');
    expect(text).not.toContain('Menu');
    expect(text).not.toContain('var x');
    expect(text).not.toContain('Contact');
  });

  it('decodes entities and caps the length', () => {
    expect(
      htmlToText('<p>Rates &amp; inflation&#8217;s path&nbsp;ahead</p>', 100),
    ).toBe('Rates & inflation’s path ahead');
    expect(htmlToText('<p>abcdef</p>', 3)).toBe('abc');
  });
});

describe('lexicon tone', () => {
  it('reads a hawkish statement', () => {
    const tone = lexiconTone(
      'Inflation remains too high and upside risks to inflation persist. Further increases may be appropriate to keep policy sufficiently restrictive.',
    );
    expect(tone.score).toBeGreaterThan(0.3);
    expect(tone.dovish).toBe(0);
  });

  it('reads a dovish statement', () => {
    const tone = lexiconTone(
      'Inflation has eased and downside risks to growth have increased. The Committee judged a rate cut appropriate to support the economy.',
    );
    expect(tone.score).toBeLessThan(-0.3);
  });

  it('ignores negated phrases', () => {
    expect(
      lexiconTone('The bank does not see a rate hike this year.').hawkish,
    ).toBe(0);
  });

  it('reads the phrases it is given', () => {
    const read = lexiconReader({
      hawkish: ['firm hand (now)'],
      dovish: ['soft'],
    });
    expect(read('A soft landing.')).toMatchObject({ hawkish: 0, dovish: 1 });
    expect(read('Rates went up, a rate hike.').hawkish).toBe(0);
  });

  it('stays neutral without signal words', () => {
    expect(lexiconTone('The meeting was held in Frankfurt.')).toEqual({
      score: 0,
      confidence: 0,
      hawkish: 0,
      dovish: 0,
    });
  });
});

describe('ai tone replies', () => {
  it('reads a fenced JSON reply', () => {
    expect(
      parseAiTone(
        '```json\n{"stance": 0.6, "confidence": 0.8, "reason": "signals more hikes"}\n```',
      ),
    ).toEqual({ score: 0.6, confidence: 0.8, reason: 'signals more hikes' });
  });

  it('rejects out of range or malformed replies', () => {
    expect(parseAiTone('{"stance": 3, "confidence": 1}')).toBeUndefined();
    expect(parseAiTone('no json here')).toBeUndefined();
  });

  it('caps the document text sent to the model', () => {
    const request = toneRequest(
      {
        subject: 'USD',
        kind: 'statement',
        title: 'T',
        text: 'x'.repeat(20_000),
      },
      'Judge the tone.',
    );
    expect(request.system).toContain('Judge the tone.');
    expect(request.system).toContain('JSON object');
    expect(request.system).toContain('never use knowledge of later events');
    expect(DEFAULT_TONE_INSTRUCTIONS).not.toContain('JSON');
    expect(request.prompt.length).toBeLessThan(8100);
    expect(request.json).toBe(true);
  });
});
