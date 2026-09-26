import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SCP-5000：绝对排斥 | 叙事生存RPG',
  description:
    '扮演基金会技师皮特罗·威尔逊，穿上绝对排斥护具，在被基金会背叛的末日世界中寻找真相。叙事驱动的生存冒险RPG，基于SCP Foundation世界观。',
  keywords: ['SCP-5000', 'SCP Foundation', 'RPG', '叙事游戏', '生存冒险', '皮特罗·威尔逊'],
  icons: {
    icon: [
      { url: 'favicon.svg', type: 'image/svg+xml' },
      { url: 'favicon.ico', sizes: '16x16 32x32 48x48' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: '#06090b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="scp-root" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
