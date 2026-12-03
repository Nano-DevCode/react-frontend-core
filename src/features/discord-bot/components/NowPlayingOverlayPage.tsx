import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Music,
  Pause,
  Radio,
  User,
  AlertCircle,
  Volume2,
  ListMusic,
} from 'lucide-react';
import { useNowPlaying } from '../hooks/use-now-playing';

function formatTime(ms: number): string {
  if (!ms || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Nunca expone correos electrónicos completos (ej. admin@sistema.com) en el overlay.
 */
function formatSafeRequester(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes('@')) {
    const beforeAt = trimmed.split('@')[0]?.trim();
    return beforeAt || null;
  }
  return trimmed;
}

export default function NowPlayingOverlayPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const [searchParams] = useSearchParams();

  const overlayToken = searchParams.get('token');
  const theme = searchParams.get('theme') || 'glass'; // glass | dark | compact
  const hideIdle = searchParams.get('hideIdle') === 'true';
  const hideRequester = searchParams.get('hideRequester') === 'true';
  // Por defecto transparente para OBS; ?transparent=false permite previsualizar con fondo oscuro
  const isTransparent = searchParams.get('transparent') !== 'false';

  const { data, isLoading, error } = useNowPlaying(guildId, overlayToken);

  // Configurar transparencia real del documento para OBS Studio Browser Source
  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    const targetBg = isTransparent ? 'transparent' : '#09090b';
    document.documentElement.style.background = targetBg;
    document.body.style.background = targetBg;

    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
    };
  }, [isTransparent]);

  if (isLoading) {
    return null;
  }

  if (error) {
    return (
      <div className="p-3 bg-transparent select-none">
        <div
          className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl text-rose-200 shadow-xl max-w-md"
          style={{
            backgroundColor: 'rgba(15, 15, 22, 0.9)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(244, 63, 94, 0.4)',
          }}
        >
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
  const isActivePlaying = Boolean(data?.isPlaying && !data?.isPaused);
  const safeRequester = !hideRequester
    ? formatSafeRequester(data?.requester)
    : null;

  return (
    <div
      className={`min-h-screen w-full p-4 flex items-start justify-start select-none overflow-hidden ${
        isTransparent ? 'bg-transparent' : 'bg-[#09090b]'
      }`}
    >
      {/* Keyframes CSS dedicados para animación suave del ecualizador */}
      <style>{`
        @keyframes agyEqBar1 {
          0%, 100% { transform: scaleY(0.28); }
          50% { transform: scaleY(1); }
        }
        @keyframes agyEqBar2 {
          0%, 100% { transform: scaleY(0.95); }
          40% { transform: scaleY(0.32); }
          75% { transform: scaleY(0.75); }
        }
        @keyframes agyEqBar3 {
          0%, 100% { transform: scaleY(0.45); }
          35% { transform: scaleY(1); }
          70% { transform: scaleY(0.25); }
        }
        @keyframes agyEqBar4 {
          0%, 100% { transform: scaleY(0.72); }
          50% { transform: scaleY(0.22); }
        }
        .agy-eq-1 { animation: agyEqBar1 0.85s ease-in-out infinite; transform-origin: bottom; }
        .agy-eq-2 { animation: agyEqBar2 0.72s ease-in-out infinite; transform-origin: bottom; }
        .agy-eq-3 { animation: agyEqBar3 0.94s ease-in-out infinite; transform-origin: bottom; }
        .agy-eq-4 { animation: agyEqBar4 0.68s ease-in-out infinite; transform-origin: bottom; }
      `}</style>

      <div
        className={`relative overflow-hidden rounded-2xl transition-all duration-500 ${
          isCompact ? 'p-3 w-[360px]' : 'p-4 w-[450px]'
        }`}
        style={{
          backgroundColor:
            theme === 'dark'
              ? 'rgba(12, 12, 18, 0.95)'
              : 'rgba(15, 15, 22, 0.85)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid rgba(139, 92, 246, 0.28)',
          boxShadow:
            '0 18px 40px -12px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.04) inset',
        }}
      >
        {/* Fondo difuminado sutil basado en la carátula actual */}
        {data?.thumbnail && (
          <div
            className="pointer-events-none absolute -inset-6 opacity-20 blur-2xl scale-110 transition-all duration-700"
            style={{
              backgroundImage: `url(${data.thumbnail})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
        )}

        {/* Resplandor superior morado sutil */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-75"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(139, 92, 246, 0.9), rgba(192, 132, 252, 0.8), transparent)',
          }}
        />

        <div className="relative z-10 space-y-3">
          {/* Fila principal: Carátula + Info + Progreso */}
          <div className="flex items-center gap-3.5">
            {/* Carátula / Cover Art con sombra suave */}
            <div
              className={`relative shrink-0 rounded-xl overflow-hidden bg-[#141420] flex items-center justify-center ${
                isCompact ? 'h-16 w-16' : 'h-[82px] w-[82px]'
              }`}
              style={{
                border: '1px solid rgba(139, 92, 246, 0.25)',
                boxShadow:
                  '0 10px 24px -6px rgba(0, 0, 0, 0.65), 0 0 16px rgba(139, 92, 246, 0.18)',
              }}
            >
              {data?.thumbnail ? (
                <img
                  src={data.thumbnail}
                  alt={data.title || 'Carátula'}
                  className={`h-full w-full object-cover transition-transform duration-700 ${
                    isActivePlaying ? 'scale-105' : 'scale-100 opacity-75'
                  }`}
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-[#8b5cf6]/35 via-purple-700/25 to-fuchsia-600/25 flex items-center justify-center">
                  <Music className="h-7 w-7 text-[#c4b5fd]" />
                </div>
              )}

              {data?.isPaused && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <Pause className="h-6 w-6 text-[#c4b5fd] fill-[#c4b5fd]" />
                </div>
              )}
            </div>

            {/* Metadatos y Barra */}
            <div className="flex-1 min-w-0 space-y-1.5">
              {/* Cabecera limpia: Ecualizador + Estado a la izquierda, Requester discreto a la derecha */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider shrink-0">
                  {isActivePlaying ? (
                    <>
                      <span className="flex items-end gap-[2.5px] h-3.5 w-4">
                        <span className="w-[2.5px] h-full rounded-full bg-[#8b5cf6] agy-eq-1" />
                        <span className="w-[2.5px] h-full rounded-full bg-[#a78bfa] agy-eq-2" />
                        <span className="w-[2.5px] h-full rounded-full bg-[#c084fc] agy-eq-3" />
                        <span className="w-[2.5px] h-full rounded-full bg-[#8b5cf6] agy-eq-4" />
                      </span>
                      <span className="text-[#a78bfa]">Reproduciendo</span>
                    </>
                  ) : data?.isPaused ? (
                    <span className="text-amber-400 flex items-center gap-1">
                      <Pause className="h-2.5 w-2.5" /> En pausa
                    </span>
                  ) : (
                    <span className="text-zinc-400 flex items-center gap-1">
                      <Radio className="h-2.5 w-2.5" /> En espera
                    </span>
                  )}
                </div>

                {safeRequester && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] text-zinc-300/90 bg-white/[0.07] border border-white/10 px-2 py-0.5 rounded-full truncate max-w-[140px]"
                    title={safeRequester}
                  >
                    <User className="h-2.5 w-2.5 text-[#a78bfa] shrink-0" />
                    <span className="truncate">{safeRequester}</span>
                  </span>
                )}
              </div>

              {/* Título y Artista */}
              <div className="min-w-0">
                <h2
                  className={`font-bold text-white truncate leading-tight ${
                    isCompact ? 'text-xs' : 'text-[15px]'
                  }`}
                  title={data?.title || undefined}
                >
                  {data?.title || 'Esperando canciones (!pl en Twitch)'}
                </h2>
                <p
                  className="text-xs text-zinc-300/85 truncate mt-0.5"
                  title={data?.artist || undefined}
                >
                  {data?.artist || 'Usa !pl <canción> para pedir música'}
                </p>
              </div>

              {/* Barra de Progreso con ligero brillo morado */}
              <div className="space-y-1 pt-0.5">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-visible">
                  <div
                    className="h-full rounded-full transition-[width] duration-200 ease-linear"
                    style={{
                      width: `${progressPercent}%`,
                      background:
                        'linear-gradient(90deg, #8b5cf6 0%, #a78bfa 65%, #e879f9 100%)',
                      boxShadow:
                        progressPercent > 0
                          ? '0 0 10px rgba(139, 92, 246, 0.5)'
                          : 'none',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                  <span>{formatTime(elapsed)}</span>
                  <div className="flex items-center gap-2 min-w-0">
                    {(data?.voiceChannel || data?.guildName) && (
                      <span className="inline-flex items-center gap-1 text-[9px] text-zinc-400/90 truncate max-w-[160px]">
                        <Volume2 className="h-2.5 w-2.5 text-[#8b5cf6] shrink-0" />
                        <span className="truncate">
                          {data.voiceChannel || data.guildName}
                        </span>
                      </span>
                    )}
                    <span className="shrink-0">
                      {duration > 0 ? formatTime(duration) : 'LIVE'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Barra inferior: Siguiente con truncado estricto + badge sin encimarse */}
          {!isCompact && data?.upNext && (
            <div className="flex items-center gap-2.5 pt-2.5 border-t border-white/10 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                <div className="h-6 w-6 rounded-md overflow-hidden bg-[#141420] border border-[#8b5cf6]/25 shrink-0 flex items-center justify-center">
                  {data.upNext.thumbnail ? (
                    <img
                      src={data.upNext.thumbnail}
                      alt={data.upNext.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ListMusic className="h-3.5 w-3.5 text-[#a78bfa]" />
                  )}
                </div>
                <div
                  className="min-w-0 flex-1 truncate text-[11px] leading-tight"
                  title={`${data.upNext.title} — ${data.upNext.artist}`}
                >
                  <span className="text-[#a78bfa] font-semibold mr-1.5">
                    Siguiente:
                  </span>
                  <span className="text-zinc-200 font-medium">
                    {data.upNext.title}
                  </span>
                  <span className="text-zinc-400">
                    {' '}
                    — {data.upNext.artist}
                  </span>
                </div>
              </div>

              {data.queueLength > 0 && (
                <span className="shrink-0 text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#8b5cf6]/20 text-[#c4b5fd] border border-[#8b5cf6]/30 whitespace-nowrap">
                  +{data.queueLength} en cola
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
