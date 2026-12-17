// @vitest-environment jsdom
import React from 'react';
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegistrationForm from './RegistrationForm';
afterEach(cleanup);
it('supports both conditional sections, review and correction without submitting early', async () => {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(
    <RegistrationForm
      event={{
        id: 'd1c96752-6abe-45bb-8702-8d754ee3e815',
        slug: 'test',
        title: 'Test',
        description: '',
        location: '',
        starts_at: null,
        ends_at: null,
        capacity: 100,
        registration_open: true,
      }}
      onSubmit={onSubmit}
      pending={false}
      error=""
    />,
  );
  await user.type(screen.getByLabelText(/Nama lengkap/), 'Ahmad Farhan');
  await user.type(screen.getByLabelText(/Nama panggilan/), 'Farhan');
  await user.type(screen.getByLabelText(/Nomor HP/), '081234567890');
  await user.type(screen.getByLabelText(/Asal kota/), 'Bekasi');
  const branch = screen.getByRole('combobox', { name: /Asal Cabang/ });
  expect(screen.queryByLabelText(/Nama Cabang/)).toBeNull();
  await user.selectOptions(branch, 'Cabang Depok');
  expect(screen.queryByLabelText(/Nama Cabang/)).toBeNull();
  await user.selectOptions(branch, 'Lainnya');
  await user.click(screen.getByLabelText(/Lagi kuliah/));
  await user.click(screen.getByLabelText(/Lagi bekerja/));
  await user.type(screen.getByLabelText(/Jurusan/), 'Informatika');
  await user.type(screen.getByLabelText(/Nama kampus/), 'Universitas A');
  await user.type(screen.getByLabelText(/^Pekerjaan/), 'Pengembang');
  await user.click(screen.getByLabelText(/Saya sudah baca/));
  await user.click(screen.getByRole('button', { name: /Cek data/ }));
  expect(
    await screen.findByText('Isi nama cabang (2–120 karakter).'),
  ).toBeDefined();
  await user.type(screen.getByLabelText(/Nama Cabang/), 'Cabang Mlati');
  await user.click(screen.getByRole('button', { name: /Cek data/ }));
  expect(document.activeElement).toBe(screen.getByText('Cek data pendaftaran'));
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByText('Cabang Mlati')).toBeDefined();
  await user.click(screen.getByRole('button', { name: /Perbaiki data/ }));
  expect((screen.getByLabelText(/Jurusan/) as HTMLInputElement).value).toBe(
    'Informatika',
  );
  await user.click(screen.getByRole('button', { name: /Cek data/ }));
  await user.click(screen.getByRole('button', { name: /Ya, daftar sekarang/ }));
  expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({
      phone: '+6281234567890',
      isStudying: true,
      isWorking: true,
      branch: 'Lainnya',
      branchName: 'Cabang Mlati',
    }),
  );
});
