import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import type { AnchorHTMLAttributes, MouseEvent } from 'react'

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel'> & { href: string }

/**
 * Enlace a una página fuera de la app (legales, ayuda en la web).
 * - Web: pestaña nueva.
 * - App (Android/iOS): navegador dentro de la app (Custom Tabs / SFSafariViewController)
 *   con `@capacitor/browser`, sin mandar al usuario a Chrome o Safari (Apple 4.2).
 */
export function EnlaceExterno({ href, onClick, children, ...props }: Props) {
  const abrir = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || !Capacitor.isNativePlatform()) return
    e.preventDefault()
    void Browser.open({ url: href, presentationStyle: 'popover', toolbarColor: '#1f5c3a' })
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={abrir} {...props}>
      {children}
    </a>
  )
}
