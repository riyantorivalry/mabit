import type { Book } from './api';
import { eventIdentity } from '../../lib/eventIdentity';
export const storyHeadlines = [
  'Datang bawa nama.\nPulang bawa saudara.',
  'Semalam bersama.\nCeritanya selamanya.',
  'Satu malam.\nBanyak cerita baik.',
];
export async function createStory(
  book: Book,
  photoId: string,
  headline: string,
): Promise<Blob> {
  if (!book.unlocked || !book.identity)
    throw Error('Kartu dibuka setelah pengumuman akhir, ya.');
  if (document.fonts) await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx)
    throw Error('Browser belum bisa membuat kartu. Coba browser lain, ya.');
  const id = book.identity;
  const round = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
  ) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    color = '#f8f1dc',
    font = 'sans-serif',
  ) => {
    ctx.fillStyle = color;
    ctx.font = `${size}px ${font}`;
    ctx.fillText(value, x, y);
  };
  const fit = (
    value: string,
    max: number,
    size: number,
    font = 'sans-serif',
  ) => {
    ctx.font = `${size}px ${font}`;
    let result = value;
    while (ctx.measureText(result).width > max && result.length)
      result = result.slice(0, -1);
    return result === value ? value : result.slice(0, -1) + '…';
  };
  const image = async (
    src: string,
    x: number,
    y: number,
    w: number,
    h: number,
    r = 0,
    fitMode: 'cover' | 'contain' = 'cover',
  ) => {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () =>
        reject(
          Error('Ada foto yang belum bisa dibaca. Ganti foto atau coba lagi.'),
        );
      img.src = src;
    });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.clip();
    const scale = (fitMode === 'contain' ? Math.min : Math.max)(
        w / img.width,
        h / img.height,
      ),
      dw = img.width * scale,
      dh = img.height * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  };
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#123e36');
  bg.addColorStop(0.65, '#386752');
  bg.addColorStop(1, '#b3ad73');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.strokeStyle = '#eee5c532';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 1020, 1860);
  // Quiet sunrise arcs and stars give the frame depth without covering faces.
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(1050, 200, 180 + i * 42, 0, Math.PI * 2);
    ctx.strokeStyle = '#ead9a31c';
    ctx.stroke();
  }
  for (const [x, y] of [
    [85, 240],
    [955, 420],
    [970, 1370],
    [90, 1730],
  ]) {
    ctx.fillStyle = '#dbc98a';
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x + 4, y - 4);
    ctx.lineTo(x + 12, y);
    ctx.lineTo(x + 4, y + 4);
    ctx.lineTo(x, y + 12);
    ctx.lineTo(x - 4, y + 4);
    ctx.lineTo(x - 12, y);
    ctx.lineTo(x - 4, y - 4);
    ctx.closePath();
    ctx.fill();
  }
  text('JEJAK SAHABAT  /  KENANGAN MABIT', 76, 119, 23, '#e3d6a7');
  text(fit(eventIdentity, 910, 30), 76, 167, 30);
  const lines = headline.split('\n').slice(0, 2);
  lines.forEach((line, i) =>
    text(
      fit(line, 930, 68, 'Georgia'),
      76,
      292 + i * 81,
      68,
      '#fff5d7',
      'Georgia',
    ),
  );
  const main =
    book.photos.find((p) => p.id === photoId && p.image) ??
    book.photos.find((p) => p.kind === 'group' && p.image) ??
    book.photos.find((p) => p.image);
  round(64, 436, 952, 805, 8, '#fffcf0');
  if (main?.image) await image(main.image, 86, 459, 908, 674, 4, 'contain');
  else {
    round(86, 459, 908, 674, 4, '#d9dfc7');
    text('Foto belum ditambahkan', 215, 800, 38, '#526843', 'Georgia');
  }
  text(
    fit(
      main?.caption || id.teamName || 'Momen baik yang kita simpan.',
      810,
      29,
    ),
    109,
    1190,
    29,
    '#2c5144',
    'Georgia',
  );
  const portrait = book.photos.find((p) => p.kind === 'portrait' && p.image);
  if (portrait?.image) {
    round(76, 1280, 148, 148, 74, '#f9efcf');
    await image(portrait.image, 82, 1286, 136, 136, 68);
  }
  const nameX = portrait ? 251 : 76;
  text(
    fit(id.nickname, 1010 - nameX, 48),
    nameX,
    1341,
    48,
    '#fff9e8',
    'Georgia',
  );
  text(
    fit(id.teamName || 'Sahabat Mabit', 1010 - nameX, 25),
    nameX,
    1390,
    25,
    '#e4e7cb',
  );
  const stats = [
    `Kuis ${id.quizScore} poin${id.quizRank ? ' · #' + id.quizRank : ''}`,
    `${id.friendCount} teman baru`,
    id.teamRank ? `Kelompok #${id.teamRank}` : 'Bareng jadi berarti',
  ];
  stats.forEach((stat, i) => {
    round(76 + i * 310, 1470, 292, 89, 16, '#f8f4dc');
    text(fit(stat, 258, 23), 93 + i * 310, 1525, 23, '#254e3e');
  });
  const activity = book.photos
    .filter(
      (p) =>
        p.image &&
        (p.kind === 'activity' || p.kind === 'personal_activity') &&
        p.id !== main?.id,
    )
    .slice(0, 2);
  if (activity.length) {
    for (let i = 0; i < activity.length; i++)
      await image(activity[i].image!, 76 + i * 465, 1602, 445, 156, 12);
  } else {
    text(
      'Saling sapa. Saling jaga. Tumbuh bersama.',
      76,
      1650,
      31,
      '#fff7d8',
      'Georgia',
    );
    text('Semoga cerita baiknya terus berlanjut.', 76, 1701, 28, '#f2f0d9');
  }
  text('SATU MALAM, BEKAL BANYAK KEBAIKAN.', 76, 1820, 22, '#153c32');
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(Error('Kartu belum bisa disimpan. Coba lagi.')),
      'image/png',
    ),
  );
}
