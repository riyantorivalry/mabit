// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import EventAgenda from './EventAgenda';

afterEach(() => {
  cleanup();
});

it('opens the proposal agenda for the matching WIB dates and restores focus on close', async () => {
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
  render(
    <EventAgenda
      startsAt="2026-12-31T11:15:00Z"
      endsAt="2027-01-01T00:45:00Z"
    />,
  );
  const trigger = screen.getByRole('button', { name: 'Lihat susunan acara' });
  const user = userEvent.setup();
  await user.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Susunan acara mabit' });
  expect(within(dialog).getAllByRole('listitem')).toHaveLength(21);
  expect(within(dialog).getByText('23.05–03.45 (hingga Jumat)')).toBeDefined();
  await user.click(
    within(dialog).getByRole('button', { name: 'Tutup dialog' }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it('keeps the proposal agenda accessible even when event dates differ', () => {
  render(
    <EventAgenda
      startsAt="2026-12-12T11:15:00Z"
      endsAt="2026-12-13T00:45:00Z"
    />,
  );
  expect(
    screen.queryByRole('button', { name: 'Lihat susunan acara' }),
  ).toBeDefined();
});
