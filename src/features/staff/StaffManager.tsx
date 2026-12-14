import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, RefreshCw, UserPlus } from 'lucide-react';
import { z } from 'zod';
import CenteredDialog from '../CenteredDialog';
import { staffClient } from './api';
const schema = z.object({
  version: z.number(),
  members: z.array(
    z.object({
      userId: z.uuid(),
      email: z.string(),
      name: z.string(),
      role: z.string(),
      active: z.boolean(),
    }),
  ),
});
const roles: Record<string, string> = {
  admin: 'Admin acara',
  facilitator: 'Pendamping kelompok',
  station_guard: 'Penjaga pos',
  display: 'Layar proyektor',
  moderator: 'Moderator',
};
const errors: Record<string, string> = {
  FORBIDDEN: 'Hanya admin acara yang bisa mengelola panitia.',
  LAST_ADMIN:
    'Minimal satu admin harus tetap aktif. Tambahkan admin lain dulu, ya.',
  VERSION_CONFLICT: 'Daftar panitia sudah berubah. Muat ulang, lalu coba lagi.',
  EMAIL_EXISTS: 'Email ini sudah punya akun. Pilih “Beri akses ke acara ini”.',
  ACCOUNT_NOT_FOUND: 'Akun dengan email ini belum ada. Pilih “Buat akun baru”.',
  VALIDATION_ERROR:
    'Cek nama, email, dan kata sandinya. Kata sandi minimal 10 karakter.',
  RATE_LIMITED: 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.',
};
const message = (text: string) =>
  new Error(
    errors[Object.keys(errors).find((k) => text.includes(k)) ?? ''] ??
      'Belum berhasil. Cek koneksi, lalu coba lagi, ya.',
  );
export default function StaffManager({
  eventId,
  userId,
  eventTitle,
}: {
  eventId: string;
  userId: string;
  eventTitle: string;
}) {
  const passwordId = useId();
  const cache = useQueryClient(),
    queryKey = ['staff-management', userId, eventId];
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await staffClient!.rpc('get_event_staff', {
        p_event: eventId,
      });
      if (error) throw message(error.message);
      return schema.parse(data);
    },
    retry: false,
  });
  const [operation, setOperation] = useState<'create' | 'grant'>('create'),
    [accessChange, setAccessChange] = useState<{
      member: z.infer<typeof schema>['members'][number];
      version: number;
    } | null>(null),
    [formOpen, setFormOpen] = useState(false),
    [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [role, setRole] = useState('facilitator'),
    [visible, setVisible] = useState(false),
    [notice, setNotice] = useState('');
  const refresh = async () => {
    await cache.invalidateQueries({ queryKey });
    await cache.invalidateQueries({ queryKey: ['game', 'staff'] });
  };
  const create = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      const { error } = await staffClient!.functions.invoke('staff-admin', {
        body: {
          eventId,
          version: query.data!.version,
          operation,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          ...(operation === 'create' ? { password } : {}),
          role,
        },
      });
      if (error) {
        let code = '';
        try {
          code = (await error.context?.json())?.code;
        } catch {}
        throw message(code);
      }
    },
    onSuccess: async () => {
      setNotice(
        operation === 'create'
          ? 'Akun panitia sudah dibuat. Panitia bisa langsung masuk dengan email dan kata sandi yang tadi kamu isi.'
          : 'Akses acara sudah ditambahkan. Kata sandi akun tetap sama.',
      );
      await refresh();
      setFormOpen(false);
    },
    onSettled: () => {
      setPassword('');
    },
    onError: () => void cache.invalidateQueries({ queryKey }),
  });
  const toggle = useMutation({
    mutationFn: async ({
      member,
      version,
    }: NonNullable<typeof accessChange>) => {
      const { error } = await staffClient!.rpc('manage_event_staff', {
        p_event: eventId,
        p_user: member.userId,
        p_role: member.role,
        p_active: !member.active,
        p_version: version,
      });
      if (error) throw message(error.message);
    },
    onSuccess: async () => {
      setNotice('Akses panitia sudah diperbarui.');
      await refresh();
      await cache.invalidateQueries({ queryKey: ['staff-dashboard'] });
      setAccessChange(null);
    },
    onError: () => void cache.invalidateQueries({ queryKey }),
  });
  if (query.isPending) return <p role="status">Memuat daftar panitia…</p>;
  if (!query.data)
    return (
      <div className="game-panel">
        <p role="alert">{query.error?.message}</p>
        <button className="secondary" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </div>
    );
  const pending = create.isPending || toggle.isPending;
  const openForm = () => {
    if (pending) return;
    create.reset();
    setOperation('create');
    setName('');
    setEmail('');
    setPassword('');
    setRole('facilitator');
    setVisible(false);
    setNotice('');
    setFormOpen(true);
  };
  const closeForm = () => {
    setPassword('');
    setVisible(false);
    setFormOpen(false);
  };
  return (
    <section className="staff-manager">
      <div className="section-toolbar">
        <div>
          <h2>Kelola Panitia</h2>
          <p className="muted">
            Buat akun baru atau beri akses acara ke akun yang sudah ada.
          </p>
        </div>
        <button
          type="button"
          className="primary"
          aria-disabled={pending}
          onClick={openForm}
        >
          <UserPlus size={18} aria-hidden="true" />
          Tambah panitia
        </button>
      </div>
      {notice && (
        <p className="staff-success" role="status">
          {notice}
        </p>
      )}
      {(toggle.error || query.error) && (
        <p role="alert" className="alert">
          {toggle.error?.message || query.error?.message}
        </p>
      )}
      {formOpen && (
        <CenteredDialog
          title="Tambah panitia"
          onClose={closeForm}
          busy={create.isPending}
        >
          <form
            className="staff-account-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pending) create.mutate();
            }}
          >
            {create.error && (
              <p role="alert" className="alert">
                {create.error.message}
              </p>
            )}
            <fieldset disabled={pending} className="staff-account-fields">
              <label className="field">
                Pilih cara menambah panitia
                <select
                  value={operation}
                  onChange={(e) => {
                    setOperation(e.target.value as 'create' | 'grant');
                    setPassword('');
                    setVisible(false);
                    create.reset();
                  }}
                >
                  <option value="create">Buat akun baru</option>
                  <option value="grant">Beri akses ke acara ini</option>
                </select>
              </label>
              {operation === 'create' && (
                <label className="field">
                  Nama panitia
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </label>
              )}
              <label className="field">
                Email panitia
                <input
                  required
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              {operation === 'create' && (
                <div className="field">
                  <label htmlFor={passwordId}>Kata sandi</label>
                  <div className="staff-password">
                    <input
                      id={passwordId}
                      aria-describedby={`${passwordId}-hint`}
                      required
                      type={visible ? 'text' : 'password'}
                      minLength={10}
                      maxLength={128}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="secondary"
                      aria-label={
                        visible
                          ? 'Sembunyikan kata sandi'
                          : 'Tampilkan kata sandi'
                      }
                      onClick={() => setVisible((v) => !v)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <small id={`${passwordId}-hint`}>
                    Minimal 10 karakter. Bagikan langsung ke panitia yang
                    bersangkutan.
                  </small>
                </div>
              )}
              <label className="field">
                Tugas panitia
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  {['facilitator', 'station_guard', 'admin', 'display'].map(
                    (r) => (
                      <option value={r} key={r}>
                        {roles[r]}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <p className="muted">
                {role === 'admin'
                  ? 'Admin bisa mengelola peserta, misi, akun panitia, dan penutupan.'
                  : role === 'display'
                    ? 'Akun ini khusus masuk ke layar proyektor.'
                    : 'Pendamping dan penjaga pos menilai kelompok yang ditugaskan lewat halaman pemeriksaan misi.'}
              </p>
              <div className="staff-account-actions">
                <button type="button" className="secondary" onClick={closeForm}>
                  Batal
                </button>
                <button type="submit" className="primary">
                  {create.isPending
                    ? 'Menyimpan…'
                    : operation === 'create'
                      ? 'Buat akun panitia'
                      : 'Tambahkan akses acara'}
                </button>
              </div>
            </fieldset>
          </form>
        </CenteredDialog>
      )}
      <div className="game-panel staff-roster">
        <header className="staff-roster-header">
          <div>
            <h3>Daftar panitia</h3>
            <p className="muted">
              {query.data.members.filter((member) => member.active).length}{' '}
              akses aktif dari {query.data.members.length}
            </p>
          </div>
          <button
            type="button"
            className="secondary"
            disabled={pending || query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Muat ulang
          </button>
        </header>
        {query.data.members.length === 0 && (
          <p className="muted">Belum ada panitia di acara ini.</p>
        )}
        <div className="staff-member-list">
          {query.data.members.map((m) => (
            <article key={`${m.userId}:${m.role}`}>
              <div>
                <strong>{m.name}</strong>
                <p>{m.email}</p>
                <div className="staff-member-meta">
                  <small>{roles[m.role] ?? m.role}</small>
                  <small className="staff-access-status" data-active={m.active}>
                    {m.active ? 'Aktif' : 'Nonaktif'}
                  </small>
                  {m.userId === userId && <small>Akunmu</small>}
                </div>
              </div>
              <button
                className="secondary"
                disabled={pending}
                onClick={() => {
                  toggle.reset();
                  setAccessChange({ member: m, version: query.data.version });
                }}
              >
                {m.active ? 'Nonaktifkan akses' : 'Aktifkan akses'}
              </button>
            </article>
          ))}
        </div>
      </div>
      {accessChange && (
        <CenteredDialog
          title={
            accessChange.member.active
              ? 'Nonaktifkan akses panitia'
              : 'Aktifkan akses panitia'
          }
          busy={toggle.isPending}
          onClose={() => setAccessChange(null)}
        >
          <p>
            Akses {roles[accessChange.member.role] ?? accessChange.member.role}{' '}
            untuk <strong>{accessChange.member.name}</strong> di acara{' '}
            <strong>{eventTitle}</strong> akan{' '}
            {accessChange.member.active ? 'dinonaktifkan' : 'diaktifkan'}.
          </p>
          {toggle.error && <p role="alert">{toggle.error.message}</p>}
          {query.data.version !== accessChange.version && (
            <p role="status">
              Daftar akses sudah berubah. Tutup dialog dan pilih ulang akun
              panitia.
            </p>
          )}
          <div className="staff-account-actions">
            <button
              type="button"
              className="secondary"
              disabled={toggle.isPending}
              onClick={() => setAccessChange(null)}
            >
              Batal
            </button>
            <button
              type="button"
              className="primary"
              disabled={
                toggle.isPending || query.data.version !== accessChange.version
              }
              onClick={() => toggle.mutate(accessChange)}
            >
              {accessChange.member.active
                ? 'Nonaktifkan akses'
                : 'Aktifkan akses'}
            </button>
          </div>
        </CenteredDialog>
      )}
    </section>
  );
}
