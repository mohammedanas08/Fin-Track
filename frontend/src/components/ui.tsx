import React, { useEffect } from 'react';
import {
  Briefcase, Building2, Bus, Clapperboard, Fuel, Gift, GraduationCap, HeartPulse, Home, Laptop, PiggyBank,
  Plane, Repeat, RotateCcw, Shapes, ShoppingBag, ShoppingBasket, Smartphone, Store, Tag, Users, Wallet, Zap,
  Coffee, Car, Dumbbell, Baby, PawPrint, Shirt, Wrench, Landmark, CreditCard, Banknote, type LucideIcon,
} from 'lucide-react';

/** Icon set offered for categories (stored by key on the category record). */
export const ICONS: Record<string, LucideIcon> = {
  basket: ShoppingBasket, bus: Bus, fuel: Fuel, bag: ShoppingBag, education: GraduationCap, health: HeartPulse,
  power: Zap, phone: Smartphone, family: Users, travel: Plane, fun: Clapperboard, rent: Home, repeat: Repeat,
  misc: Shapes, salary: Briefcase, business: Store, laptop: Laptop, wallet: Wallet, building: Building2, gift: Gift,
  refund: RotateCcw, savings: PiggyBank, coffee: Coffee, car: Car, fitness: Dumbbell, kids: Baby, pets: PawPrint,
  clothes: Shirt, repairs: Wrench, bank: Landmark, card: CreditCard, cash: Banknote, tag: Tag,
};

const BY_NAME: Record<string, string> = {
  'food & groceries': 'basket', transportation: 'bus', fuel: 'fuel', shopping: 'bag', education: 'education',
  healthcare: 'health', electricity: 'power', 'mobile & internet': 'phone', 'family expenses': 'family', travel: 'travel',
  entertainment: 'fun', rent: 'rent', subscriptions: 'repeat', miscellaneous: 'misc', salary: 'salary', business: 'business',
  freelancing: 'laptop', allowance: 'wallet', 'rental income': 'building', gifts: 'gift', refunds: 'refund', 'other income': 'savings',
};

/** Tile colours: each is a strong hue with its own soft tint; text on the tile stays the strong hue. */
export const TILE_COLORS = ['#E8590C', '#5B5BD6', '#D99A00', '#D6336C', '#7C4DDB', '#0F9D8A', '#2F7DE1', '#127A53', '#C2410C', '#0E7490'];

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function iconKeyFor(name?: string, stored?: string) {
  if (stored && ICONS[stored]) return stored;
  return BY_NAME[(name || '').toLowerCase()] || 'tag';
}

export function colorFor(name?: string, stored?: string) {
  if (stored && /^#[0-9a-f]{6}$/i.test(stored) && stored.toLowerCase() !== '#2563eb' && stored.toLowerCase() !== '#10b981') return stored;
  return TILE_COLORS[hash(name || '') % TILE_COLORS.length];
}

export function IconTile({ icon = 'tag', color = '#127A53', size = 44 }: { icon?: string; color?: string; size?: number }) {
  const Icon = ICONS[icon] || Tag;
  return (
    <span className="tile" style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 14%, var(--surface))`, color }}>
      <Icon className="w-5 h-5" strokeWidth={2.2} aria-hidden />
    </span>
  );
}

export function CategoryTile({ name, icon, color, size }: { name?: string; icon?: string; color?: string; size?: number }) {
  return <IconTile icon={iconKeyFor(name, icon)} color={colorFor(name, color)} size={size} />;
}

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrShort = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const inr = (n: unknown) => inrFmt.format(Number(n) || 0);
export const inr0 = (n: unknown) => inrShort.format(Number(n) || 0);

/** The FinTrack mark: a rising line on deep green, ending in a mint coin. */
export function LogoMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <linearGradient id="ft-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1A8A5F" />
          <stop offset="1" stopColor="#0B5039" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="28" fill="url(#ft-mark-bg)" />
      <path d="M24 66 L42 48 L55 59 L74 38" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="74" cy="34" r="9" fill="#9EE6C2" />
    </svg>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="sheet-grip" />
        {title && <h2 className="text-lg font-bold mb-4">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Status({ message }: { message: string }) {
  if (!message) return null;
  const error = /error|invalid|cannot|must|not found|exceeds|already|choose|enter/i.test(message) && message !== 'Saved';
  return <p role="status" className={'status' + (error ? ' error' : '')}>{message.replace(/^Error:\s*/, '')}</p>;
}

export function Empty({ icon = 'tag', title, children }: { icon?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <IconTile icon={icon} color="#127A53" size={52} />
      <p className="font-bold mt-2" style={{ color: 'var(--ink)' }}>{title}</p>
      {children && <div className="text-sm">{children}</div>}
    </div>
  );
}
