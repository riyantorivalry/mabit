import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
it('keeps the expanded bank unique, themed, sourced and structurally playable', () => {
  const bank = JSON.parse(
    readFileSync('supabase/content/quiz-trivia.json', 'utf8'),
  );
  expect(bank.map((t: any) => t.code).sort()).toEqual([
    'adab',
    'amanah',
    'digital',
    'kebiasaan',
    'ukhuwah',
  ]);
  const questions = bank.flatMap((t: any) => t.questions);
  expect(questions).toHaveLength(100);
  expect(new Set(questions.map((q: any) => q.code)).size).toBe(
    questions.length,
  );
  expect(
    new Set(questions.map((q: any) => q.prompt.toLowerCase().trim())).size,
  ).toBe(questions.length);
  for (const t of bank) {
    expect(t.questions.length).toBeGreaterThan(3);
    for (const q of t.questions) {
      expect(q.code.startsWith(t.code + '-')).toBe(true);
      expect(q.options).toHaveLength(4);
      expect(
        new Set(q.options.map((s: string) => s.trim().toLowerCase())).size,
      ).toBe(4);
      expect(q.correct).toBeGreaterThanOrEqual(0);
      expect(q.correct).toBeLessThan(4);
      expect(q.prompt.length).toBeLessThanOrEqual(250);
      expect(q.explanation.length).toBeGreaterThan(20);
      expect(q.source).toMatch(
        /https:\/\/(quran\.com\/\d+\/\d+|sunnah\.com\/(bukhari|muslim):\d+[a-z]?)/,
      );
    }
  }
});
