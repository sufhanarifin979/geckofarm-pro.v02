import { AchievementDefinition, DailyMissionDefinition } from '../types';

export const DAILY_MISSIONS: DailyMissionDefinition[] = [
  {
    id: 'daily_care_2',
    title: 'Perawatan Rutin',
    description: 'Beri makan atau suplemen gecko virtual sebanyak 2 kali.',
    target: 2,
    rewardCoins: 45,
    rewardXp: 25,
    eventKey: 'care'
  },
  {
    id: 'daily_pair_1',
    title: 'Proyek Pairing',
    description: 'Lakukan 1 kali pairing di Breeding Lab.',
    target: 1,
    rewardCoins: 55,
    rewardXp: 35,
    eventKey: 'pair'
  },
  {
    id: 'daily_hatch_1',
    title: 'Penetasan Baru',
    description: 'Tetaskan minimal 1 telur dari Inkubator Virtual.',
    target: 1,
    rewardCoins: 65,
    rewardXp: 45,
    eventKey: 'hatch'
  },
  {
    id: 'daily_quiz_1',
    title: 'Asah Genetika',
    description: 'Jawab 1 pertanyaan kuis genetika hari ini.',
    target: 1,
    rewardCoins: 35,
    rewardXp: 20,
    eventKey: 'quiz'
  }
];

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'ach_first_pair',
    title: 'Breeder Pemula',
    description: 'Selesaikan pairing pertama di Breeding Lab.',
    target: 1,
    rewardCoins: 80,
    rewardXp: 60,
    metric: 'totalPairs'
  },
  {
    id: 'ach_hatch_5',
    title: 'Penetas Andalan',
    description: 'Tetaskan total 5 telur virtual.',
    target: 5,
    rewardCoins: 140,
    rewardXp: 100,
    metric: 'totalHatched'
  },
  {
    id: 'ach_hatch_15',
    title: 'Studio Inkubasi',
    description: 'Tetaskan total 15 telur virtual.',
    target: 15,
    rewardCoins: 320,
    rewardXp: 220,
    metric: 'totalHatched'
  },
  {
    id: 'ach_dex_5',
    title: 'Kolektor Morph',
    description: 'Catat 5 morph berbeda di Gecko Dex.',
    target: 5,
    rewardCoins: 180,
    rewardXp: 130,
    metric: 'dexCount'
  },
  {
    id: 'ach_dex_10',
    title: 'Arsip Genetika',
    description: 'Catat 10 morph berbeda di Gecko Dex.',
    target: 10,
    rewardCoins: 400,
    rewardXp: 280,
    metric: 'dexCount'
  },
  {
    id: 'ach_gen_f2',
    title: 'Proyek Multi-Generasi',
    description: 'Tetaskan anakan generasi F2 atau lebih tinggi.',
    target: 2,
    rewardCoins: 220,
    rewardXp: 160,
    metric: 'maxGeneration'
  },
  {
    id: 'ach_sales_3',
    title: 'Transaksi Perdana',
    description: 'Jual 3 gecko virtual ke pasar komunitas virtual.',
    target: 3,
    rewardCoins: 110,
    rewardXp: 80,
    metric: 'totalSales'
  },
  {
    id: 'ach_level_5',
    title: 'Farm Berkembang',
    description: 'Capai Level Farm 5.',
    target: 5,
    rewardCoins: 300,
    rewardXp: 180,
    metric: 'farmLevel'
  }
];
