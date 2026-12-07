import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;
export async function requireSession() {
  if (!supabase)
    throw new Error('Aplikasi belum terhubung. Minta bantuan panitia, ya.');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error('Belum bisa masuk. Coba muat ulang halaman, ya.');
  if (!data.session) {
    const result = await supabase.auth.signInAnonymously();
    if (result.error)
      throw new Error('Belum bisa masuk. Cek internetmu, lalu coba lagi, ya.');
  }
  return supabase;
}
