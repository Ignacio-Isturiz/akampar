import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

const base = (props: IconProps) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
  ...props,
})

export const IconDownload = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" />
  </svg>
)

export const IconArrowRight = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M5 12h14m-5-5 5 5-5 5" />
  </svg>
)

export const IconArrowLeft = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M19 12H5m5-5-5 5 5 5" />
  </svg>
)

export const IconChevrons = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m9 7-5 5 5 5m6-10 5 5-5 5" />
  </svg>
)

export const IconPin = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
)

export const IconCheckCircle = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <circle cx="12" cy="12" r="10" fill="currentColor" />
    <path d="m7.5 12.2 3 3 6-6.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const IconPlus = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const IconSearch = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </svg>
)

export const IconCart = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M3 4h2l2.2 11h10.6L20 7.5H6.2" />
    <circle cx="9" cy="19.5" r="1.3" />
    <circle cx="17" cy="19.5" r="1.3" />
  </svg>
)

export const IconHeart = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z" />
  </svg>
)

export const IconShare = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6" />
  </svg>
)

export const IconTag = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1 1 0 0 1 0 1.4l-6.6 6.6a1 1 0 0 1-1.4 0Z" />
    <circle cx="8" cy="8" r="1.4" />
  </svg>
)

export const IconShield = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 3 5 6v5.5c0 4.3 3 7.7 7 9.5 4-1.8 7-5.2 7-9.5V6Z" />
    <path d="m9 12 2.2 2.2L15.5 10" />
  </svg>
)

export const IconTruck = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" />
    <circle cx="6.5" cy="17.5" r="1.7" />
    <circle cx="17" cy="17.5" r="1.7" />
  </svg>
)

export const IconChat = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M20 12a7.5 7.5 0 0 1-11 6.6L4 20l1.4-4.6A7.5 7.5 0 1 1 20 12Z" />
  </svg>
)

export const IconMenu = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)

export const IconClose = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
)

export const IconUser = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <circle cx="12" cy="12" r="12" fill="currentColor" opacity="0.14" />
    <circle cx="12" cy="9.5" r="4" fill="currentColor" />
    <path d="M4.8 20a8 8 0 0 1 14.4 0A11.9 11.9 0 0 1 12 24a11.9 11.9 0 0 1-7.2-4Z" fill="currentColor" />
  </svg>
)

export const IconStar = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <path
      fill="currentColor"
      d="m12 2.8 2.8 5.8 6.3.8-4.6 4.4 1.1 6.3L12 17.1l-5.6 3 1.1-6.3L2.9 9.4l6.3-.8Z"
    />
  </svg>
)

export const IconPhoneInstall = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M12 7v7m0 0-3-3m3 3 3-3M10.5 18.5h3" />
  </svg>
)

export const IconApple = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <path
      fill="currentColor"
      d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8s2.1-1.2 2.9-2.4c.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.4-.9-2.4-3.9ZM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4Z"
    />
  </svg>
)

export const IconGooglePlay = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <path fill="#00d7fe" d="M3.6 2.3c-.3.3-.4.7-.4 1.3v16.8c0 .6.1 1 .4 1.3l9.3-9.7Z" />
    <path fill="#ffce00" d="m16 15.1-3.1-3.1L16 8.9l3.7 2.1c1 .6 1 1.5 0 2.1Z" />
    <path fill="#ff3a44" d="M16 15.1 12.9 12l-9.3 9.7c.4.4.9.4 1.6.1Z" />
    <path fill="#00f076" d="M16 8.9 5.2 2.2c-.7-.4-1.2-.3-1.6.1l9.3 9.7Z" />
  </svg>
)

export const IconInstagram = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
  </svg>
)

export const IconTikTok = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <path
      fill="currentColor"
      d="M16.6 3c.4 2.1 1.7 3.5 3.9 3.7v3.1a7.3 7.3 0 0 1-3.8-1.1v6.5c0 3.5-2.6 5.8-5.9 5.8a5.7 5.7 0 0 1-5.8-5.8c0-3.4 2.9-6.1 6.6-5.6v3.3c-1.7-.4-3.3.6-3.3 2.3 0 1.3 1 2.4 2.5 2.4s2.6-1 2.6-2.8V3Z"
    />
  </svg>
)

export const IconFacebook = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <path
      fill="currentColor"
      d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21Z"
    />
  </svg>
)

export const IconYouTube = (p: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
    <path
      fill="currentColor"
      d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.6 2.6 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8ZM10 15V9l5.2 3Z"
    />
  </svg>
)
