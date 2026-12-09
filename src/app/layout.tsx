import type { Metadata, Viewport } from 'next';
import { Fira_Sans, Fira_Code } from 'next/font/google';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import { I18nProvider } from '@/lib/i18n';
import { AppProvider } from '@/lib/app-context';
import { AppShell } from '@/components/AppShell';
import './globals.css';

const firaSans = Fira_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fira-sans',
});

const firaCode = Fira_Code({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fira-code',
});

export const metadata: Metadata = {
  title: 'TrackurGacha.Com - Pull & Pity Planner',
  description: 'Multi-game gacha resource planning, pity telemetry, and pull history tracker.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${firaSans.variable} ${firaCode.variable}`}>
      <body className={`${firaSans.variable} ${firaCode.variable}`}>
        <AntdRegistry>
          <I18nProvider>
            <AppProvider>
              <AppShell>{children}</AppShell>
            </AppProvider>
          </I18nProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
