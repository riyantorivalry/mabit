// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { loadEvent, loadHomeEventSlug } from './features/registration/api';

vi.mock('./features/registration/api', () => ({
  loadEvent: vi.fn(async () => null),
  loadHomeEventSlug: vi.fn(),
}));
vi.mock('./features/registration/ParticipantEntry', () => ({
  default: function Registration() {
    const { pathname, search } = useLocation();
    return <h1>{pathname + search}</h1>;
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function mount(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it('opens the selected event from the home URL and preserves its query string', async () => {
  vi.mocked(loadHomeEventSlug).mockResolvedValue('mabit-depok');
  mount('/?returnTo=memories');
  expect(
    await screen.findByRole('heading', {
      name: '/e/mabit-depok?returnTo=memories',
    }),
  ).toBeDefined();
  expect(loadEvent).toHaveBeenCalledWith('mabit-depok');
});

it('shows an empty state when no event qualifies for the home URL', async () => {
  vi.mocked(loadHomeEventSlug).mockResolvedValue(null);
  mount('/');
  expect(
    await screen.findByRole('heading', { name: 'Belum ada acara aktif' }),
  ).toBeDefined();
  expect(loadEvent).not.toHaveBeenCalled();
});

it('continues to open a direct invitation independently of the home event', async () => {
  mount('/e/undangan-lain');
  expect(
    await screen.findByRole('heading', { name: '/e/undangan-lain' }),
  ).toBeDefined();
  expect(loadHomeEventSlug).not.toHaveBeenCalled();
});
