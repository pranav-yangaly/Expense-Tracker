import {
  Baby, Bike, BookOpen, Briefcase, Bus, Car, CircleEllipsis, Clapperboard, Coffee, CreditCard, Dog, Dumbbell, Fuel,
  Gamepad2, Gift, GraduationCap, HandCoins, HeartPulse, Home, Landmark, Laptop, Music, PartyPopper, Pill, Plane,
  Scissors, Shirt, ShoppingBag, ShoppingBasket, ShoppingCart, Smartphone, Sparkles, Train, Tv, UtensilsCrossed, Wallet,
  Wifi, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  UtensilsCrossed, ShoppingBasket, Car, Zap, ShoppingBag, HeartPulse, Clapperboard, CircleEllipsis, Coffee, Home, Plane,
  Train, Bus, Bike, Fuel, Smartphone, Wifi, Tv, Gamepad2, Music, Gift, Shirt, Scissors, Dumbbell, Pill, GraduationCap,
  BookOpen, Briefcase, Laptop, Baby, Dog, PartyPopper, CreditCard, Landmark, HandCoins, Wallet, Wrench, ShoppingCart, Sparkles,
};

export const ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({ name, className = 'h-5 w-5', style }: { name?: string; className?: string; style?: React.CSSProperties }) {
  const Icon = (name && ICONS[name]) || CircleEllipsis;
  return <Icon className={className} style={style} strokeWidth={2.1} />;
}

/** Solid colored circle with a white category icon. */
export function CategoryBadge({ icon, color, size = 'md' }: { icon?: string; color?: string; size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const iconDims = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-[18px] w-[18px]';
  const c = color || '#64748b';
  return (
    <span
      className={`${dims} grid shrink-0 place-items-center rounded-full text-white`}
      style={{ backgroundColor: c, boxShadow: `0 6px 14px -8px ${c}` }}
    >
      <CategoryIcon name={icon} className={iconDims} />
    </span>
  );
}
