import type { CapsuleAward } from './api';
const xml = (value: string) =>
  value.replace(
    /[<>&"']/g,
    (c) =>
      ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        '"': '&quot;',
        "'": '&apos;',
      })[c]!,
  );
function lines(value: string, max: number) {
  const words = value.slice(0, 150).split(/\s+/),
    result = [''];
  for (const word of words) {
    if (result.at(-1)!.length + word.length > max && result.at(-1)!.length)
      result.push('');
    result[result.length - 1] += (result.at(-1) ? ' ' : '') + word;
  }
  return result.slice(0, 2);
}
export function capsuleSvg(award: CapsuleAward) {
  const team = lines(award.teamName, 48);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="660" viewBox="0 0 1000 660"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#153e42"/><stop offset="1" stop-color="#355847"/></linearGradient></defs><rect width="1000" height="660" fill="url(#sky)" rx="28"/><rect x="24" y="24" width="952" height="612" rx="18" fill="none" stroke="#bda26b" stroke-opacity=".55"/><circle cx="500" cy="154" r="50" fill="#ddc689"/><path d="M420 180h160M440 194h120" stroke="#ddc689" stroke-width="3"/><g fill="#f3e9ce" text-anchor="middle" font-family="Georgia,serif"><text x="500" y="70" font-family="Arial,sans-serif" font-size="17" letter-spacing="5">JEJAK SAHABAT · KAPSUL FAJAR</text><text x="500" y="258" font-size="20">Semalam bareng, pulang jadi teman.</text><text x="500" y="326" font-size="44">${xml(award.nickname.slice(0, 40))}</text>${team.map((t, i) => `<text x="500" y="${377 + i * 31}" font-size="25">${xml(t)}</text>`).join('')}<text x="500" y="476" font-family="Arial,sans-serif" font-size="20" letter-spacing="2">${xml(award.badge)}</text><text x="500" y="518" font-family="Arial,sans-serif" font-size="16">${award.completedMissions}/5 misi diselesaikan bersama kelompok</text><text x="500" y="574" font-size="17">Langkah kecil jadi lebih ringan kalau bareng-bareng.</text><text x="500" y="611" font-family="Arial,sans-serif" font-size="12">${xml(award.eventTitle.slice(0, 100))} · ${new Date(award.issuedAt).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })}</text></g></svg>`;
}
export async function downloadCapsuleCard(award: CapsuleAward) {
  const source = URL.createObjectURL(
    new Blob([capsuleSvg(award)], { type: 'image/svg+xml;charset=utf-8' }),
  );
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () =>
        reject(new Error('Kartunya belum bisa dibuat. Coba lagi, ya.'));
      img.src = source;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1320;
    const ctx = canvas.getContext('2d');
    if (!ctx)
      throw new Error(
        'Kartunya belum bisa disimpan di browser ini. Coba browser lain, ya.',
      );
    ctx.drawImage(img, 0, 0, 2000, 1320);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (v) =>
          v
            ? resolve(v)
            : reject(new Error('Kartunya belum bisa disimpan. Coba lagi, ya.')),
        'image/png',
      ),
    );
    const target = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.href = target;
      a.download = 'jejak-sahabat-kapsul-fajar.png';
      a.click();
    } finally {
      setTimeout(() => URL.revokeObjectURL(target), 1000);
    }
  } finally {
    URL.revokeObjectURL(source);
  }
}
