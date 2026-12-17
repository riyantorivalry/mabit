import { parsePhoneNumberFromString } from 'libphonenumber-js';

export const invitationRoles = [
  'admin',
  'facilitator',
  'station_guard',
  'display',
] as const;
export type InvitationRole = (typeof invitationRoles)[number];
export const staffRoleNames = {
  admin: 'Admin acara',
  facilitator: 'Pendamping kelompok',
  station_guard: 'Penjaga pos',
  display: 'Layar proyektor',
  moderator: 'Moderator',
};

export function normalizeStaffPhone(value: string) {
  const phone = parsePhoneNumberFromString(value.trim(), {
    defaultCountry: 'ID',
    extract: false,
  });
  return phone?.isValid() && !phone.ext ? phone.number : null;
}
