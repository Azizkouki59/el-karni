export const ICONS = {
  back: 'M9 5l7 7-7 7',
  book: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v2M12 20v2M2 12h2M20 12h2',
  chat: 'M4 20l1.4-4.2A8 8 0 1 1 8.500 19z',
  remove: 'M7 7l10 10M17 7L7 17',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
} as const;

export function Icon({ path, size = 24, stroke = 2.1 }: { path: string; size?: number; stroke?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}
