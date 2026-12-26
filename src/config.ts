export { APP_NAME } from './app-name';

/**
 * Shows the "trial version" label. Local data is tied to the web address, so the
 * label stays until the app has its permanent domain. To remove it, set the build
 * variable VITE_TRIAL to "off" in the hosting dashboard.
 */
export const IS_TRIAL = import.meta.env.VITE_TRIAL !== 'off';
