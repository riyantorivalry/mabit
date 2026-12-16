import type { Book } from './api';
import { eventIdentity } from '../../lib/eventIdentity';

export const storyHeadlines = [
  'Mabit bareng,\npulang jadi sahabat.',
  'Satu malam,\nbanyak cerita baik.',
  'Datang bawa nama,\npulang bawa saudara.',
];

const cream = '#fff8e8';
const gold = '#edcd8d';
const ink = '#18372e';
const serif = 'Georgia, serif';

export async function createStory(
  book: Book,
  photoId: string,
  headline: string,
): Promise<Blob> {
  if (!book.unlocked || !book.identity)
    throw Error('Kartu dibuka setelah pengumuman akhir, ya.');
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const context = canvas.getContext('2d');
  if (!context)
    throw Error('Browser belum bisa membuat kartu. Coba browser lain, ya.');

  const ctx = context;
  const id = book.identity;
  const main =
    book.photos.find((p) => p.id === photoId && p.image) ??
    book.photos.find((p) => p.kind === 'group' && p.image) ??
    book.photos.find((p) => p.image);
  const portrait = book.photos.find((p) => p.kind === 'portrait' && p.image);
  const showPortrait = portrait?.id !== main?.id;

  async function readImage(src?: string | null) {
    if (!src) return null;
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }
  const [mainImage, profileImage] = await Promise.all([
    readImage(main?.image).catch(() => {
      throw Error('Foto utama belum bisa dibaca. Coba pilih foto lain, ya.');
    }),
    readImage(showPortrait ? portrait?.image : null).catch(() => null),
  ]);

  function panel(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    color: string,
  ) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function text(
    value: string,
    x: number,
    y: number,
    width: number,
    font: string,
    color = cream,
  ) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, width);
  }

  function drawPhoto(
    img: HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ) {
    const scale = Math.max(
      width / img.naturalWidth,
      height / img.naturalHeight,
    );
    const drawnWidth = img.naturalWidth * scale;
    const drawnHeight = img.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.clip();
    ctx.drawImage(
      img,
      x + (width - drawnWidth) / 2,
      y + (height - drawnHeight) * 0.38,
      drawnWidth,
      drawnHeight,
    );
    ctx.restore();
  }

  const background = ctx.createRadialGradient(900, 150, 20, 900, 150, 1550);
  background.addColorStop(0, '#365949');
  background.addColorStop(1, '#122c25');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#edcd8d48';
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 145, 972, 1600);
  ctx.beginPath();
  ctx.arc(975, 192, 130, 0, Math.PI * 2);
  ctx.stroke();

  text(
    'JEJAK SAHABAT  /  KENANGAN MABIT',
    90,
    246,
    890,
    '600 23px sans-serif',
    gold,
  );
  const lines = headline.split('\n').slice(0, 2);
  lines.forEach((line, index) =>
    text(
      line,
      90,
      360 + index * 92,
      900,
      index ? 'italic 76px ' + serif : '76px ' + serif,
      index ? gold : cream,
    ),
  );

  panel(87, 520, 906, 694, 27, gold);
  panel(89, 522, 902, 690, 25, '#233d32');
  if (mainImage) {
    drawPhoto(mainImage, 103, 536, 874, 662, 17);
  } else {
    text('Kenangan Mabit', 160, 850, 760, '68px ' + serif);
    text('Foto belum ditambahkan', 160, 914, 760, '28px sans-serif', gold);
  }

  panel(87, 1250, 906, 345, 24, cream);
  let nameX = 124;
  if (profileImage) {
    drawPhoto(profileImage, 124, 1283, 98, 98, 49);
    nameX = 247;
  }
  text(id.nickname, nameX, 1330, 930 - nameX, '52px ' + serif, ink);
  text(
    id.teamName || 'Sahabat Mabit',
    nameX,
    1373,
    930 - nameX,
    '26px sans-serif',
    '#496659',
  );

  ctx.strokeStyle = '#d8c9a4';
  ctx.beginPath();
  ctx.moveTo(124, 1410);
  ctx.lineTo(956, 1410);
  ctx.stroke();

  const stats = [
    [
      'Kuis pribadi',
      id.quizRank
        ? `#${id.quizRank} · ${id.quizScore} poin`
        : `${id.quizScore} poin`,
    ],
    ['Kenalan baru', `${id.friendCount} teman`],
    [
      id.teamRank ? 'Peringkat kelompok' : 'Lentera kelompok',
      id.teamRank ? `#${id.teamRank}` : `${id.teamScore ?? 0} poin`,
    ],
  ];
  stats.forEach(([label, value], index) => {
    const x = 124 + index * 280;
    text(label, x, 1463, 257, '600 22px sans-serif', '#6c5428');
    text(value, x, 1524, 257, '38px ' + serif, ink);
  });

  text(id.eventTitle || eventIdentity, 90, 1675, 900, '27px sans-serif', gold);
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
