import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';
import '@/styles/reference-pages.css';
import { AuthProvider } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import FloatingFeedbackButton from '@/components/FloatingFeedbackButton';
import { MotionRoot } from '@/components/MotionPrimitives';

export const metadata: Metadata = {
  title: {
    template: 'Vyrith Studio - %s',
    default: 'Vyrith Studio - Next-Gen Software & Game Hub',
  },
  description: 'Independent R&D hub engineering high-performance software, C++ engines, and virtual worlds.',
  icons: {
    icon: '/icons/logo.png',
    shortcut: '/icons/logo.png',
    apple: '/icons/logo.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth" data-scroll-behavior="smooth" data-theme="light">
      <body className="min-h-screen relative selection:bg-blue-600 selection:text-white antialiased overflow-x-hidden">
        <div aria-hidden="true" className="fixed top-[-10vw] left-[15vw] w-[45vw] h-[45vw] max-w-[600px] max-h-[600px] bg-blue-500/[0.06] blur-[120px] pointer-events-none rounded-full" />
        <div aria-hidden="true" className="fixed bottom-[-10vw] right-[10vw] w-[50vw] h-[50vw] max-w-[700px] max-h-[700px] bg-blue-500/[0.05] blur-[140px] pointer-events-none rounded-full" />

        <AuthProvider>
          <MotionRoot>
            <Navbar />
            <main className="relative z-10 flex min-h-[calc(100vh-5rem)] w-full flex-col justify-between">
              {children}
            </main>
            <Footer />
            <FloatingFeedbackButton />
          </MotionRoot>
        </AuthProvider>
      </body>
    </html>
  );
}