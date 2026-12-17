import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Roboto, Roboto_Mono } from 'next/font/google'
import { themeBootScript } from '@/lib/prefs'
import './globals.css'

const roboto = Roboto({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-roboto' })
const robotoMono = Roboto_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-roboto-mono' })

export const metadata: Metadata = {
  title: 'XAU Kalender – Kalender Ekonomi USD & Prediksi XAU/USD',
  description:
    'Kalender ekonomi USD (Forex Factory) dalam WIB dengan tabel skor prediksi pra-rilis dampak berita terhadap Emas (XAU/USD).',
  applicationName: 'XAU Kalender',
  manifest: '/api/manifest?c=black',
  appleWebApp: { capable: true, title: 'XAU Kalender', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [{ url: '/api/icon?c=black&s=192', type: 'image/png', sizes: '192x192' }],
    apple: [{ url: '/api/icon?c=black&s=180', sizes: '180x180' }],
  },
}

export const viewport: Viewport = {
  themeColor: '#142133',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-theme="navy" className={`${roboto.variable} ${robotoMono.variable} bg-background dark`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
