// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import ParticipantNav from './ParticipantNav';

afterEach(cleanup);

it('keeps participant destinations in order and marks the active page', async () => {
  render(
    <MemoryRouter initialEntries={['/e/mabit/quiz']}>
      <ParticipantNav slug="mabit" />
    </MemoryRouter>,
  );
  const nav = within(screen.getByRole('navigation', { name: 'Menu peserta' }));
  expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Tiketmu',
    'Misi kelompok',
    'Kuis pribadi',
    'Kuis wajib',
    'Tantangan Kenalan',
  ]);
  const current = () => nav.getByRole('link', { current: 'page' });
  expect(current().textContent).toBe('Kuis pribadi');
  await userEvent.click(nav.getByRole('link', { name: 'Kuis wajib' }));
  expect(current().textContent).toBe('Kuis wajib');
});

it('avoids duplicating the current activity link on ticket home', () => {
  render(
    <MemoryRouter>
      <ParticipantNav
        slug="mabit"
        ticketHome
        hasTeam={false}
        currentActivity="quiz"
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { current: 'page' }).textContent).toBe(
    'Tiketmu',
  );
  expect(screen.queryByRole('link', { name: 'Kuis pribadi' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Misi kelompok' })).toBeNull();
});
