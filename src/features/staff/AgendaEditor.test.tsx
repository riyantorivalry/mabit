// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import AgendaEditor from './AgendaEditor';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('./api', () => ({ staffClient: { rpc } }));
afterEach(cleanup);

it('imports the proposal CSV as an editable draft and saves it for the chosen event', async () => {
  rpc.mockImplementation(async (name) => ({
    data: name === 'get_event_agenda' ? { version: 0, items: [] } : null,
    error: null,
  }));
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <AgendaEditor
        event={{
          id: 'event-id',
          slug: 'acara-uji',
          title: 'Mabit Uji',
          starts_at: '2026-12-31T11:15:00Z',
          ends_at: '2027-01-01T00:45:00Z',
        }}
      />
    </QueryClientProvider>,
  );
  const file = readFileSync(
    'public/templates/susunan-acara-mabit-depok.csv',
    'utf8',
  );
  fireEvent.change(await screen.findByLabelText('Impor CSV'), {
    target: { files: [{ text: async () => file }] },
  });
  await screen.findByText(/21 kegiatan dimuat/);
  expect(rpc).not.toHaveBeenCalledWith('save_event_agenda', expect.anything());
  const user = userEvent.setup();
  const title = screen.getAllByLabelText('Nama kegiatan')[0];
  fireEvent.change(title, {
    target: { value: 'Check-in dan pembagian kelompok' },
  });
  await user.click(
    screen.getByRole('button', { name: 'Simpan susunan acara' }),
  );
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('save_event_agenda', {
      p_event: 'event-id',
      p_version: 0,
      p_items: expect.arrayContaining([
        {
          day: 1,
          start: '18:15',
          end: '18:35',
          activity: 'Check-in dan pembagian kelompok',
          lead: 'Sekretariat',
        },
        expect.objectContaining({ day: 2, start: '03:45' }),
      ]),
    }),
  );
  await screen.findByText('Jadwal tersimpan · 21 kegiatan.');
  client.clear();
});
