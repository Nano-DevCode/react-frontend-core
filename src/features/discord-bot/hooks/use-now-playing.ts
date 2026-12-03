import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/use-auth-store';
import type { AudioTrackItem, DiscordGuildQueue } from '../types/discord-bot.types';

export interface NowPlayingState {
  guildId: string;
  isPlaying: boolean;
  isPaused: boolean;
  title: string | null;
  artist: string | null;
  duration: number;
  elapsed: number;
  thumbnail: string | null;
  requester: string | null;
  uri: string | null;
  sourceName: string | null;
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
  const [data, setData] = useState<NowPlayingState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isWsConnected, setIsWsConnected] = useState<boolean>(false);
  const socketRef = useRef<Socket | null>(null);

  const fetchNowPlaying = useCallback(async () => {
    if (!guildId) return;
    try {
      const baseUrl = getApiBaseUrl();
      const url = `${baseUrl}/now-playing/${encodeURIComponent(guildId)}`;
      const headers: Record<string, string> = {};
      const params: Record<string, string> = {};

      if (overlayToken) {
        params.token = overlayToken;
        headers['X-Overlay-Token'] = overlayToken;
      } else if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const res = await axios.get<NowPlayingState>(url, {
        params,
        headers,
        withCredentials: !overlayToken,
      });

      setData(res.data);
      setError(null);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          setError('Token de overlay inválido o sin permisos para este servidor.');
        } else {
          setError('No se pudo conectar con el servidor de música.');
        }
      } else {
        setError('Error al consultar la canción actual.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [guildId, overlayToken, accessToken]);

  // 1. Carga inicial por HTTP
  useEffect(() => {
    void fetchNowPlaying();
  }, [fetchNowPlaying]);

  // 2. Sincronización en tiempo real por WebSocket (cero polling mientras esté conectado)
  useEffect(() => {
    if (!guildId) return;

    const endpoint = getWsEndpoint();
    const socket = io(endpoint, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: !overlayToken,
      auth: overlayToken
        ? { overlayToken }
        : { token: accessToken || undefined },
      reconnection: true,
      reconnectionDelay: 3000,
    });

    socketRef.current = socket;

    const joinRoom = () => {
      setIsWsConnected(true);
      socket.emit('join-guild-room', {
        guildId,
        ...(overlayToken ? { overlayToken } : {}),
      });
    };

    const onDisconnect = () => {
      setIsWsConnected(false);
    };

    const onTrackStart = (payload: {
      guildId?: string;
      track?: AudioTrackItem | null;
    }) => {
      if (payload?.guildId && payload.guildId !== guildId) return;
      const track = payload?.track;
      if (!track) return;

      setData({
        guildId,
        isPlaying: true,
        isPaused: false,
        title: track.info.title || 'Sin título',
        artist: track.info.author || 'Desconocido',
        duration: track.info.length || 0,
        elapsed: 0,
        thumbnail: track.info.artworkUrl || null,
        requester: track.requester?.username || null,
        uri: track.info.uri || null,
        sourceName: track.info.sourceName || null,
      });
      setError(null);
    };

    const onQueueUpdated = (queue: DiscordGuildQueue) => {
      if (queue?.guildId && queue.guildId !== guildId) return;
      const track = queue.currentTrack;
      if (!track) {
        setData({
          guildId,
          isPlaying: false,
          isPaused: false,
          title: null,
          artist: null,
          duration: 0,
          elapsed: 0,
          thumbnail: null,
          requester: null,
          uri: null,
          sourceName: null,
        });
        return;
      }

      setData((prev) => ({
        guildId,
        isPlaying: !queue.isPaused,
        isPaused: Boolean(queue.isPaused),
        title: track.info.title || 'Sin título',
        artist: track.info.author || 'Desconocido',
        duration: track.info.length || 0,
        elapsed:
          typeof queue.position === 'number'
            ? queue.position
            : prev?.title === track.info.title
              ? prev.elapsed
              : 0,
        thumbnail: track.info.artworkUrl || null,
        requester: track.requester?.username || null,
        uri: track.info.uri || null,
        sourceName: track.info.sourceName || null,
      }));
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
                thumbnail: null,
                requester: null,
              }
            : prev,
        );
        return;
      }

      setData((prev) =>
        prev
          ? {
              ...prev,
              isPaused: Boolean(state.isPaused),
              isPlaying: !state.isPaused && Boolean(prev.title),
            }
          : prev,
      );
    };

    const onTrackProgress = (progress: {
      guildId: string;
      position: number;
      duration: number;
      isPaused: boolean;
    }) => {
      if (progress?.guildId !== guildId) return;
      setData((prev) =>
        prev
          ? {
              ...prev,
              elapsed: progress.position,
              duration: progress.duration || prev.duration,
              isPaused: Boolean(progress.isPaused),
              isPlaying: !progress.isPaused && Boolean(prev.title),
            }
          : prev,
      );
    };

    socket.on('connect', joinRoom);
    socket.on('disconnect', onDisconnect);
    socket.on('discord:track-start', onTrackStart);
    socket.on('discord:queue-updated', onQueueUpdated);
    socket.on('discord:playback-state', onPlaybackState);
    socket.on('discord:track-progress', onTrackProgress);

    if (socket.connected) {
      joinRoom();
    }

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [guildId, overlayToken, accessToken]);

  // 3. Fallback HTTP polling cada 5s ÚNICAMENTE si el WebSocket está desconectado
  useEffect(() => {
    if (isWsConnected || !guildId) return;
    const interval = setInterval(() => {
      void fetchNowPlaying();
    }, 5000);
    return () => clearInterval(interval);
  }, [isWsConnected, guildId, fetchNowPlaying]);

  // 4. Interpolación fluida cada 1s para que la barra de progreso avance suavemente
  useEffect(() => {
    if (!data?.isPlaying || data.isPaused) return;
    const timer = setInterval(() => {
      setData((prev) => {
        if (!prev || !prev.isPlaying || prev.isPaused) return prev;
        const nextElapsed = prev.elapsed + 1000;
        return {
          ...prev,
          elapsed:
            prev.duration > 0 ? Math.min(nextElapsed, prev.duration) : nextElapsed,
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [data?.isPlaying, data?.isPaused]);

  return {
    data,
    isLoading,
    error,
    isWsConnected,
    refetch: fetchNowPlaying,
  };
};
