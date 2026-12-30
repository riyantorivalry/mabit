import { missionActivity, type Mission } from './api';
const guides: Record<
  number,
  {
    goal: string;
    tools: string;
    steps: string[];
    submit: string;
    check: string;
  }
> = {
  1: {
    goal: 'Semua anggota kenal dan mendapat kesempatan cerita.',
    tools:
      'HP pengirim jawaban. Foto profil diunggah lewat akun masing-masing; satu foto kelompok diunggah pengirim jawaban.',
    steps: [
      'Duduk membentuk lingkaran. Pilih satu teman untuk mengirim jawaban lewat aplikasi.',
      'Bergiliran sebut nama panggilan, asal, hobi, dan satu hal yang disukai. Teman lain mendengarkan sampai selesai.',
      'Cari tiga kesamaan yang nyata. Contoh: sama-sama suka bersepeda, suka membantu memasak, atau ingin belajar mengaji lebih rutin. Jangan hanya menulis sama-sama peserta.',
      'Isi tiga kolom kesamaan. Centang nama anggota yang ikut. Teman yang kurang nyaman bicara boleh menulis atau menitipkan cerita kepada temannya.',
    ],
    submit:
      'Tiga kesamaan dan daftar anggota yang ikut. Siapkan foto profil dan foto kelompok dari bagian foto di halaman ini.',
    check:
      'Pastikan tiga kesamaan berbeda dan semua anggota sudah mendapat kesempatan ikut.',
  },
  2: {
    goal: 'Melatih tabayun, adab mendengarkan, dan musyawarah pemuda dalam merawat ukhuwah.',
    tools:
      'Empat kartu digital di bawah, satu HP kelompok, dan catatan opsional. Durasi 15 menit.',
    steps: [
      'Menit 0–2: bayangkan kelompok pemuda kalian menyiapkan aksi peduli di majlis. Susun urutan empat kegiatan: Sambut, Dengar, Sepakati, dan Bergerak. Ini skenario latihan, bukan urutan baku ibadah.',
      'Bagi pemegang kartu A–D, pencatat, penjaga waktu, dan penyambung suara. Untuk 5–8 anggota, satu kartu dibaca berpasangan; bila kurang dari empat, anggota boleh memegang lebih dari satu kartu. Setiap anggota tetap mendapat giliran.',
      'Menit 2–6: buka kartu bergiliran di HP, baca kartu bagianmu, lalu sampaikan dengan kata sendiri. Anggota lain mendengarkan tanpa memotong dan mengulang pemahamannya untuk konfirmasi. Boleh menyampaikan lewat tulisan atau teman pendamping.',
      'Menit 6–10: musyawarahkan urutan empat kegiatan. Pencatat menghubungkan setiap keputusan dengan petunjuk kartu; jangan mengikuti suara paling keras atau menebak sebelum semua kartu dibahas.',
      'Menit 10–13: periksa semua petunjuk dan beri kesempatan anggota yang belum bicara. Pilih satu contoh aksi pemuda yang menjaga ukhuwah, misalnya menyapa teman baru atau membantu merapikan majlis bersama.',
      'Menit 13–15: kirim urutan, alasan yang merujuk kartu, cara semua anggota terlibat, dan satu pelajaran untuk aksi kalian. Jika diminta perbaikan, diskusikan dan kirim ulang selama sesi terbuka; tidak ada batas tiga percobaan atau pengurangan poin karena salah.',
    ],
    submit:
      'Format (maksimal 1.000 karakter): Urutan: ... → ... → ... → ...; Alasan dari kartu A–D: ...; Keterlibatan anggota: ...; Pelajaran dan aksi ukhuwah: ...',
    check:
      'Empat kegiatan muncul sekali, seluruh petunjuk cocok, dan semua anggota berkontribusi. Panitia memeriksa jawaban serta proses yang dilaporkan: 50 Lentera setelah disetujui, tanpa bonus kecepatan. Kartu digital dibaca bergiliran atas dasar amanah; aplikasi tidak membatasi akses kartu per orang.',
  },
  3: {
    goal: 'Menyimak ilmu dari ustadz dan merangkum tujuh poin penting dengan bahasa sendiri.',
    tools:
      'Catatan pribadi saat ceramah dan HP pengirim kelompok setelah ceramah. Durasi merangkum 15–20 menit.',
    steps: [
      'Selama ceramah, dengarkan ustadz dengan tertib. Aplikasi tetap hening; catat hal penting tanpa mengganggu kajian.',
      'Setelah ceramah selesai dan panitia membuka sesi, setiap anggota berbagi catatan. Peserta boleh menyampaikan lewat tulisan atau teman pendamping.',
      'Sepakati tujuh poin berbeda yang benar-benar disampaikan ustadz. Gunakan bahasa sendiri dan cocokkan dengan catatan teman; bagian yang belum jelas ditanyakan kepada ustadz atau pembina.',
      'Pengirim kelompok menulis poin bernomor 1–7, satu poin per baris, maksimal 1.000 karakter seluruhnya. Utamakan pesan tentang Islam, kehidupan pemuda, dan ukhuwah bila memang dibahas; jangan menambah materi atau mengarang dalil.',
    ],
    submit:
      'Tujuh poin penting ceramah ustadz, bernomor 1–7. Satu kalimat ringkas untuk setiap poin; tidak perlu menjawab studi kasus.',
    check:
      'Ada tepat tujuh poin berbeda yang sesuai ceramah. Rubrik: kelengkapan tujuh poin 0–15, kesesuaian materi 0–15, kejelasan rangkuman kelompok 0–10. Maksimal 40 Lentera; tidak menilai tingkat iman peserta.',
  },
  4: {
    goal: 'Belajar amanah, pembagian peran, dan saling menguatkan melalui jembatan dua kertas.',
    tools:
      'Tepat dua lembar kertas A4 sejenis, dua penyangga rendah yang stabil (misalnya tumpukan buku), dan koin sejenis. Tanpa sedotan, selotip, lem, atau bahan penguat lain. Durasi 15 menit.',
    steps: [
      'Bagi peran: perancang, pembuat, penguji, dan pencatat. Satu orang boleh memegang lebih dari satu peran.',
      'Pasang dua penyangga dengan celah 15 cm atau jarak seragam hasil simulasi panitia. Kedua kertas harus cukup panjang untuk bertumpu di kedua ujung. Jangan menambah penyangga di tengah.',
      'Biarkan kertas pertama tetap rata sebagai alas jembatan di atas kedua penyangga. Lipat kertas kedua bolak-balik menjadi zigzag/akordeon dan letakkan di atas alas. Arah lipatan memanjang melintasi celah; kedua ujung zigzag juga bertumpu pada penyangga.',
      'Letakkan koin satu per satu secara seimbang di bagian tengah atas jembatan. Tangan dilepas setiap kali menguji: tunggu 10 detik sebelum menambah koin. Catat jumlah koin terakhir yang bertahan penuh selama 10 detik. Hentikan saat jembatan melendut menyentuh meja atau koin jatuh; jangan menahan jembatan dengan tangan.',
      'Boleh rapikan lipatan lalu ulangi selama sesi masih terbuka. Laporkan peran, posisi alas dan zigzag, jumlah percobaan, jumlah koin yang bertahan, dan hasil apa adanya. Bahas bagaimana lipatan memperkaku kertas dan kerja sama membantu kalian menjalankan amanah.',
    ],
    submit:
      'Format: Dua kertas (alas rata + zigzag) ...; Celah ... cm; Peran ...; Percobaan ... kali; Koin bertahan 10 detik ... buah; Strategi/perbaikan dan pelajaran amanah ...',
    check:
      'Gunakan hanya dua kertas, penyangga, dan koin. Semua mendapat peran sesuai kemampuan, termasuk perancang/pencatat. Rubrik: uji fungsi 0–20, peran 0–10, strategi 0–10; maksimal 40 Lentera. Banyaknya koin dicatat sebagai hasil eksperimen, bukan bonus. Kembalikan alat dan koin dengan rapi.',
  },
  5: {
    goal: 'Melakukan satu tindakan peduli yang aman dan nyata.',
    tools:
      'Sapu, pengki, pel, lap, kantong sampah, dan sarung tangan sesuai area. Pilih satu dari enam area pada aplikasi. Durasi 10–15 menit.',
    steps: [
      'Tekan Mulai misi, lalu pilih satu tugas dari daftar dan tekan Ambil tugas ini. Jika baru diambil kelompok lain, pilih tugas yang masih tersedia.',
      'Pilihan area: aula majlis + kamar mandi dalam aula; halaman samping; dapur; depan asrama + tangga; toilet luar + bawah tangga; ruang tamu depan + ruang atas. Baca tugas sampai tuntas dan bagi pekerjaan sesuai kemampuan.',
      'Niatkan sebagai khidmah dan kepedulian terhadap tempat bersama. Minta izin sebelum masuk ruang yang sedang dipakai; jangan mengganggu orang beribadah atau memotret pengguna toilet.',
      'Kerjakan di area yang diizinkan. Untuk toilet gunakan sarung tangan dan alat terpisah dari dapur/majlis. Jangan mencampur cairan pembersih, menyentuh benda tajam, mengangkat beban berat, atau membersihkan kompor panas/peralatan listrik. Jaga tangga tetap aman dilewati dan cuci tangan setelah selesai.',
      'Kembali ke halaman ini dan tulis tindakan, pembagian peran, kondisi sebelum/sesudah, dan hasilnya.',
    ],
    submit:
      'Format: Tugas ...; Yang kami lakukan ...; Pembagian peran ...; Sebelum ...; Sesudah ...',
    check:
      'Tugas benar-benar dikerjakan, tempat aman, dan hasilnya dijelaskan dengan jelas.',
  },
};
export default function MissionGuide({ mission }: { mission: Mission }) {
  const activity = missionActivity(mission);
  if (activity === 'trail')
    return (
      <section className="mission-guide">
        <h3>Cara main Jejak Pesan Terpisah</h3>
        <ol>
          <li>
            Mulai dari majlis. Pengirim jawaban kelompok mengaktifkan GPS dan
            membuka peta di HP.
          </li>
          <li>
            Datangi pos yang disorot. Kalian bebas memilih jalan. Saat tiba,
            berhenti sejenak sampai pesan terbuka otomatis.
          </li>
          <li>
            Setelah empat pesan terkumpul, kembali ke majlis untuk membuka
            puzzle.
          </li>
          <li>
            Susun empat kartu berdasarkan petunjuknya, lalu kirim jawaban
            kelompok.
          </li>
        </ol>
      </section>
    );
  const g =
    guides[
      { intro: 1, legacy_message: 2, knowledge: 3, bridge: 4, care: 5 }[
        activity
      ]
    ];
  if (!g) return null;
  return (
    <section className="mission-guide">
      <h3>Cara main, dari awal sampai kirim</h3>
      <p>
        <strong>Tujuan:</strong> {g.goal}
      </p>
      <p>
        <strong>Yang disiapkan:</strong> {g.tools}
      </p>
      <ol>
        {g.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {activity === 'legacy_message' && (
        <div className="mission-clue-grid">
          {[
            'Kartu A — Adab menyambut: Sambut (sapa dan ajak teman baru dengan ramah) dilakukan sebelum Dengar. Sambut bukan kegiatan terakhir.',
            'Kartu B — Tabayun: Dengar (dengarkan kebutuhan teman dan konfirmasi pemahaman) tepat sebelum Sepakati. Jangan memutuskan kebutuhan teman tanpa mendengarnya.',
            'Kartu C — Musyawarah: Sepakati (bagi peran sesuai kemampuan melalui musyawarah) dilakukan sebelum Bergerak. Sepakati bukan kegiatan pertama.',
            'Kartu D — Ta’awun: Bergerak (jalankan aksi peduli bersama dan saling bantu) adalah kegiatan terakhir. Ada tepat satu kegiatan di antara Sambut dan Sepakati.',
          ].map((c) => (
            <p className="notice" key={c}>
              {c}
            </p>
          ))}
        </div>
      )}
      <p>
        <strong>Yang dikirim di aplikasi:</strong> {g.submit}
      </p>
      <p>
        <strong>Cek sebelum kirim:</strong> {g.check}
      </p>
      <p className="muted">
        Pengirim jawaban menekan Kirim jawaban dan menunggu status Menunggu
        dicek. Semua hasil dikumpulkan lewat aplikasi; tidak perlu menyerahkan
        kertas atau mengirim lewat chat. Panitia menilai dari kiriman. Minta
        bantuan hanya kalau ada alat bermasalah, situasi tidak aman, atau
        petunjuk masih belum jelas.
      </p>
    </section>
  );
}
