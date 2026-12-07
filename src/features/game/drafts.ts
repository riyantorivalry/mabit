import { z } from 'zod';
const schema = z.object({
  text: z.string().max(10000),
  similarities: z.array(z.string().max(200)).length(3),
  members: z.array(z.string()).max(2000),
  taskId: z.string(),
  expiresAt: z.number(),
});
export function readMissionDraft(scope?: string) {
  if (!scope) return null;
  try {
    const value = schema.safeParse(
      JSON.parse(sessionStorage.getItem('mabit-draft:' + scope) || 'null'),
    );
    if (value.success && value.data.expiresAt > Date.now()) return value.data;
    sessionStorage.removeItem('mabit-draft:' + scope);
  } catch {
    /* Storage is optional. */
  }
  return null;
}
export function clearMissionDraft(scope: string) {
  try {
    sessionStorage.removeItem('mabit-draft:' + scope);
  } catch {
    /* Optional device storage. */
  }
}
export function clearParticipantDrafts() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith('mabit-draft:')) sessionStorage.removeItem(key);
  } catch {
    /* Optional device storage. */
  }
}
