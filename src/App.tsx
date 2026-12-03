import { useState, useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { Toaster } from './components/ui/sonner';
import { router } from './router/app-router';
import { AppPreloader } from './components/shared/AppPreloader';
import { useAuthStore } from './stores/use-auth-store';
import { useUIStore } from './stores/use-ui-store';
import { refreshAuthSession } from './api/auth-session';
import { useSessionManager } from './hooks/use-session-manager';
import { isTokenExpired } from './utils/jwt';

const isPublicOverlayPath = (): boolean =>
  typeof window !== 'undefined' &&
  window.location.pathname.startsWith('/overlay/');

export default function App() {
  const isOverlayRoute = isPublicOverlayPath();
  const [isInitializing, setIsInitializing] = useState(!isOverlayRoute);
  const theme = useUIStore((state) => state.theme);

  // Activa el monitoreo proactivo del ciclo de vida y renovación de la sesión
  useSessionManager();

  // Inicializar tema visual en el DOM
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    if (isOverlayRoute) {
      root.classList.add('dark');
      return;
    }
    if (theme === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.add(isDark ? 'dark' : 'light');
    } else {
      root.classList.add(theme);
    }
  }, [theme, isOverlayRoute]);

  // Verificación y renovación de sesión inicial mediante cookies HttpOnly
  // (Se omite por completo en rutas públicas /overlay/* como OBS Studio)
  useEffect(() => {
    if (isOverlayRoute) {
      setIsInitializing(false);
      return;
    }

    let isMounted = true;

    const initializeSession = async () => {
      const { accessToken, isAuthenticated, logout } = useAuthStore.getState();

      // Si el usuario ya tiene un token autenticado válido, permitimos el acceso inmediato
      if (isAuthenticated && !isTokenExpired(accessToken, 60)) {
        if (isMounted) setIsInitializing(false);
        return;
      }

      try {
        await refreshAuthSession();
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        // Solo cerrar sesión si el backend confirma explícitamente 401/403 o si no había sesión previa
        if (isMounted && (!isAuthenticated || status === 401 || status === 403)) {
          logout();
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    };

    initializeSession();

    return () => {
      isMounted = false;
    };
  }, [isOverlayRoute]);

  if (isInitializing && !isOverlayRoute) {
    return <AppPreloader />;
  }

  return (
    <>
      <RouterProvider router={router} />
      {!isOverlayRoute && <Toaster position="top-right" />}
    </>
  );
}
