import { randomUUID } from 'node:crypto';
import { checked } from '../../../scripts/local-runtime.mjs';
import { loadGame } from '../../../src/features/game/api';
import type { LocalEvent } from '../fixtures/local-event';

export async function arrangeExpedition(
  event: LocalEvent,
  participantId: string,
) {
  const client = event.runtime.client();
  checked(
    await client.auth.signInWithPassword({
      email: event.email,
      password: event.password,
    }),
    'Arrange game admin',
  );
  for (const action of ['initialize', 'auto']) {
    const roster = checked(
      await client.rpc('get_staff_dashboard', { p_event: event.id }),
      'Arrange roster',
    );
    checked(
      await client.rpc('manage_teams', {
        p_event: event.id,
        p_action: action,
        p_version: roster.rosterVersion,
        p_payload: { reason: 'Isolated expedition fixture' },
      }),
      'Arrange teams',
    );
  }
  const roster = checked(
    await client.rpc('get_staff_dashboard', { p_event: event.id }),
    'Arrange participant group',
  );
  const teamId: string = roster.participants.find(
    (p: { id: string }) => p.id === participantId,
  ).teamId;
  const game = () => loadGame(client, event.id, true);
  async function send(action: string, payload: Record<string, unknown> = {}) {
    const snapshot = await game();
    const assignment = snapshot.assignments.find(
      (a) => a.id === payload.assignmentId,
    );
    checked(
      await client.rpc('game_command', {
        p_event: event.id,
        p_action: action,
        p_request: randomUUID(),
        p_version: assignment?.version ?? snapshot.gameVersion,
        p_payload: payload,
      }),
      'Arrange ' + action,
    );
  }
  await send('prepare');
  await send('operator', {
    teamId,
    participantId,
    note: 'Operator for isolated UI expedition',
  });
  await send('reviewer', {
    teamId,
    userId: event.reviewer.id,
    note: 'Reviewer for isolated UI expedition',
  });
  await send('care_task', {
    description: 'Rapikan perlengkapan kelompok setelah kegiatan',
  });
  await send('launch');
  return { client, game, send, teamId };
}
