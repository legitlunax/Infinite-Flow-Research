import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  X,
} from 'lucide-react';
import {
  filterGameReferences,
  type GameReferenceBoard,
  type ReferenceImageKey,
  type ReferenceStageFilter,
} from '../utils/gameReferences';
import imgMoonlitForest from '../assets/images/ref_moonlit_forest_1795734004574.jpg';
import imgRuinsBuildings from '../assets/images/ref_prehistoric_tribal_camp_1795734513286.jpg';
import imgEyeshineTrails from '../assets/images/ref_eyeshine_trails_1795734008853.jpg';
import imgBossAlcoveBarrier from '../assets/images/ref_boss_alcove_barrier_1795734011211.jpg';
import imgFpvAxeCombat from '../assets/images/ref_fpv_axe_combat_1795734010680.jpg';
import imgMudPoisonSwamp from '../assets/images/ref_mud_poison_swamp_1795734012578.jpg';

const REFERENCE_IMAGES: Record<ReferenceImageKey, string> = {
  'moonlit-forest': imgMoonlitForest,
  'ruins-buildings': imgRuinsBuildings,
  'eyeshine-trails': imgEyeshineTrails,
  'boss-alcove-barrier': imgBossAlcoveBarrier,
  'fpv-axe-combat': imgFpvAxeCombat,
  'mud-poison-swamp': imgMudPoisonSwamp,
};

interface GameReferencesSectionProps {
  onJumpToDoc: (docId: string) => void;
}

const STAGE_FILTERS: { id: ReferenceStageFilter; label: string }[] = [
  { id: 'all', label: 'All Boards (6)' },
  { id: 'environment', label: 'Step 1 · Environment' },
  { id: 'buildings', label: 'Step 2 · Buildings & Melee' },
  { id: 'monsters', label: 'Step 3 · Monsters & Boss' },
  { id: 'biomes', label: 'v2.0 · Hazard Biomes' },
];

export function GameReferencesSection({ onJumpToDoc }: GameReferencesSectionProps) {
  const [stageFilter, setStageFilter] = useState<ReferenceStageFilter>('all');
  const [lightboxId, setLightboxId] = useState<string | null>(null);

  const visibleBoards = useMemo(
    () => filterGameReferences(stageFilter),
    [stageFilter],
  );

  const activeLightboxIndex = useMemo(() => {
    if (!lightboxId) return -1;
    return visibleBoards.findIndex((b) => b.id === lightboxId);
  }, [lightboxId, visibleBoards]);

  const activeLightboxBoard: GameReferenceBoard | null =
    activeLightboxIndex >= 0 ? visibleBoards[activeLightboxIndex] : null;

  useEffect(() => {
    if (!activeLightboxBoard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxId(null);
      } else if (e.key === 'ArrowRight') {
        const next = (activeLightboxIndex + 1) % visibleBoards.length;
        setLightboxId(visibleBoards[next].id);
      } else if (e.key === 'ArrowLeft') {
        const prev = (activeLightboxIndex - 1 + visibleBoards.length) % visibleBoards.length;
        setLightboxId(visibleBoards[prev].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLightboxBoard, activeLightboxIndex, visibleBoards]);

  return (
    <div className="mt-6 space-y-5">
      {/* Top Intro + Stage Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
            Visual Look-Dev &amp; Benchmark Game References
          </h2>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
            In-engine look-dev targets matched to real benchmark games (with official Steam galleries) and exact Unity 6 URP recipes. Click any image to study full-screen.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter reference boards by build stage"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
        >
          {STAGE_FILTERS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStageFilter(opt.id)}
              aria-pressed={stageFilter === opt.id}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                stageFilter === opt.id
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2-Column Editorial Reference Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {visibleBoards.map((board) => {
          const src = REFERENCE_IMAGES[board.imageKey];
          return (
            <article
              key={board.id}
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden flex flex-col"
            >
              {/* 16:9 Look-Dev Visual Frame */}
              <div className="relative group aspect-video bg-neutral-950 overflow-hidden border-b border-neutral-200 dark:border-neutral-800">
                <img
                  src={src}
                  alt={`${board.title} — game look-dev visual reference`}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <button
                  type="button"
                  onClick={() => setLightboxId(board.id)}
                  aria-label={`Inspect ${board.title} full screen`}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-neutral-950/80 hover:bg-neutral-950 text-white backdrop-blur-xs border border-white/15 transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inspect Full-Screen</span>
                </button>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wide">
                    {board.stageBadge}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToDoc(board.linkedDocId)}
                    className="text-xs font-mono text-neutral-500 dark:text-neutral-400 hover:text-blue-700 dark:hover:text-blue-400 hover:underline"
                  >
                    Research doc →
                  </button>
                </div>

                <h3 className="mt-1 text-base font-semibold text-neutral-950 dark:text-white">
                  {board.title}
                </h3>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {board.subtitle}
                </p>

                {/* Unity 6 URP Recipe */}
                <div className="mt-3.5 rounded-md border border-neutral-200/90 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/60 px-3 py-2.5">
                  <div className="text-[11px] font-mono font-semibold text-neutral-700 dark:text-neutral-300">
                    UNITY 6 URP RECIPE
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    {board.unityRecipe}
                  </p>
                </div>

                {/* Key Takeaways */}
                <ul className="mt-3.5 space-y-1.5 text-xs text-neutral-700 dark:text-neutral-300">
                  {board.keyTakeaways.map((point) => (
                    <li key={point} className="flex items-start gap-2 leading-relaxed">
                      <span className="mt-1.5 w-1 h-1 rounded-full bg-neutral-400 dark:bg-neutral-500 shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                {/* Real Benchmark Games (Official Steam Links) */}
                <div className="mt-4 pt-3.5 border-t border-neutral-200/80 dark:border-neutral-800/80">
                  <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mb-2">
                    Real Benchmark Games to Study (Official Steam Galleries)
                  </div>
                  <div className="space-y-1.5">
                    {board.benchmarkGames.map((game) => (
                      <div
                        key={game.title}
                        className="flex items-baseline justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <a
                            href={game.steamUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            <span>{game.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                          <span className="text-neutral-600 dark:text-neutral-400 ml-1.5">
                            — {game.whatToStudy}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Full-Screen Look-Dev Lightbox */}
      {activeLightboxBoard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeLightboxBoard.title} visual reference lightbox`}
          onClick={() => setLightboxId(null)}
          className="fixed inset-0 z-50 bg-neutral-950/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-xl border border-neutral-800 bg-[#0d121b] overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-neutral-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-blue-400 uppercase tracking-wide">
                  {activeLightboxBoard.stageBadge} · {activeLightboxIndex + 1} / {visibleBoards.length}
                </div>
                <h3 className="text-sm font-semibold text-white truncate">
                  {activeLightboxBoard.title}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const prev = (activeLightboxIndex - 1 + visibleBoards.length) % visibleBoards.length;
                    setLightboxId(visibleBoards[prev].id);
                  }}
                  aria-label="Previous reference image"
                  className="p-1.5 rounded-md border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = (activeLightboxIndex + 1) % visibleBoards.length;
                    setLightboxId(visibleBoards[next].id);
                  }}
                  aria-label="Next reference image"
                  className="p-1.5 rounded-md border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxId(null)}
                  aria-label="Close lightbox"
                  className="p-1.5 rounded-md border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors ml-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-black">
              <img
                src={REFERENCE_IMAGES[activeLightboxBoard.imageKey]}
                alt={activeLightboxBoard.title}
                className="w-full max-h-[68vh] object-contain mx-auto"
              />
            </div>

            <div className="px-5 py-3.5 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-300">
              <span>
                <strong className="text-white font-semibold">Unity 6 URP: </strong>
                {activeLightboxBoard.unityRecipe}
              </span>
              <span className="font-mono text-neutral-500">Use ← / → keys or Esc</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
