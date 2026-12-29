// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FinaleControls } from './FinaleAdmin';
import type { FinaleSnapshot } from './api';

afterEach(cleanup);

it('requires the saved three-fragment board to follow the solution sequence', async () => {
  const fragments = [1, 2, 3].map((sequence) => ({
    id: `00000000-0000-4000-8000-00000000000${sequence}`,
    teamId: `10000000-0000-4000-8000-00000000000${sequence}`,
    teamName: `Kelompok ${sequence}`,
    body: `Potongan ${sequence}`,
    sequence,
    issued: true,
    fallbackReason: null,
    eligible: true,
  }));
  const data: FinaleSnapshot = {
    version: 4,
    phase: 'puzzle',
    mode: 'active',
    startedAt: '2026-12-29T00:00:00Z',
    completedAt: null,
    unlockedAt: null,
    total: 570,
    target: 399,
    message: 'Terima kasih.',
    solution: 'Potongan 1 Potongan 2 Potongan 3',
    overrideReason: null,
    fragments: [fragments[1], fragments[2], fragments[0]],
  };
  const send = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(
    <FinaleControls
      key={data.version}
      liveData={data}
      pending={false}
      send={send}
    />,
  );
  const complete = () =>
    screen.getByRole('button', {
      name: 'Selesaikan susunan',
    }) as HTMLButtonElement;
  expect(complete().disabled).toBe(true);
  await user.click(complete());
  expect(send).not.toHaveBeenCalled();

  for (let move = 0; move < 2; move++)
    await user.click(
      screen.getByRole('button', {
        name: 'Naikkan potongan Kelompok 1',
      }),
    );
  expect(complete().disabled).toBe(true);
  await user.click(
    screen.getByRole('button', {
      name: 'Tampilkan susunan di proyektor',
    }),
  );
  expect(send).toHaveBeenLastCalledWith({
    action: 'order',
    version: 4,
    payload: { fragmentIds: fragments.map((fragment) => fragment.id) },
  });
  expect(complete().disabled).toBe(true);

  rerender(
    <FinaleControls
      key={5}
      liveData={{ ...data, version: 5, fragments }}
      pending={false}
      send={send}
    />,
  );
  expect(complete().disabled).toBe(false);
  await user.click(complete());
  expect(send).toHaveBeenLastCalledWith({
    action: 'complete_puzzle',
    version: 5,
    payload: {},
  });
});
