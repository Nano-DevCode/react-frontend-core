import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Music, Pause, Radio, User, AlertCircle } from 'lucide-react';
import { useNowPlaying } from '../hooks/use-now-playing';

function formatTime(ms: number): string {
  if (!ms || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function NowPlayingOverlayPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const [searchParams] = useSearchParams();

  const overlayToken = searchParams.get('token');
  const theme = searchParams.get('theme') || 'glass'; // glass | dark | compact
  const hideIdle = searchParams.get('hideIdle') === 'true';

  const { data, isLoading, error } = useNowPlaying(guildId, overlayToken);

  // Forzar fondo transparente para integración limpia en OBS Studio (Browser Source)
  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';

    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
    };
  }, []);

  if (isLoading) {
    return null;
  }

  if (error) {
    return (
      <div className="p-3 bg-transparent select-none">
        <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-zinc-950/85 border border-rose-500/40 text-rose-200 backdrop-blur-md shadow-xl max-w-md">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <span className="text-xs font-medium">{error}</span>
        </div>
      </div>
    );
  }

  const hasTrack = Boolean(data?.title);
  if (!hasTrack && hideIdle) {
    return null;
  }

  const duration = data?.duration || 0;
  const elapsed = data?.elapsed || 0;
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (elapsed / duration) * 100)) : 0;

  const isCompact = theme === 'compact';
  const containerThemeClass =
    theme === 'dark'
      ? 'bg-zinc-950/95 border-zinc-800/90'
      : 'bg-zinc-950/75 border-white/15 backdrop-blur-xl';

  return (
    <div className="min-h-screen w-full p-4 bg-transparent flex items-start justify-start select-none overflow-hidden">
      <div
        className={`relative flex items-center gap-3.5 rounded-2xl border shadow-2xl shadow-black/50 transition-all duration-500 ${containerThemeClass} ${
          isCompact ? 'p-2.5 w-[340px]' : 'p-3.5 w-[420px]'
        }`}
      >
        {/* Brillo ambiental sutil derivado de la carátula */}
        {data?.thumbnail && (
          <div
            className="pointer-events-none absolute inset-0 rounded-2xl opacity-20 blur-2xl -z-10"
            style={{
              backgroundImage: `url(${data.thumbnail})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
        )}

        {/* Carátula / Cover Art */}
        <div
          className={`relative shrink-0 rounded-xl overflow-hidden bg-zinc-900 border border-white/10 shadow-lg flex items-center justify-center ${
            isCompact ? 'h-14 w-14' : 'h-[76px] w-[76px]'
          }`}
        >
          {data?.thumbnail ? (
            <img
              src={data.thumbnail}
              alt={data.title || 'Carátula'}
              className={`h-full w-full object-cover transition-transform duration-700 ${
                data.isPlaying ? 'scale-105' : 'scale-100 opacity-75'
              }`}
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-indigo-600/40 via-purple-600/40 to-pink-600/40 flex items-center justify-center">
              <Music className="h-7 w-7 text-white/80" />
            </div>
          )}

          {/* Indicador de pausa sobre la carátula */}
          {data?.isPaused && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
              <Pause className="h-6 w-6 text-white fill-white" />
            </div>
          )}
        </div>

        {/* Información de la pista + barra de progreso */}
        <div className="flex-1 min-w-0 space-y-1.5">
          {/* Fila superior: Estado + Ecualizador animado */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
              {data?.isPlaying ? (
                <>
                  <span className="flex items-end gap-[2px] h-3">
                    <span className="w-[2.5px] h-full bg-emerald-400 rounded-full animate-pulse" />
                    <span className="w-[2.5px] h-2/3 bg-purple-400 rounded-full animate-bounce" />
                    <span className="w-[2.5px] h-4/5 bg-pink-400 rounded-full animate-pulse" />
                  </span>
                  <span className="text-emerald-400">Sonando ahora</span>
                </>
              ) : data?.isPaused ? (
                <span className="text-amber-400 flex items-center gap-1">
                  <Pause className="h-2.5 w-2.5" /> En pausa
                </span>
              ) : (
                <span className="text-zinc-400 flex items-center gap-1">
                  <Radio className="h-2.5 w-2.5" /> Sin reproducción
                </span>
              )}
            </div>

            {data?.requester && (
              <span className="inline-flex items-center gap-1 text-[10px] text-purple-200/90 bg-purple-500/20 border border-purple-400/25 px-2 py-0.5 rounded-full truncate max-w-[150px]">
                <User className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{data.requester}</span>
              </span>
            )}
          </div>

          {/* Título y Artista */}
          <div className="min-w-0">
            <h2
              className={`font-bold text-white truncate leading-tight ${
                isCompact ? 'text-xs' : 'text-sm'
              }`}
              title={data?.title || undefined}
            >
              {data?.title || 'Esperando canciones (!pl en Twitch)'}
            </h2>
            <p
              className="text-xs text-zinc-300/90 truncate mt-0.5"
              title={data?.artist || undefined}
            >
              {data?.artist || 'Usa !pl <canción> para pedir música'}
            </p>
          </div>

          {/* Barra de Progreso + Reloj */}
          <div className="space-y-1 pt-0.5">
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-[width] duration-700 ease-linear"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
              <span>{formatTime(elapsed)}</span>
              <span>{duration > 0 ? formatTime(duration) : 'LIVE'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
