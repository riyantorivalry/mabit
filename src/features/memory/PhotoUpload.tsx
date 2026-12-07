import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { staffClient } from '../staff/api';
import { saveMemory, compressPhoto, type Book } from './api';
import './memory.css';
import { useEventClosed } from '../EventBoundary';
export function PhotoUpload({
  eventId,
  data,
  staff = false,
}: {
  eventId: string;
  userId: string;
  data: Book;
  staff?: boolean;
}) {
  const closed = useEventClosed();
  const client = staff ? staffClient! : supabase!,
    cache = useQueryClient(),
    [kind, setKind] = useState('portrait'),
    [target, setTarget] = useState(''),
    [caption, setCaption] = useState(''),
    [file, setFile] = useState<File | null>(null),
    [photoSource, setPhotoSource] = useState<'file' | 'camera'>('file'),
    [notice, setNotice] = useState(''),
    [epoch, setEpoch] = useState(0);
  const mutation = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      if (!file) throw Error('Pilih foto dulu, ya.');
      const image = await compressPhoto(file);
      await saveMemory(client, eventId, 'photo', {
        kind,
        caption,
        image,
        ...(staff && kind === 'group' ? { teamId: target } : {}),
        ...(!staff && kind === 'group'
          ? { teamId: data.photoContext?.teamId }
          : {}),
        ...(staff && (kind === 'portrait' || kind === 'personal_activity')
          ? { participantId: target }
          : {}),
      });
    },
    onSuccess: async () => {
      setNotice(
        'Foto sudah disimpan untuk kenangan. Untuk menyelesaikan misi, pengirim kelompok tetap perlu mengirim jawaban dari halaman Misi.',
      );
      setFile(null);
      setCaption('');
      setEpoch((n) => n + 1);
      await cache.invalidateQueries({ queryKey: ['memory'] });
      await cache.invalidateQueries({ queryKey: ['portrait'] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      saveMemory(client, eventId, 'delete_photo', { id }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['memory'] }),
  });
  if (closed && !staff) return null;
  return (
    <details className="game-panel memory-upload">
      <summary>
        {staff ? 'Tambah atau kelola foto buku' : 'Siapkan foto untuk bukumu'}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="memory-upload-form"
      >
        <label className="field">
          Jenis foto
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setTarget('');
            }}
          >
            <option value="portrait">Foto pribadi</option>
            <option value="personal_activity">Foto kegiatanku</option>
            {!staff && data.photoContext?.canUploadGroup && (
              <option value="group">Foto kelompok</option>
            )}
            {staff && (
              <>
                <option value="group">Foto kelompok</option>
                <option value="activity">Foto kegiatan bersama</option>
              </>
            )}
          </select>
        </label>
        {staff && kind !== 'activity' && (
          <label className="field">
            {kind === 'group' ? 'Kelompok' : 'Peserta'}
            <select
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="">Pilih…</option>
              {(kind === 'group' ? data.teams : data.participants).map((t) => (
                <option value={t.id} key={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <fieldset className="photo-source">
          <legend>Ambil fotonya dari mana?</legend>
          <label>
            <input
              type="radio"
              name={`photo-source-${staff ? 'staff' : 'own'}`}
              checked={photoSource === 'file'}
              onChange={() => {
                setPhotoSource('file');
                setFile(null);
                setEpoch((n) => n + 1);
              }}
            />
            Pilih dari file / galeri
          </label>
          <label>
            <input
              type="radio"
              name={`photo-source-${staff ? 'staff' : 'own'}`}
              checked={photoSource === 'camera'}
              onChange={() => {
                setPhotoSource('camera');
                setFile(null);
                setEpoch((n) => n + 1);
              }}
            />
            Foto langsung
          </label>
        </fieldset>
        <label className="field">
          {photoSource === 'file'
            ? 'Pilih foto'
            : kind === 'portrait'
              ? 'Ambil selfie'
              : 'Ambil foto langsung'}
          <input
            key={epoch}
            required
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture={
              photoSource === 'camera'
                ? kind === 'portrait'
                  ? 'user'
                  : 'environment'
                : undefined
            }
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        {photoSource === 'camera' && (
          <p className="muted">
            Di HP, tombol ini membuka kamera. Untuk foto pribadi gunakan selfie;
            foto kelompok memakai kamera belakang. Kalau browser belum
            mendukung, pilih foto dari perangkatmu.
          </p>
        )}
        <label className="field">
          Cerita singkat foto (boleh kosong)
          <input
            maxLength={200}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </label>
        <p className="muted">
          Foto diperkecil otomatis. Maksimal 1 foto pribadi, 4 foto kegiatan
          pribadi, 1 foto tiap kelompok, dan 6 foto kegiatan bersama. Pakai foto
          yang boleh dibagikan dalam buku acara, ya. Foto pribadi menjadi foto
          profil dan terlihat oleh teman yang mencatat perkenalan denganmu. Foto
          kelompok terbaru dipakai semua anggota.
        </p>
        <button className="primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Menyiapkan foto…' : 'Simpan foto'}
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {(mutation.error || remove.error) && (
        <p className="alert" role="alert">
          {mutation.error?.message || remove.error?.message}
        </p>
      )}
      <div className="memory-photo-list">
        {data.photos
          .filter(
            (p) =>
              staff || p.kind === 'portrait' || p.kind === 'personal_activity',
          )
          .map((p) => (
            <div key={p.id}>
              <span>
                {p.kind === 'portrait'
                  ? 'Foto pribadi'
                  : p.kind === 'personal_activity'
                    ? 'Foto kegiatan pribadi'
                    : p.kind === 'group'
                      ? 'Foto kelompok'
                      : 'Kegiatan bersama'}{' '}
                · {p.caption || 'Tanpa keterangan'}
              </span>
              <button
                className="secondary"
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm('Hapus foto ini dari buku?'))
                    remove.mutate(p.id);
                }}
              >
                Hapus foto
              </button>
            </div>
          ))}
      </div>
    </details>
  );
}
