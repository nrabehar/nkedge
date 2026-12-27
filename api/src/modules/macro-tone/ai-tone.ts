import { z } from 'zod';

import { combineScores, scoreDistance, type ConsensusRule } from '#/ai';

const MAX_TEXT = 8000;

export const DEFAULT_TONE_INSTRUCTIONS =
  'You are a central bank policy analyst. Classify the monetary policy stance expressed in the document for the currency of the issuing central bank.';

const REPLY_RULES = [
  'Answer only with a JSON object {"stance": number, "confidence": number, "reason": string}.',
  'stance goes from -1 (clearly dovish, easing bias) to 1 (clearly hawkish, tightening bias), 0 when neutral or unrelated to policy.',
  'confidence goes from 0 to 1. reason is under 200 characters.',
  'Judge only this text and never use knowledge of later events.',
].join(' ');

export interface ToneDocument {
  subject: string;
  kind: string;
  title: string;
  text: string;
}

export const toneRequest = (document: ToneDocument, instructions: string) => ({
  system: `${instructions}\n${REPLY_RULES}`,
  prompt: `Currency: ${document.subject}\nType: ${document.kind}\nTitle: ${document.title}\n\n${document.text.slice(0, MAX_TEXT)}`,
  maxTokens: 1024,
  json: true,
});

const replySchema = z.object({
  stance: z.number().min(-1).max(1),
  confidence: z.number().min(0).max(1),
  reason: z.string().max(1000).default(''),
});

export interface AiTone {
  score: number;
  confidence: number;
  reason: string;
}

export const parseAiTone = (text: string): AiTone | undefined => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    const parsed = replySchema.safeParse(
      JSON.parse(text.slice(start, end + 1)),
    );
    if (!parsed.success) return undefined;
    return {
      score: parsed.data.stance,
      confidence: parsed.data.confidence,
      reason: parsed.data.reason.slice(0, 200),
    };
  } catch {
    return undefined;
  }
};

export const toneRule: ConsensusRule<AiTone> = {
  parse: parseAiTone,
  combine: (answers) => ({
    ...combineScores(answers),
    reason: answers[0]?.reason ?? '',
  }),
  distance: scoreDistance,
};
