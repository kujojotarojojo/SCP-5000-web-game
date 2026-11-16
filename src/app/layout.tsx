import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SCP-5000：绝对排斥 | 叙事生存RPG',
  description:
    '扮演基金会技师皮特罗·威尔逊，穿上绝对排斥护具，在被基金会背叛的末日世界中寻找真相。Undertale 式弹幕回合战斗 · 多结局叙事 · 全程可饶恕，网页即开即玩。',
  keywords: ['SCP-5000', 'SCP Foundation', 'RPG', '叙事游戏', '生存冒险', 'Undertale式', '弹幕战斗', '皮特罗·威尔逊'],
  icons: {
    icon: [
      { url: 'favicon.svg', type: 'image/svg+xml' },
      { url: 'favicon.ico', sizes: '16x16 32x32 48x48' },
    ],
  },
  manifest: 'manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'SCP-5000',
  },
  openGraph: {
    type: 'website',
    siteName: 'SCP-5000：绝对排斥',
    title: 'SCP-5000：绝对排斥 — 传说之下式像素 RPG',
    description:
      '弹幕回合战斗 · 六大灵魂协议 · 多结局叙事 · 全程可饶恕。基于 SCP-5000《绝对排斥》(Tanhony, CC BY-SA 3.0) 的同人网页游戏。',
    images: [{ url: 'og.png', width: 1200, height: 630, alt: 'SCP-5000：绝对排斥 — 游戏封面' }],
    locale: 'zh_CN',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SCP-5000：绝对排斥 — 传说之下式像素 RPG',
    description: '弹幕回合战斗 · 多结局叙事 · 全程可饶恕 · 网页即开即玩。',
    images: ['og.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0e13',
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
