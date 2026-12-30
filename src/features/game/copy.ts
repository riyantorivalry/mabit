// Refresh built-in instructions for existing events without rewriting event data.
// Text written by participants or organizers passes through unchanged.
const instructions: Record<string, string> = {
  'Jelajahi empat pos bersama kelompok. Pesan muncul otomatis saat GPS mendeteksi kalian sudah sampai. Ikuti rute pulang ke majlis lalu susun keempat pesan.':
    'Datangi empat pos bersama kelompok sesuai urutan di peta. Kalian bebas memilih jalan. Pesan terbuka otomatis saat tiba. Setelah itu, kembali ke majlis untuk menyusun keempat pesan.',
  'Kenali teman satu kelompok. Temukan tiga kesamaan yang tidak hanya berupa identitas umum. Beri kesempatan semua anggota berpartisipasi lewat bicara, tulisan, atau teman pendamping.':
    'Kenalan dulu sama teman sekelompok, yuk! Cari tiga kesamaan, misalnya hobi atau kebiasaan. Jangan cuma “sama-sama peserta”, ya. Ajak semua anggota ikut. Boleh cerita langsung, tulis, atau minta teman bantu menyampaikan.',
  'Terima kartu informasi dari petugas. Bagikan petunjuk masing-masing dan susun urutan jawaban bersama. Maksimal tiga percobaan; sesudahnya petugas membantu menyelesaikan. Alat dan kunci dipegang petugas, tidak dibagikan lewat aplikasi.':
    'Baca empat kartu digital pada panduan di bawah. Bagikan peran, dengarkan seluruh petunjuk, lalu susun urutan jawaban bersama. Kirim hasil dan alasan melalui aplikasi. Kalau perlu memperbaiki, ikuti catatan di aplikasi; bantuan panitia hanya jika diperlukan',
  'Seorang teman terus sendirian sementara kelompok mengejar waktu permainan. Apa tindakanmu, alasannya, dan bagaimana mengajaknya tanpa memaksa? Diskusikan bersama. Maksimal 1.000 karakter.':
    'Bayangkan ada teman yang terus sendirian, sementara kelompokmu lagi buru-buru menyelesaikan permainan. Apa yang akan kalian lakukan? Kenapa? Bagaimana cara mengajaknya tanpa memaksa? Bahas bareng, lalu tulis jawaban maksimal 1.000 karakter.',
  'Bangun jembatan dari alat standar yang disediakan petugas, lalu uji fungsi bersama. Bagikan peran dan jelaskan strategi. Peserta dapat mengambil peran perancang atau pengarah sesuai kebutuhan.':
    'Bikin jembatan dari alat yang disiapkan panitia, lalu coba apakah jembatannya berfungsi. Bagi tugas dan ceritakan cara kalian mengerjakannya. Semua bisa ikut, termasuk bikin rancangan atau memberi arahan.',
  'Pilih satu tugas nyata yang tersedia. Lakukan dengan aman dan sesuai kemampuan. Laporkan penyelesaian untuk diperiksa petugas; tidak perlu foto penerima bantuan.':
    'Pilih satu tugas yang tersedia, lalu kerjakan bareng sesuai kemampuan. Utamakan keselamatan, ya. Setelah selesai, ceritakan hasilnya supaya panitia bisa cek. Tidak perlu foto orang yang kamu bantu.',
};

export function missionInstructions(text: string) {
  return instructions[text] ?? text;
}

export function scoreLabel(text: string) {
  const labels: Record<string, string> = {
    'Tindakan relevan': 'Pilihan tindakan',
    'Diskusi inklusif': 'Semua anggota ikut diskusi',
    'Uji fungsi': 'Hasil uji jembatan',
    'Pembagian peran': 'Pembagian tugas',
    'Penjelasan strategi': 'Cara kelompok mengerjakan',
  };
  return labels[text] ?? text;
}
