// @vitest-environment jsdom
import React from 'react';
import { afterEach, it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import SessionBanner from './SessionBanner';
afterEach(cleanup);
it('highlights the current title and next step after a session closes', () => {
  render(
    <SessionBanner
      title="Mabit Pemuda Depok"
      session={{ code: 1, title: 'Kita Punya Kesamaan', ended: true }}
    />,
  );
  expect(
    screen.getByRole('heading', { name: 'Kita Punya Kesamaan' }),
  ).toBeDefined();
  expect(screen.getByText('Sesi selesai')).toBeDefined();
  expect(screen.getAllByText('Sesi 1 dari 5')).toHaveLength(1);
  expect(screen.getByText('Bersiap untuk Sesi 2')).toBeDefined();
  expect(screen.getByLabelText('Progres lima sesi').children).toHaveLength(5);
  expect(screen.getByLabelText('Sesi 1 sudah ditutup')).toBeDefined();
});
it('points to the finale after session five instead of inventing session six', () => {
  render(
    <SessionBanner
      title="Mabit"
      session={{ code: 5, title: 'Kebaikan', ended: true }}
    />,
  );
  expect(screen.getByText('Selanjutnya, penutup bersama')).toBeDefined();
  expect(screen.queryByText(/Sesi 6/)).toBeNull();
});
