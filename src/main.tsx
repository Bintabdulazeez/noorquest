import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import './index.css';
import App from './App';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { PwaPrompts } from '@/components/layout/PwaPrompts';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Don't hammer the API on permission errors; retry transient failures twice.
      retry: (count, err) => count < 2 && !/permission|denied|not allowed|42501|JWT/i.test(String((err as { message?: string })?.message ?? '')),
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <MotionConfig reducedMotion="user">
              <App />
            </MotionConfig>
            <PwaPrompts />
            <Toaster position="top-center" richColors={false} toastOptions={{ className: 'rounded-2xl! border! border-purple-100! font-sans!' }} />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
