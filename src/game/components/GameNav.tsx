import { NavLink } from 'react-router-dom';
import {
  Home,
  LayoutGrid,
  HeartHandshake,
  Egg,
  BookOpenCheck,
  Store,
  Trophy,
  History
} from 'lucide-react';

interface GameNavProps {
  readyEggsCount: number;
  unclaimedMissionsCount: number;
  outOfFood?: boolean;
}

const NAV_ITEMS = [
  { to: '/game', end: true, label: 'Hub Farm', icon: Home },
  { to: '/game/collection', label: 'Koleksi', icon: LayoutGrid },
  { to: '/game/breeding', label: 'Breeding Lab', icon: HeartHandshake },
  { to: '/game/incubator', label: 'Inkubator', icon: Egg },
  { to: '/game/dex', label: 'Gecko Dex', icon: BookOpenCheck },
  { to: '/game/shop', label: 'Toko', icon: Store },
  { to: '/game/missions', label: 'Misi & Kuis', icon: Trophy },
  { to: '/game/activity', label: 'Log Aktivitas', icon: History }
];

export default function GameNav({ readyEggsCount, unclaimedMissionsCount, outOfFood = false }: GameNavProps) {
  return (
    <nav
      aria-label="Navigasi Farm Sim"
      className="flex items-center gap-1 p-1.5 bg-slate-100 border border-slate-200/80 rounded-xl overflow-x-auto no-scrollbar"
    >
      {NAV_ITEMS.map(item => {
        const count =
          item.to === '/game/incubator'
            ? readyEggsCount
            : item.to === '/game/missions'
              ? unclaimedMissionsCount
              : 0;
        const showShopDot = item.to === '/game/shop' && outOfFood;
        const isMissionTab = item.to === '/game/missions';

        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `relative flex items-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors shrink-0 ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {count > 0 && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-md text-[11px] font-bold tabular-nums inline-flex items-center justify-center ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : isMissionTab
                          ? 'bg-amber-500 text-white'
                          : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {count}
                  </span>
                )}
                {showShopDot && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-white' : 'bg-rose-500'}`}
                    title="Stok pakan habis"
                    aria-label="Stok pakan habis"
                  />
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
