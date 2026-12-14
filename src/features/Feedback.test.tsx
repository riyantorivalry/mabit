// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import Feedback from './Feedback';
import FeedbackAdmin from './staff/FeedbackAdmin';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc } }));
vi.mock('./staff/api', () => ({ staffClient: { rpc } }));
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
function mount(child: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(<QueryClientProvider client={client}>{child}</QueryClientProvider>);
}

it('lets a participant send only a suggestion and returns to the feedback card', async () => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  rpc.mockResolvedValue({ data: null, error: null });
  mount(<Feedback eventId="event" userId="user" />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Tulis masukan' }));
  expect(screen.getByRole('dialog', { name: 'Kritik dan saran' })).toBeTruthy();
  await user.selectOptions(
    await screen.findByLabelText('Dapat teman baru?'),
    'true',
  );
  await user.type(
    screen.getByLabelText('Kritik atau saran'),
    'Tambah jeda setelah kajian.',
  );
  await user.click(screen.getByRole('button', { name: 'Kirim masukan' }));
  await screen.findByText(/Masukanmu sudah disimpan/);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(rpc).toHaveBeenCalledWith('save_my_feedback', {
    p_event: 'event',
    p_made_friend: true,
    p_favorite: '',
    p_improvement: 'Tambah jeda setelah kajian.',
  });
});

it('lets an admin mark the current version of feedback as read', async () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const updatedAt = '2026-12-14T10:30:00Z';
  let reviewed = false;
  rpc.mockImplementation(async (name) => {
    if (name === 'mark_event_feedback_reviewed') {
      reviewed = true;
      return { error: null };
    }
    return {
      error: null,
      data: {
        total: 1,
        pending: reviewed ? 0 : 1,
        items: [
          {
            id,
            nickname: 'Sahabat',
            madeFriend: true,
            favorite: '',
            improvement: 'Tambah jeda.',
            updatedAt,
            reviewed,
          },
        ],
      },
    };
  });
  mount(<FeedbackAdmin eventId="event" userId="admin" />);
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: 'Tandai sudah dibaca' }),
  );
  await screen.findByText('Sudah dibaca');
  expect(rpc).toHaveBeenCalledWith('mark_event_feedback_reviewed', {
    p_event: 'event',
    p_participant: id,
    p_updated_at: updatedAt,
  });
});
