import './theme.css';
import NoZoom from '@/components/store/NoZoom';

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: { default: 'BRHMA · One origin. Infinite energy.', template: '%s · BRHMA' },
  description: 'BRHMA Drop 01: Elements. Five hoodies, ten tees (heavyweight and oversized) and five cargo joggers, one for each element. One you.',
};
export const viewport = { width: 'device-width', initialScale: 1, minimumScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover', themeColor: '#141416' };

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@200;300;400;500;600;900&display=swap" rel="stylesheet" />
      </head>
      <body><NoZoom />{children}</body>
    </html>
  );
}
