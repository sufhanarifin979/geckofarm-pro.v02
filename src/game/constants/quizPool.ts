import { QuizQuestionItem } from '../types';

export const QUIZ_POOL: QuizQuestionItem[] = [
  {
    id: 'q_het_x_het_ratios',
    question: 'Pada pairing resesif Het × Het (Aa × Aa), berapa peluang total lahirnya anakan Visual, Het, dan Normal non-carrier?',
    options: [
      '25% Visual · 50% Het · 25% Normal non-carrier',
      '50% Visual · 25% Het · 25% Normal non-carrier',
      '33% Visual · 33% Het · 33% Normal non-carrier',
      '25% Visual · 75% Het · 0% Normal non-carrier'
    ],
    correctIndex: 0,
    explanation: 'Punnett Square Aa × Aa menghasilkan 1 aa (25% Visual), 2 Aa (50% Het), dan 1 AA (25% Normal non-carrier).',
    topic: 'Dasar Pairing'
  },
  {
    id: 'q_pos_het_66',
    question: 'Mengapa anakan non-visual dari pairing Het × Het disebut memiliki peluang 66,67% Possible Het?',
    options: [
      'Karena 2 dari 3 kemungkinan non-visual adalah carrier (Aa), dan 1 dari 3 adalah Normal (AA)',
      'Karena 66% dari seluruh telur pasti menjadi carrier',
      'Karena mutasi resesif hanya aktif 66% pada suhu betina',
      'Karena alel normal menghilang setelah generasi F2'
    ],
    correctIndex: 0,
    explanation: 'Dari total 4 kotak Punnett, 1 adalah Visual (dikeluarkan). Tersisa 3 kotak non-visual: 2 Het (Aa) dan 1 Normal (AA), sehingga peluang carrier bersyaratnya adalah 2/3 = 66,67%.',
    topic: 'Possible Het'
  },
  {
    id: 'q_albino_strains',
    question: 'Apa yang terjadi jika Anda menyilangkan Visual Tremper Albino dengan Visual Bell Albino?',
    options: [
      '100% anakan Visual Normal (double het tidak kompatibel)',
      '100% anakan Visual Albino campuran',
      '50% Tremper Albino · 50% Bell Albino',
      '25% Super Albino'
    ],
    correctIndex: 0,
    explanation: 'Tremper, Bell, dan Rainwater Albino berada di lokus gen berbeda. Menyilangkan dua strain berbeda menghasilkan anakan non-albino yang masing-masing membawa dua het albino berbeda — sebaiknya dihindari.',
    topic: 'Strain Albino'
  },
  {
    id: 'q_mack_super_snow',
    question: 'Pada sifat Incomplete Dominant Mack Snow, apa hasil pairing Mack Snow × Mack Snow?',
    options: [
      '25% Normal · 50% Mack Snow · 25% Super Snow',
      '50% Normal · 50% Super Snow',
      '100% Mack Snow',
      '75% Mack Snow · 25% Normal'
    ],
    correctIndex: 0,
    explanation: 'Mack Snow adalah bentuk heterozigot (1 alel). Dua salinan alel menghasilkan Super Snow (homozigot), sedangkan 0 alel menjadi Normal.',
    topic: 'Incomplete Dominant'
  },
  {
    id: 'q_polygenic_care',
    question: 'Apakah memberi pakan berkualitas tinggi dan suplemen kalsium mengubah nilai genetik polygenic seperti Tangerine yang diwariskan?',
    options: [
      'Tidak — perawatan hanya memengaruhi kesehatan & kondisi, bukan gen yang diwariskan',
      'Ya — pakan oranye otomatis menaikkan skor genetik Tangerine induk',
      'Ya — kalsium mengubah gen Normal menjadi Hypo',
      'Ya — asalkan diberikan sebelum penetasan'
    ],
    correctIndex: 0,
    explanation: 'Sifat polygenic seperti Tangerine, Hypo, dan Black Night hanya ditingkatkan melalui seleksi indukan antargenerasi, bukan dari pakan atau suplemen.',
    topic: 'Polygenic & Line-Bred'
  },
  {
    id: 'q_visual_x_normal',
    question: 'Hasil pairing Visual Eclipse × Normal (non-carrier) akan menghasilkan?',
    options: [
      '100% anakan Normal 100% Het Eclipse',
      '50% Visual Eclipse · 50% Normal',
      '66% Possible Het Eclipse',
      '25% Visual Eclipse · 75% Het Eclipse'
    ],
    correctIndex: 0,
    explanation: 'Setiap anakan pasti menerima 1 alel resesif Eclipse dari induk visual dan 1 alel normal dari induk non-carrier, sehingga semuanya 100% Het Eclipse.',
    topic: 'Dasar Pairing'
  },
  {
    id: 'q_enigma_lf_ethics',
    question: 'Mengapa gen Enigma dan Lemon Frost diberi peringatan etika breeding di GeckoFarm Pro?',
    options: [
      'Enigma terkait risiko neurologis dan Lemon Frost terkait risiko tumor kulit (Iridophoroma)',
      'Keduanya tidak bisa bereproduksi sama sekali',
      'Keduanya otomatis menjadi Albino pada suhu rendah',
      'Keduanya merupakan sifat polygenic tanpa risiko'
    ],
    correctIndex: 0,
    explanation: 'Enigma berisiko menimbulkan Enigma Syndrome (gangguan koordinasi/neurologis), sedangkan Lemon Frost membawa predisposisi tinggi pembentukan tumor Iridophoroma.',
    topic: 'Etika Breeding'
  },
  {
    id: 'q_raptor_combo',
    question: 'Kombinasi gen resesif utama apa yang membentuk dasar RAPTOR pada Leopard Gecko?',
    options: [
      'Tremper Albino + Eclipse (+ seleksi Tangerine & Patternless Stripe)',
      'Bell Albino + Blizzard',
      'Rainwater Albino + Mack Snow',
      'Murphy Patternless + TUG Snow'
    ],
    correctIndex: 0,
    explanation: 'RAPTOR berbasis Tremper Albino dan Eclipse yang dipadukan seleksi line-bred Tangerine & Patternless Stripe. Versi Bell disebut RADAR, dan versi Rainwater disebut Typhoon.',
    topic: 'Combo Morph'
  },
  {
    id: 'q_dominant_homozygous',
    question: 'Berapa persen anakan yang mewarisi gen Dominan jika induk homozigot (DD) disilangkan dengan Normal (dd)?',
    options: [
      '100% mewarisi gen tersebut (semua heterozigot Dd)',
      '50% mewarisi · 50% Normal',
      '25% mewarisi · 75% Normal',
      '0% karena dominan tidak bisa homozigot'
    ],
    correctIndex: 0,
    explanation: 'Induk homozigot dominan (DD) hanya bisa memberikan alel D kepada seluruh anakannya, sehingga 100% keturunan menjadi heterozigot (Dd) dan mengekspresikan sifat dominan.',
    topic: 'Dominant'
  }
];
