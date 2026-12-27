export const ICONS = {
  back: 'M9 5l7 7-7 7',
  book: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v2M12 20v2M2 12h2M20 12h2',
  chat: 'M4 20l1.4-4.2A8 8 0 1 1 8.500 19z',
  remove: 'M7 7l10 10M17 7L7 17',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  sync: 'M4.500 11A8 8 0 0 1 18.500 7l1.500 2M20 4v5h-5M19.500 13a8 8 0 0 1-14 4L4 15M4 20v-5h5',
  phone: 'M7 3h10v18H7zM11 17.500h2',
  offline: 'M4 4l16 16M5 12a10 10 0 0 1 4-2.500M13 9a10 10 0 0 1 6 3M8.500 15.500a5 5 0 0 1 5.500-1M12 19v.010',
  forward: 'M15 5l-7 7 7 7',
  down: 'M6 9l6 6 6-6',
  done: 'M5 12.500l4.500 4.500L19 7.500',
  carton: 'M7 9l2-4h6l2 4v12H7zM7 9h10M9 5V3h6v2',
  bottle: 'M10 3h4v4l2 3v11H8V10l2-3zM8 14h8',
  bag: 'M6 6c2 1 2-1 4 0s2-1 4 0 2-1 4 0v15H6zM9 12h6M9 15h6',
  can: 'M6 6c0-3 12-3 12 0v12c0 3-12 3-12 0zM6 6c0 3 12 3 12 0M6 13h12',
  egg: 'M12 3c4 0 6 6 6 10a6 6 0 0 1-12 0c0-4 2-10 6-10z',
  glass: 'M7 4h10l-1 17H8zM7.500 10h9',
  bread: 'M4 14.500C4 10 11 5.500 16 5.500c3 0 4.500 2 4 4.500-1 5-7 8.500-11.500 8.500C5.500 18.500 4 17 4 14.500zM9 10l2.500 3M13 8l2.500 3',
  bar: 'M3 9l4-3h14v9l-4 3H3zM3 9h14v9M17 9l4-3',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
} as const;

/** What each ready name is sold in, so the owner finds it by shape. The rest comes in a bag. */
const PACKAGES: Record<string, string> = {
  حليب: ICONS.carton, عصير: ICONS.carton,
  زيت: ICONS.bottle, ماء: ICONS.bottle, قازوز: ICONS.bottle, جافيل: ICONS.bottle,
  طماطم: ICONS.can, هريسة: ICONS.can, تن: ICONS.can,
  خبز: ICONS.bread, عظم: ICONS.egg, ياغرت: ICONS.glass, تاي: ICONS.glass,
  جبن: ICONS.bar, زبدة: ICONS.bar, صابون: ICONS.bar, شكلاطة: ICONS.bar, كلينكس: ICONS.box,
};
export const itemIcon = (name: string): string => PACKAGES[name] ?? ICONS.bag;

export function Icon({ path, size = 24, stroke = 2.1 }: { path: string; size?: number; stroke?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}
