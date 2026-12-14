// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it } from 'vitest';
import EventAgenda from './EventAgenda';
const event = {
  slug: 'mabit-pemuda-depok',
  starts_at: '2026-12-31T11:15:00Z',
  ends_at: '2027-01-01T00:45:00Z',
};

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});

it('shows the public schedule without notes or leads and restores focus on close', async () => {
  render(<EventAgenda event={event} />);
  const trigger = screen.getByRole('button', { name: 'Lihat susunan acara' });
  const user = userEvent.setup();
  await user.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Susunan acara mabit' });
  expect(within(dialog).getAllByRole('listitem')).toHaveLength(21);
  expect(within(dialog).getByText('23.05–03.45')).toBeDefined();
  expect(
    within(dialog).getByRole('heading', { name: 'Jumat, 1 Januari 2027' }),
  ).toBeDefined();
  expect(
    within(dialog).queryByText(/proposal|penanggung jawab|sekretariat/i),
  ).toBeNull();
  await user.click(
    within(dialog).getByRole('button', { name: 'Tutup dialog' }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it('shows a lead for each session in the staff schedule', async () => {
  render(<EventAgenda event={event} staff />);
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Lihat susunan acara' }));
  const dialog = screen.getByRole('dialog', { name: 'Susunan acara mabit' });
  expect(within(dialog).getAllByText(/^Penanggung jawab$/)).toHaveLength(21);
  expect(within(dialog).getByText('Sekretariat')).toBeDefined();
  expect(within(dialog).queryByText(/proposal/i)).toBeNull();
});

it('hides the rundown for another event on the same dates or a rescheduled edition', () => {
  const view = render(<EventAgenda event={{ ...event, slug: 'acara-lain' }} />);
  expect(
    screen.getByText('Jadwal lengkap menyusul dari panitia.'),
  ).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  view.rerender(
    <EventAgenda event={{ ...event, ends_at: '2027-01-02T00:45:00Z' }} />,
  );
  expect(screen.queryByRole('button')).toBeNull();
});
