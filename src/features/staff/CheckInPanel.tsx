import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check, Users, ScanLine } from 'lucide-react';
import { checkIn, type CheckInResult } from './api';
import { parseTicket } from '../../../shared/ticket';
import QrScanner from './QrScanner';
export function CheckInPanel({
  eventId,
  onChecked,
}: {
  eventId: string;
  onChecked: () => void;
}) {
  const [input, setInput] = useState(''),
    [ticket, setTicket] = useState(''),
    [preview, setPreview] = useState<CheckInResult | null>(null),
    [success, setSuccess] = useState(false),
    [validation, setValidation] = useState('');
  const lookup = useMutation({
    mutationFn: (token: string) => checkIn(eventId, token, false),
    onSuccess: (value) => {
      setPreview(value);
      setSuccess(false);
    },
  });
  const confirm = useMutation({
    mutationFn: () => checkIn(eventId, ticket, true),
    onSuccess: (value) => {
      setPreview(value);
      setSuccess(true);
      onChecked();
    },
  });
  const inspect = (raw: string) => {
    const value = parseTicket(raw);
    if (!value) {
      setValidation(
        'Ketik 8 huruf dan angka dari tiket, misalnya ABCD-EFGH, atau scan QR-nya. Kode panjang yang lama juga bisa.',
      );
      return;
    }
    setValidation('');
    setTicket(value);
    setInput('');
    setPreview(null);
    confirm.reset();
    lookup.mutate(value);
  };
  return (
    <div className="checkin-grid">
      <section className="checkin-card">
        <div className="section-label">MEJA KEDATANGAN</div>
        <h2>Periksa tiket peserta</h2>
        <p className="muted">
          Pindai QR atau masukkan kode peserta. Cocokkan namanya, lalu tandai
          sudah hadir.
        </p>
        {!lookup.isPending && !preview && <QrScanner onScan={inspect} />}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            inspect(input);
          }}
        >
          <label className="field">
            Atau ketik kode peserta
            <input
              autoComplete="off"
              value={input}
              maxLength={80}
              onChange={(e) => setInput(e.target.value)}
              placeholder="ABCD-EFGH atau kode tiket lama"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={lookup.isPending || confirm.isPending}
            />
          </label>
          <button
            className="secondary"
            disabled={lookup.isPending || confirm.isPending || !input.trim()}
          >
            {lookup.isPending ? 'Mengecek tiket…' : 'Cek tiket'}
          </button>
        </form>
        <p className="muted">
          Pakai kode di tiket peserta. Kode panjang yang lama juga bisa dipakai.
        </p>
        {(validation || lookup.error) && (
          <p className="alert" role="alert">
            {validation || lookup.error?.message}
          </p>
        )}
        <p className="muted">
          Check-in butuh internet. Kalau terputus, catat dulu di daftar
          cadangan, lalu masukkan ke aplikasi saat internet sudah tersambung.
        </p>
      </section>
      <section className="checkin-card checkin-result" aria-live="polite">
        {preview ? (
          <>
            <div className="success-icon">
              <Users size={25} />
            </div>
            <div className="section-label">
              {preview.alreadyCheckedIn
                ? 'SUDAH HADIR SEBELUMNYA'
                : success
                  ? 'SUDAH TERCATAT HADIR'
                  : 'COCOKKAN NAMA PESERTA'}
            </div>
            <h2>{preview.fullName}</h2>
            <p className="muted">Dipanggil {preview.nickname}</p>
            <div className="checkin-team">
              <span>Kelompok sahabat</span>
              <strong>
                {preview.teamName ||
                  'Belum dapat kelompok. Arahkan ke panitia, ya.'}
              </strong>
            </div>
            <p
              className={`status-pill ${preview.status === 'checked_in' ? 'present' : ''}`}
            >
              {preview.status === 'checked_in'
                ? 'Sudah check-in'
                : 'Belum check-in'}
            </p>
            {preview.checkedInAt && (
              <p className="muted">
                {new Date(preview.checkedInAt).toLocaleString('id-ID')}
              </p>
            )}
            {confirm.error && (
              <p role="alert" className="alert">
                {confirm.error.message}
              </p>
            )}
            {preview.status !== 'checked_in' && (
              <button
                className="primary wide"
                disabled={confirm.isPending}
                onClick={() => confirm.mutate()}
              >
                <Check size={17} />
                {confirm.isPending ? 'Menyimpan…' : 'Tandai sudah hadir'}
              </button>
            )}
            {preview.alreadyCheckedIn && (
              <p className="muted">
                Peserta ini sudah check-in, jadi tidak perlu dicatat lagi.
              </p>
            )}
            <button
              className="secondary wide"
              disabled={confirm.isPending}
              onClick={() => {
                setPreview(null);
                setTicket('');
                setSuccess(false);
                lookup.reset();
                confirm.reset();
              }}
            >
              Cek peserta berikutnya
            </button>
          </>
        ) : (
          <div className="empty-state">
            <ScanLine size={40} />
            <h3>Menunggu tiket peserta</h3>
            <p>
              Nama dan kelompok peserta akan muncul di sini setelah tiketnya
              dicek.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
