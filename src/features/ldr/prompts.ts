/** Original Indonesian pose ideas for Bilik Foto LDR. */
export const LDR_POSE_PROMPTS: readonly string[] = [
  'Tangan di pipi, senyum paling manis',
  'Tunjuk ke kamera seperti iklan',
  'Bikin bentuk hati dengan dua jari',
  'Peluk diri sendiri',
  'Tiru ekspresi kaget',
  'Kedip satu mata',
  'Angkat dua jari',
  'Tutup mulut tertawa',
  'Condongkan kepala ke samping',
  'Tunjuk langit-langit',
  'Pose menyender ke satu sisi',
  'Tangan membentuk huruf V di dagu',
  'Kedua tangan menutup pipi',
  'Bentuk huruf O dengan mulut',
  'Tunjuk temanmu di layar',
  'Angkat tangan seperti menyapa',
  'Tarik kerah baju seperti model',
  'Silangkan tangan sambil mengerutkan dahi',
];

/** Picks a random pose idea, avoiding an immediate repeat when possible. */
export function pickPosePrompt(exclude?: string | null, rand: () => number = Math.random): string {
  const pool = exclude ? LDR_POSE_PROMPTS.filter((p) => p !== exclude) : [...LDR_POSE_PROMPTS];
  const list = pool.length > 0 ? pool : [...LDR_POSE_PROMPTS];
  const index = Math.min(list.length - 1, Math.max(0, Math.floor(rand() * list.length)));
  return list[index];
}
