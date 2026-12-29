import { UserProfile, Gecko } from '../types';
import { 
  Plus, 
  Users, 
  Heart, 
  Box, 
  ChevronRight, 
  Activity,
  Calendar,
  AlertCircle,
  Bell,
  Flame,
  Crown,
  ArrowUpRight,
  Megaphone
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, limit, orderBy } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import PremiumModal from './PremiumModal';
import Analytics from './Analytics';
import AllProBreedersModal from './AllProBreedersModal';
import { ProBreeder } from '../types';
import { fetchLiveProBreeders } from '../data/proBreedersData';

import { useGeckos } from '../GeckoProvider';
import { useNotifications } from '../context/NotificationContext';
import { useLanguage } from '../context/LanguageContext';
import { recordAdClick, recordDashboardAdImpressions } from '../lib/adAnalytics';

interface DashboardProps {
  profile: UserProfile | null;
}

export default function Dashboard({ profile }: DashboardProps) {
  const { geckos } = useGeckos();
  const { upcomingHatchCount, reminders, premiumDaysLeft } = useNotifications();
  const { t } = useLanguage();
  const activeRemindersCount = reminders.length;
  const [stats, setStats] = useState({
    totalGeckos: 0,
    activePairings: 0,
    incubating: 0,
    recentGeckos: [] as Gecko[]
  });
  const [loading, setLoading] = useState(true);
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);
  const [isProBreedersModalOpen, setIsProBreedersModalOpen] = useState(false);
  const [allProBreeders, setAllProBreeders] = useState<ProBreeder[]>([]);
  const [shuffledBreeders, setShuffledBreeders] = useState<ProBreeder[]>([]);
  const [loadingBreeders, setLoadingBreeders] = useState(true);

  useEffect(() => {
    if (!profile) return;
    const timer = window.setTimeout(() => {
      void recordDashboardAdImpressions();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [profile?.uid]);

  useEffect(() => {
    let isMounted = true;
    async function loadBreeders() {
      setLoadingBreeders(true);
      const list = await fetchLiveProBreeders(profile);
      if (isMounted) {
        setAllProBreeders(list);
        const shuffled = [...list].sort(() => 0.5 - Math.random());
        setShuffledBreeders(shuffled);
        setLoadingBreeders(false);
      }
    }
    loadBreeders();
    return () => {
      isMounted = false;
    };
  }, [profile]);

  useEffect(() => {
    if (!profile) return;

    const sortedGeckos = [...geckos].sort((a, b) => {
      const getMs = (g: Gecko) => {
        if (!g.createdAt) return Infinity;
        if (typeof g.createdAt.toMillis === 'function') return g.createdAt.toMillis();
        if (typeof g.createdAt.toDate === 'function') return g.createdAt.toDate().getTime();
        if (g.createdAt.seconds !== undefined) return g.createdAt.seconds * 1000 + Math.floor((g.createdAt.nanoseconds || 0) / 1000000);
        const parsed = Date.parse(g.createdAt);
        if (!isNaN(parsed)) return parsed;
        if (typeof g.createdAt === 'number') return g.createdAt;
        return 0;
      };
      const msA = getMs(a);
      const msB = getMs(b);
      if (msB !== msA) return msB - msA;
      return (b.id || '').localeCompare(a.id || '');
    });

    setStats({
      totalGeckos: profile.geckoCount,
      activePairings: profile.pairingCount,
      incubating: profile.clutchCount,
      recentGeckos: sortedGeckos.slice(0, 3)
    });
    setLoading(false);
  }, [profile, geckos]);

  return (
    <div className="flex flex-col gap-12 animate-in fade-in duration-500 pb-[calc(5rem+env(safe-area-inset-bottom))]">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md group">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <Users size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">{t('dashboard.totalRegistry')}</p>
            <h3 className="text-2xl font-black text-slate-900 leading-none">{stats.totalGeckos}</h3>
          </div>
        </div>
 
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md group">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <Heart size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">{t('dashboard.activePairs')}</p>
            <h3 className="text-2xl font-black text-slate-900 leading-none">{stats.activePairings}</h3>
          </div>
        </div>
 
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md group">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <Box size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">{t('dashboard.incubating')}</p>
            <h3 className="text-2xl font-black text-slate-900 leading-none">{stats.incubating}</h3>
          </div>
        </div>
 
        <Link to="/registry" className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg shadow-slate-900/20 text-white flex flex-col items-center justify-center cursor-pointer hover:bg-slate-800 transition-all active:scale-95 group">
          <Plus size={24} className="mb-2 group-hover:rotate-90 transition-transform text-emerald-400" />
          <div className="text-[10px] font-black uppercase tracking-widest">{t('dashboard.newRegistry')}</div>
        </Link>
      </div>

      {/* News & Advertisements */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">
              {t('dashboard.newsTitle')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              {t('dashboard.newsSubtitle')}
            </p>
          </div>
          <a
            href="https://wa.me/6285777719980?text=Halo%20Admin%20Gecko%20Farm%20Pro%2C%20saya%20tertarik%20pasang%20iklan%20banner."
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => recordAdClick('advertise_cta')}
            className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 inline-flex items-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
          >
            {t('dashboard.advertiseCta')}
            <ArrowUpRight size={13} />
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {/* Official Partner: Faunary.id */}
          <a
            href="https://faunary.id"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => recordAdClick('faunary_partner')}
            className="group bg-slate-900 hover:bg-slate-800 rounded-xl p-4 flex items-center gap-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 h-full"
          >
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-white shrink-0 flex items-center justify-center p-1">
              <img
                src="https://i.ibb.co.com/1YW3MJW6/IMG-20260506-WA0017.png"
                alt="Logo Faunary.id"
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-emerald-400 leading-none">
                {t('dashboard.officialPartner')}
              </p>
              <h4 className="text-sm font-bold text-white tracking-tight mt-1 truncate">
                Faunary.id
              </h4>
              <p className="text-xs text-slate-300 leading-snug mt-0.5 truncate">
                {t('dashboard.partnerSubtitle')}
              </p>
            </div>
            <ArrowUpRight
              size={16}
              className="text-slate-400 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
            />
          </a>

          {/* Featured Sponsor Product: Octa Rise */}
          <a
            href="https://s.shopee.co.id/40jBnXJN8V"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => recordAdClick('octa_rise_shopee')}
            className="group flex items-stretch gap-3.5 rounded-xl p-2 -m-2 lg:p-3 lg:m-0 lg:border lg:border-slate-100 lg:hover:border-emerald-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 h-full"
          >
            <div className="w-24 sm:w-28 lg:w-20 aspect-[3/4] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0">
              <img
                src="/assets/aistudio/IMG-20261227-WA0016_4b16be71.jpg"
                alt="Octa Rise Kalsium Reptil 250g"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
              <div>
                <p className="text-[11px] font-medium text-slate-500 leading-tight">
                  <span className="font-semibold text-orange-600">{t('dashboard.shopeePartner')}</span>
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                  <span>{t('dashboard.supplement')}</span>
                </p>
                <h4 className="text-sm font-bold text-slate-900 leading-snug mt-1 group-hover:text-emerald-700 transition-colors">
                  Octa Rise Kalsium Reptil 250g
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed mt-1 line-clamp-3 lg:line-clamp-2">
                  {t('dashboard.sponsorDesc')}
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-900 group-hover:text-emerald-700 inline-flex items-center gap-1 mt-2 transition-colors">
                {t('dashboard.viewOnShopee')}
                <ArrowUpRight size={13} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </span>
            </div>
          </a>

          {/* Reserved Sponsor Banner Slot (swap with <img className="w-full h-full object-cover" /> when ready) */}
          <a
            href="https://wa.me/6285777719980?text=Halo%20Admin%20Gecko%20Farm%20Pro%2C%20saya%20mau%20booking%20slot%20banner%20iklan%201200x400."
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => recordAdClick('ad_banner_slot')}
            className="group w-full aspect-[16/6] lg:aspect-auto lg:min-h-[112px] rounded-xl border border-dashed border-slate-300 bg-slate-50/70 hover:bg-emerald-50/40 hover:border-emerald-400 transition-colors flex flex-col items-center justify-center gap-1.5 px-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 h-full"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 group-hover:text-emerald-800 transition-colors">
              <Megaphone size={14} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
              <span>{t('dashboard.adSlotTitle')}</span>
            </div>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {t('dashboard.adSlotSpec')}
            </p>
          </a>
        </div>
      </section>

      {/* Analytics Section */}
      <Analytics profile={profile} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Section */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-full">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="text-xs font-black uppercase text-slate-600 tracking-widest">{t('dashboard.recentRegistry')}</h3>
              <Link to="/registry" className="text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors flex items-center gap-1 group">
                {t('common.viewAll')} <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            
            <div className="overflow-x-auto">
              <table className="registry-table">
                <thead>
                  <tr>
                    <th>{t('dashboard.colPhoto')}</th>
                    <th>{t('dashboard.colName')}</th>
                    <th>{t('dashboard.colMorph')}</th>
                    <th>{t('dashboard.colSex')}</th>
                    <th>{t('dashboard.colStatus')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentGeckos.map((gecko) => (
                    <tr key={gecko.id}>
                      <td>
                        <div className="w-10 h-10 rounded bg-slate-100 overflow-hidden shadow-sm">
                          {gecko.photoUrl ? (
                            <img src={gecko.photoUrl} alt={gecko.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                              <Users size={20} />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="font-bold text-slate-800 whitespace-normal">{gecko.name}</td>
                      <td className="text-slate-500 text-sm whitespace-normal min-w-[120px]">{gecko.morph}</td>
                      <td>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          gecko.gender === 'male' ? 'bg-blue-100 text-blue-700' : 
                          gecko.gender === 'female' ? 'bg-pink-100 text-pink-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {gecko.gender === 'male' ? t('common.male') : gecko.gender === 'female' ? t('common.female') : gecko.gender}
                        </span>
                      </td>
                      <td>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          (gecko.status === 'available' || !gecko.status) ? 'bg-emerald-100 text-emerald-700' : 
                          gecko.status === 'sold' ? 'bg-slate-100 text-slate-600' : 
                          gecko.status === 'keep' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {gecko.status === 'keep' ? t('common.holdback') : gecko.status === 'sold' ? t('common.sold') : (!gecko.status || gecko.status === 'available') ? t('common.available') : gecko.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {stats.recentGeckos.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-20 text-center text-slate-400 font-medium italic">
                        {t('dashboard.noRecords')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Sidebar Tools */}
        <div className="flex flex-col gap-6">
          {/* Smart Reminders Summary Widget */}
          <div className="bg-slate-50 rounded-3xl border border-slate-200/85 p-5 sm:p-6 shadow-sm flex flex-col gap-4">
            <div>
              <h3 className="text-xs font-black uppercase text-slate-600 tracking-widest leading-none">{t('dashboard.remindersTitle')}</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">{t('dashboard.remindersSubtitle')}</p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {/* Upcoming Hatch */}
              <div className="bg-white p-4 rounded-xl border border-slate-150 flex items-center justify-between group shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                    <Flame size={18} className="animate-pulse" />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">{t('dashboard.upcomingHatch')}</p>
                    <h4 className="text-lg font-black text-slate-800 leading-none mt-1">{t('dashboard.clutches', { count: upcomingHatchCount })}</h4>
                  </div>
                </div>
                <Link to="/incubator" className="p-1.5 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-slate-700 transition-colors">
                  <ChevronRight size={16} />
                </Link>
              </div>

              {/* Active Reminder */}
              <div className="bg-white p-4 rounded-xl border border-slate-150 flex items-center justify-between group shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-105 transition-transform relative shrink-0">
                    <Bell size={18} />
                    {activeRemindersCount > 0 && (
                      <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white" />
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">{t('dashboard.activeReminders')}</p>
                    <h4 className="text-lg font-black text-slate-800 leading-none mt-1">{t('dashboard.alerts', { count: activeRemindersCount })}</h4>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    const btn = document.getElementById('notif-bell-button');
                    if (btn) btn.click();
                  }}
                  className="p-1.5 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {/* Premium Days Left */}
              <div className="bg-white p-4 rounded-xl border border-slate-150 flex items-center justify-between group shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                    <Crown size={18} />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">{t('dashboard.premiumLicense')}</p>
                    <h4 className="text-lg font-black text-slate-800 leading-none mt-1">
                      {profile?.subscription === 'premium' ? t('common.daysLeft', { count: premiumDaysLeft }) : t('dashboard.freeTier')}
                    </h4>
                  </div>
                </div>
                <Link to="/settings" className="p-1.5 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-slate-700 transition-colors">
                  <ChevronRight size={16} />
                </Link>
              </div>
            </div>
          </div>
 
          {/* GECKOFARM PRO BREEDERS SHOWCASE (FAUNARY STYLE WITH PROMINENT CIRCULAR LOGOS) */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-sm text-center">
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {t('dashboard.proBreedersTitle')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1.5 mb-7 max-w-md mx-auto leading-relaxed">
              {t('dashboard.proBreedersSubtitle')}
            </p>

            {/* Grid of Circular Logos */}
            {loadingBreeders ? (
              <div className="flex justify-center gap-3 sm:gap-4 max-w-md mx-auto py-3">
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} className="w-13 h-13 sm:w-16 sm:h-16 rounded-full bg-slate-100 animate-pulse border-2 border-slate-200/50" />
                ))}
              </div>
            ) : shuffledBreeders.length === 0 ? (
              <div className="py-6 px-4 bg-emerald-50/50 rounded-2xl border border-emerald-100/80 max-w-sm mx-auto text-center">
                <Crown className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">{t('dashboard.noProBreeders')}</p>
                <p className="text-[11px] text-slate-500 mt-1">{t('dashboard.noProBreedersHint')}</p>
              </div>
            ) : (
              <div className={`gap-3 sm:gap-5 max-w-md mx-auto justify-items-center ${shuffledBreeders.length < 5 ? 'flex flex-wrap justify-center' : 'grid grid-cols-5'}`}>
                {shuffledBreeders.slice(0, 10).map((b, idx) => (
                  <div
                    key={b.id || idx}
                    onClick={() => setIsProBreedersModalOpen(true)}
                    className="group flex flex-col items-center cursor-pointer"
                    title={b.farmName}
                  >
                    <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-full overflow-hidden shadow-sm hover:shadow-md hover:scale-110 active:scale-95 transition-all duration-300 border-2 border-slate-100/90 bg-white flex items-center justify-center p-0.5">
                      {b.farmPhotoUrl ? (
                        <img
                          src={b.farmPhotoUrl}
                          alt={b.farmName}
                          className="w-full h-full object-cover rounded-full"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.currentTarget;
                            target.style.display = 'none';
                            const parent = target.parentElement;
                            if (parent) {
                              parent.innerHTML = `<span class="font-black text-emerald-800 text-sm uppercase">${b.farmName.substring(0, 2)}</span>`;
                            }
                          }}
                        />
                      ) : (
                        <span className="font-black text-emerald-800 text-sm uppercase">
                          {b.farmName.substring(0, 2)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Outlined Pill Button (Matching Faunary style) */}
            {shuffledBreeders.length > 0 && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={() => setIsProBreedersModalOpen(true)}
                  className="px-8 py-2.5 rounded-full border-2 border-emerald-700/80 hover:bg-emerald-50 active:scale-95 text-emerald-800 text-xs sm:text-sm font-bold transition-all shadow-xs flex items-center gap-2"
                >
                  <span>{t('dashboard.viewAllProBreeders', { count: allProBreeders.length })}</span>
                  <span className="text-sm">→</span>
                </button>
              </div>
            )}
          </div>

          {/* SCALE YOUR BUSINESS BANNER */}
          <div className="bg-emerald-600 rounded-2xl p-6 shadow-lg shadow-emerald-600/20 text-white flex flex-col gap-4">
            <div>
              <h3 className="text-[10px] font-black uppercase tracking-widest mb-1">{t('dashboard.scaleTitle')}</h3>
              <p className="text-[10px] opacity-80 font-medium">{t('dashboard.scaleDesc')}</p>
            </div>
            <div className="flex flex-col gap-4">
              <button 
                onClick={() => setIsPremiumModalOpen(true)}
                className="w-full py-4 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest text-center hover:bg-slate-800 transition-all border border-slate-800 shadow-xl"
              >
                {t('dashboard.unlockPremium')}
              </button>
              <p className="text-[9px] font-bold text-white/70 uppercase tracking-widest text-center leading-none">
                {t('dashboard.scaleFoot')}
              </p>
            </div>
          </div>
        </div>
      </div>
      
      <PremiumModal 
        isOpen={isPremiumModalOpen} 
        onClose={() => setIsPremiumModalOpen(false)} 
        profile={profile} 
      />

      <AllProBreedersModal
        isOpen={isProBreedersModalOpen}
        onClose={() => setIsProBreedersModalOpen(false)}
        breeders={allProBreeders}
      />
    </div>
  );
}
