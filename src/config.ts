export { APP_NAME } from './app-name';

/**
 * Shows the "trial version" label. Local data is tied to the web address, so the
 * label stays until the app has its permanent domain. To remove it, set the build
 * variable VITE_TRIAL to "off" in the hosting dashboard.
 */
export const IS_TRIAL = import.meta.env.VITE_TRIAL !== 'off';

/**
 * The accounts server. Both values are public by design: they are in every page the app
 * serves, and Row Level Security protects the data. Without them the app has no accounts
 * and works on one phone only.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
export const HAS_ACCOUNTS = SUPABASE_URL !== '' && SUPABASE_KEY !== '';

/** Where the browser keeps the owner's session. */
export const SESSION_KEY = 'account';
