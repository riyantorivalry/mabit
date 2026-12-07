-- Expand the initial bank; no per-theme quota or question cap. Preserve attempts and scores.
create or replace function public.seed_event_quiz(p_event uuid) returns void language plpgsql security definer set search_path='' as $$
declare item jsonb;question jsonb;t uuid;begin
 perform 1 from public.events where id=p_event for update;
 if exists(select 1 from public.events where id=p_event and quiz_ranking_state='revealed') then return;end if;
 for item in select value from jsonb_array_elements($catalog$[
  {
    "code": "adab",
    "title": "Adab sehari-hari",
    "description": "Trivia adab dari hadis sahih dan keseharian Nabi.",
    "questions": [
      {
        "code": "adab-makan",
        "prompt": "Saat tangan Umar bin Abi Salamah bergerak ke berbagai sisi hidangan, Nabi mengajarinya makan dari bagian mana?",
        "options": [
          "Bagian paling tengah",
          "Bagian yang paling dekat",
          "Bagian di depan orang lain",
          "Bagian yang paling banyak"
        ],
        "correct": 1,
        "explanation": "Umar yang masih kecil diajari menyebut nama Allah, memakai tangan kanan, dan mengambil makanan yang dekat. Adab makan diajarkan lewat bimbingan langsung yang sederhana.",
        "source": "Sahih al-Bukhari 5376 — https://sunnah.com/bukhari:5376"
      },
      {
        "code": "adab-kuat",
        "prompt": "Menurut Nabi dalam hadis Bukhari 6114, siapa yang disebut benar-benar kuat?",
        "options": [
          "Yang selalu menang bergulat",
          "Yang paling keras berbicara",
          "Yang mampu mengendalikan diri saat marah",
          "Yang tidak pernah berbeda pendapat"
        ],
        "correct": 2,
        "explanation": "Kekuatan dalam hadis ini dikaitkan dengan pengendalian diri saat marah. Ukurannya ternyata bukan sekadar kemampuan menjatuhkan lawan.",
        "source": "Sahih al-Bukhari 6114 — https://sunnah.com/bukhari:6114"
      },
      {
        "code": "adab-rumah",
        "prompt": "Aisyah ditanya apa yang Nabi lakukan di rumah. Apa jawabannya?",
        "options": [
          "Membantu keluarganya",
          "Selalu menyendiri sepanjang hari",
          "Hanya menerima tamu",
          "Menyerahkan semua urusan rumah kepada orang lain"
        ],
        "correct": 0,
        "explanation": "Aisyah menceritakan Nabi membantu keluarganya. Ketika waktu salat tiba, beliau keluar untuk salat. Sirah keseharian ini dekat sekali dengan adab di rumah.",
        "source": "Sahih al-Bukhari 676 — https://sunnah.com/bukhari:676"
      },
      {
        "code": "adab-luqman-wajah",
        "prompt": "QS Luqman 31:18 melarang memalingkan wajah dari orang lain karena sikap apa?",
        "options": [
          "Malu saat belajar",
          "Sedang berpikir",
          "Ingin beristirahat",
          "Sombong"
        ],
        "correct": 3,
        "explanation": "Nasihat Luqman menghubungkan cara memperlakukan orang dengan kerendahan hati. Memalingkan wajah karena merendahkan orang termasuk yang dilarang.",
        "source": "QS Luqman 31:18 — https://quran.com/31/18"
      },
      {
        "code": "adab-luqman-suara",
        "prompt": "Suara hewan apa yang disebut dalam nasihat merendahkan suara di QS Luqman 31:19?",
        "options": [
          "Keledai",
          "Singa",
          "Burung merpati",
          "Unta"
        ],
        "correct": 0,
        "explanation": "Ayat ini menasihati agar berjalan dengan wajar dan merendahkan suara, lalu menyebut suara keledai sebagai perumpamaan suara yang buruk.",
        "source": "QS Luqman 31:19 — https://quran.com/31/19"
      },
      {
        "code": "adab-izin-rumah",
        "prompt": "Sebelum masuk rumah orang lain, QS An-Nur 24:27 menyebut dua hal apa?",
        "options": [
          "Memanggil keras dan membuka pintu",
          "Meminta izin dan memberi salam",
          "Mengintip dan menunggu",
          "Membawa hadiah dan langsung masuk"
        ],
        "correct": 1,
        "explanation": "Meminta izin dan memberi salam menjaga kenyamanan penghuni. Kedekatan dengan pemilik rumah tidak menghapus adab ini.",
        "source": "QS An-Nur 24:27 — https://quran.com/24/27"
      },
      {
        "code": "adab-diminta-pulang",
        "prompt": "Sudah datang bertamu, tetapi diminta kembali. Apa petunjuk QS An-Nur 24:28?",
        "options": [
          "Tetap menunggu sampai dibukakan",
          "Masuk lewat pintu lain",
          "Meminta tetangga membukakan",
          "Kembali saja"
        ],
        "correct": 3,
        "explanation": "Ayat ini secara jelas mengajarkan kembali ketika diminta kembali. Menghormati batas orang lain adalah bagian dari adab bertamu.",
        "source": "QS An-Nur 24:28 — https://quran.com/24/28"
      },
      {
        "code": "adab-tiga-privasi",
        "prompt": "Berapa waktu khusus meminta izin bagi anak yang belum balig disebut dalam QS An-Nur 24:58?",
        "options": [
          "Satu waktu",
          "Tiga waktu",
          "Dua waktu",
          "Lima waktu"
        ],
        "correct": 1,
        "explanation": "Ayat ini menyebut sebelum Subuh, saat menanggalkan pakaian pada tengah hari, dan setelah Isya. Privasi di dalam rumah pun diperhatikan.",
        "source": "QS An-Nur 24:58 — https://quran.com/24/58"
      },
      {
        "code": "adab-julukan",
        "prompt": "QS Al-Hujurat 49:11 melarang memanggil orang dengan julukan seperti apa?",
        "options": [
          "Nama panggilan yang disetujui",
          "Sapaan yang sopan",
          "Nama yang diperkenalkan pemiliknya",
          "Julukan buruk yang merendahkan"
        ],
        "correct": 3,
        "explanation": "Ayat ini melarang saling mencela dan memanggil dengan gelar buruk. Nama panggilan yang menyenangkan teman berbeda dari ejekan.",
        "source": "QS Al-Hujurat 49:11 — https://quran.com/49/11"
      },
      {
        "code": "adab-makanan-tidak-suka",
        "prompt": "Apa yang Nabi lakukan ketika tidak menyukai suatu makanan, menurut Bukhari 5409?",
        "options": [
          "Mencela orang yang memasak",
          "Menyuruh semua orang berhenti makan",
          "Mengumumkan keburukannya",
          "Meninggalkannya tanpa mencela"
        ],
        "correct": 3,
        "explanation": "Abu Hurairah meriwayatkan bahwa Nabi tidak mencela makanan. Jika suka beliau makan, jika tidak beliau tinggalkan.",
        "source": "Sahih al-Bukhari 5409 — https://sunnah.com/bukhari:5409"
      },
      {
        "code": "adab-anas-sepuluh",
        "prompt": "Selama melayani Nabi sepuluh tahun, ucapan kasar ringan apa yang Anas katakan tidak pernah ia terima?",
        "options": [
          "Ucapan salam",
          "Ucapan terima kasih",
          "Panggilan namanya",
          "Ucapan uff sebagai keluhan kesal"
        ],
        "correct": 3,
        "explanation": "Anas mengingat kesabaran Nabi selama sepuluh tahun. Riwayatnya menyebut beliau tidak berkata uff kepadanya atau mencelanya dengan pertanyaan yang menyalahkan.",
        "source": "Sahih al-Bukhari 6038 — https://sunnah.com/bukhari:6038"
      },
      {
        "code": "adab-baik-diam",
        "prompt": "Menurut Bukhari 6018, pilihan bagi orang beriman terkait ucapan adalah apa?",
        "options": [
          "Berkata baik atau diam",
          "Selalu menjawab setiap percakapan",
          "Bicara paling banyak",
          "Menanggapi sebelum mendengar"
        ],
        "correct": 0,
        "explanation": "Hadis ini mengaitkan iman dengan tidak menyakiti tetangga, memuliakan tamu, dan menjaga ucapan.",
        "source": "Sahih al-Bukhari 6018 — https://sunnah.com/bukhari:6018"
      },
      {
        "code": "adab-salam-usia",
        "prompt": "Dalam Bukhari 6231, siapa yang dianjurkan memberi salam kepada yang lebih tua?",
        "options": [
          "Hanya pemimpin kelompok",
          "Hanya tuan rumah",
          "Yang lebih muda",
          "Yang paling kaya"
        ],
        "correct": 2,
        "explanation": "Riwayat tersebut menyebut yang muda memberi salam kepada yang tua, orang lewat kepada yang duduk, dan kelompok kecil kepada kelompok besar.",
        "source": "Sahih al-Bukhari 6231 — https://sunnah.com/bukhari:6231"
      },
      {
        "code": "adab-salam-kelompok",
        "prompt": "Dua rombongan bertemu. Menurut Bukhari 6231, kelompok mana yang lebih dahulu memberi salam?",
        "options": [
          "Kelompok yang lebih banyak",
          "Kelompok yang berpakaian seragam",
          "Kelompok yang lebih sedikit",
          "Kelompok yang datang dari jauh"
        ],
        "correct": 2,
        "explanation": "Adab salam dalam riwayat ini menyebut kelompok yang sedikit memberi salam kepada kelompok yang banyak. Ini bukan larangan bagi pihak lain untuk memulai.",
        "source": "Sahih al-Bukhari 6231 — https://sunnah.com/bukhari:6231"
      },
      {
        "code": "adab-izin-tiga",
        "prompt": "Sudah meminta izin masuk tiga kali tanpa mendapat izin. Menurut Nabi dalam Bukhari 6245, apa yang dilakukan?",
        "options": [
          "Menambah sampai sepuluh kali",
          "Kembali",
          "Mengintip dari jendela",
          "Tetap membuka pintu"
        ],
        "correct": 1,
        "explanation": "Abu Musa menerapkan petunjuk Nabi untuk kembali setelah tiga kali meminta izin tanpa diberi izin. Privasi pemilik rumah tetap dihormati.",
        "source": "Sahih al-Bukhari 6245 — https://sunnah.com/bukhari:6245"
      },
      {
        "code": "adab-lembut",
        "prompt": "Dalam Muslim 2593, sifat apa yang Allah cintai dan diberi keutamaan dibanding kekerasan?",
        "options": [
          "Ketergesa-gesaan",
          "Kekasaran",
          "Kelembutan",
          "Kesombongan"
        ],
        "correct": 2,
        "explanation": "Nabi menyampaikan kepada Aisyah bahwa Allah mencintai kelembutan dan memberi melalui kelembutan apa yang tidak diberikan melalui kekerasan.",
        "source": "Sahih Muslim 2593 — https://sunnah.com/muslim:2593"
      },
      {
        "code": "adab-salam-kenal",
        "prompt": "Dalam Bukhari 12, memberi salam dianjurkan kepada siapa?",
        "options": [
          "Hanya orang yang dikenal",
          "Hanya teman satu kelompok",
          "Hanya orang yang lebih tua",
          "Orang yang dikenal maupun yang belum dikenal"
        ],
        "correct": 3,
        "explanation": "Jawaban Nabi tentang kebaikan Islam mencakup memberi makan dan menyampaikan salam kepada yang dikenal serta yang belum dikenal.",
        "source": "Sahih al-Bukhari 12 — https://sunnah.com/bukhari:12"
      },
      {
        "code": "adab-napas-gelas",
        "prompt": "Menurut Bukhari 5630, apa yang tidak dilakukan ketika minum?",
        "options": [
          "Memegang gelas sendiri",
          "Bernapas di dalam wadah minum",
          "Berhenti sejenak sebelum melanjutkan",
          "Minum air yang tersedia"
        ],
        "correct": 1,
        "explanation": "Hadis ini melarang bernapas di dalam wadah saat minum. Pertanyaan ini khusus tentang adab wadah, tanpa menambah klaim kesehatan di luar riwayat.",
        "source": "Sahih al-Bukhari 5630 — https://sunnah.com/bukhari:5630"
      },
      {
        "code": "adab-pilihan-mudah",
        "prompt": "Ketika mendapat dua pilihan, Nabi memilih yang lebih mudah dengan syarat apa menurut Aisyah?",
        "options": [
          "Selama paling terkenal",
          "Selama dipuji orang",
          "Selama tidak mengandung dosa",
          "Selama menguntungkan diri sendiri"
        ],
        "correct": 2,
        "explanation": "Aisyah menyebut Nabi memilih yang lebih mudah selama bukan dosa. Kemudahan tetap berada dalam batas yang benar.",
        "source": "Sahih al-Bukhari 3560 — https://sunnah.com/bukhari:3560"
      },
      {
        "code": "adab-orang-tua",
        "prompt": "QS Al-Isra 17:23 bahkan melarang ucapan ringan apa kepada orang tua?",
        "options": [
          "Salam",
          "Terima kasih",
          "Permintaan maaf",
          "Uff atau ah sebagai keluhan kesal"
        ],
        "correct": 3,
        "explanation": "Larangan berkata uff disertai perintah tidak membentak dan berbicara mulia kepada orang tua, terutama ketika mereka lanjut usia.",
        "source": "QS Al-Isra 17:23 — https://quran.com/17/23"
      }
    ]
  },
  {
    "code": "ukhuwah",
    "title": "Ukhuwah & kerja bareng",
    "description": "Hal menarik tentang saling menguatkan dalam hadis dan sirah.",
    "questions": [
      {
        "code": "ukhuwah-zalim",
        "prompt": "Nabi mengajarkan menolong saudara yang berbuat zalim juga. Bagaimana caranya?",
        "options": [
          "Membela semua tindakannya",
          "Membantu menyembunyikan kesalahannya",
          "Membiarkannya sampai sadar sendiri",
          "Mencegahnya berbuat zalim"
        ],
        "correct": 3,
        "explanation": "Para sahabat juga bertanya tentang hal ini. Nabi menjelaskan bahwa mencegah seseorang berbuat zalim adalah bentuk pertolongan kepadanya. Saling mendukung tetap punya arah yang benar.",
        "source": "Sahih al-Bukhari 2444 — https://sunnah.com/bukhari:2444"
      },
      {
        "code": "ukhuwah-jari",
        "prompt": "Saat mengumpamakan orang beriman sebagai bangunan yang saling menguatkan, gerakan apa yang Nabi lakukan?",
        "options": [
          "Menunjuk ke langit",
          "Menautkan jari-jari kedua tangan",
          "Mengangkat satu jari saja",
          "Menepuk lantai"
        ],
        "correct": 1,
        "explanation": "Nabi menautkan jari-jari sebagai gambaran bagian bangunan yang saling menguatkan. Pesan kerja bareng dijelaskan dengan gerakan yang mudah diingat.",
        "source": "Sahih al-Bukhari 481 — https://sunnah.com/bukhari:481"
      },
      {
        "code": "ukhuwah-tamu",
        "prompt": "Dalam kisah tamu Nabi di rumah seorang Ansar, mengapa tuan rumah memadamkan lampu saat makan?",
        "options": [
          "Agar tamunya segera pulang",
          "Karena semua orang sudah selesai makan",
          "Agar tampak ikut makan padahal mendahulukan tamunya",
          "Agar tidak perlu menyiapkan hidangan"
        ],
        "correct": 2,
        "explanation": "Pasangan Ansar itu berpura-pura ikut makan sambil mendahulukan tamunya saat makanan terbatas. Riwayat ini menggambarkan sikap mengutamakan orang lain, terkait QS Al-Hasyr 59:9.",
        "source": "Sahih al-Bukhari 3798 — https://sunnah.com/bukhari:3798"
      },
      {
        "code": "ukhuwah-suku",
        "prompt": "Menurut QS Al-Hujurat 49:13, manusia dijadikan berbangsa dan bersuku agar apa?",
        "options": [
          "Saling membanggakan keturunan",
          "Saling menjauh",
          "Saling mengenal",
          "Membentuk tingkat kemuliaan berdasarkan suku"
        ],
        "correct": 2,
        "explanation": "Perbedaan bangsa dan suku diarahkan untuk saling mengenal. Ini dekat dengan tujuan tantangan kenalan di mabit.",
        "source": "QS Al-Hujurat 49:13 — https://quran.com/49/13"
      },
      {
        "code": "ukhuwah-mulia",
        "prompt": "Ukuran kemuliaan di sisi Allah dalam QS Al-Hujurat 49:13 adalah apa?",
        "options": [
          "Jumlah pengikut",
          "Kekayaan",
          "Ketakwaan",
          "Asal suku"
        ],
        "correct": 2,
        "explanation": "Ayat yang mengajak saling mengenal ini menegaskan ketakwaan sebagai ukuran kemuliaan. Ranking permainan bukan ukuran ketakwaan.",
        "source": "QS Al-Hujurat 49:13 — https://quran.com/49/13"
      },
      {
        "code": "ukhuwah-damai",
        "prompt": "Setelah menyebut orang beriman bersaudara, QS Al-Hujurat 49:10 memerintahkan apa?",
        "options": [
          "Membiarkan semua perselisihan",
          "Memihak yang paling dekat",
          "Mendamaikan saudara yang berselisih",
          "Mencari siapa paling populer"
        ],
        "correct": 2,
        "explanation": "Persaudaraan diikuti tanggung jawab mendamaikan, bukan hanya merasa satu kelompok.",
        "source": "QS Al-Hujurat 49:10 — https://quran.com/49/10"
      },
      {
        "code": "ukhuwah-tali",
        "prompt": "QS Ali Imran 3:103 mengajak berpegang bersama pada apa?",
        "options": [
          "Tali Allah",
          "Kebanggaan suku",
          "Kekuatan kelompok sendiri",
          "Pendapat orang paling terkenal"
        ],
        "correct": 0,
        "explanation": "Perintah berpegang pada tali Allah disertai larangan bercerai-berai dan pengingat nikmat dipersatukannya hati.",
        "source": "QS Ali Imran 3:103 — https://quran.com/3/103"
      },
      {
        "code": "ukhuwah-tolong",
        "prompt": "Kerja sama dalam dua hal apa yang diperintahkan QS Al-Maidah 5:2?",
        "options": [
          "Dosa dan permusuhan",
          "Kebajikan dan ketakwaan",
          "Ketenaran dan persaingan",
          "Keuntungan dan gengsi"
        ],
        "correct": 1,
        "explanation": "Ayat ini mengarahkan saling membantu pada kebajikan dan takwa, sekaligus melarang kerja sama dalam dosa dan permusuhan.",
        "source": "QS Al-Maidah 5:2 — https://quran.com/5/2"
      },
      {
        "code": "ukhuwah-teman-doa",
        "prompt": "QS Al-Kahf 18:28 mengajak bersabar bersama orang yang melakukan apa pagi dan petang?",
        "options": [
          "Berdoa kepada Tuhan mengharap rida-Nya",
          "Membanggakan perhiasan dunia",
          "Mencari perhatian orang",
          "Mengejar kedudukan semata"
        ],
        "correct": 0,
        "explanation": "Ayat ini mengingatkan agar tidak berpaling dari orang yang tulus berdoa demi mengejar perhiasan dunia.",
        "source": "QS Al-Kahf 18:28 — https://quran.com/18/28"
      },
      {
        "code": "ukhuwah-gua",
        "prompt": "Saat berada di gua, penghiburan apa yang diucapkan Nabi kepada sahabatnya dalam QS At-Taubah 9:40?",
        "options": [
          "Kita pasti tidak akan diuji lagi",
          "Tidak perlu membuat rencana",
          "Semua orang telah melupakan kita",
          "Jangan bersedih, Allah bersama kita"
        ],
        "correct": 3,
        "explanation": "Kisah hijrah dalam ayat ini memuat kalimat yang menguatkan sahabat di tengah keadaan sulit. Saling menenangkan adalah bagian dari kebersamaan.",
        "source": "QS At-Taubah 9:40 — https://quran.com/9/40"
      },
      {
        "code": "ukhuwah-pasar",
        "prompt": "Setelah mendapat tawaran bantuan dari Sad bin Ar-Rabi, Abdurrahman bin Auf justru meminta ditunjukkan ke mana?",
        "options": [
          "Istana",
          "Pasar",
          "Kebun kurma terjauh",
          "Rumah pemimpin Quraisy"
        ],
        "correct": 1,
        "explanation": "Dalam riwayat persaudaraan Muhajirin dan Ansar, Abdurrahman mendoakan keberkahan bagi Sad lalu meminta ditunjukkan pasar untuk berdagang.",
        "source": "Sahih al-Bukhari 3937 — https://sunnah.com/bukhari:3937"
      },
      {
        "code": "ukhuwah-khandaq",
        "prompt": "Saat persiapan Khandaq, pekerjaan apa yang dilakukan Nabi bersama para sahabat?",
        "options": [
          "Hanya menonton dari rumah",
          "Mengumpulkan hadiah pribadi",
          "Mengangkut tanah",
          "Menghitung pedagang pasar"
        ],
        "correct": 2,
        "explanation": "Al-Bara meriwayatkan Nabi mengangkut tanah sampai tubuh beliau terkena debu. Pemimpin ikut turun bekerja dalam kisah ini.",
        "source": "Sahih al-Bukhari 4104 — https://sunnah.com/bukhari:4104"
      },
      {
        "code": "ukhuwah-lapang",
        "prompt": "Menurut Muslim 2699a, orang yang melapangkan kesulitan seorang mukmin dijanjikan apa?",
        "options": [
          "Pasti menjadi pemimpin dunia",
          "Allah melapangkan kesulitannya pada hari kiamat",
          "Tidak akan mengalami ujian lagi",
          "Boleh mengabaikan kewajiban lain"
        ],
        "correct": 1,
        "explanation": "Riwayat ini mengaitkan pertolongan kepada saudara dengan pertolongan Allah. Ganjarannya tidak dibatasi pada keuntungan langsung di dunia.",
        "source": "Sahih Muslim 2699a — https://sunnah.com/muslim:2699a"
      },
      {
        "code": "ukhuwah-hati-amal",
        "prompt": "Menurut Muslim 2564c, Allah melihat apa, bukan rupa dan harta?",
        "options": [
          "Hati dan amal",
          "Jumlah kenalan dan pakaian",
          "Nama keluarga dan jabatan",
          "Popularitas dan suara"
        ],
        "correct": 0,
        "explanation": "Hadis ini mengingatkan untuk tidak menilai seseorang dari penampilan atau kekayaannya. Isi hati dan perbuatan menjadi perhatian.",
        "source": "Sahih Muslim 2564c — https://sunnah.com/muslim:2564c"
      },
      {
        "code": "ukhuwah-salam-damai",
        "prompt": "Dua orang saling menjauh. Menurut Muslim 2560a, siapa yang lebih baik di antara keduanya?",
        "options": [
          "Yang paling lama diam",
          "Yang lebih dahulu memberi salam",
          "Yang menunggu diminta maaf",
          "Yang mengumpulkan lebih banyak pendukung"
        ],
        "correct": 1,
        "explanation": "Riwayat ini mendorong memulai perbaikan hubungan dengan salam. Pertanyaan tidak menghapus pengecualian yang memiliki alasan syari.",
        "source": "Sahih Muslim 2560a — https://sunnah.com/muslim:2560a"
      },
      {
        "code": "ukhuwah-tubuh",
        "prompt": "Dalam Muslim 2586a, kasih sayang antarmukmin diumpamakan seperti apa?",
        "options": [
          "Dua jalan yang terpisah",
          "Kumpulan harta",
          "Satu tubuh",
          "Perlombaan tanpa akhir"
        ],
        "correct": 2,
        "explanation": "Jika satu anggota tubuh sakit, bagian lain ikut merasakan demam dan sulit tidur. Perumpamaan ini menggambarkan kepekaan terhadap saudara.",
        "source": "Sahih Muslim 2586a — https://sunnah.com/muslim:2586a"
      },
      {
        "code": "ukhuwah-cinta-saudara",
        "prompt": "Bukhari 13 mengaitkan kesempurnaan iman dengan mencintai untuk saudara apa yang kita cintai untuk siapa?",
        "options": [
          "Orang paling terkenal saja",
          "Kelompok sendiri saja",
          "Orang yang memberi hadiah",
          "Diri sendiri"
        ],
        "correct": 3,
        "explanation": "Hadis ini menumbuhkan kepedulian yang tidak hanya berpusat pada keuntungan diri sendiri.",
        "source": "Sahih al-Bukhari 13 — https://sunnah.com/bukhari:13"
      },
      {
        "code": "ukhuwah-tebar-salam",
        "prompt": "Dalam Muslim 54a, amalan apa yang Nabi arahkan agar tumbuh saling mencintai?",
        "options": [
          "Memperbanyak persaingan",
          "Menunggu disapa",
          "Membatasi pertemanan pada yang dikenal",
          "Menyebarkan salam"
        ],
        "correct": 3,
        "explanation": "Nabi menghubungkan penyebaran salam dengan tumbuhnya rasa saling mencintai di antara orang beriman.",
        "source": "Sahih Muslim 54a — https://sunnah.com/muslim:54a"
      },
      {
        "code": "ukhuwah-yatim",
        "prompt": "Saat menjelaskan kedekatan dengan pengasuh anak yatim di surga, Nabi merapatkan jari apa?",
        "options": [
          "Ibu jari dan kelingking",
          "Jari manis dan ibu jari",
          "Telunjuk dan jari tengah",
          "Kedua ibu jari"
        ],
        "correct": 2,
        "explanation": "Sahl bin Sad meriwayatkan isyarat telunjuk dan jari tengah untuk menggambarkan keutamaan merawat anak yatim.",
        "source": "Sahih al-Bukhari 6005 — https://sunnah.com/bukhari:6005"
      },
      {
        "code": "ukhuwah-mudahkan",
        "prompt": "Pesan Nabi dalam Bukhari 69 adalah memudahkan serta memberi kabar gembira, bukan melakukan apa?",
        "options": [
          "Mendengar pertanyaan",
          "Membantu teman belajar",
          "Mengulang penjelasan",
          "Mempersulit dan membuat orang menjauh"
        ],
        "correct": 3,
        "explanation": "Anas meriwayatkan arahan untuk memudahkan dan menggembirakan. Cara mengajak orang ikut belajar juga perlu diperhatikan.",
        "source": "Sahih al-Bukhari 69 — https://sunnah.com/bukhari:69"
      }
    ]
  },
  {
    "code": "amanah",
    "title": "Amanah & tanggung jawab",
    "description": "Amanah dalam kisah Al-Qur’an dan perjalanan Nabi.",
    "questions": [
      {
        "code": "amanah-pemandu",
        "prompt": "Saat hijrah, Nabi dan Abu Bakar mempercayai pemandu ahli yang saat itu masih mengikuti agama siapa?",
        "options": [
          "Kaum musyrik Quraisy",
          "Kaum Nasrani Najran",
          "Kaum Yahudi Madinah",
          "Kaum Majusi Persia"
        ],
        "correct": 0,
        "explanation": "Riwayat hijrah menyebut seorang pemandu ahli yang masih menganut agama kaum musyrik Quraisy. Nabi dan Abu Bakar mempercayakan kendaraan kepadanya. Keahlian dan kepercayaan hadir dalam perencanaan perjalanan itu.",
        "source": "Sahih al-Bukhari 3905 — https://sunnah.com/bukhari:3905"
      },
      {
        "code": "amanah-upah",
        "prompt": "Dalam kisah tiga orang terkurung di gua, upah pekerja yang tertinggal dikembangkan. Apa yang akhirnya diberikan kepada pekerja itu?",
        "options": [
          "Upah awalnya saja",
          "Separuh hasilnya",
          "Seluruh hasil pengembangan upahnya",
          "Hadiah kecil sebagai pengganti"
        ],
        "correct": 2,
        "explanation": "Salah seorang menceritakan upah yang dikembangkan hingga menjadi banyak harta. Ketika pekerjanya kembali, seluruh hasil itu diserahkan kepadanya. Amanah menjadi inti kisah, bukan sekadar menyimpan upah awal.",
        "source": "Sahih al-Bukhari 2272 — https://sunnah.com/bukhari:2272"
      },
      {
        "code": "amanah-yusuf",
        "prompt": "Saat meminta mengelola perbendaharaan negeri, dua kualitas apa yang Yusuf sebut dalam QS Yusuf 12:55?",
        "options": [
          "Kuat dan kaya",
          "Pandai berbicara dan terkenal",
          "Muda dan terpandang",
          "Pandai menjaga dan berpengetahuan"
        ],
        "correct": 3,
        "explanation": "Yusuf menyebut dirinya hafiz dan alim: mampu menjaga serta berpengetahuan. Tanggung jawab besar dikaitkan dengan kemampuan menjaga amanah dan kecakapan mengerjakannya.",
        "source": "QS Yusuf 12:55 — https://quran.com/12/55"
      },
      {
        "code": "amanah-pemilik",
        "prompt": "Kepada siapa amanah harus ditunaikan menurut QS An-Nisa 4:58?",
        "options": [
          "Orang paling berpengaruh",
          "Teman terdekat saja",
          "Pihak yang berhak menerimanya",
          "Siapa pun yang meminta lebih dulu"
        ],
        "correct": 2,
        "explanation": "Ayat ini memerintahkan penyerahan amanah kepada yang berhak dan keadilan ketika menetapkan hukum.",
        "source": "QS An-Nisa 4:58 — https://quran.com/4/58"
      },
      {
        "code": "amanah-saksi-diri",
        "prompt": "QS An-Nisa 4:135 meminta berlaku adil sekalipun kesaksian merugikan siapa?",
        "options": [
          "Hanya orang yang tidak dikenal",
          "Hanya orang kaya",
          "Hanya kelompok lain",
          "Diri sendiri atau keluarga dekat"
        ],
        "correct": 3,
        "explanation": "Keadilan dalam ayat ini tidak dibatasi oleh hubungan keluarga, kekayaan, atau kemiskinan pihak yang terlibat.",
        "source": "QS An-Nisa 4:135 — https://quran.com/4/135"
      },
      {
        "code": "amanah-benci-adil",
        "prompt": "Menurut QS Al-Maidah 5:8, kebencian kepada suatu kaum tidak boleh membuat kita apa?",
        "options": [
          "Memeriksa informasi",
          "Menghormati perjanjian",
          "Menjaga ucapan",
          "Berlaku tidak adil"
        ],
        "correct": 3,
        "explanation": "Ayat ini menuntut keadilan bahkan terhadap pihak yang tidak disukai, karena adil lebih dekat kepada takwa.",
        "source": "QS Al-Maidah 5:8 — https://quran.com/5/8"
      },
      {
        "code": "amanah-janji",
        "prompt": "Apa alasan menepati janji yang disebut pada akhir QS Al-Isra 17:34?",
        "options": [
          "Agar selalu dipuji",
          "Agar mendapat jabatan",
          "Agar tidak perlu bekerja",
          "Janji akan dimintai pertanggungjawaban"
        ],
        "correct": 3,
        "explanation": "Memenuhi janji bukan sekadar menjaga citra. Ayat ini menegaskan adanya pertanggungjawaban atas perjanjian.",
        "source": "QS Al-Isra 17:34 — https://quran.com/17/34"
      },
      {
        "code": "amanah-ciri-mukmin",
        "prompt": "Dua hal apa yang dijaga orang beriman dalam QS Al-Muminun 23:8?",
        "options": [
          "Amanah dan janji",
          "Popularitas dan pengikut",
          "Pujian dan gelar",
          "Kekayaan dan keturunan"
        ],
        "correct": 0,
        "explanation": "Di antara sifat orang beriman yang disebut dalam rangkaian ayat ini adalah menjaga amanah serta perjanjian.",
        "source": "QS Al-Muminun 23:8 — https://quran.com/23/8"
      },
      {
        "code": "amanah-pekerja",
        "prompt": "Dalam QS Al-Qasas 28:26, dua sifat pekerja yang baik disebut apa?",
        "options": [
          "Terkenal dan kaya",
          "Kuat dan dapat dipercaya",
          "Muda dan banyak teman",
          "Pandai memuji dan cepat bicara"
        ],
        "correct": 1,
        "explanation": "Seorang perempuan menyarankan kepada ayahnya agar mempekerjakan Musa, dengan menyebut kekuatan dan sifat amanah.",
        "source": "QS Al-Qasas 28:26 — https://quran.com/28/26"
      },
      {
        "code": "amanah-bulir",
        "prompt": "Dalam rencana Yusuf menghadapi masa sulit, hasil panen disimpan dalam keadaan bagaimana?",
        "options": [
          "Semuanya langsung dihabiskan",
          "Tetap pada bulirnya, kecuali sedikit untuk dimakan",
          "Semuanya dibagikan ke luar negeri",
          "Semuanya diolah menjadi makanan siap santap"
        ],
        "correct": 1,
        "explanation": "QS Yusuf 12:47 menyebut penyimpanan hasil panen pada bulirnya. Kisah ini dekat dengan tanggung jawab mengelola persediaan.",
        "source": "QS Yusuf 12:47 — https://quran.com/12/47"
      },
      {
        "code": "amanah-paceklik",
        "prompt": "Berapa tahun masa sulit yang disebut setelah masa bercocok tanam dalam QS Yusuf 12:48?",
        "options": [
          "Tiga tahun",
          "Lima tahun",
          "Sepuluh tahun",
          "Tujuh tahun"
        ],
        "correct": 3,
        "explanation": "Tujuh tahun sulit akan menghabiskan persediaan yang disiapkan, kecuali sedikit yang dipertahankan. Perencanaan dalam kisah ini punya jangka panjang.",
        "source": "QS Yusuf 12:48 — https://quran.com/12/48"
      },
      {
        "code": "amanah-hujan",
        "prompt": "Setelah masa sulit, QS Yusuf 12:49 mengabarkan tahun ketika manusia mendapat apa?",
        "options": [
          "Masa sulit tanpa akhir",
          "Hujan dan dapat memeras hasil tanaman",
          "Larangan menanam lagi",
          "Perintah meninggalkan negeri"
        ],
        "correct": 1,
        "explanation": "Ayat ini menyebut datangnya pertolongan berupa hujan dan kegiatan memeras hasil tanaman setelah masa sulit.",
        "source": "QS Yusuf 12:49 — https://quran.com/12/49"
      },
      {
        "code": "amanah-khianat",
        "prompt": "Dalam hadis tiga tanda kemunafikan, apa perilaku terhadap amanah yang diperingatkan?",
        "options": [
          "Mengembalikan titipan",
          "Bertanya saat belum paham",
          "Melaporkan kesalahan",
          "Berkhianat ketika dipercaya"
        ],
        "correct": 3,
        "explanation": "Bukhari 33 memperingatkan dusta, ingkar janji, dan khianat. Soal ini mengajak menjauhi sifat tersebut, bukan memberi label kepada peserta.",
        "source": "Sahih al-Bukhari 33 — https://sunnah.com/bukhari:33"
      },
      {
        "code": "amanah-niat-utang",
        "prompt": "Bukhari 2387 menyebut pertolongan Allah bagi orang yang mengambil harta orang lain dengan niat apa?",
        "options": [
          "Menghabiskannya tanpa tanggung jawab",
          "Menyembunyikannya dari pemilik",
          "Menghindari semua penagihan",
          "Mengembalikannya"
        ],
        "correct": 3,
        "explanation": "Hadis ini membedakan niat mengembalikan dari niat merusak atau menghabiskan. Meminjam tetap disertai tanggung jawab.",
        "source": "Sahih al-Bukhari 2387 — https://sunnah.com/bukhari:2387"
      },
      {
        "code": "amanah-tunda-utang",
        "prompt": "Dalam Bukhari 2400, menunda pembayaran utang oleh orang yang mampu disebut apa?",
        "options": [
          "Hadiah bagi pemilik piutang",
          "Kebiasaan yang dianjurkan",
          "Cara menghapus kewajiban",
          "Kezaliman"
        ],
        "correct": 3,
        "explanation": "Peringatan ini khusus menyebut orang yang mampu membayar, bukan menyamakan orang yang benar-benar kesulitan dengannya.",
        "source": "Sahih al-Bukhari 2400 — https://sunnah.com/bukhari:2400"
      },
      {
        "code": "amanah-jual-beli",
        "prompt": "Keberkahan transaksi dalam Bukhari 2079 dikaitkan dengan sikap apa dari penjual dan pembeli?",
        "options": [
          "Jujur dan menjelaskan keadaan barang",
          "Menutupi cacat agar cepat laku",
          "Memuji barang tanpa pemeriksaan",
          "Menghindari semua pertanyaan"
        ],
        "correct": 0,
        "explanation": "Riwayat ini mengaitkan keberkahan dengan kejujuran dan keterbukaan, serta memperingatkan dusta dan menyembunyikan keadaan barang.",
        "source": "Sahih al-Bukhari 2079 — https://sunnah.com/bukhari:2079"
      },
      {
        "code": "amanah-penjaga",
        "prompt": "Bukhari 893 mengumpamakan setiap orang sebagai apa yang bertanggung jawab atas yang dijaganya?",
        "options": [
          "Penonton",
          "Penjaga atau pemimpin",
          "Pemilik semua harta",
          "Hakim bagi semua orang"
        ],
        "correct": 1,
        "explanation": "Hadis ini menyebut tanggung jawab dalam beragam peran, termasuk penguasa, keluarga, dan orang yang menjaga harta.",
        "source": "Sahih al-Bukhari 893 — https://sunnah.com/bukhari:893"
      },
      {
        "code": "amanah-asma-bekal",
        "prompt": "Dalam persiapan hijrah, Asma menggunakan potongan apa untuk mengikat kantong bekal?",
        "options": [
          "Tali busur",
          "Ikat pinggangnya",
          "Kain tenda milik orang lain",
          "Pelepah kurma yang dibeli"
        ],
        "correct": 1,
        "explanation": "Riwayat hijrah menyebut Asma mengikat kantong bekal dengan potongan ikat pinggang. Peran menyiapkan kebutuhan perjalanan juga penting.",
        "source": "Sahih al-Bukhari 3905 — https://sunnah.com/bukhari:3905"
      },
      {
        "code": "amanah-dinding-yatim",
        "prompt": "Mengapa dinding dua anak yatim diperbaiki dalam penjelasan QS Al-Kahf 18:82?",
        "options": [
          "Agar harta segera diambil penduduk",
          "Melindungi harta mereka sampai dewasa",
          "Agar rumah dijual lebih mahal",
          "Agar kedua anak meninggalkan kota"
        ],
        "correct": 1,
        "explanation": "Di bawah dinding ada harta milik dua anak yatim. Ayat ini menjelaskan penjagaan hak mereka sampai mampu mengambilnya.",
        "source": "QS Al-Kahf 18:82 — https://quran.com/18/82"
      },
      {
        "code": "amanah-sembunyi-saksi",
        "prompt": "Selain menunaikan amanah, QS Al-Baqarah 2:283 melarang menyembunyikan apa?",
        "options": [
          "Hadiah kejutan yang baik",
          "Menu makanan",
          "Rencana perjalanan pribadi",
          "Kesaksian"
        ],
        "correct": 3,
        "explanation": "Bagian akhir ayat ini melarang menyembunyikan kesaksian dan memperingatkan dosa hati orang yang menyembunyikannya.",
        "source": "QS Al-Baqarah 2:283 — https://quran.com/2/283"
      }
    ]
  },
  {
    "code": "digital",
    "title": "Bijak di dunia digital",
    "description": "Trivia tentang kabar, prasangka, dan menjaga ucapan; dekat dengan dunia online.",
    "questions": [
      {
        "code": "digital-tabayun",
        "prompt": "QS Al-Hujurat 49:6 memerintahkan memeriksa berita dari orang fasik. Kerugian apa yang disebut sebagai alasannya?",
        "options": [
          "Kehilangan kesempatan menjadi terkenal",
          "Mencelakai suatu kaum tanpa tahu lalu menyesal",
          "Tidak menjadi orang pertama yang menyebarkan",
          "Kabar menjadi kurang menarik"
        ],
        "correct": 1,
        "explanation": "Ayat itu mengingatkan akibat mencelakai orang karena ketidaktahuan, lalu menyesal. Memeriksa kabar sebelum meneruskannya di grup adalah penerapan nilai ini; ayatnya tidak khusus membahas internet.",
        "source": "QS Al-Hujurat 49:6 — https://quran.com/49/6"
      },
      {
        "code": "digital-ghibah",
        "prompt": "Dalam QS Al-Hujurat 49:12, menggunjing diumpamakan dengan tindakan apa?",
        "options": [
          "Memakan daging saudara yang sudah mati",
          "Membakar kebun sendiri",
          "Meminum air laut",
          "Membangun rumah tanpa pintu"
        ],
        "correct": 0,
        "explanation": "Ayat ini memakai perumpamaan yang kuat untuk menunjukkan buruknya menggunjing, sekaligus melarang prasangka berdosa dan mencari-cari kesalahan. Menjaga percakapan digital adalah salah satu penerapan nilainya.",
        "source": "QS Al-Hujurat 49:12 — https://quran.com/49/12"
      },
      {
        "code": "digital-hudhud",
        "prompt": "Setelah mendengar kabar hudhud, apa tanggapan Sulaiman dalam QS An-Naml 27:27?",
        "options": [
          "Langsung mengumumkan kabar itu",
          "Melarang semua kabar baru",
          "Memeriksa apakah hudhud berkata benar",
          "Mengabaikan tanpa memeriksa"
        ],
        "correct": 2,
        "explanation": "Sulaiman menyatakan akan memeriksa kebenaran kabar itu. Kisah ini menarik sebagai pengingat untuk menilai informasi sebelum bertindak, termasuk saat menerima kabar online. Konteks ayatnya adalah kabar hudhud.",
        "source": "QS An-Naml 27:27 — https://quran.com/27/27"
      },
      {
        "code": "digital-tanpa-ilmu",
        "prompt": "QS Al-Isra 17:36 melarang mengikuti sesuatu tanpa apa?",
        "options": [
          "Persetujuan semua pengikut",
          "Banyak komentar",
          "Judul yang menarik",
          "Pengetahuan tentangnya"
        ],
        "correct": 3,
        "explanation": "Ayat ini juga menyebut pertanggungjawaban pendengaran, penglihatan, dan hati. Memeriksa informasi online adalah penerapan nilainya.",
        "source": "QS Al-Isra 17:36 — https://quran.com/17/36"
      },
      {
        "code": "digital-kata-tercatat",
        "prompt": "Menurut QS Qaf 50:18, setiap ucapan manusia disertai apa?",
        "options": [
          "Jaminan bahwa ucapan itu benar",
          "Pengawas yang siap mencatat",
          "Izin untuk menyebarkannya",
          "Persetujuan semua pendengar"
        ],
        "correct": 1,
        "explanation": "Ayat ini mengingatkan pertanggungjawaban ucapan. Mengingatnya saat berkomunikasi digital adalah penerapan, bukan klaim bahwa ayat menyebut aplikasi tertentu.",
        "source": "QS Qaf 50:18 — https://quran.com/50/18"
      },
      {
        "code": "digital-dianggap-ringan",
        "prompt": "Dalam QS An-Nur 24:15, kabar tanpa ilmu dianggap ringan oleh penyebarnya, padahal di sisi Allah bagaimana?",
        "options": [
          "Selalu dimaafkan tanpa tanggung jawab",
          "Hanya masalah bagi penerima",
          "Perkara besar",
          "Tidak berkaitan dengan ucapan"
        ],
        "correct": 2,
        "explanation": "Konteks ayat ini adalah penyebaran tuduhan bohong. Kecepatan meneruskan kabar tidak membuat dampaknya menjadi kecil.",
        "source": "QS An-Nur 24:15 — https://quran.com/24/15"
      },
      {
        "code": "digital-tolak-tuduhan",
        "prompt": "Dalam QS An-Nur 24:16, sikap yang semestinya terhadap tuduhan bohong adalah apa?",
        "options": [
          "Menolak ikut membicarakan tuduhan besar itu",
          "Menyebarkannya agar makin ramai",
          "Menambah rincian tanpa bukti",
          "Menunggu sampai semua orang percaya"
        ],
        "correct": 0,
        "explanation": "Ayat ini mengajarkan respons terhadap fitnah dalam konteks kisah tuduhan bohong. Menahan diri saat menerima kabar serupa di grup adalah penerapan.",
        "source": "QS An-Nur 24:16 — https://quran.com/24/16"
      },
      {
        "code": "digital-sebar-keji",
        "prompt": "QS An-Nur 24:19 memperingatkan orang yang senang tersebarnya apa di kalangan orang beriman?",
        "options": [
          "Perbuatan keji",
          "Ilmu yang bermanfaat",
          "Kabar pertolongan",
          "Nasihat yang benar"
        ],
        "correct": 0,
        "explanation": "Ayat ini memuat peringatan keras terhadap keinginan menyebarkan kekejian. Ini bukan larangan mencari bantuan atau melaporkan kejahatan melalui pihak yang tepat.",
        "source": "QS An-Nur 24:19 — https://quran.com/24/19"
      },
      {
        "code": "digital-qaulan",
        "prompt": "QS Al-Ahzab 33:70 memerintahkan ucapan dengan sifat sadid. Apa maksudnya?",
        "options": [
          "Ucapan paling panjang",
          "Ucapan yang benar dan tepat",
          "Ucapan yang selalu populer",
          "Ucapan yang paling keras"
        ],
        "correct": 1,
        "explanation": "Perintah bertakwa disertai tuntunan berkata benar. Menjaga kebenaran tulisan dan komentar merupakan penerapan nilai tersebut.",
        "source": "QS Al-Ahzab 33:70 — https://quran.com/33/70"
      },
      {
        "code": "digital-sakiti-tanpa",
        "prompt": "QS Al-Ahzab 33:58 menyebut menyakiti mukmin tanpa kesalahan mereka sebagai apa?",
        "options": [
          "Hiburan tanpa akibat",
          "Kebohongan dan dosa yang nyata",
          "Cara menambah pengikut",
          "Kritik yang selalu dibenarkan"
        ],
        "correct": 1,
        "explanation": "Ayat ini mengingatkan beratnya menyakiti orang tanpa alasan yang benar. Menghindari perundungan digital adalah salah satu penerapan.",
        "source": "QS Al-Ahzab 33:58 — https://quran.com/33/58"
      },
      {
        "code": "digital-humazah",
        "prompt": "Surah Al-Humazah dibuka dengan peringatan kepada orang dengan kebiasaan apa?",
        "options": [
          "Mencari ilmu",
          "Mengumpat dan mencela",
          "Mendamaikan teman",
          "Membagikan makanan"
        ],
        "correct": 1,
        "explanation": "Ayat pertama memberi peringatan kepada pengumpat dan pencela. Menjaga unggahan dari hinaan adalah penerapan adab ini.",
        "source": "QS Al-Humazah 104:1 — https://quran.com/104/1"
      },
      {
        "code": "digital-adu-domba",
        "prompt": "QS Al-Qalam 68:11 memperingatkan perilaku membawa apa ke mana-mana?",
        "options": [
          "Pesan perdamaian",
          "Adu domba",
          "Pertanyaan untuk belajar",
          "Undangan makan"
        ],
        "correct": 1,
        "explanation": "Ayat ini menyebut pencela yang berjalan membawa adu domba. Meneruskan pesan untuk merusak hubungan adalah contoh penerapan yang relevan di dunia digital.",
        "source": "QS Al-Qalam 68:11 — https://quran.com/68/11"
      },
      {
        "code": "digital-mata-mata",
        "prompt": "Selain prasangka dan menggunjing, larangan apa yang disebut QS Al-Hujurat 49:12?",
        "options": [
          "Bertanya dengan sopan",
          "Memeriksa fakta berita",
          "Memata-matai atau mencari-cari kesalahan",
          "Menjaga rahasia akun sendiri"
        ],
        "correct": 2,
        "explanation": "Larangan tajassus mengingatkan penghormatan terhadap privasi. Ini berbeda dari verifikasi berita secara benar dan sah.",
        "source": "QS Al-Hujurat 49:12 — https://quran.com/49/12"
      },
      {
        "code": "digital-surat-tanggapan",
        "prompt": "Setelah hudhud mengantar surat Sulaiman, QS An-Naml 27:28 menyuruhnya melakukan apa?",
        "options": [
          "Menjauh lalu memperhatikan tanggapan mereka",
          "Mengubah isi surat",
          "Langsung mengumumkan kesimpulan sendiri",
          "Menyembunyikan surat itu"
        ],
        "correct": 0,
        "explanation": "Kisah komunikasi melalui surat ini menyebut pengamatan atas tanggapan penerima. Hubungannya dengan tema digital adalah kehati-hatian berkomunikasi, bukan teknologi internet dalam ayat.",
        "source": "QS An-Naml 27:28 — https://quran.com/27/28"
      },
      {
        "code": "digital-pembuka-surat",
        "prompt": "Dalam QS An-Naml 27:30, surat dari Sulaiman memuat pembukaan apa?",
        "options": [
          "Bismillahirrahmanirrahim",
          "Ucapan kebanggaan atas harta",
          "Ancaman tanpa memperkenalkan pengirim",
          "Pujian kepada penguasa Saba"
        ],
        "correct": 0,
        "explanation": "Ayat ini menyebut asal surat dan basmalah. Ini trivia tentang komunikasi tertulis dalam kisah Al-Quran yang ditempatkan pada tema menjaga komunikasi.",
        "source": "QS An-Naml 27:30 — https://quran.com/27/30"
      },
      {
        "code": "digital-prasangka",
        "prompt": "Dalam Bukhari 6064, prasangka diperingatkan sebagai apa?",
        "options": [
          "Dasar pasti untuk menuduh",
          "Pengganti bukti",
          "Cara terbaik mengenal teman",
          "Ucapan yang paling dusta"
        ],
        "correct": 3,
        "explanation": "Hadis ini memperingatkan prasangka, mencari kesalahan, dan memata-matai. Dugaan dalam percakapan online tidak otomatis menjadi fakta.",
        "source": "Sahih al-Bukhari 6064 — https://sunnah.com/bukhari:6064"
      },
      {
        "code": "digital-kata-dampak",
        "prompt": "Menurut Bukhari 6478, ucapan yang dianggap sepele oleh pengucapnya bisa membawa apa?",
        "options": [
          "Jaminan tidak berdampak",
          "Tanggung jawab hanya pada pembaca",
          "Penghapusan semua kewajiban",
          "Akibat besar di sisi Allah"
        ],
        "correct": 3,
        "explanation": "Riwayat ini menyebut ucapan yang meninggikan derajat dan ucapan yang menjatuhkan ke neraka. Pertanggungjawaban tidak ditentukan oleh anggapan sepele pengucapnya.",
        "source": "Sahih al-Bukhari 6478 — https://sunnah.com/bukhari:6478"
      },
      {
        "code": "digital-jujur-arah",
        "prompt": "Dalam Bukhari 6094, kejujuran menuntun kepada apa sebelum disebut menuntun ke surga?",
        "options": [
          "Kebajikan",
          "Ketenaran",
          "Kekayaan",
          "Kemenangan debat"
        ],
        "correct": 0,
        "explanation": "Kejujuran menuntun pada kebajikan, sedangkan dusta menuntun pada keburukan. Memeriksa kebenaran sebelum mengunggah adalah salah satu penerapannya.",
        "source": "Sahih al-Bukhari 6094 — https://sunnah.com/bukhari:6094"
      },
      {
        "code": "digital-ghibah-benar",
        "prompt": "Jika keburukan yang dibicarakan memang ada pada saudara dan ia tidak menyukainya, menurut Muslim 2589 itu termasuk apa?",
        "options": [
          "Pasti boleh karena benar",
          "Selalu menjadi nasihat yang baik",
          "Tidak punya akibat apa pun",
          "Ghibah"
        ],
        "correct": 3,
        "explanation": "Nabi menjelaskan bahwa jika hal itu benar ada, itulah ghibah; jika tidak ada, itu tuduhan bohong. Soal ini tidak membahas pengecualian yang memiliki alasan syari.",
        "source": "Sahih Muslim 2589 — https://sunnah.com/muslim:2589"
      },
      {
        "code": "digital-dengar-rahasia",
        "prompt": "Bukhari 7042 memberi peringatan keras terhadap mendengarkan percakapan orang dalam keadaan apa?",
        "options": [
          "Mereka mengundang kita bergabung",
          "Percakapan disampaikan terbuka",
          "Mereka tidak ingin percakapannya didengar",
          "Mereka sedang mengajar di depan umum"
        ],
        "correct": 2,
        "explanation": "Hadis ini memuat ancaman bagi penyadapan percakapan yang tidak dikehendaki pemiliknya. Menghormati privasi percakapan digital adalah penerapannya.",
        "source": "Sahih al-Bukhari 7042 — https://sunnah.com/bukhari:7042"
      }
    ]
  },
  {
    "code": "kebiasaan",
    "title": "Kebiasaan baik pemuda",
    "description": "Kebiasaan kecil dan merawat diri dalam Al-Qur’an serta hadis sahih.",
    "questions": [
      {
        "code": "kebiasaan-maryam",
        "prompt": "Dalam QS Maryam 19:26, setelah melahirkan, Maryam diperintahkan melakukan tiga hal apa?",
        "options": [
          "Pergi, berdagang, dan bekerja",
          "Berbicara, berdebat, dan menjelaskan",
          "Berjalan, berlari, dan mendaki",
          "Makan, minum, dan menenangkan hati"
        ],
        "correct": 3,
        "explanation": "Ayat 26 menyebut makan, minum, dan menenangkan hati. Pertanyaan ini khusus tentang ayat 26: ayat 25 sebelumnya menyebut menggoyang pangkal pohon kurma. Jadi, jangan menyebut makan sebagai perintah paling pertama dalam seluruh rangkaian kisah.",
        "source": "QS Maryam 19:25–26 — https://quran.com/19/26"
      },
      {
        "code": "kebiasaan-rutin",
        "prompt": "Menurut hadis Bukhari 6464, amal seperti apa yang paling dicintai Allah?",
        "options": [
          "Yang paling ramai dibicarakan",
          "Yang rutin dilakukan meskipun sedikit",
          "Yang banyak tetapi langsung ditinggalkan",
          "Yang selalu terlihat orang lain"
        ],
        "correct": 1,
        "explanation": "Nabi menyebut amal yang terus dilakukan meskipun sedikit. Ini memberi arah untuk membangun kebiasaan baik yang mampu dijaga, sambil tetap berbuat dengan benar dan tidak berlebihan.",
        "source": "Sahih al-Bukhari 6464 — https://sunnah.com/bukhari:6464"
      },
      {
        "code": "kebiasaan-jalan",
        "prompt": "Dalam hadis tentang cabang iman, tindakan sederhana di jalan apa yang Nabi sebut?",
        "options": [
          "Berjalan paling cepat",
          "Menghitung orang yang lewat",
          "Menyingkirkan sesuatu yang mengganggu jalan",
          "Selalu berjalan sendirian"
        ],
        "correct": 2,
        "explanation": "Menyingkirkan sesuatu yang membahayakan atau mengganggu jalan disebut sebagai cabang iman. Tindakan yang terlihat kecil pun punya tempat dalam ajaran kebaikan.",
        "source": "Sahih Muslim 35b — https://sunnah.com/muslim:35b"
      },
      {
        "code": "kebiasaan-insya-allah",
        "prompt": "QS Al-Kahf 18:23–24 mengajarkan menyertakan apa ketika berencana melakukan sesuatu besok?",
        "options": [
          "Janji bahwa tidak ada halangan",
          "Jaminan akan selalu berhasil",
          "Pujian untuk kemampuan sendiri",
          "Jika Allah menghendaki"
        ],
        "correct": 3,
        "explanation": "Rencana masa depan dikaitkan dengan kehendak Allah. Ayat ini juga mengingatkan untuk mengingat Tuhan ketika lupa.",
        "source": "QS Al-Kahf 18:24 — https://quran.com/18/24"
      },
      {
        "code": "kebiasaan-ilmu",
        "prompt": "Apa yang diminta dalam doa Rabbi zidni ilma pada QS Taha 20:114?",
        "options": [
          "Tambahan pengikut",
          "Jabatan yang tinggi",
          "Kemenangan setiap debat",
          "Tambahan ilmu"
        ],
        "correct": 3,
        "explanation": "Di akhir ayat terdapat doa memohon tambahan ilmu. Semangat belajar bisa dibawa pulang setelah acara.",
        "source": "QS Taha 20:114 — https://quran.com/20/114"
      },
      {
        "code": "kebiasaan-harap",
        "prompt": "Setelah perintah bersungguh-sungguh pada QS Ash-Sharh 94:7, kepada siapa harapan diarahkan dalam ayat 8?",
        "options": [
          "Tuhan",
          "Penilaian orang banyak",
          "Kekuatan diri semata",
          "Pujian teman"
        ],
        "correct": 0,
        "explanation": "Rangkaian dua ayat menghubungkan kesungguhan dengan mengarahkan harapan kepada Tuhan.",
        "source": "QS Ash-Sharh 94:8 — https://quran.com/94/8"
      },
      {
        "code": "kebiasaan-makan-cukup",
        "prompt": "Perintah makan dan minum pada QS Al-Araf 7:31 disertai larangan apa?",
        "options": [
          "Berbagi hidangan",
          "Berlebihan",
          "Membawa bekal",
          "Menggunakan wadah sendiri"
        ],
        "correct": 1,
        "explanation": "Ayat ini membolehkan menikmati makanan dan minuman sambil melarang sikap berlebihan. Ini ajakan menjaga kebiasaan, bukan aturan medis baru.",
        "source": "QS Al-Araf 7:31 — https://quran.com/7/31"
      },
      {
        "code": "kebiasaan-belanja",
        "prompt": "Cara membelanjakan harta pada QS Al-Furqan 25:67 digambarkan bagaimana?",
        "options": [
          "Selalu dihabiskan sekaligus",
          "Di antara boros dan kikir",
          "Tidak pernah dikeluarkan sama sekali",
          "Mengikuti semua keinginan orang lain"
        ],
        "correct": 1,
        "explanation": "Ayat ini menggambarkan pengeluaran yang seimbang, tidak berlebihan dan tidak kikir.",
        "source": "QS Al-Furqan 25:67 — https://quran.com/25/67"
      },
      {
        "code": "kebiasaan-ingat",
        "prompt": "Apa janji yang disebut setelah perintah mengingat Allah dalam QS Al-Baqarah 2:152?",
        "options": [
          "Semua tugas dunia hilang",
          "Tidak ada ujian lagi",
          "Semua keinginan langsung terkabul",
          "Allah mengingat kita"
        ],
        "correct": 3,
        "explanation": "Ayat ini menyandingkan zikir dengan syukur dan larangan mengingkari nikmat.",
        "source": "QS Al-Baqarah 2:152 — https://quran.com/2/152"
      },
      {
        "code": "kebiasaan-baca-mudah",
        "prompt": "Dalam QS Al-Muzzammil 73:20, bagian Al-Quran yang dibaca disebut dengan ukuran apa?",
        "options": [
          "Harus jumlah sama untuk semua kondisi",
          "Harus selalu seluruhnya dalam semalam",
          "Yang paling panjang tanpa jeda",
          "Yang mudah atau mampu dibaca"
        ],
        "correct": 3,
        "explanation": "Ayat ini menyebut kondisi orang sakit, bepergian, dan berjuang, serta kemudahan membaca bagian yang mampu dibaca. Ini bukan penetapan jumlah kuis atau target ibadah peserta.",
        "source": "QS Al-Muzzammil 73:20 — https://quran.com/73/20"
      },
      {
        "code": "kebiasaan-tahajud",
        "prompt": "Ibadah tambahan di sebagian malam yang disebut QS Al-Isra 17:79 adalah apa?",
        "options": [
          "Salat Jumat",
          "Tahajud",
          "Salat Id",
          "Salat gerhana matahari"
        ],
        "correct": 1,
        "explanation": "Ayat ini ditujukan kepada Nabi dengan perintah bertahajud pada sebagian malam. Soal menguji pengenalan ayat, bukan menilai ibadah peserta.",
        "source": "QS Al-Isra 17:79 — https://quran.com/17/79"
      },
      {
        "code": "kebiasaan-tidur-kanan",
        "prompt": "Menurut nasihat Nabi dalam Bukhari 6311, setelah berwudu sebelum tidur, berbaring pada sisi mana?",
        "options": [
          "Kiri saja",
          "Tengkurap",
          "Kanan",
          "Tidak boleh berbaring"
        ],
        "correct": 2,
        "explanation": "Al-Bara bin Azib menerima nasihat berwudu seperti untuk salat, berbaring pada sisi kanan, lalu membaca doa yang diajarkan.",
        "source": "Sahih al-Bukhari 6311 — https://sunnah.com/bukhari:6311"
      },
      {
        "code": "kebiasaan-dua-zikir",
        "prompt": "Bukhari 6406 menyebut dua kalimat ringan di lisan dan berat di timbangan. Manakah pasangannya?",
        "options": [
          "Subhanallahi wa bihamdihi dan Subhanallahil azim",
          "Ucapan kebanggaan diri dan pujian manusia",
          "Janji kemenangan dan jaminan kaya",
          "Slogan kelompok dan nama pemimpin"
        ],
        "correct": 0,
        "explanation": "Riwayat ini menekankan keutamaan dua kalimat tasbih tersebut. Pilihan tidak dimaksudkan merendahkan zikir lain.",
        "source": "Sahih al-Bukhari 6406 — https://sunnah.com/bukhari:6406"
      },
      {
        "code": "kebiasaan-dua-nikmat",
        "prompt": "Dua nikmat apa yang sering disia-siakan manusia menurut Bukhari 6412?",
        "options": [
          "Jabatan dan popularitas",
          "Rumah dan kendaraan",
          "Pakaian dan makanan",
          "Kesehatan dan waktu luang"
        ],
        "correct": 3,
        "explanation": "Nikmat sehat dan waktu luang mudah dianggap biasa. Hadis ini relevan untuk menata kegiatan baik saat muda.",
        "source": "Sahih al-Bukhari 6412 — https://sunnah.com/bukhari:6412"
      },
      {
        "code": "kebiasaan-salman-seimbang",
        "prompt": "Dalam nasihat Salman kepada Abu Darda yang dibenarkan Nabi, hak siapa yang harus sama-sama ditunaikan?",
        "options": [
          "Tamu saja",
          "Diri sendiri saja",
          "Teman perjalanan saja",
          "Tuhan, diri, dan keluarga"
        ],
        "correct": 3,
        "explanation": "Kisah ini menekankan memberi setiap pihak haknya. Kegiatan ibadah tidak dijadikan alasan mengabaikan hak diri dan keluarga.",
        "source": "Sahih al-Bukhari 1968 — https://sunnah.com/bukhari:1968"
      },
      {
        "code": "kebiasaan-tanam",
        "prompt": "Ketika tanaman seorang muslim dimakan burung, manusia, atau hewan, menurut Bukhari 2320 itu dihitung sebagai apa?",
        "options": [
          "Kehilangan tanpa nilai kebaikan",
          "Sedekah baginya",
          "Utang bagi setiap orang yang lewat",
          "Alasan melarang semua hewan mendekat"
        ],
        "correct": 1,
        "explanation": "Manfaat tanaman bagi makhluk lain disebut sebagai sedekah. Kebaikan bisa tumbuh dari tindakan yang sederhana.",
        "source": "Sahih al-Bukhari 2320 — https://sunnah.com/bukhari:2320"
      },
      {
        "code": "kebiasaan-pemuda-naungan",
        "prompt": "Di antara tujuh golongan dalam Bukhari 1423, pemuda seperti apa yang disebut?",
        "options": [
          "Yang paling terkenal di kotanya",
          "Yang tumbuh dalam beribadah kepada Allah",
          "Yang selalu menang perlombaan",
          "Yang punya harta paling banyak"
        ],
        "correct": 1,
        "explanation": "Hadis ini memasukkan pemuda yang tumbuh dalam ibadah di antara golongan yang mendapat naungan Allah.",
        "source": "Sahih al-Bukhari 1423 — https://sunnah.com/bukhari:1423"
      },
      {
        "code": "kebiasaan-bersuci",
        "prompt": "Dalam Muslim 223, bersuci disebut sebagai berapa bagian dari iman?",
        "options": [
          "Sepersepuluh iman",
          "Separuh iman",
          "Seperempat iman",
          "Tidak berkaitan dengan iman"
        ],
        "correct": 1,
        "explanation": "Riwayat ini menyebut ath-thuhuru syathrul iman. Redaksinya berkaitan dengan bersuci, bukan sekadar slogan umum tanpa rujukan.",
        "source": "Sahih Muslim 223 — https://sunnah.com/muslim:223"
      },
      {
        "code": "kebiasaan-jiwa-bersih",
        "prompt": "Dalam doa Nabi yang diriwayatkan Muslim 2722, kepada siapa dimohonkan penyucian jiwa?",
        "options": [
          "Diri sendiri sebagai satu-satunya kuasa",
          "Allah",
          "Penilaian orang ramai",
          "Kedudukan sosial"
        ],
        "correct": 1,
        "explanation": "Nabi memohon takwa dan penyucian jiwa kepada Allah, yang disebut sebagai sebaik-baik yang menyucikannya.",
        "source": "Sahih Muslim 2722 — https://sunnah.com/muslim:2722"
      },
      {
        "code": "kebiasaan-sakit-perjalanan",
        "prompt": "Menurut Bukhari 2996, orang yang sakit atau bepergian mendapat pahala seperti amal apa?",
        "options": [
          "Semua amal siapa pun tanpa hubungan kebiasaan",
          "Yang biasa ia lakukan saat sehat dan menetap",
          "Hanya amal yang dipuji orang",
          "Hanya amal yang dilakukan pada hari sakit itu"
        ],
        "correct": 1,
        "explanation": "Riwayat ini memberi kabar baik terkait kebiasaan amal yang dijaga ketika sehat dan menetap. Soal tidak menjanjikan penghapusan kewajiban secara umum.",
        "source": "Sahih al-Bukhari 2996 — https://sunnah.com/bukhari:2996"
      }
    ]
  }
]
$catalog$::jsonb) loop
  insert into public.quiz_themes(event_id,title,description,published,seed_code) values(p_event,item->>'title',item->>'description',true,item->>'code') on conflict(event_id,seed_code) do nothing;
  select id into t from public.quiz_themes where event_id=p_event and seed_code=item->>'code';
  for question in select value from jsonb_array_elements(item->'questions') loop
   insert into public.quiz_questions(event_id,theme_id,prompt,options,correct_index,explanation,source,published,starter_code)
   values(p_event,t,question->>'prompt',array(select jsonb_array_elements_text(question->'options')),(question->>'correct')::int,question->>'explanation',question->>'source',true,question->>'code') on conflict do nothing;
  end loop;
 end loop;
 -- Only retire untouched scenario fixtures that nobody has opened; retain scored history and admin edits.
 update public.quiz_questions q set published=false,version=version+1 where q.event_id=p_event and q.starter_code is null and q.version=1
 and q.prompt in(select jsonb_array_elements_text($old$["Temanmu sedang cerita, tapi kamu ingin menanggapi. Apa yang paling pas?","Kamu beda pendapat saat diskusi kelompok. Apa yang sebaiknya kamu lakukan?","Kamu tidak sengaja menumpahkan minuman teman. Langkah pertama yang baik?","Ada anggota baru yang belum kenal siapa-siapa. Apa yang bisa kamu lakukan?","Satu anggota kurang nyaman bicara di depan banyak orang. Bagaimana mengajaknya ikut?","Waktu tugas kelompok tinggal sedikit. Apa yang paling membantu?","Kamu meminjam alat untuk misi. Setelah selesai, sebaiknya bagaimana?","Kamu menemukan dompet di lokasi mabit. Apa yang paling tepat?","Tugasmu ternyata belum selesai sesuai janji. Apa yang sebaiknya kamu lakukan?","Kamu menerima info mengejutkan yang belum jelas sumbernya. Apa langkah yang baik?","Kamu mau unggah foto teman yang sedang tertidur saat istirahat. Apa yang paling pas?","Ada pesan pribadi teman yang berisi masalahnya. Bagaimana menjaganya?","Kamu ingin mulai kebiasaan baik setelah mabit. Cara yang paling masuk akal?","Kamu melihat sampah tertinggal setelah sesi selesai. Apa yang bisa kamu lakukan?","Teman mengingatkan kesalahanmu dengan baik. Respons yang membantu?"]$old$::jsonb))
 and not exists(select 1 from public.quiz_attempts a where a.question_id=q.id)
 and not exists(select 1 from public.quiz_answers a where a.question_id=q.id);
end $$;
revoke all on function public.seed_event_quiz(uuid) from public,anon,authenticated;
do $$declare e record;begin for e in select id from public.events where quiz_ranking_state<>'revealed' loop perform public.seed_event_quiz(e.id);end loop;end $$;

