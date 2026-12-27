import { type Page } from '@playwright/test';

export class RegistrationPage {
  constructor(readonly page: Page) {}
  async open(slug: string) {
    await this.page.goto('/e/' + slug);
    await this.page
      .getByRole('button', { name: 'Daftar mabit', exact: true })
      .click();
  }
  async fill(phone = '081234567890') {
    await this.page.getByLabel(/Nama lengkap/).fill('Peserta UI Otomatis');
    await this.page.getByLabel(/Nama panggilan/).fill('Sahabat UI');
    await this.page.getByLabel(/Nomor HP/).fill(phone);
    await this.page.getByLabel(/Asal kota/).fill('Data sintetis');
    await this.page
      .getByRole('combobox', { name: /Asal Cabang/ })
      .selectOption('Cabang Depok');
    await this.page.getByLabel(/Saya sudah baca/).check();
  }
  async review() {
    await this.page.getByRole('button', { name: /Cek data/ }).click();
  }
  async confirm() {
    await this.page
      .getByRole('button', { name: /Ya, daftar sekarang/ })
      .click();
  }
}
