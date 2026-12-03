import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/use-auth-store';
import type { AudioTrackItem, DiscordGuildQueue } from '../types/discord-bot.types';

export interface NowPlayingUpNext {
  title: string;
  artist: string;
  thumbnail: string | null;
}

export interface NowPlayingState {
  guildId: string;
  guildName: string | null;
  voiceChannel: string | null;
  isPlaying: boolean;
  isPaused: boolean;
  title: string | null;
  artist: string | null;
  duration: number;
  elapsed: number;
  startedAt: number | null;
  thumbnail: string | null;
  requester: string | null;
  uri: string | null;
  source: string | null;
  sourceName: string | null;
  queueLength: number;
  upNext: NowPlayingUpNext | null;
  updatedAt?: number;
}

const getApiBaseUrl = (): string => {
  return (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
};

const getWsEndpoint = (): string => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.startsWith('http')) {
    try {
      const parsed = new URL(envUrl);
      return `${parsed.origin}/realtime/discord-bot`;
    } catch {
      // Fallback
    }
  }

  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1') &&
    window.location.port !== '3000' &&
    window.location.port !== '80' &&
    window.location.port !== '443' &&
    window.location.port !== ''
  ) {
    return 'http://localhost:3000/realtime/discord-bot';
  }

  return '/realtime/discord-bot';
};

export const useNowPlaying = (
  guildId: string | undefined,
  overlayToken?: string | null,
) => {
  const accessToken = useAuthStore((state) => state.accessToken);
  const effectiveOverlayToken =
    (overlayToken && overlayToken.trim()) ||
    (typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('token')?.trim() || null
      : null);

  const [data, setData] = useState<NowPlayingState | null>(null);
  const [localElapsed, setLocalElapsed] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isWsConnected, setIsWsConnected] = useState<boolean>(false);
  const socketRef = useRef<Socket | null>(null);

  const applyServerState = useCallback((next: NowPlayingState) => {
    setData(next);
    if (next.isPlaying && !next.isPaused && next.startedAt) {
      const computed = Math.max(0, Date.now() - next.startedAt);
      setLocalElapsed(
        next.duration > 0 ? Math.min(computed, next.duration) : computed,
      );
    } else {
      setLocalElapsed(next.elapsed || 0);
    }
    setError(null);
  }, []);

  const fetchNowPlaying = useCallback(async () => {
    if (!guildId) return;
    try {
      const baseUrl = getApiBaseUrl();
      const url = `${baseUrl}/now-playing/${encodeURIComponent(guildId)}`;
      const headers: Record<string, string> = {};
      const params: Record<string, string> = {};

      if (effectiveOverlayToken) {
        // Vía A (pública sin sesión / OBS / incógnito): solo ?token= y sin withCredentials
        params.token = effectiveOverlayToken;
      } else if (accessToken) {
        // Vía B (panel autenticado): JWT de sesión
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const res = await axios.get<NowPlayingState>(url, {
        params,
        headers,
        withCredentials: !effectiveOverlayToken,
      });

      applyServerState(res.data);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const backendMsg = (err.response?.data as { message?: string } | undefined)
          ?.message;
        if (err.response?.status === 401 || err.response?.status === 403) {
          setError(
            backendMsg ||
              'Token de overlay inválido, revocado o sin permisos.',
          );
        } else if (err.response?.status === 429) {
          // Respetar rate-limit sin borrar el estado actual
        } else {
          setError('No se pudo conectar con el servidor de música.');
        }
      } else {
        setError('Error al consultar la canción actual.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [guildId, effectiveOverlayToken, accessToken, applyServerState]);

  // 1. Carga inicial por HTTP (desde caché Redis del backend)
  useEffect(() => {
    void fetchNowPlaying();
  }, [fetchNowPlaying]);

  // 2. Sincronización en tiempo real por WebSocket solo cuando cambia pista o estado
  useEffect(() => {
    if (!guildId) return;

    const endpoint = getWsEndpoint();
    const socket = io(endpoint, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: !effectiveOverlayToken,
      auth: effectiveOverlayToken
        ? { overlayToken: effectiveOverlayToken }
        : { token: accessToken || undefined },
      reconnection: true,
      reconnectionDelay: 3000,
    });

    socketRef.current = socket;

    const joinRoom = () => {
      setIsWsConnected(true);
      socket.emit('join-guild-room', {
        guildId,
        ...(effectiveOverlayToken ? { overlayToken: effectiveOverlayToken } : {}),
      });
    };

    const onDisconnect = () => {
      setIsWsConnected(false);
    };

    // Evento enriquecido principal emitido al cambiar pista, pausa, seek o cola
    const onNowPlaying = (payload: NowPlayingState) => {
      if (!payload || (payload.guildId && payload.guildId !== guildId)) return;
      applyServerState(payload);
    };

    // Fallback retrocompatible si solo llegan eventos individuales
    const onTrackStart = (payload: {
      guildId?: string;
      track?: AudioTrackItem | null;
    }) => {
      if (payload?.guildId && payload.guildId !== guildId) return;
      const track = payload?.track;
      if (!track) return;

      const now = Date.now();
      setData((prev) => ({
        guildId,
        guildName: prev?.guildName ?? null,
        voiceChannel: prev?.voiceChannel ?? null,
        isPlaying: true,
        isPaused: false,
        title: track.info.title || 'Sin título',
        artist: track.info.author || 'Desconocido',
        duration: track.info.length || 0,
        elapsed: 0,
        startedAt: now,
        thumbnail: track.info.artworkUrl || null,
        requester: track.requester?.username || null,
        uri: track.info.uri || null,
        source: track.info.sourceName || null,
        sourceName: track.info.sourceName || null,
        queueLength: prev?.queueLength ?? 0,
        upNext: prev?.upNext ?? null,
      }));
      setLocalElapsed(0);
      setError(null);
    };

    const onQueueUpdated = (queue: DiscordGuildQueue) => {
      if (queue?.guildId && queue.guildId !== guildId) return;
      const nextTrack = queue.tracks?.[0];
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          queueLength: queue.tracks?.length ?? 0,
          upNext: nextTrack
            ? {
                title: nextTrack.info.title || 'Sin título',
                artist: nextTrack.info.author || 'Desconocido',
                thumbnail: nextTrack.info.artworkUrl || null,
              }
            : null,
        };
      });
    };

    const onPlaybackState = (state: {
      guildId?: string;
      isPaused: boolean;
      status: string;
    }) => {
      if (state?.guildId && state.guildId !== guildId) return;
      if (state.status === 'stopped' || state.status === 'idle') {
        setData((prev) =>
          prev
            ? {
                ...prev,
                isPlaying: false,
                isPaused: false,
                title: null,
                artist: null,
                duration: 0,
                elapsed: 0,
                startedAt: null,
                thumbnail: null,
                requester: null,
                queueLength: 0,
                upNext: null,
              }
            : prev,
        );
        setLocalElapsed(0);
      }
    };

    socket.on('connect', joinRoom);
    socket.on('disconnect', onDisconnect);
    socket.on('discord:now-playing', onNowPlaying);
    socket.on('discord:track-start', onTrackStart);
    socket.on('discord:queue-updated', onQueueUpdated);
    socket.on('discord:playback-state', onPlaybackState);

    if (socket.connected) {
      joinRoom();
    }

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [guildId, effectiveOverlayToken, accessToken, applyServerState]);

  // 3. Polling HTTP de respaldo cada 10s ÚNICAMENTE si el WebSocket se desconecta
  useEffect(() => {
    if (isWsConnected || !guildId) return;
    const interval = setInterval(() => {
      void fetchNowPlaying();
    }, 10_000);
    return () => clearInterval(interval);
  }, [isWsConnected, guildId, fetchNowPlaying]);

  // 4. Cálculo local preciso del progreso usando `Date.now() - startedAt` (sin consultas cada segundo)
  useEffect(() => {
    if (!data?.isPlaying || data.isPaused || !data.startedAt) return;

    const updateProgress = () => {
      const computed = Math.max(0, Date.now() - (data.startedAt as number));
      setLocalElapsed(
        data.duration > 0 ? Math.min(computed, data.duration) : computed,
      );
    };

    updateProgress();
    const timer = setInterval(updateProgress, 250);
    return () => clearInterval(timer);
  }, [data?.isPlaying, data?.isPaused, data?.startedAt, data?.duration]);

  return {
    data: data ? { ...data, elapsed: localElapsed } : null,
    isLoading,
    error,
    isWsConnected,
    refetch: fetchNowPlaying,
  };
};
