import type { Category, Profile } from './types';

export const DEFAULT_PROFILE: Profile = {
  currency: 'INR',
  monthStartDay: 1,
  theme: 'system',
  navTransparency: 50,
  initialized: true,
};

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'food',
    name: 'Food & Dining',
    icon: 'UtensilsCrossed',
    color: '#ea580c',
    isDefault: true,
    keywords: ['swiggy', 'zomato', 'eatsure', 'dominos', 'pizza hut', 'mcdonalds', 'kfc', 'burger king', 'starbucks', 'cafe', 'restaurant', 'chaayos', 'haldiram', 'barbeque', 'faasos', 'box8', 'subway', 'doordash', 'ubereats', 'grubhub'],
  },
  {
    id: 'groceries',
    name: 'Groceries',
    icon: 'ShoppingBasket',
    color: '#16a34a',
    isDefault: true,
    keywords: ['blinkit', 'zepto', 'bigbasket', 'instamart', 'dmart', 'jiomart', 'reliance fresh', 'more retail', 'spencers', 'nature basket', 'dunzo', 'kirana', 'supermarket', 'walmart', 'costco', 'tesco', 'lidl', 'aldi'],
  },
  {
    id: 'transport',
    name: 'Transport',
    icon: 'Car',
    color: '#3b82f6',
    isDefault: true,
    keywords: ['uber', 'ola', 'rapido', 'irctc', 'redbus', 'metro', 'fastag', 'petrol', 'fuel', 'indian oil', 'iocl', 'bpcl', 'hpcl', 'shell', 'makemytrip', 'goibibo', 'indigo', 'air india', 'vistara', 'akasa', 'yulu', 'lyft', 'parking'],
  },
  {
    id: 'bills',
    name: 'Bills & Utilities',
    icon: 'Zap',
    color: '#ca8a04',
    isDefault: true,
    keywords: ['airtel', 'jio', 'vodafone', 'vi ', 'bsnl', 'bescom', 'tata power', 'adani electricity', 'msedcl', 'tneb', 'electricity', 'water', 'gas', 'indane', 'hp gas', 'bharat gas', 'act fibernet', 'broadband', 'recharge', 'rent', 'insurance', 'lic', 'emi', 'credit card'],
  },
  {
    id: 'shopping',
    name: 'Shopping',
    icon: 'ShoppingBag',
    color: '#db2777',
    isDefault: true,
    keywords: ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'tata cliq', 'croma', 'reliance digital', 'decathlon', 'ikea', 'lenskart', 'snapdeal', 'shoppers stop', 'lifestyle', 'westside', 'zara', 'h m', 'uniqlo', 'target', 'ebay'],
  },
  {
    id: 'health',
    name: 'Health',
    icon: 'HeartPulse',
    color: '#0d9488',
    isDefault: true,
    keywords: ['apollo', 'pharmeasy', 'netmeds', '1mg', 'tata 1mg', 'medplus', 'practo', 'hospital', 'clinic', 'pharmacy', 'medical', 'diagnostic', 'lab', 'cult fit', 'cultfit', 'gym', 'healthkart', 'cvs', 'walgreens'],
  },
  {
    id: 'entertainment',
    name: 'Entertainment',
    icon: 'Clapperboard',
    color: '#9333ea',
    isDefault: true,
    keywords: ['netflix', 'hotstar', 'disney', 'prime video', 'spotify', 'youtube', 'bookmyshow', 'pvr', 'inox', 'sonyliv', 'zee5', 'jiocinema', 'apple com bill', 'steam', 'playstation', 'xbox', 'gaana', 'wynk'],
  },
  {
    id: 'other',
    name: 'Other',
    icon: 'CircleEllipsis',
    color: '#64748b',
    isDefault: true,
    keywords: [],
  },
];

export const CATEGORY_COLORS = [
  '#ea580c', '#16a34a', '#3b82f6', '#ca8a04', '#db2777', '#9333ea', '#0d9488', '#e11d48',
  '#06b6d4', '#8b5cf6', '#f43f5e', '#84cc16', '#0ea5e9', '#d946ef', '#64748b', '#f59e0b',
];
