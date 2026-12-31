import { useState, type FormEvent } from 'react';
import CenteredDialog from '../CenteredDialog';
import { changeStaffPassword } from './api';

export default function StaffPasswordSettings({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  return (
    <section className="game-panel" aria-label="Pengaturan akun saya">
      <h2>Akun saya</h2>
      <p className="muted">
        Ubah kata sandi untuk akun yang sedang kamu pakai.
      </p>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setNotice('');
          setOpen(true);
        }}
      >
        Ubah kata sandi
      </button>
      {notice && (
        <p role="status" className="staff-success">
          {notice}
        </p>
      )}
      {open && (
        <PasswordDialog
          userId={userId}
          onClose={() => setOpen(false)}
          onSaved={(signedIn) => {
            setOpen(false);
            setNotice(
              signedIn
                ? 'Kata sandimu sudah diubah.'
                : 'Kata sandimu sudah diubah. Gunakan kata sandi baru saat masuk kembali.',
            );
          }}
        />
      )}
    </section>
  );
}

function PasswordDialog({
  userId,
  onClose,
  onSaved,
}: {
  userId: string;
  onClose: () => void;
  onSaved: (signedIn: boolean) => void;
}) {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (
      password.length < 10 ||
      new TextEncoder().encode(password).length > 72
    ) {
      setError(
        'Pakai minimal 10 karakter. Jika kata sandi terlalu panjang, coba yang lebih pendek.',
      );
      return;
    }
    if (password === current) {
      setError('Pilih kata sandi yang berbeda dari kata sandi saat ini.');
      return;
    }
    if (password !== confirmation) {
      setError('Konfirmasi kata sandi belum cocok.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const signedIn = await changeStaffPassword(userId, current, password);
      onSaved(signedIn);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Kata sandi belum bisa diubah. Coba lagi, ya.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <CenteredDialog title="Ubah kata sandi" onClose={onClose} busy={busy}>
      <form onSubmit={save}>
        <label className="field">
          Kata sandi saat ini
          <input
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            disabled={busy}
            required
          />
        </label>
        <label className="field">
          Kata sandi baru
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={busy}
            minLength={10}
            required
          />
        </label>
        <small className="muted">Minimal 10 karakter.</small>
        <label className="field">
          Ulangi kata sandi baru
          <input
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            disabled={busy}
            required
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="toolbar-actions">
          <button
            type="button"
            className="secondary"
            onClick={onClose}
            disabled={busy}
          >
            Batal
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Menyimpan…' : 'Simpan kata sandi'}
          </button>
        </div>
      </form>
    </CenteredDialog>
  );
}
