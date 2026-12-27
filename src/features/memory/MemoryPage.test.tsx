// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryContent } from './MemoryPage';
import MissionPhotos from './MissionPhotos';
import { PhotoUpload } from './PhotoUpload';
import PhotoCamera from './PhotoCamera';
import { loadMemory, MemoryLoadError, type Book } from './api';
vi.mock('./api', async (original) => ({
  ...(await original<typeof import('./api')>()),
  loadMemory: vi.fn(),
}));
const getUserMedia = vi.fn();
beforeEach(() => {
  getUserMedia.mockReset();
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const fixture: Book = {
  unlocked: false,
  settings: {
    version: 0,
    intro: 'Makasih sudah ikut.',
    activities: 'Belajar bersama.',
    meaning: 'Saling menjaga.',
  },
  identity: null,
  photos: [],
  friends: [],
  teams: [],
  participants: [],
};
function mount(data: Book) {
  vi.mocked(loadMemory).mockResolvedValue(data);
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <MemoryContent eventId="event" userId="user" />
    </QueryClientProvider>,
  );
}
it('captures a selfie in the live camera and previews it before saving', async () => {
  const stop = vi.fn();
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
    done(new Blob(['photo'], { type: 'image/jpeg' })),
  );
  const revokeObjectURL = vi.fn();
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL: () => 'blob:photo',
      revokeObjectURL,
    }),
  );

  mount({ ...fixture, photoContext: { teamId: 'team', canUploadGroup: true } });
  fireEvent.click(await screen.findByText('Siapkan foto untuk bukumu'));
  expect(screen.getByLabelText('Pilih foto').getAttribute('type')).toBe('file');
  fireEvent.click(screen.getByLabelText('Foto langsung'));
  expect(screen.queryByLabelText('Pilih foto')).toBeNull();
  expect(getUserMedia).not.toHaveBeenCalled();
  const save = screen.getByRole('button', { name: 'Simpan foto' });
  expect(save.hasAttribute('disabled')).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Ambil selfie' }));
  const camera = screen.getByRole('dialog', { name: 'Ambil selfie' });
  await waitFor(() =>
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce(),
  );
  expect(getUserMedia).toHaveBeenCalledExactlyOnceWith({
    video: { facingMode: { ideal: 'user' } },
    audio: false,
  });
  const video = within(camera).getByLabelText('Tampilan kamera langsung');
  Object.defineProperties(video, {
    videoWidth: { value: 1600 },
    videoHeight: { value: 1200 },
  });
  fireEvent.canPlay(video);
  fireEvent.click(within(camera).getByRole('button', { name: 'Ambil foto' }));
  expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 1200, 900);
  expect(stop).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByAltText('Pratinjau foto yang akan disimpan')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Ambil ulang' })).toBeTruthy();
  expect(save.hasAttribute('disabled')).toBe(false);

  fireEvent.click(screen.getByLabelText('Pilih dari galeri'));
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:photo');
  expect(save.hasAttribute('disabled')).toBe(true);
});
it('prefers the rear camera for group photos and offers a gallery fallback', async () => {
  getUserMedia.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
  mount({ ...fixture, photoContext: { teamId: 'team', canUploadGroup: true } });
  fireEvent.click(await screen.findByText('Siapkan foto untuk bukumu'));
  fireEvent.change(screen.getByLabelText('Jenis foto'), {
    target: { value: 'group' },
  });
  fireEvent.click(screen.getByLabelText('Foto langsung'));
  fireEvent.click(screen.getByRole('button', { name: 'Buka kamera' }));
  const dialog = screen.getByRole('dialog', { name: 'Ambil foto' });
  expect((await within(dialog).findByRole('alert')).textContent).toContain(
    'Akses kamera belum diizinkan',
  );
  expect(getUserMedia).toHaveBeenCalledExactlyOnceWith({
    video: { facingMode: { ideal: 'environment' } },
    audio: false,
  });
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Pilih dari galeri' }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByLabelText('Pilih foto').getAttribute('type')).toBe('file');
});
it('clears a selected group photo when refreshed permissions revoke group uploading', async () => {
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL: () => 'blob:group-draft',
      revokeObjectURL: vi.fn(),
    }),
  );
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const upload = (canUploadGroup: boolean) => (
    <QueryClientProvider client={cache}>
      <PhotoUpload
        eventId="event"
        userId="user"
        data={{ ...fixture, photoContext: { teamId: 'team', canUploadGroup } }}
      />
    </QueryClientProvider>
  );
  const view = render(upload(true));
  fireEvent.click(screen.getByText('Siapkan foto untuk bukumu'));
  fireEvent.change(screen.getByLabelText('Jenis foto'), {
    target: { value: 'group' },
  });
  fireEvent.change(screen.getByLabelText('Pilih foto'), {
    target: {
      files: [new File(['synthetic'], 'group.png', { type: 'image/png' })],
    },
  });
  fireEvent.change(
    screen.getByLabelText('Cerita singkat foto (boleh kosong)'),
    { target: { value: 'Draft foto kelompok' } },
  );
  expect(
    screen
      .getByRole('button', { name: 'Simpan foto' })
      .hasAttribute('disabled'),
  ).toBe(false);
  view.rerender(upload(false));
  await waitFor(() =>
    expect(
      screen
        .getByRole('button', { name: 'Simpan foto' })
        .hasAttribute('disabled'),
    ).toBe(true),
  );
  expect((screen.getByLabelText('Jenis foto') as HTMLSelectElement).value).toBe(
    'portrait',
  );
  expect(
    (
      screen.getByLabelText(
        'Cerita singkat foto (boleh kosong)',
      ) as HTMLInputElement
    ).value,
  ).toBe('');
  expect(screen.queryByAltText('Pratinjau foto yang akan disimpan')).toBeNull();
});

it('ignores an unfinished camera capture after the camera is closed', async () => {
  const stop = vi.fn();
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  let complete!: BlobCallback;
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    (callback) => {
      complete = callback;
    },
  );
  const capture = vi.fn();
  const view = render(
    <PhotoCamera
      selfie={false}
      onCapture={capture}
      onClose={() => {}}
      onChooseGallery={() => {}}
    />,
  );
  await waitFor(() =>
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce(),
  );
  const video = screen.getByLabelText('Tampilan kamera langsung');
  Object.defineProperties(video, {
    videoWidth: { value: 640 },
    videoHeight: { value: 480 },
  });
  fireEvent.canPlay(video);
  fireEvent.click(screen.getByRole('button', { name: 'Ambil foto' }));
  view.unmount();
  complete(new Blob(['synthetic'], { type: 'image/jpeg' }));
  expect(capture).not.toHaveBeenCalled();
  expect(stop).toHaveBeenCalledOnce();
});

it('allows preparing photos but withholds the book and PDF until the finale', async () => {
  mount(fixture);
  await screen.findByText(/Buku lengkap dibuka setelah/);
  expect(
    screen.queryByRole('button', { name: 'Cetak atau simpan PDF' }),
  ).toBeNull();
  expect(screen.getByText('Siapkan foto untuk bukumu')).toBeTruthy();
});

for (const [name, Component] of [
  ['book', MemoryContent],
  ['mission photos', MissionPhotos],
] as const)
  it(`preserves a photo caption on refresh failure and hides it on access denial: ${name}`, async () => {
    vi.mocked(loadMemory).mockResolvedValue(fixture);
    const cache = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    render(
      <QueryClientProvider client={cache}>
        <Component eventId="event" userId="user" />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByText('Siapkan foto untuk bukumu'));
    const caption = screen.getByLabelText(
      'Cerita singkat foto (boleh kosong)',
    ) as HTMLInputElement;
    fireEvent.change(caption, { target: { value: 'Cerita privat' } });
    vi.mocked(loadMemory).mockRejectedValueOnce(
      new MemoryLoadError('Temporary failure', true),
    );
    await cache.refetchQueries({
      queryKey: ['memory', 'participant', 'user', 'event'],
    });
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Cerita singkat foto (boleh kosong)')).toBe(
      caption,
    );
    expect(caption.value).toBe('Cerita privat');
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(caption.value).toBe('Cerita privat');
    vi.mocked(loadMemory).mockRejectedValueOnce(
      new MemoryLoadError('Access denied', false),
    );
    await cache.refetchQueries({
      queryKey: ['memory', 'participant', 'user', 'event'],
    });
    await screen.findByText('Access denied');
    expect(
      screen.queryByLabelText('Cerita singkat foto (boleh kosong)'),
    ).toBeNull();
    vi.mocked(loadMemory).mockRejectedValueOnce(
      new MemoryLoadError('Connection still unavailable', true),
    );
    await cache.refetchQueries({
      queryKey: ['memory', 'participant', 'user', 'event'],
    });
    await screen.findByText(
      'Buku kenangan belum bisa diperbarui. Coba lagi, ya.',
    );
    expect(
      screen.queryByLabelText('Cerita singkat foto (boleh kosong)'),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    fireEvent.click(await screen.findByText('Siapkan foto untuk bukumu'));
    expect(
      (
        screen.getByLabelText(
          'Cerita singkat foto (boleh kosong)',
        ) as HTMLInputElement
      ).value,
    ).toBe('');
  });
it('shows final ranks and narratives and opens the PDF print flow', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  mount({
    ...fixture,
    unlocked: true,
    identity: {
      name: 'Ahmad',
      nickname: 'Mad',
      eventTitle: 'Mabit',
      date: null,
      teamName: 'Salman',
      quizRank: 2,
      quizScore: 100,
      friendRank: 1,
      friendCount: 5,
      teamRank: 3,
      teamScore: 90,
    },
  });
  fireEvent.click(
    await screen.findByRole('button', { name: 'Cetak atau simpan PDF' }),
  );
  await waitFor(() => expect(print).toHaveBeenCalledOnce());
  expect(screen.getByText('#2')).toBeTruthy();
  expect(screen.getByText('Saling menjaga.')).toBeTruthy();
  expect(screen.getByText('Ahmad')).toBeTruthy();
});
