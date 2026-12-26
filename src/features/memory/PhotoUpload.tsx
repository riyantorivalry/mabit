import { useEffect, useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Images } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { staffClient } from '../staff/api';
import { saveMemory, compressPhoto, type Book } from './api';
import './memory.css';
import { useEventClosed } from '../EventBoundary';
import PhotoCamera from './PhotoCamera';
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
  const sourceId = useId();
  const client = staff ? staffClient! : supabase!,
    cache = useQueryClient(),
    [kind, setKind] = useState('portrait'),
    [target, setTarget] = useState(''),
    [caption, setCaption] = useState(''),
    [file, setFile] = useState<File | null>(null),
    [photoSource, setPhotoSource] = useState<'file' | 'camera'>('file'),
    [cameraOpen, setCameraOpen] = useState(false),
    [preview, setPreview] = useState<{ file: File; url: string }>(),
    [notice, setNotice] = useState(''),
    [epoch, setEpoch] = useState(0);
  const selfie = kind === 'portrait' && !staff;
  useEffect(() => {
    if (!file || (closed && !staff)) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [closed, file, staff]);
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
  useEffect(() => {
    if (!staff && kind === 'group' && !data.photoContext?.canUploadGroup) {
      setKind('portrait');
      setTarget('');
      setFile(null);
      setCaption('');
      setCameraOpen(false);
      setNotice('');
      setEpoch((value) => value + 1);
    }
  }, [data.photoContext?.canUploadGroup, kind, staff]);
  if (closed && !staff) return null;
  const clearFile = () => {
    setFile(null);
    setEpoch((n) => n + 1);
    setNotice('');
    mutation.reset();
  };
  const chooseSource = (source: 'file' | 'camera') => {
    setPhotoSource(source);
    clearFile();
  };
  return (
    <details className="game-panel memory-upload">
      <summary>
        {staff ? 'Tambah atau kelola foto buku' : 'Siapkan foto untuk bukumu'}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (file && !mutation.isPending && !cameraOpen) mutation.mutate();
        }}
        className="memory-upload-form"
      >
        <label className="field">
          Jenis foto
          <select
            value={kind}
            disabled={mutation.isPending}
            onChange={(e) => {
              setKind(e.target.value);
              setTarget('');
              clearFile();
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
              disabled={mutation.isPending}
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
        <fieldset className="photo-source" disabled={mutation.isPending}>
          <legend>Ambil fotonya dari mana?</legend>
          <label>
            <input
              type="radio"
              name={sourceId}
              checked={photoSource === 'file'}
              onChange={() => chooseSource('file')}
            />
            <Images size={17} aria-hidden="true" />
            Pilih dari galeri
          </label>
          <label>
            <input
              type="radio"
              name={sourceId}
              checked={photoSource === 'camera'}
              onChange={() => chooseSource('camera')}
            />
            <Camera size={17} aria-hidden="true" />
            Foto langsung
          </label>
        </fieldset>
        {file && preview?.file === file && (
          <figure className="photo-upload-preview">
            <img src={preview.url} alt="Pratinjau foto yang akan disimpan" />
            <figcaption>Cek fotonya sebelum disimpan.</figcaption>
          </figure>
        )}
        {photoSource === 'file' ? (
          <label className="field">
            {file ? 'Ganti foto' : 'Pilih foto'}
            <input
              key={epoch}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={mutation.isPending}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setNotice('');
                mutation.reset();
              }}
            />
          </label>
        ) : (
          <div className="photo-upload-camera">
            <button
              type="button"
              className="secondary"
              disabled={mutation.isPending}
              onClick={() => setCameraOpen(true)}
            >
              <Camera size={18} aria-hidden="true" />
              {file ? 'Ambil ulang' : selfie ? 'Ambil selfie' : 'Buka kamera'}
            </button>
          </div>
        )}
        <label className="field">
          Cerita singkat foto (boleh kosong)
          <input
            maxLength={200}
            disabled={mutation.isPending}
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
        <button
          type="submit"
          className="primary"
          disabled={!file || mutation.isPending}
        >
          {mutation.isPending ? 'Menyimpan foto…' : 'Simpan foto'}
        </button>
      </form>
      {cameraOpen && (
        <PhotoCamera
          selfie={selfie}
          onClose={() => setCameraOpen(false)}
          onChooseGallery={() => {
            setCameraOpen(false);
            chooseSource('file');
          }}
          onCapture={(photo) => {
            clearFile();
            setFile(photo);
            setCameraOpen(false);
          }}
        />
      )}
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
