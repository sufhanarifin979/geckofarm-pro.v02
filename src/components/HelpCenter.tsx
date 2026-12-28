import React, { useState, useMemo } from 'react';
import { 
  Search, 
  ChevronDown, 
  ChevronUp, 
  BookOpen, 
  Heart, 
  Sparkles, 
  Banknote, 
  Database, 
  HelpCircle, 
  X,
  Phone,
  ArrowRight,
  LayoutDashboard,
  Thermometer,
  Download,
  GraduationCap,
  Gamepad2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserProfile } from '../types';

interface HelpCenterProps {
  profile: UserProfile | null;
}

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

interface FAQCategory {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<any>;
  color: string;
  items: FAQItem[];
}

export default function HelpCenter({ profile }: HelpCenterProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string | null>(null);

  // FAQ Database matching the request exactly
  const categories: FAQCategory[] = [
    {
      id: 'dashboard',
      title: 'Dashboard',
      description: 'Ringkasan aktivitas dan analisis statistik',
      icon: LayoutDashboard,
      color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
      items: [
        {
          id: 'dash-1',
          question: 'Apa fungsi Dashboard?',
          answer: 'Dashboard memberikan ringkasan status farm Anda secara real-time. Anda dapat memantau total populasi gecko yang terdaftar, jumlah pasangan kawin aktif (Active Pairs), serta jumlah telur yang sedang diinkubasi (Incubating) secara langsung.'
        },
        {
          id: 'dash-2',
          question: 'Bagaimana membaca grafik analisis di Dashboard?',
          answer: 'Grafik analisis menyajikan data populasi gecko Anda secara visual, mencakup persentase sebaran jenis kelamin (Male, Female, Unsex) serta sebaran morph populer di farm Anda guna membantu perencanaan breeding yang lebih strategis.'
        },
        {
          id: 'dash-3',
          question: 'Apa itu Recent Registry?',
          answer: 'Recent Registry adalah daftar ringkas yang menampilkan beberapa gecko terakhir yang baru saja Anda tambahkan ke dalam sistem, lengkap dengan nama/ID, foto, jenis kelamin, serta status terbarunya.'
        }
      ]
    },
    {
      id: 'registry',
      title: 'Registry',
      description: 'Manajemen data gecko individual',
      icon: BookOpen,
      color: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
      items: [
        {
          id: 'reg-1',
          question: 'Apa fungsi Registry?',
          answer: 'Registry adalah pusat data utama farm Anda tempat Anda menyimpan dan mengelola semua informasi gecko secara individual. Di sini Anda dapat melacak morf/genotipe, jenis kelamin, tanggal lahir (hatch date), silsilah (sire & dam), foto, harga beli, hingga catatan khusus untuk masing-masing gecko Anda.'
        },
        {
          id: 'reg-2',
          question: 'Bagaimana menambahkan gecko baru?',
          answer: 'Buka menu Registry dari sidebar, lalu klik tombol "New Gecko" di pojok kanan atas. Isi formulir data seperti Nama/ID, Genotipe/Morf, Spesies (Leopard Gecko / AFT), Jenis Kelamin (Male, Female, Unsex), Tanggal Lahir (Hatch Date), status ketersediaan, silsilah induk (Sire/Dam), harga pembelian, foto, dan catatan tambahan. Terakhir, klik "Save Gecko" untuk menyimpannya.'
        },
        {
          id: 'reg-excel',
          question: 'Bagaimana cara import data gecko massal dari Excel / Spreadsheet?',
          answer: 'Buka menu Registry, lalu klik tombol "Import Excel" di samping tombol New Gecko:\n1. Unduh Template: Klik "Download Template Excel (.xlsx)" untuk mendapatkan format baku yang sudah rapi beserta contoh isiannya.\n2. Isi Data: Buka file Excel tersebut dan isi catatan gecko Anda. Kolom yang wajib diisi hanyalah "Nama / Tag ID" dan "Morph". Kolom lainnya bersifat opsional (Spesies, Albino Strain, Jenis Kelamin, Tanggal Menetas, Status, Sire, Dam, Harga Beli, Catatan).\n3. Unggah File: Klik tombol "Pilih File Excel" dan unggah file .xlsx, .xls, atau .csv dari perangkat Anda.\n4. Pratinjau & Validasi: Sistem akan memeriksa kelengkapan data dan mendeteksi apakah ada nama gecko yang sudah pernah terdaftar di farm Anda.\n5. Eksekusi: Centang opsi "Lewati nama yang sudah ada di farm" untuk mencegah data ganda, lalu klik "Impor Gecko". Puluhan hingga ratusan data gecko Anda akan langsung tersimpan di database dalam hitungan detik!'
        },
        {
          id: 'reg-3',
          question: 'Apa arti status Available?',
          answer: 'Status Available menandakan bahwa gecko tersebut siap untuk dijual, diadopsi, atau ditawarkan kepada calon pembeli lain yang tertarik.'
        },
        {
          id: 'reg-4',
          question: 'Apa arti status Keep (Holdback)?',
          answer: 'Status Keep (Holdback) berarti gecko tersebut sengaja disimpan dan dirawat oleh farm Anda sebagai koleksi pribadi, maskot farm, atau calon indukan potensial untuk proyek breeding masa depan.'
        },
        {
          id: 'reg-5',
          question: 'Apa arti status Sold?',
          answer: 'Status Sold menandakan gecko tersebut telah terjual. Saat status diubah menjadi Sold, sistem secara otomatis memunculkan jendela penjualan untuk mencatat harga jual, tanggal transaksi, dan nama pembeli, yang otomatis langsung tersimpan ke modul Finance.'
        },
        {
          id: 'reg-6',
          question: 'Bagaimana mengedit data gecko?',
          answer: 'Pada halaman Registry, cari gecko yang ingin diubah, klik tombol aksi atau ikon pensil (Edit) di kartu gecko tersebut. Ubah informasi yang Anda inginkan pada formulir, lalu klik "Save Changes" untuk menyimpan pembaruan data.'
        },
        {
          id: 'reg-lineage',
          question: 'Bagaimana cara melihat silsilah keluarga (Lineage Chart)?',
          answer: 'Pada kartu gecko di Registry, klik tombol detail (ikon mata atau kartu gecko). Di jendela detail yang muncul, pilih tab "Lineage". Sistem akan menampilkan pohon silsilah keluarga visual yang menghubungkan gecko tersebut ke induk jantan (Sire) dan induk betina (Dam), hingga generasi kakek-nenek jika sudah terdaftar di farm Anda.'
        }
      ]
    },
    {
      id: 'breeding',
      title: 'Breeding Pair',
      description: 'Pencatatan persilangan dan telur',
      icon: Heart,
      color: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
      items: [
        {
          id: 'breed-1',
          question: 'Bagaimana membuat Breeding Pair?',
          answer: 'Buka menu Breeding Pair (Pairs), lalu klik tombol "Create Pair". Pilih gecko jantan (Sire) dan gecko betina (Dam) yang bersesuaian dari dropdown list. Masukkan nama pasangan, tanggal mulai kawin (pairing date), serta catatan tambahan. Klik "Create Pair" untuk menyimpannya.'
        },
        {
          id: 'breed-2',
          question: 'Bagaimana mencatat telur?',
          answer: 'Pada pasangan yang aktif di menu Pairs, klik tombol "Log Clutch" atau kelola telur. Masukkan tanggal bertelur (lay date), jumlah telur (biasanya 1 atau 2 butir), status fertilitas awal (fertile/infertile/slug), lokasi inkubator, serta estimasi tanggal menetas berdasarkan suhu inkubasi.'
        },
        {
          id: 'breed-3',
          question: 'Bagaimana mencatat hatchling?',
          answer: 'Ketika telur menetas, buka daftar telur Anda pada menu Incubator atau Breeding Pair, klik tombol "Mark as Hatched". Sistem akan meminta data bobot lahir, tanggal menetas, dan otomatis membuat entri baru untuk anakan (hatchling) tersebut di Registry Anda.'
        },
        {
          id: 'breed-4',
          question: 'Bagaimana mengubah status breeding?',
          answer: 'Anda dapat memperbarui status pasangan kawin (misal dari "Active pairing" ke "Separated", "Resting", atau "Completed") dengan mengklik opsi "Edit Status" pada kartu breeding pair yang bersangkutan untuk melacak musim kawin secara rapi.'
        }
      ]
    },
    {
      id: 'incubator',
      title: 'Incubator',
      description: 'Pemantauan telur yang diinkubasi',
      icon: Thermometer,
      color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20',
      items: [
        {
          id: 'inc-1',
          question: 'Apa fungsi Incubator?',
          answer: 'Incubator adalah modul khusus untuk memantau semua telur (clutches) hasil perkawinan gecko yang sedang diinkubasi hingga menetas, mempermudah pelacakan suhu, durasi hari, dan status penetasan.'
        },
        {
          id: 'inc-2',
          question: 'Bagaimana estimasi waktu menetas dihitung?',
          answer: 'Estimasi tanggal menetas dan sisa waktu inkubasi (Days Left) dihitung secara otomatis oleh sistem berdasarkan Tanggal Bertelur (Lay Date) serta suhu inkubasi yang Anda konfigurasikan untuk telur tersebut.'
        },
        {
          id: 'inc-3',
          question: 'Bagaimana mencatat telur yang telah menetas?',
          answer: 'Ketika salah satu atau kedua telur menetas, buka menu Incubator, klik tombol "Mark as Hatched" di kartu clutch terkait. Sistem akan menuntun Anda mendaftarkan anakannya langsung ke Registry dengan mewarisi silsilah induk (Sire & Dam) secara otomatis.'
        },
        {
          id: 'inc-4',
          question: 'Bagaimana jika telur rusak atau tidak menetas?',
          answer: 'Jika telur rusak, tidak fertil, atau menyusut, Anda dapat menandai statusnya sebagai "Infertile/Bad" atau "Slug" agar persentase keberhasilan breeding pair Anda tercatat secara akurat.'
        }
      ]
    },
    {
      id: 'ai',
      title: 'Breeder AI',
      description: 'Kalkulator genetik dan prediksi pintar',
      icon: Sparkles,
      color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
      items: [
        {
          id: 'ai-1',
          question: 'Bagaimana menggunakan Breeder AI Analysis?',
          answer: 'Buka menu Breeder AI (Genetic Calc / Analysis). Pilih indukan jantan (Sire) dan indukan betina (Dam). AI Generator dan kalkulator genetik kami akan langsung mensimulasikan hukum segregasi Mendel pada gen dominan, kodominan, co-dominant, maupun resesif untuk memberikan prediksi hasil anakannya.'
        },
        {
          id: 'ai-2',
          question: 'Apa arti Combo Probability?',
          answer: 'Combo Probability menunjukkan probabilitas persentase peluang munculnya kombinasi fenotipe/genotipe tertentu dari anakan hasil perkawinan pasangan tersebut, dihitung secara akurat berdasarkan hukum probabilitas genetik reptil.'
        },
        {
          id: 'ai-3',
          question: 'Bagaimana membaca Holdback Priority?',
          answer: 'Holdback Priority adalah skor rekomendasi pintar yang diberikan oleh sistem kami untuk memprioritaskan anakan mana yang sebaiknya di-hold (disimpan) berdasarkan keunikan kombinasi genetik baru atau morph langka yang dihasilkan.'
        },
        {
          id: 'ai-4',
          question: 'Apa arti Project Score?',
          answer: 'Project Score memberikan penilaian seberapa bernilai proyek perkawinan tersebut bagi kemajuan genetika farm Anda, membantu Anda fokus pada pairing berkualitas tinggi dibanding kuantitas belaka.'
        }
      ]
    },
    {
      id: 'finance',
      title: 'Finance',
      description: 'Pencatatan keuangan dan analisis laba rugi',
      icon: Banknote,
      color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
      items: [
        {
          id: 'fin-1',
          question: 'Bagaimana mencatat penjualan gecko?',
          answer: 'Masuk ke Gecko Registry, lalu buka data gecko yang ingin dijual.\n1. Tekan tombol Edit (ikon pensil).\n2. Ubah Status menjadi Sold.\n3. Lengkapi informasi penjualan pada jendela pop-up (harga jual, tanggal penjualan, dan nama pembeli jika ada).\n4. Tekan Confirm Sale.\nTransaksi penjualan gecko ini akan otomatis tercatat di menu Finance sebagai pemasukan (Income) tanpa perlu diinput ulang.'
        },
        {
          id: 'fin-1-b',
          question: 'Bagaimana mencatat pemasukan manual (non-gecko / borongan)?',
          answer: 'Selain pemasukan otomatis dari penjualan gecko, Anda dapat mencatat segala bentuk pendapatan lain secara manual:\n1. Buka menu Finance, lalu klik tombol "+ Catat Pendapatan".\n2. Masukkan nominal uang yang diterima.\n3. Masukkan kategori atau sumber pemasukan secara bebas (contoh: "Penjualan Borongan", "Pakan Jangkrik/Dubia", "Kalsium & Vitamin", "Jasa Kawin/Stud Fee", atau "Aksesoris Kandang").\n4. Tentukan tanggal dan catatan transaksi, lalu klik Simpan.\nTransaksi ini akan langsung menambah total omzet (Revenue) dan laba bersih farm Anda.'
        },
        {
          id: 'fin-2',
          question: 'Bagaimana mencatat pengeluaran?',
          answer: 'Pengeluaran dicatat secara manual untuk memantau biaya operasional farm:\n1. Buka menu Finance, lalu klik tombol "Catat Pengeluaran".\n2. Masukkan nominal biaya dan pilih/ketik kategori (seperti pakan, suplemen, listrik, inkubator, obat, atau perlengkapan kandang).\n3. Tentukan tanggal dan catatan, lalu klik Simpan.'
        },
        {
          id: 'fin-3',
          question: 'Bagaimana profit dihitung?',
          answer: 'Profit bersih dihitung dengan rumus sederhana: Total Revenue (Pemasukan) dikurangi Total Expenses (Pengeluaran). Grafik performa finansial di dashboard akan menyajikan rincian ini secara periodik agar Anda mengetahui profitabilitas nyata farm Anda.'
        },
        {
          id: 'fin-4',
          question: 'Apa perbedaan Revenue dan Expense?',
          answer: 'Revenue adalah semua aliran uang masuk yang diterima oleh farm Anda (misalnya dari penjualan reptil, pakan, atau jasa kawin), sedangkan Expense adalah seluruh uang keluar untuk membiayai operasional farm sehari-hari.'
        }
      ]
    },
    {
      id: 'morph',
      title: 'Morph Database',
      description: 'Ensiklopedia genetik terlengkap',
      icon: Database,
      color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
      items: [
        {
          id: 'morph-1',
          question: 'Apa fungsi Morph Database?',
          answer: 'Morph Database (Knowledge Base) berfungsi sebagai ensiklopedia referensi genetik lengkap yang berisi informasi morfologi leopard gecko maupun reptil lainnya, termasuk karakteristik visual dan sifat genetik (dominan, resesif, co-dom, dll).'
        },
        {
          id: 'morph-2',
          question: 'Bagaimana mencari morph?',
          answer: 'Buka menu Knowledge, gunakan bilah pencarian di bagian atas halaman untuk mengetik nama morph yang Anda cari (misalnya: "Tremper Albino", "Eclipse", "White and Yellow"). Sistem akan memfilter database secara realtime.'
        },
        {
          id: 'morph-3',
          question: 'Bagaimana membaca data genetika morph?',
          answer: 'Setiap kartu morph menyajikan informasi berupa klasifikasi genetik (misal: Recessive, Co-Dominant, atau Polygenetic), kecocokan visual, efek kombinasi genetik, dan tips penting dalam menyilangkan morph tersebut.'
        }
      ]
    },
    {
      id: 'genetics-guide',
      title: 'Panduan Genetika',
      description: 'Pusat belajar genetika untuk pemula (LG & AFT)',
      icon: GraduationCap,
      color: 'text-teal-600 bg-teal-500/10 border-teal-500/20',
      items: [
        {
          id: 'guide-1',
          question: 'Apa fungsi Panduan Genetika dan apakah gratis?',
          answer: 'Panduan Genetika adalah pusat pembelajaran interaktif bagi pemula maupun penghobi untuk memahami konsep dasar genetika sebelum menggunakan Morph Calculator atau Breeder AI Analysis. Tab Panduan Genetika terbuka gratis untuk seluruh pengguna (Free maupun Premium).'
        },
        {
          id: 'guide-2',
          question: 'Bagaimana cara memisahkan materi Leopard Gecko dan AFT?',
          answer: 'Buka menu Knowledge lalu pilih tab "Panduan Genetika". Di bagian atas halaman, pilih "Jalur Leopard Gecko" atau "Jalur Fat-Tailed (AFT)". Sistem otomatis menyaring materi Umum beserta materi khusus spesies pilihan Anda sehingga contoh gen tidak saling tercampur.'
        },
        {
          id: 'guide-3',
          question: 'Bagaimana progres belajar dan hasil kuis disimpan?',
          answer: 'Status materi yang selesai dibaca, materi favorit, dan skor kuis disimpan secara lokal pada perangkat Anda khusus untuk akun yang sedang login (tidak tercampur dengan akun lain di perangkat yang sama). Perlu diperhatikan bahwa progres lokal ini tidak otomatis tersinkronisasi apabila Anda login dari perangkat berbeda.'
        }
      ]
    },
    {
      id: 'export',
      title: 'Data Export',
      description: 'Cetak sertifikat, label QR, dan backup',
      icon: Download,
      color: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
      items: [
        {
          id: 'exp-1',
          question: 'Apa fungsi Data Export?',
          answer: 'Modul ini memungkinkan Anda untuk mengunduh, mencetak, atau membackup data farm Anda dalam berbagai format dokumen profesional sesuai kebutuhan administrasi farm.'
        },
        {
          id: 'exp-2',
          question: 'Bagaimana mencetak label kandang?',
          answer: 'Buka tab "Label" di menu Export, pilih gecko yang diinginkan, dan sesuaikan tampilannya. Anda bisa mencetak langsung label identitas yang dilengkapi QR Code unik untuk ditempel di kandang fisik guna mempercepat identifikasi.'
        },
        {
          id: 'exp-3',
          question: 'Apa itu Pro Certificate Card?',
          answer: 'Pro Certificate Card adalah sertifikat fisik eksklusif berdesain profesional yang menampilkan silsilah keluarga (lineage) gecko Anda. Anda dapat mencetaknya untuk diberikan kepada pembeli sebagai jaminan orisinalitas genetika gecko Anda.'
        },
        {
          id: 'exp-4',
          question: 'Bagaimana mengekspor data ke Excel atau PDF?',
          answer: 'Buka tab "Batch Export", tentukan pilihan gecko Anda, lalu klik "Export to Excel" atau "Export to PDF" untuk mendownload tabel komprehensif data gecko Anda secara instan.'
        },
        {
          id: 'exp-5',
          question: 'Bagaimana melakukan Backup Database?',
          answer: 'Gunakan tab "Database" untuk melakukan ekspor basis data cadangan lengkap dalam format JSON. File ini dapat Anda simpan secara lokal untuk menjaga keamanan arsip data farm Anda secara mandiri.'
        }
      ]
    },
    {
      id: 'farm-sim',
      title: 'Farm Sim',
      description: 'Simulasi ternak gecko virtual, genetika, dan Gecko Dex',
      icon: Gamepad2,
      color: 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20',
      items: [
        {
          id: 'sim-1',
          question: 'Apa itu Farm Sim dan bagaimana cara memainkannya?',
          answer: 'Farm Sim adalah mode simulasi interaktif di dalam Gecko Farm Pro untuk merawat, menyilangkan, dan mengoleksi Leopard Gecko virtual menggunakan mekanisme genetika realistis (Dominant, Incomplete Dominant, Recessive, dan Polygenic) lengkap dengan ekonomi Gecko Coin dan Energy harian.'
        },
        {
          id: 'sim-2',
          question: 'Bagaimana sistem perawatan harian (Hunger, Water, Love & Interact)?',
          answer: '• Hunger: 0% berarti FULL (kenyang) dan naik bertahap hingga 100% dalam 24 jam (sekitar 3 jangkrik per hari untuk kembali penuh).\n• Water: 100% berarti penuh dan turun hingga 0% dalam 24 jam.\n• Love & Interact: Menekan Interact menaikkan Love +25% (memiliki jeda cooldown singkat).\n• Jika bar Hunger atau Water sudah penuh dan Anda tetap menekan tombolnya, akan muncul notifikasi status Full tanpa mengurangi stok pakan maupun Coin.'
        },
        {
          id: 'sim-3',
          question: 'Bagaimana cara Breeding dan apa aturan penetasan 2 telur?',
          answer: 'Pilih 1 gecko Jantan dan 1 Betina dewasa yang siap pairing (bukan sedang cooldown) menggunakan Energy. Setiap pairing menghasilkan 2 telur di Inkubator sesuai durasi raritasnya.\nSaat kedua telur siap menetas, Anda memilih tepat 1 hatchling untuk disimpan ke koleksi. Telur ke-2 otomatis dilepas / dijual adopsi dan memberi bonus +5 Coin serta +10 XP.'
        },
        {
          id: 'sim-4',
          question: 'Bagaimana aturan Market dan cara refresh daftar gecko?',
          answer: 'Market menampilkan 6 ekor gecko Adult baru setiap hari (reset pukul 00:00 WIB). Anda dapat melakukan refresh daftar Market maksimal 1× per hari dengan biaya 5 Coin yang langsung dipotong saat tombol Refresh ditekan.'
        },
        {
          id: 'sim-5',
          question: 'Apa fungsi Gecko Dex, Shop, Misi Harian, dan Kuis?',
          answer: '• Gecko Dex: Binder koleksi 50 kartu morph (termasuk Snow: Mack Snow & TUG Snow; Dominant: Giant, White & Yellow, Enigma, Lemon Frost; Special: Super Snow, Super Giant, Black Eyes Enigma) dengan hadiah Coin & XP saat menemukan morph baru atau menuntaskan satu kategori.\n• Virtual Shop: Beli paket pakan (isi 5× per pembelian), suplemen, Incubation Booster, Genetic Test Kit untuk mengungkap Possible Het, Energy Refill Pack, tema terrarium, serta upgrade kapasitas Rack/Incubator/Energy.\n• Misi Harian & Kuis: Selesaikan misi perawatan/breeding dan kuis genetika harian untuk mendapatkan tambahan Gecko Coin dan XP.'
        },
        {
          id: 'sim-6',
          question: 'Apakah progres Farm Sim dipisahkan per akun dan bisa lanjut di perangkat lain?',
          answer: 'Progres Farm Sim disimpan terpisah untuk setiap akun (berdasarkan UID pengguna yang sedang login), sehingga tidak tercampur dengan akun lain di perangkat yang sama. Saat ini penyimpanan masih bersifat lokal di browser perangkat tersebut, sehingga apabila berpindah dari HP ke PC atau menghapus data browser, progres belum otomatis tersinkronisasi.'
        }
      ]
    }
  ];

  // Real-time search filter
  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) {
      if (activeCategoryFilter) {
        return categories.filter(c => c.id === activeCategoryFilter);
      }
      return categories;
    }

    const query = searchQuery.toLowerCase();
    return categories.map(category => {
      const matchingItems = category.items.filter(item => 
        item.question.toLowerCase().includes(query) || 
        item.answer.toLowerCase().includes(query)
      );
      return {
        ...category,
        items: matchingItems
      };
    }).filter(category => category.items.length > 0);
  }, [searchQuery, activeCategoryFilter]);

  const toggleItem = (id: string) => {
    setOpenItems(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  return (
    <div className="flex flex-col gap-8 animate-in fade-in duration-500 pb-20 px-4 sm:px-6 md:px-8 max-w-5xl mx-auto">
      {/* Page Header */}
      <div>
        <h2 className="text-xs font-bold uppercase text-slate-500 tracking-widest mb-1">Panduan Pengguna</h2>
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
          <span>❓</span> Help Center
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          Temukan jawaban atas pertanyaan seputar penggunaan Gecko Farm Pro dengan mudah dan cepat.
        </p>
      </div>

      {/* Search Bar & Stats */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 sm:p-6 flex flex-col gap-4">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input 
            type="text"
            className="w-full pl-12 pr-10 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
            placeholder="Cari bantuan (misal: 'menambahkan gecko', 'profit', 'breeding')..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button 
              onClick={handleClearSearch}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Quick Filters */}
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Filter Kategori:</span>
          <button 
            onClick={() => setActiveCategoryFilter(null)}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
              activeCategoryFilter === null && !searchQuery
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            Semua
          </button>
          {categories.map((cat) => (
            <button 
              key={cat.id}
              onClick={() => {
                setActiveCategoryFilter(cat.id);
                setSearchQuery(''); // Clear search query when changing filter
              }}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                activeCategoryFilter === cat.id && !searchQuery
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Help Content - Categories & Accordions */}
      <div className="flex flex-col gap-8">
        {filteredCategories.length > 0 ? (
          filteredCategories.map((category) => (
            <div key={category.id} className="space-y-4">
              {/* Category Title Header */}
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <div className={`p-2 rounded-xl ${category.color} flex items-center justify-center`}>
                  <category.icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-lg leading-none">{category.title}</h3>
                  <p className="text-slate-400 text-xs mt-1">{category.description}</p>
                </div>
                <span className="ml-auto px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-extrabold rounded-md">
                  {category.items.length} Topik
                </span>
              </div>

              {/* Accordion Questions */}
              <div className="space-y-3">
                {category.items.map((item) => {
                  const isOpen = !!openItems[item.id];
                  return (
                    <div 
                      key={item.id}
                      className={`bg-white border transition-all duration-300 rounded-2xl overflow-hidden ${
                        isOpen 
                          ? 'border-emerald-500 shadow-md shadow-emerald-500/5' 
                          : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                      }`}
                    >
                      {/* Accordion Header / Question Toggle */}
                      <button 
                        onClick={() => toggleItem(item.id)}
                        className="w-full flex items-center justify-between p-4 sm:p-5 text-left font-bold text-sm sm:text-base text-slate-800 hover:text-emerald-600 transition-colors gap-4"
                      >
                        <span className="flex items-center gap-3">
                          <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                          {item.question}
                        </span>
                        <div className={`p-1 rounded-lg ${isOpen ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'} transition-colors`}>
                          {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </div>
                      </button>

                      {/* Accordion Body / Answer */}
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: "easeInOut" }}
                          >
                            <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-0 border-t border-slate-50 text-slate-600 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                              {item.answer}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mb-4">
              <HelpCircle className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-800 text-base mb-1">Hasil Pencarian Tidak Ditemukan</h3>
            <p className="text-slate-500 text-sm max-w-md">
              Kami tidak dapat menemukan panduan yang sesuai dengan kata kunci "{searchQuery}". Coba gunakan kata kunci lainnya.
            </p>
            <button 
              onClick={handleClearSearch}
              className="mt-4 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-colors"
            >
              Reset Pencarian
            </button>
          </div>
        )}
      </div>

      {/* WhatsApp Support Assistance */}
      <div className="bg-emerald-600 text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-xl mt-4 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-[10px] font-black uppercase tracking-wider">
            <Phone size={12} /> Live Support
          </div>
          <h3 className="text-xl sm:text-2xl font-black tracking-tight">Butuh Bantuan Lebih Lanjut?</h3>
          <p className="text-emerald-100 text-xs sm:text-sm max-w-lg font-medium">
            Jika Anda memiliki pertanyaan spesifik seputar upgrade premium, kendala teknis, atau penyesuaian fitur farm Anda, silakan hubungi Customer Support kami via WhatsApp.
          </p>
        </div>
        <a 
          href="https://wa.me/6285777719980" 
          target="_blank" 
          rel="noopener noreferrer" 
          className="px-6 py-4 bg-white text-emerald-700 hover:bg-emerald-50 font-black text-xs sm:text-sm uppercase tracking-widest rounded-2xl shadow-lg transition-all duration-300 flex items-center justify-center gap-2 shrink-0 active:scale-95 group hover:shadow-xl hover:shadow-emerald-950/10"
        >
          <span>Chat WhatsApp</span>
          <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
        </a>
      </div>
    </div>
  );
}
