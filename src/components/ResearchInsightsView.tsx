import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  ArrowUpRight,
  Grid2x2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  Trees,
  X,
} from 'lucide-react';
import type { LoadedDocument } from '../types/research';
import type { LibraryScope } from '../utils/githubCompat';
import {
  buildResearchGraph,
  CATEGORY_COLORS,
  getCategoryColor,
  RESEARCH_THEMES,
  type GraphEdgeMode,
  type GraphLink,
  type GraphNode,
} from '../utils/researchGraph';
import { PlantDistributionOverlay } from './PlantDistributionOverlay';

interface ResearchInsightsViewProps {
  docs: LoadedDocument[];
  darkMode: boolean;
  onOpenDoc: (docId: string) => void;
}

type InsightsLayoutMode = 'network' | 'matrix';

interface SimNode extends GraphNode, d3.SimulationNodeDatum {
  x: number;
  y: number;
}

interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  id: string;
  source: SimNode | string;
  target: SimNode | string;
  type: GraphLink['type'];
  weight: number;
  citationCount: number;
  sharedThemes: string[];
}

const THEME_BY_ID = new Map(RESEARCH_THEMES.map((t) => [t.id, t]));

export function ResearchInsightsView({
  docs,
  darkMode,
  onOpenDoc,
}: ResearchInsightsViewProps) {
  const [scope, setScope] = useState<LibraryScope>('all');
  const [edgeMode, setEdgeMode] = useState<GraphEdgeMode>('all');
  const [layoutMode, setLayoutMode] = useState<InsightsLayoutMode>('network');
  const [activeThemeId, setActiveThemeId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [hoveredDocId, setHoveredDocId] = useState<string | null>(null);
  const [showPlantOverlay, setShowPlantOverlay] = useState<boolean>(false);

  useEffect(() => {
    if (!showPlantOverlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPlantOverlay(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPlantOverlay]);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const initialTransformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const [canvasSize, setCanvasSize] = useState({ width: 920, height: 620 });

  const essentialCount = useMemo(
    () => docs.filter((d) => Boolean(d.essential) || d.origin !== 'bundled').length,
    [docs],
  );

  const graph = useMemo(
    () =>
      buildResearchGraph(docs, {
        scope,
        edgeMode,
        activeThemeId,
      }),
    [docs, scope, edgeMode, activeThemeId],
  );

  // Keep selected node valid within current scope
  const effectiveSelectedId = useMemo(() => {
    if (selectedDocId && graph.nodes.some((n) => n.id === selectedDocId)) {
      return selectedDocId;
    }
    return graph.stats.mostConnectedDocId ?? graph.nodes[0]?.id ?? null;
  }, [selectedDocId, graph.nodes, graph.stats.mostConnectedDocId]);

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === effectiveSelectedId) ?? null,
    [graph.nodes, effectiveSelectedId],
  );

  const selectedConnections = useMemo(() => {
    if (!selectedNode) return [];
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    return graph.links
      .filter((l) => l.source === selectedNode.id || l.target === selectedNode.id)
      .map((l) => {
        const neighborId = l.source === selectedNode.id ? l.target : l.source;
        const neighbor = nodeMap.get(neighborId);
        return neighbor
          ? {
              link: l,
              neighbor,
            }
          : null;
      })
      .filter((item): item is { link: GraphLink; neighbor: GraphNode } => item !== null)
      .sort((a, b) => b.link.weight - a.link.weight);
  }, [graph.links, graph.nodes, selectedNode]);

  const activeTheme = useMemo(
    () => (activeThemeId ? graph.themes.find((t) => t.id === activeThemeId) ?? null : null),
    [activeThemeId, graph.themes],
  );

  // Measure SVG container cleanly
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 120 && rect.height > 120) {
        setCanvasSize({
          width: Math.round(rect.width),
          height: Math.max(540, Math.round(rect.height)),
        });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [layoutMode]);

  // Build & run D3 force simulation when graph topology or canvas size changes
  useEffect(() => {
    if (layoutMode !== 'network') return;
    const svgEl = svgRef.current;
    if (!svgEl || graph.nodes.length === 0) return;

    const { width, height } = canvasSize;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const rootG = svg.append('g').attr('class', 'insights-zoom-layer');

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.45, 2.8])
      .on('zoom', (event) => {
        rootG.attr('transform', event.transform.toString());
      });

    svg.call(zoom);
    zoomBehaviorRef.current = zoom;

    // Seed initial node positions deterministically by category cluster so layout settles cleanly
    const categories = Array.from(new Set(graph.nodes.map((n) => n.category)));
    const categoryAngles = new Map(
      categories.map((cat, idx) => [cat, (idx / Math.max(1, categories.length)) * Math.PI * 2 - Math.PI / 2]),
    );

    const spreadRadius = Math.min(width, height) * (scope === 'essential' ? 0.26 : 0.32);
    const simNodes: SimNode[] = graph.nodes.map((node, idx) => {
      const baseAngle = categoryAngles.get(node.category) ?? 0;
      const jitterAngle = baseAngle + ((idx % 7) - 3) * 0.16;
      const radialScale = node.id === '30-research-crux' ? 0.12 : 0.65 + ((idx * 37) % 10) * 0.055;
      return {
        ...node,
        x: width / 2 + Math.cos(jitterAngle) * spreadRadius * radialScale,
        y: height / 2 + Math.sin(jitterAngle) * spreadRadius * radialScale,
      };
    });

    const simLinks: SimLink[] = graph.links.map((l) => ({
      ...l,
      source: l.source,
      target: l.target,
    }));

    const maxDegree = Math.max(1, d3.max(simNodes, (d) => d.totalDegree) ?? 1);
    const radiusScale = d3
      .scaleSqrt()
      .domain([0, maxDegree])
      .range(scope === 'essential' ? [12, 22] : [6.5, 15.5]);

    const linkForce = d3
      .forceLink<SimNode, SimLink>(simLinks)
      .id((d) => d.id)
      .distance((d) => {
        if (scope === 'essential') return 165;
        return d.type === 'both' ? 135 : d.type === 'citation' ? 155 : 185;
      })
      .strength((d) => {
        if (d.type === 'both') return 0.34;
        if (d.type === 'citation') return 0.24;
        return 0.1;
      });

    const simulation = d3
      .forceSimulation<SimNode>(simNodes)
      .force('link', linkForce)
      .force('charge', d3.forceManyBody<SimNode>().strength(scope === 'essential' ? -720 : -520))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force(
        'collide',
        d3.forceCollide<SimNode>().radius((d) => radiusScale(d.totalDegree) + (scope === 'essential' ? 44 : 34)),
      )
      .force('x', d3.forceX<SimNode>(width / 2).strength(0.045))
      .force('y', d3.forceY<SimNode>(height / 2).strength(0.045));

    // Pre-settle synchronously so the constellation is immediately crisp & static until dragged
    simulation.stop();
    for (let i = 0; i < 180; i += 1) {
      simulation.tick();
    }

    const defaultEdgeColor = darkMode ? '#475569' : '#cbd5e1';
    const defaultNodeStroke = darkMode ? '#0f1520' : '#ffffff';
    const defaultLabelColor = darkMode ? '#e5e7eb' : '#1f2937';
    const defaultHaloColor = darkMode ? '#0f1520' : '#ffffff';

    const linkGroup = rootG.append('g').attr('class', 'insights-links');
    const linkSelection = linkGroup
      .selectAll<SVGLineElement, SimLink>('line')
      .data(simLinks, (d) => d.id)
      .join('line')
      .attr('stroke', defaultEdgeColor)
      .attr('stroke-opacity', (d) => (d.type === 'theme' ? 0.45 : 0.65))
      .attr('stroke-linecap', 'round')
      .attr('stroke-dasharray', (d) => (d.type === 'theme' ? '4 4' : null))
      .attr('stroke-width', (d) => Math.min(3, 1.1 + Math.sqrt(d.weight) * 0.4));

    const nodeGroup = rootG.append('g').attr('class', 'insights-nodes');
    const nodeSelection = nodeGroup
      .selectAll<SVGGElement, SimNode>('g')
      .data(simNodes, (d) => d.id)
      .join('g')
      .attr('class', 'insights-node')
      .style('cursor', 'pointer')
      .attr('data-doc-id', (d) => d.id);

    // Subtle outer halo ring for Essential solo-dev core documents
    nodeSelection
      .filter((d) => d.essential)
      .append('circle')
      .attr('class', 'node-essential-ring')
      .attr('r', (d) => radiusScale(d.totalDegree) + 4.5)
      .attr('fill', 'none')
      .attr('stroke', (d) => getCategoryColor(d.category))
      .attr('stroke-opacity', 0.65)
      .attr('stroke-width', 1.4)
      .attr('stroke-dasharray', '3 2');

    nodeSelection
      .append('circle')
      .attr('class', 'node-circle')
      .attr('r', (d) => radiusScale(d.totalDegree))
      .attr('fill', (d) => getCategoryColor(d.category))
      .attr('stroke', defaultNodeStroke)
      .attr('stroke-width', 1.8);

    const maxLabelLen = scope === 'essential' ? 26 : 21;
    nodeSelection
      .append('text')
      .attr('class', 'node-label')
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => radiusScale(d.totalDegree) + 14)
      .attr('font-size', scope === 'essential' ? '12px' : '10.5px')
      .attr('font-weight', (d) => (d.essential ? '600' : '500'))
      .attr('fill', defaultLabelColor)
      .style('stroke', defaultHaloColor)
      .style('paint-order', 'stroke')
      .style('stroke-width', '3.5px')
      .style('stroke-linejoin', 'round')
      .style('pointer-events', 'none')
      .text((d) => {
        const clean = d.shortTitle.replace(/\s*\(Start Here\)$/i, '');
        return clean.length > maxLabelLen ? `${clean.slice(0, maxLabelLen - 1)}…` : clean;
      });

    const updatePositions = () => {
      linkSelection
        .attr('x1', (d) => (typeof d.source === 'string' ? 0 : d.source.x))
        .attr('y1', (d) => (typeof d.source === 'string' ? 0 : d.source.y))
        .attr('x2', (d) => (typeof d.target === 'string' ? 0 : d.target.x))
        .attr('y2', (d) => (typeof d.target === 'string' ? 0 : d.target.y));

      nodeSelection.attr('transform', (d) => `translate(${d.x},${d.y})`);
    };

    updatePositions();

    const dragBehavior = d3
      .drag<SVGGElement, SimNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.22).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeSelection.call(dragBehavior);

    nodeSelection
      .on('click', (event, d) => {
        event.stopPropagation();
        setSelectedDocId(d.id);
      })
      .on('mouseenter', (_event, d) => {
        setHoveredDocId(d.id);
      })
      .on('mouseleave', () => {
        setHoveredDocId(null);
      });

    simulation.on('tick', updatePositions);

    // Fit graph neatly inside viewport bounds
    const xs = simNodes.map((n) => n.x);
    const ys = simNodes.map((n) => n.y);
    const minX = (d3.min(xs) ?? 0) - 95;
    const maxX = (d3.max(xs) ?? width) + 95;
    const minY = (d3.min(ys) ?? 0) - 55;
    const maxY = (d3.max(ys) ?? height) + 65;
    const boxW = Math.max(1, maxX - minX);
    const boxH = Math.max(1, maxY - minY);
    const fitScale = Math.min(1.08, Math.min(width / boxW, height / boxH) * 0.94);
    const tx = width / 2 - ((minX + maxX) / 2) * fitScale;
    const ty = height / 2 - ((minY + maxY) / 2) * fitScale;
    const fittedTransform = d3.zoomIdentity.translate(tx, ty).scale(fitScale);
    initialTransformRef.current = fittedTransform;
    svg.call(zoom.transform, fittedTransform);

    return () => {
      simulation.stop();
    };
  }, [graph, canvasSize, layoutMode, scope]);

  // Lightweight visual styling pass on selection, hover, theme filter, resize, or darkMode change
  useEffect(() => {
    if (layoutMode !== 'network') return;
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    const focusId = hoveredDocId ?? effectiveSelectedId;
    const neighborIds = new Set<string>();
    if (focusId) {
      neighborIds.add(focusId);
      for (const link of graph.links) {
        if (link.source === focusId) neighborIds.add(link.target);
        else if (link.target === focusId) neighborIds.add(link.source);
      }
    }

    const themeColor = activeThemeId ? THEME_BY_ID.get(activeThemeId)?.color ?? '#2563EB' : null;
    const haloFill = darkMode ? '#0f1520' : '#ffffff';
    const labelColor = darkMode ? '#e5e7eb' : '#1f2937';
    const mutedEdge = darkMode ? '#475569' : '#cbd5e1';
    const strongEdge = darkMode ? '#60a5fa' : '#2563eb';
    const nodeStroke = darkMode ? '#0f1520' : '#ffffff';

    svg
      .selectAll<SVGLineElement, SimLink>('.insights-links line')
      .attr('stroke', (d) => {
        const sId = typeof d.source === 'string' ? d.source : d.source.id;
        const tId = typeof d.target === 'string' ? d.target : d.target.id;
        if (themeColor && d.sharedThemes.includes(activeThemeId!)) {
          return themeColor;
        }
        if (focusId && (sId === focusId || tId === focusId)) {
          return d.type === 'theme' ? (darkMode ? '#94a3b8' : '#64748b') : strongEdge;
        }
        return mutedEdge;
      })
      .attr('stroke-opacity', (d) => {
        const sId = typeof d.source === 'string' ? d.source : d.source.id;
        const tId = typeof d.target === 'string' ? d.target : d.target.id;
        if (themeColor && d.sharedThemes.includes(activeThemeId!)) {
          return focusId && sId !== focusId && tId !== focusId ? 0.45 : 0.85;
        }
        if (focusId) {
          return sId === focusId || tId === focusId ? 0.9 : 0.2;
        }
        return d.type === 'theme' ? 0.48 : 0.7;
      });

    const nodeSel = svg.selectAll<SVGGElement, SimNode>('.insights-nodes g.insights-node');

    nodeSel.attr('opacity', (d) => {
      if (activeThemeId && !(d.themeHits[activeThemeId] > 0)) {
        return 0.14;
      }
      if (focusId && !neighborIds.has(d.id)) {
        return 0.28;
      }
      return 1;
    });

    nodeSel
      .select<SVGCircleElement>('.node-circle')
      .attr('fill', (d) => {
        if (themeColor && d.themeHits[activeThemeId!] > 0) {
          return themeColor;
        }
        return getCategoryColor(d.category);
      })
      .attr('stroke', (d) =>
        d.id === effectiveSelectedId ? (darkMode ? '#ffffff' : '#0f172a') : nodeStroke,
      )
      .attr('stroke-width', (d) => (d.id === effectiveSelectedId ? 2.8 : 1.6));

    nodeSel
      .select<SVGCircleElement>('.node-essential-ring')
      .attr('stroke', (d) =>
        themeColor && d.themeHits[activeThemeId!] > 0 ? themeColor : getCategoryColor(d.category),
      )
      .attr('stroke-opacity', 0.7);

    nodeSel
      .select<SVGTextElement>('.node-label')
      .attr('fill', labelColor)
      .style('stroke', haloFill)
      .attr('opacity', (d) => {
        if (scope === 'essential') return 1;
        if (d.id === focusId || neighborIds.has(d.id)) return 1;
        if (activeThemeId && d.themeHits[activeThemeId] > 0) return 1;
        return d.essential || d.totalDegree >= 5 ? 0.92 : 0.65;
      });
  }, [graph, canvasSize, effectiveSelectedId, hoveredDocId, activeThemeId, darkMode, layoutMode, scope]);

  const handleZoomBy = (factor: number) => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;
    d3.select(svgEl).transition().duration(180).call(zoom.scaleBy, factor);
  };

  const handleResetZoom = () => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;
    d3.select(svgEl).transition().duration(220).call(zoom.transform, initialTransformRef.current);
  };

  // Concept matrix rows sorted by theme breadth & essential priority
  const matrixRows = useMemo(() => {
    const sorted = [...graph.nodes].sort((a, b) => {
      if (activeThemeId) {
        const diff = (b.themeHits[activeThemeId] ?? 0) - (a.themeHits[activeThemeId] ?? 0);
        if (diff !== 0) return diff;
      }
      if (a.essential !== b.essential) return a.essential ? -1 : 1;
      return b.totalThemeMentions - a.totalThemeMentions;
    });
    return sorted;
  }, [graph.nodes, activeThemeId]);

  const maxThemeMentionsInCell = useMemo(() => {
    let maxVal = 1;
    for (const node of graph.nodes) {
      for (const count of Object.values(node.themeHits)) {
        if (count > maxVal) maxVal = count;
      }
    }
    return maxVal;
  }, [graph.nodes]);

  const maxThemeDocCount = useMemo(
    () => Math.max(1, ...graph.themes.map((t) => t.docCount)),
    [graph.themes],
  );

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header + Single-Row Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950 dark:text-white">
            Research Insights
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            Cross-references and recurring design concepts across your library.
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          {/* Scope toggle */}
          <div
            role="group"
            aria-label="Graph document scope"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
          >
            <button
              type="button"
              onClick={() => setScope('essential')}
              aria-pressed={scope === 'essential'}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                scope === 'essential'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              Essential ({essentialCount})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              aria-pressed={scope === 'all'}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                scope === 'all'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              Full Archive ({docs.length})
            </button>
          </div>

          {/* Connection type filter */}
          <div
            role="group"
            aria-label="Connection filter"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
          >
            {(
              [
                { id: 'all', label: 'All Links' },
                { id: 'citations', label: 'Citations' },
                { id: 'themes', label: 'Shared Themes' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEdgeMode(opt.id)}
                aria-pressed={edgeMode === opt.id}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  edgeMode === opt.id
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Layout view switch */}
          <div
            role="group"
            aria-label="Visualization mode"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
          >
            <button
              type="button"
              onClick={() => setLayoutMode('network')}
              aria-pressed={layoutMode === 'network'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layoutMode === 'network'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Network className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Force Graph</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('matrix')}
              aria-pressed={layoutMode === 'matrix'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layoutMode === 'matrix'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Concept Matrix</span>
            </button>
          </div>

          {/* Plant Density & Distribution Map Overlay Toggle */}
          <button
            type="button"
            onClick={() => setShowPlantOverlay((prev) => !prev)}
            aria-pressed={showPlantOverlay}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showPlantOverlay
                ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            <Trees className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Plant Map Overlay</span>
          </button>
        </div>
      </div>

      {/* Active Theme Filter Notice */}
      {activeTheme && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] text-sm">
          <div className="flex flex-wrap items-center gap-2 text-neutral-700 dark:text-neutral-200">
            <span className="font-semibold text-neutral-950 dark:text-white">
              Theme Highlight: {activeTheme.label}
            </span>
            <span aria-hidden="true" className="text-neutral-400">·</span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
              {activeTheme.docCount} documents · {activeTheme.totalMentions} concept mentions
            </span>
            <span aria-hidden="true" className="text-neutral-400 hidden sm:inline">·</span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 hidden sm:inline">
              {activeTheme.description}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveThemeId(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear Theme</span>
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace (with optional Plant Map Overlay layered cleanly on top) */}
      <div className="mt-5 relative">
        {showPlantOverlay && (
          <PlantDistributionOverlay
            darkMode={darkMode}
            onClose={() => setShowPlantOverlay(false)}
          />
        )}

        <div
          aria-hidden={showPlantOverlay}
          className={`grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-6 items-start transition-opacity ${
            showPlantOverlay
              ? 'opacity-15 pointer-events-none select-none absolute inset-0 overflow-hidden'
              : ''
          }`}
        >
        {/* Left Focal Visualization Canvas */}
        <section
          aria-label={layoutMode === 'network' ? 'Document connection force graph' : 'Recurring concept matrix'}
          className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden"
        >
          {docs.length === 0 ? (
            <div className="h-[580px] flex items-center justify-center p-8 text-sm text-neutral-500 dark:text-neutral-400">
              Loading research documents to map connections...
            </div>
          ) : layoutMode === 'network' ? (
            <div className="relative">
              {/* Quiet top-right zoom controls */}
              <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-white/90 dark:bg-[#0f1520]/90 backdrop-blur-xs border border-neutral-200 dark:border-neutral-800 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => handleZoomBy(1.25)}
                  aria-label="Zoom in"
                  className="p-1.5 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomBy(0.8)}
                  aria-label="Zoom out"
                  className="p-1.5 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleResetZoom}
                  aria-label="Reset graph zoom"
                  className="p-1.5 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div ref={canvasWrapRef} className="w-full h-[640px]">
                <svg
                  ref={svgRef}
                  width={canvasSize.width}
                  height={canvasSize.height}
                  role="img"
                  aria-label={`D3 force-directed graph showing ${graph.stats.nodeCount} research documents and ${graph.stats.edgeCount} connections`}
                  className="w-full h-full block select-none"
                />
              </div>

              {/* Clean bottom legend strip */}
              <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  {Object.entries(CATEGORY_COLORS).map(([cat, color]) => (
                    <span key={cat} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      <span>{cat}</span>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-4 tabular-nums whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-0.5 bg-blue-600 dark:bg-blue-400 inline-block" aria-hidden="true" />
                    <span>Direct citation</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t border-dashed border-neutral-400 inline-block" aria-hidden="true" />
                    <span>Shared themes</span>
                  </span>
                  <span className="hidden sm:inline text-neutral-400">Drag nodes · Scroll to zoom</span>
                </div>
              </div>
            </div>
          ) : (
            /* Concept Heatmap Matrix View */
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70">
                    <th className="sticky left-0 z-10 bg-neutral-50 dark:bg-neutral-900 px-3.5 py-2.5 font-semibold text-neutral-700 dark:text-neutral-200 min-w-[210px]">
                      Document
                    </th>
                    {graph.themes.map((theme) => {
                      const isSelected = activeThemeId === theme.id;
                      return (
                        <th key={theme.id} className="px-2 py-2.5 text-center font-semibold min-w-[78px]">
                          <button
                            type="button"
                            onClick={() => setActiveThemeId(isSelected ? null : theme.id)}
                            className={`text-[11px] leading-tight transition-colors ${
                              isSelected
                                ? 'text-blue-700 dark:text-blue-400 underline underline-offset-2'
                                : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white'
                            }`}
                          >
                            {theme.shortLabel}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800/70">
                  {matrixRows.map((node) => {
                    const isRowSelected = node.id === effectiveSelectedId;
                    return (
                      <tr
                        key={node.id}
                        className={
                          isRowSelected
                            ? 'bg-blue-50/60 dark:bg-blue-500/10'
                            : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                        }
                      >
                        <td className="sticky left-0 z-10 bg-inherit px-3.5 py-2 font-medium text-neutral-800 dark:text-neutral-200">
                          <button
                            type="button"
                            onClick={() => setSelectedDocId(node.id)}
                            className="text-left hover:text-blue-700 dark:hover:text-blue-400 transition-colors truncate max-w-[210px] block"
                          >
                            {node.shortTitle}
                          </button>
                        </td>
                        {graph.themes.map((theme) => {
                          const count = node.themeHits[theme.id] ?? 0;
                          const intensity =
                            count > 0
                              ? Math.min(0.88, 0.16 + (Math.sqrt(count) / Math.sqrt(maxThemeMentionsInCell)) * 0.72)
                              : 0;
                          return (
                            <td key={theme.id} className="px-1.5 py-1.5 text-center tabular-nums">
                              {count > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedDocId(node.id);
                                    setActiveThemeId(theme.id);
                                  }}
                                  title={`${node.shortTitle} · ${theme.label}: ${count} mentions`}
                                  className="w-full py-1 rounded text-[11px] font-mono font-semibold transition-opacity hover:opacity-100"
                                  style={{
                                    backgroundColor: theme.color,
                                    opacity: intensity,
                                    color: '#ffffff',
                                  }}
                                >
                                  {count}
                                </button>
                              ) : (
                                <span className="text-neutral-300 dark:text-neutral-700">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Inspector & Recurring Themes Rail */}
        <aside aria-label="Document inspector and recurring themes" className="space-y-5">
          {/* Unboxed quantitative summary strip */}
          <div className="grid grid-cols-3 divide-x divide-neutral-200 dark:divide-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] py-3">
            <div className="px-3.5">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">Documents</div>
              <div className="mt-0.5 text-lg font-semibold text-neutral-950 dark:text-white tabular-nums">
                {graph.stats.nodeCount}
              </div>
            </div>
            <div className="px-3.5">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">Links</div>
              <div className="mt-0.5 text-lg font-semibold text-neutral-950 dark:text-white tabular-nums">
                {graph.stats.edgeCount}
              </div>
            </div>
            <div className="px-3.5">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">Themes</div>
              <div className="mt-0.5 text-lg font-semibold text-neutral-950 dark:text-white tabular-nums">
                {graph.stats.recurringThemeCount}
              </div>
            </div>
          </div>

          {/* Selected Document Inspector */}
          {selectedNode && (
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                    {selectedNode.category}
                    {selectedNode.essential ? ' · Essential Core' : ' · Archive'}
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-neutral-950 dark:text-white leading-snug">
                    {selectedNode.shortTitle}
                  </h2>
                  <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                    {selectedNode.lineCount.toLocaleString()} lines · {selectedConnections.length} links · {selectedNode.themeIds.length} themes
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDoc(selectedNode.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Themes inside selected document */}
              {selectedNode.themeIds.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-neutral-200/80 dark:border-neutral-800/80">
                  <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                    Concepts in This Document
                  </div>
                  <div className="space-y-1.5">
                    {selectedNode.themeIds
                      .map((id) => ({
                        id,
                        theme: THEME_BY_ID.get(id),
                        mentions: selectedNode.themeHits[id] ?? 0,
                      }))
                      .filter((item) => Boolean(item.theme))
                      .sort((a, b) => b.mentions - a.mentions)
                      .slice(0, 5)
                      .map(({ id, theme, mentions }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveThemeId(activeThemeId === id ? null : id)}
                          className="w-full flex items-center justify-between gap-2 text-left text-xs py-1 px-1.5 -mx-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800/70 transition-colors"
                        >
                          <span className="truncate text-neutral-700 dark:text-neutral-200">
                            {theme!.shortLabel}
                          </span>
                          <span className="font-mono text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                            {mentions}×
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Connected neighbor documents */}
              <div className="mt-4 pt-3.5 border-t border-neutral-200/80 dark:border-neutral-800/80">
                <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                  Strongest Connections ({selectedConnections.length})
                </div>
                {selectedConnections.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    No connections match the active filter.
                  </p>
                ) : (
                  <ul className="space-y-1 max-h-[190px] overflow-y-auto pr-1">
                    {selectedConnections.slice(0, 8).map(({ link, neighbor }) => (
                      <li key={link.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedDocId(neighbor.id)}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 -mx-2 rounded-md text-left hover:bg-neutral-100 dark:hover:bg-neutral-800/70 transition-colors"
                        >
                          <span className="text-xs text-neutral-800 dark:text-neutral-200 truncate">
                            {neighbor.shortTitle}
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap shrink-0">
                            {link.citationCount > 0 ? `${link.citationCount} cite` : ''}
                            {link.citationCount > 0 && link.sharedThemes.length > 0 ? ' · ' : ''}
                            {link.sharedThemes.length > 0 ? `${link.sharedThemes.length} shared` : ''}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Recurring Themes Across Library */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Recurring Themes Across Files
              </h2>
              {activeThemeId && (
                <button
                  type="button"
                  onClick={() => setActiveThemeId(null)}
                  className="text-xs text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {graph.themes.map((theme) => {
                const isSelected = activeThemeId === theme.id;
                const widthPct = Math.max(8, Math.round((theme.docCount / maxThemeDocCount) * 100));
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setActiveThemeId(isSelected ? null : theme.id)}
                    aria-pressed={isSelected}
                    className={`w-full text-left p-2 -mx-2 rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-500/15'
                        : 'hover:bg-neutral-100/80 dark:hover:bg-neutral-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {theme.label}
                      </span>
                      <span className="font-mono text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap shrink-0">
                        {theme.docCount} docs
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: theme.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
        </div>
      </div>
    </div>
  );
}
