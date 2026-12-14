// @vitest-environment jsdom
import React from 'react';
import { it, beforeEach, afterEach, expect, vi } from 'vitest';
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EventConsole from './EventConsole';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('./api', () => ({ staffClient: { rpc } }));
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
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function mount(activeSlug?: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <EventConsole userId="admin" activeSlug={activeSlug} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
it('creates schedules in WIB and stores UTC independently of the browser timezone', async () => {
  rpc.mockImplementation(async (name: string) => ({
    data:
      name === 'get_managed_events'
        ? { canCreate: true, events: [] }
        : { id: 'event', slug: 'mabit-uji' },
    error: null,
  }));
  mount();
  const user = userEvent.setup();
  await user.click(await screen.findByText('Acara & jadwal'));
  await user.click(
    await screen.findByRole('button', { name: 'Buat acara baru' }),
  );
  expect(screen.getByRole('dialog', { name: 'Buat acara baru' })).toBeDefined();
  await user.type(screen.getByLabelText('Nama acara'), 'Mabit uji');
  await user.type(screen.getByLabelText('Lokasi'), 'Depok DIY');
  await user.type(
    screen.getByLabelText('Cerita singkat acara'),
    'Kajian pemuda',
  );
  fireEvent.change(screen.getByLabelText('Mulai (WIB)'), {
    target: { value: '2026-12-01T18:00' },
  });
  fireEvent.change(screen.getByLabelText('Selesai (WIB)'), {
    target: { value: '2026-12-02T06:00' },
  });
  await user.click(screen.getByRole('button', { name: 'Simpan acara' }));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('manage_event', {
      p_id: null,
      p_version: 0,
      p_payload: {
        title: 'Mabit uji',
        slug: 'mabit-uji',
        description: 'Kajian pemuda',
        location: 'Depok DIY',
        startsAt: '2026-12-01T11:00:00.000Z',
        endsAt: '2026-12-01T23:00:00.000Z',
        capacity: 100,
        registrationOpen: true,
      },
    }),
  );
});
it('copies the registration link for each row and jumps to the current event', async () => {
  const event = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'acara-satu',
    title: 'Acara pertama',
    description: 'Kajian',
    location: 'Depok',
    startsAt: null,
    endsAt: null,
    status: 'live',
    registrationOpen: true,
    capacity: 100,
    version: 0,
    canEdit: false,
  };
  rpc.mockResolvedValue({
    data: {
      canCreate: false,
      events: [
        event,
        {
          ...event,
          id: '22222222-2222-4222-8222-222222222222',
          slug: 'acara-dua',
          title: 'Acara kedua',
        },
      ],
    },
    error: null,
  });
  const user = userEvent.setup();
  const copy = vi.spyOn(navigator.clipboard, 'writeText');
  mount('acara-dua');
  await user.click(await screen.findByText('Acara & jadwal'));
  const current = screen.getByRole('listitem', { name: 'Acara kedua' });
  const scroll = vi.fn();
  current.scrollIntoView = scroll;
  await user.click(screen.getByRole('button', { name: 'Ke acara saat ini' }));
  expect(document.activeElement).toBe(current);
  expect(scroll).toHaveBeenCalledWith({ block: 'center' });
  expect(current.getAttribute('aria-current')).toBe('true');
  expect(
    within(current).queryByRole('link', { name: 'Kelola acara' }),
  ).toBeNull();

  await user.click(within(current).getByRole('button', { name: 'Salin link' }));
  expect(copy).toHaveBeenCalledWith(`${window.location.origin}/e/acara-dua`);
  expect(
    within(current).getByRole('button', { name: 'Link tersalin' }),
  ).toBeDefined();

  const first = within(screen.getByRole('listitem', { name: 'Acara pertama' }));
  expect(
    first.getByRole('link', { name: 'Kelola acara' }).getAttribute('href'),
  ).toBe('/e/acara-satu/staff');
  expect(screen.queryByRole('button', { name: 'Buat acara baru' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ubah jadwal' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Hapus acara' })).toBeNull();

  copy.mockRejectedValueOnce(new Error('Clipboard unavailable'));
  await user.click(first.getByRole('button', { name: 'Salin link' }));
  const fallback = screen.getByRole('dialog', {
    name: 'Salin link pendaftaran',
  });
  expect(
    (within(fallback).getByLabelText('Link pendaftaran') as HTMLInputElement)
      .value,
  ).toBe(`${window.location.origin}/e/acara-satu`);
  copy.mockRestore();
});

it('requires the exact event slug before permanently deleting a finished event', async () => {
  const event = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'acara-selesai',
    title: 'Acara selesai',
    description: 'Kajian',
    location: 'Depok',
    startsAt: null,
    endsAt: null,
    status: 'finished',
    registrationOpen: false,
    capacity: 100,
    version: 1,
    canEdit: true,
  };
  let events = [event];
  rpc.mockImplementation(async (name: string) => {
    if (name === 'delete_event') events = [];
    return { data: { canCreate: true, events }, error: null };
  });
  const user = userEvent.setup();
  mount(event.slug);
  await user.click(await screen.findByText('Acara & jadwal'));
  await user.click(screen.getByRole('button', { name: 'Hapus acara' }));
  const dialog = within(
    screen.getByRole('dialog', { name: 'Hapus acara permanen?' }),
  );
  const submit = dialog.getByRole('button', {
    name: 'Hapus permanen',
  }) as HTMLButtonElement;
  const input = dialog.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'acara-lain' } });
  expect(submit.disabled).toBe(true);
  fireEvent.change(input, { target: { value: event.slug } });
  await user.click(submit);
  expect(rpc).toHaveBeenCalledWith('delete_event', {
    p_event: event.id,
    p_confirm_slug: event.slug,
  });
  expect(
    await screen.findByText('Acara selesai sudah dihapus permanen.'),
  ).toBeDefined();
  expect(screen.queryByRole('listitem', { name: event.title })).toBeNull();
});
