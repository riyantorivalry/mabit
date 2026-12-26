import type { Page } from '@playwright/test';
import { id, type Scene } from '../fixtures/scene';

export async function syntheticPhoto(page: Page, color = '#245c43') {
  const data = await page.evaluate((color) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const context = canvas.getContext('2d')!;
    context.fillStyle = color;
    context.fillRect(0, 0, 64, 48);
    return canvas.toDataURL('image/png');
  }, color);
  return {
    name: 'synthetic.png',
    mimeType: 'image/png',
    buffer: Buffer.from(data.split(',')[1], 'base64'),
  };
}

export async function openPhotoUpload(page: Page, slug = 'ui-smoke') {
  await page.goto(`/e/${slug}/memories`);
  await page.getByText('Siapkan foto untuk bukumu', { exact: true }).click();
}

export function memoryScene(scene: Scene) {
  let nextId = 150;
  scene.handlers.manage_memory = (body) => {
    const payload = body.p_payload;
    if (body.p_action === 'delete_photo') {
      scene.book.photos = scene.book.photos.filter((p) => p.id !== payload.id);
    } else if (body.p_action === 'photo') {
      if (
        payload.kind === 'personal_activity' &&
        scene.book.photos.filter((p) => p.kind === 'personal_activity')
          .length >= 4
      )
        throw Error('PHOTO_LIMIT');
      if (payload.kind === 'portrait')
        scene.book.photos = scene.book.photos.filter(
          (p) => p.kind !== 'portrait',
        );
      scene.book.photos.push({
        id: id(nextId++),
        kind: payload.kind,
        caption: payload.caption,
        image: payload.image,
        participantId: id(3),
        teamId: payload.teamId ?? null,
      });
    }
  };
}

export function unlockedBook(scene: Scene) {
  scene.book.unlocked = true;
  scene.book.identity = {
    name: 'Peserta Buku UI',
    nickname: 'Sahabat UI',
    eventTitle: 'Mabit UI',
    date: null,
    teamName: null,
    quizRank: null,
    quizScore: 0,
    friendRank: null,
    friendCount: 0,
    teamRank: null,
    teamScore: null,
  };
}
