export const DEFAULT_PARTICIPANTS = [
  'ตี๋',
  'ฟิว',
  'ต่อ',
  'ไนท์',
  'แป๊บ',
  'ฟ้า',
  'แพรว',
  'ป๋อ',
  'โบ้',
];

export const ALL_COLORS = [
  { id: 'red', name: 'สีแดง', hex: '#DC2626', text: '#FFFFFF' },
  { id: 'orange', name: 'สีส้ม', hex: '#EA580C', text: '#FFFFFF' },
  { id: 'yellow', name: 'สีเหลือง', hex: '#EAB308', text: '#18181B' },
  { id: 'green', name: 'สีเขียว', hex: '#16A34A', text: '#FFFFFF' },
  { id: 'blue', name: 'สีฟ้า', hex: '#0284C7', text: '#FFFFFF' },
  { id: 'purple', name: 'สีม่วง', hex: '#9333EA', text: '#FFFFFF' },
  { id: 'pink', name: 'สีชมพู', hex: '#DB2777', text: '#FFFFFF' },
  { id: 'white', name: 'สีขาว', hex: '#FFFFFF', text: '#18181B' },
  { id: 'black', name: 'สีดำ', hex: '#18181B', text: '#FFFFFF' },
];

export const EXTRA_COLORS = [
  { id: 'teal', name: 'สีเขียวมิ้นท์', hex: '#0D9488', text: '#FFFFFF' },
  { id: 'navy', name: 'สีกรมท่า', hex: '#1E3A8A', text: '#FFFFFF' },
  { id: 'brown', name: 'สีน้ำตาล', hex: '#92400E', text: '#FFFFFF' },
  { id: 'gray', name: 'สีเทา', hex: '#64748B', text: '#FFFFFF' },
  { id: 'indigo', name: 'สีคราม', hex: '#4F46E5', text: '#FFFFFF' },
  { id: 'lime', name: 'สีเขียวอ่อน', hex: '#65A30D', text: '#FFFFFF' },
];

export function getColorPaletteForCount(count) {
  if (count <= ALL_COLORS.length) return ALL_COLORS;
  return [...ALL_COLORS, ...EXTRA_COLORS].slice(0, count);
}

export const PRIZE_SLICE_COLORS = [
  { hex: '#DC2626', text: '#FFFFFF' },
  { hex: '#EA580C', text: '#FFFFFF' },
  { hex: '#CA8A04', text: '#FFFFFF' },
  { hex: '#16A34A', text: '#FFFFFF' },
  { hex: '#0284C7', text: '#FFFFFF' },
  { hex: '#4F46E5', text: '#FFFFFF' },
  { hex: '#9333EA', text: '#FFFFFF' },
  { hex: '#DB2777', text: '#FFFFFF' },
  { hex: '#0D9488', text: '#FFFFFF' },
];

export const STORAGE_KEY = 'ny_gift_wheel_shared_v2';
export const SOUND_STORAGE_KEY = 'ny_gift_wheel_sound_v1';
export const SESSION_IDENTITY_KEY = 'ny_gift_wheel_tab_identity_v2';
export const CHANNEL_NAME = 'ny_gift_wheel_sync_channel';
