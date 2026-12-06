const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const IconX = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.7 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L1.8 3h6.4l4.4 5.8L17.7 3zm-1.1 16.2h1.7L7.3 4.7H5.5l11.1 14.5z" />
  </svg>
);

export const IconCommunity = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="8.6" r="3.1" />
    <path d="M6.4 18.6v-1.4a4 4 0 0 1 4-4h3.2a4 4 0 0 1 4 4v1.4a.7.7 0 0 1-.7.7H7.1a.7.7 0 0 1-.7-.7z" />
    <circle cx="5.2" cy="9.8" r="2.3" opacity=".75" />
    <circle cx="18.8" cy="9.8" r="2.3" opacity=".75" />
    <path d="M.9 17v-.9a3 3 0 0 1 3-3h1.6a3 3 0 0 1 1.2.3 5.3 5.3 0 0 0-1.6 3.8v.7H1.5a.6.6 0 0 1-.6-.6zM23.1 17v-.9a3 3 0 0 0-3-3h-1.6a3 3 0 0 0-1.2.3 5.3 5.3 0 0 1 1.6 3.8v.7h3.6a.6.6 0 0 0 .6-.6z" opacity=".75" />
  </svg>
);

export const IconSpeaker = () => (
  <>
    <svg className="on" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.6 5.4a9.5 9.5 0 0 1 0 13.2" />
    </svg>
    <svg className="off" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
      <path d="m16 9 6 6M22 9l-6 6" />
    </svg>
  </>
);

const Line = ({ d, w = 2.6 }: { d: string; w?: number }) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={w} aria-hidden="true">
    <path d={d} />
  </svg>
);
export const IconPrev = () => <Line d="m15 18-6-6 6-6" />;
export const IconNext = () => <Line d="m9 18 6-6-6-6" />;
export const IconPlus = () => <Line d="M12 5v14M5 12h14" />;
export const IconCheck = () => <Line d="m5 12.5 4.5 4.5L19 7" />;
export const IconClose = () => <Line d="M6 6l12 12M18 6 6 18" />;
