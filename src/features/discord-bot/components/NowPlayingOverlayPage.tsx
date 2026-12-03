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

export default function NowPlayingOverlayPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const [searchParams] = useSearchParams();

  const overlayToken = searchParams.get('token');
  const theme = searchParams.get('theme') || 'glass'; // glass | dark | compact
  const hideIdle = searchParams.get('hideIdle') === 'true';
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
        <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#0d0d12]/90 border border-rose-500/40 text-rose-200 backdrop-blur-md shadow-xl max-w-md">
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
  const cardSurfaceClass =
    theme === 'dark'
      ? 'bg-[#0b0b12]/95 border-[#8b5cf6]/35'
      : 'bg-[#0b0b12]/80 border-[#8b5cf6]/35 backdrop-blur-xl';

  const isActivePlaying = Boolean(data?.isPlaying && !data?.isPaused);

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
        className={`relative overflow-hidden rounded-2xl border shadow-2xl shadow-black/60 transition-all duration-500 ${cardSurfaceClass} ${
          isCompact ? 'p-3 w-[360px]' : 'p-4 w-[450px]'
        }`}
      >
        {/* Fondo difuminado sutil basado en la carátula actual */}
        {data?.thumbnail && (
          <div
            className="pointer-events-none absolute -inset-4 opacity-25 blur-2xl scale-110 transition-all duration-700"
            style={{
              backgroundImage: `url(${data.thumbnail})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
        )}

        {/* Resplandor superior morado #8b5cf6 */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-80"
          style={{
            background:
              'linear-gradient(90deg, transparent, #8b5cf6, #c084fc, transparent)',
          }}
        />

        <div className="relative z-10 space-y-3">
          {/* Fila principal: Carátula + Info + Progreso */}
          <div className="flex items-center gap-3.5">
            {/* Carátula / Cover Art */}
            <div
              className={`relative shrink-0 rounded-xl overflow-hidden bg-[#141420] border border-[#8b5cf6]/30 shadow-lg shadow-[#8b5cf6]/15 flex items-center justify-center ${
                isCompact ? 'h-16 w-16' : 'h-[82px] w-[82px]'
              }`}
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
                <div className="h-full w-full bg-gradient-to-br from-[#8b5cf6]/40 via-purple-700/30 to-fuchsia-600/30 flex items-center justify-center">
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
              {/* Estado + Ecualizador CSS + Source */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider">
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

                <div className="flex items-center gap-1.5 min-w-0">
                  {data?.source && (
                    <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 rounded-md bg-[#8b5cf6]/20 text-[#c4b5fd] border border-[#8b5cf6]/30 shrink-0">
                      {data.source}
                    </span>
                  )}
                  {data?.requester && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-zinc-200 bg-white/10 border border-white/10 px-2 py-0.5 rounded-full truncate max-w-[130px]">
                      <User className="h-2.5 w-2.5 text-[#a78bfa] shrink-0" />
                      <span className="truncate">{data.requester}</span>
                    </span>
                  )}
                </div>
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
                  className="text-xs text-zinc-300/90 truncate mt-0.5"
                  title={data?.artist || undefined}
                >
                  {data?.artist || 'Usa !pl <canción> para pedir música'}
                </p>
              </div>

              {/* Barra de Progreso calculada localmente con startedAt */}
              <div className="space-y-1 pt-0.5">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-200 ease-linear"
                    style={{
                      width: `${progressPercent}%`,
                      background:
                        'linear-gradient(90deg, #8b5cf6 0%, #a78bfa 60%, #e879f9 100%)',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                  <span>{formatTime(elapsed)}</span>
                  <div className="flex items-center gap-2 truncate">
                    {(data?.voiceChannel || data?.guildName) && (
                      <span className="inline-flex items-center gap-1 text-[9px] text-zinc-400 truncate max-w-[160px]">
                        <Volume2 className="h-2.5 w-2.5 text-[#8b5cf6] shrink-0" />
                        <span className="truncate">
                          {data.voiceChannel || data.guildName}
                        </span>
                      </span>
                    )}
                    <span>{duration > 0 ? formatTime(duration) : 'LIVE'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Barra inferior opcional: Up Next + Cola (oculta en modo compact si no hay siguiente) */}
          {!isCompact && data?.upNext && (
            <div className="flex items-center justify-between gap-2.5 pt-2.5 border-t border-white/10">
              <div className="flex items-center gap-2 min-w-0">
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
                <div className="min-w-0 text-[11px] leading-tight">
                  <span className="text-[#a78bfa] font-semibold mr-1.5">
                    Siguiente:
                  </span>
                  <span className="text-zinc-200 font-medium truncate">
                    {data.upNext.title}
                  </span>
                  <span className="text-zinc-400"> — {data.upNext.artist}</span>
                </div>
              </div>
              {data.queueLength > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#8b5cf6]/20 text-[#c4b5fd] border border-[#8b5cf6]/30 shrink-0">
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
