import { describe, it, expect } from 'vitest';
import { registrationSchema } from './registration';
const base = {
  fullName: "Ahmad O'Farhan",
  nickname: 'Farhan',
  phone: '081234567890',
  origin: 'Bekasi',
  isStudying: false,
  isWorking: false,
  privacyAccepted: true,
  photoConsent: false,
};
describe('registration validation', () => {
  it('normalizes Indonesian phone and accepts neither status', () => {
    expect(registrationSchema.parse(base)).toMatchObject({
      phone: '+6281234567890',
      studyMajor: null,
      institution: null,
      occupation: null,
    });
  });
  it('requires both university fields', () => {
    expect(
      registrationSchema.safeParse({
        ...base,
        isStudying: true,
        studyMajor: 'Informatika',
      }).success,
    ).toBe(false);
  });
  it('requires occupation when working', () => {
    expect(
      registrationSchema.safeParse({ ...base, isWorking: true }).success,
    ).toBe(false);
  });
  it('accepts simultaneous study and work', () => {
    expect(
      registrationSchema.parse({
        ...base,
        isStudying: true,
        studyMajor: ' Informatika ',
        institution: 'Universitas A',
        isWorking: true,
        occupation: ' Pengembang ',
      }).occupation,
    ).toBe('Pengembang');
  });
  it('removes hidden stale fields', () => {
    expect(
      registrationSchema.parse({
        ...base,
        studyMajor: 'Lama',
        institution: 'Lama',
        occupation: 'Lama',
      }),
    ).toMatchObject({ studyMajor: null, institution: null, occupation: null });
  });
  it('rejects absent privacy acknowledgement, invalid phone and control characters', () => {
    for (const change of [
      { privacyAccepted: false },
      { phone: '123' },
      { fullName: 'Ahmad\u0000Farhan' },
    ])
      expect(registrationSchema.safeParse({ ...base, ...change }).success).toBe(
        false,
      );
  });
});
