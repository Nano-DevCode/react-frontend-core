import { Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { ProtectedRoute } from './guards';
import { lazyWithRetry } from './lazy-retry';

const NowPlayingOverlayPage = lazyWithRetry(
  () => import('@/features/discord-bot/components/NowPlayingOverlayPage'),
);

// ============================================================================
// Enrutadores Modulares por Dominio (Feature-Driven Architecture)
// ============================================================================
import { authRoutes } from '@/features/auth/routes';
import { dashboardRoutes } from '@/features/dashboard/routes';
import { usersRoutes } from '@/features/users/routes';
import { filesRoutes } from '@/features/files/routes';
import { auditRoutes } from '@/features/audit/routes';
import { healthRoutes } from '@/features/health/routes';
import { twoFactorRoutes } from '@/features/two-factor/routes';
import { featureFlagsRoutes } from '@/features/feature-flags/routes';
import { systemLogsRoutes } from '@/features/system-logs/routes';
import { discordBotRoutes } from '@/features/discord-bot/routes';
import { rolesRoutes } from '@/features/roles/routes';

export const router = createBrowserRouter([
  // 1. Rutas Públicas de Autenticación
  ...authRoutes,

  // 1.1 Overlay Público de Solo Lectura para OBS Studio / Streaming (fondo transparente)
  {
    path: '/overlay/now-playing/:guildId',
    element: (
      <Suspense fallback={null}>
        <NowPlayingOverlayPage />
      </Suspense>
    ),
    errorElement: <ErrorBoundary />,
  },

  // 2. Shell Principal Protegido con Layout Adaptativo y Sub-rutas por Dominio
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    errorElement: <ErrorBoundary />,
    children: [
      ...dashboardRoutes,
      ...usersRoutes,
      ...rolesRoutes,
      ...filesRoutes,
      ...auditRoutes,
      ...healthRoutes,
      ...twoFactorRoutes,
      ...featureFlagsRoutes,
      ...systemLogsRoutes,
      ...discordBotRoutes,
      {
        path: 'logs',
        element: <Navigate to="/admin/logs" replace />,
      },
      {
        path: '*',
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
