import { en } from './en';
import { mr } from './mr';
import { hi } from './hi';
import { gu } from './gu';
import { ta } from './ta';
import { te } from './te';
import { kn } from './kn';
import { bn } from './bn';
import { ml } from './ml';
import { pa } from './pa';
import { ur } from './ur';

export const translations = {
  en,
  mr,
  hi,
  gu,
  ta,
  te,
  kn,
  bn,
  ml,
  pa,
  ur
};

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', flag: '🇬🇧', speechLocale: 'en-IN' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', flag: '🇮🇳', speechLocale: 'mr-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिंदी', flag: '🇮🇳', speechLocale: 'hi-IN' },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', flag: '🇮🇳', speechLocale: 'gu-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', flag: '🇮🇳', speechLocale: 'ta-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', flag: '🇮🇳', speechLocale: 'te-IN' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', flag: '🇮🇳', speechLocale: 'kn-IN' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', flag: '🇮🇳', speechLocale: 'bn-IN' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', flag: '🇮🇳', speechLocale: 'ml-IN' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', flag: '🇮🇳', speechLocale: 'pa-IN' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', flag: '🇮🇳', speechLocale: 'ur-IN' }
];
