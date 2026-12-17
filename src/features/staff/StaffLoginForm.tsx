import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeStaffPhone } from '../../../shared/staff-invitation';

export default function StaffLoginForm({ client }: { client: SupabaseClient }) {
  const [params] = useSearchParams();
  const [method, setMethod] = useState(
    params.get('login') === 'phone' ? 'phone' : 'email',
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      const phone = method === 'phone' ? normalizeStaffPhone(identifier) : null;
      if (method === 'phone' && !phone)
        throw Error('Cek lagi nomor HP-nya, ya.');
      const { error } = await client.auth.signInWithPassword(
        phone ? { phone, password } : { email: identifier.trim(), password },
      );
      if (error)
        throw Error(
          'Belum bisa masuk. Cek lagi data masuk dan kata sandimu, ya.',
        );
    },
    onSuccess: () => setPassword(''),
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!login.isPending) login.mutate();
      }}
    >
      <label className="field">
        Masuk pakai
        <select
          value={method}
          disabled={login.isPending}
          onChange={(e) => {
            setMethod(e.target.value);
            setIdentifier('');
            login.reset();
          }}
        >
          <option value="email">Email</option>
          <option value="phone">Nomor HP</option>
        </select>
      </label>
      <label className="field">
        {method === 'phone' ? 'Nomor HP' : 'Email'}
        <input
          type={method === 'phone' ? 'tel' : 'email'}
          autoComplete="username"
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
        />
      </label>
      <label className="field">
        Kata sandi
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {login.error && (
        <p role="alert" className="alert">
          {login.error.message}
        </p>
      )}
      <button className="primary wide" disabled={login.isPending}>
        {login.isPending ? 'Memeriksa akun…' : 'Masuk'}
      </button>
    </form>
  );
}
