import React, {
  Component,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Tldraw, toRichText, type Editor } from "tldraw";
import "tldraw/tldraw.css";
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Scan,
  BookmarkPlus,
  Printer,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";
import { cleanLatexForCanvas } from "../../utils/canvasLatex";

export interface SmartboardStepItem {
  title: string;
  formula?: string;
  detail: string;
  highlightLabel?: string;
}

export interface SmartboardDiagramSpec {
  type: string;
  title: string;
  labels: string[];
  nodes: string[];
}

export interface SmartboardPlan {
  title: string;
  whyItMatters?: string;
  diagram: SmartboardDiagramSpec;
  steps: SmartboardStepItem[];
  tip?: string;
  summary?: string;
}

export interface TldrawSmartboardHandle {
  fitScreen: () => void;
  clearBoard: () => void;
  getSvgSnapshot: () => Promise<string | null>;
}

async function purgeTldrawStorage() {
  try {
    if (typeof window !== "undefined" && window.indexedDB) {
      if (window.indexedDB.databases) {
        const dbs = await window.indexedDB.databases();
        for (const db of dbs) {
          if (db.name && db.name.toLowerCase().includes("tldraw")) {
            window.indexedDB.deleteDatabase(db.name);
          }
        }
      } else {
        window.indexedDB.deleteDatabase("TLDRAW_DOCUMENT_v2");
      }
    }
    if (typeof localStorage !== "undefined") {
      for (const k of Object.keys(localStorage)) {
        if (k.toLowerCase().includes("tldraw")) {
          localStorage.removeItem(k);
        }
      }
    }
  } catch {
    // ignore cleanup failures
  }
}

class TldrawErrorBoundary extends Component<
  { children: React.ReactNode; onFallback: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onFallback: () => void }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    purgeTldrawStorage();
    this.props.onFallback();
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function makeShapeId(tag: string): any {
  const rand = Math.random().toString(36).slice(2, 8);
  return `shape:${tag}_${Date.now().toString(36)}_${rand}`;
}

function safeCreateShape(editor: Editor, shape: any) {
  try {
    editor.createShape(shape);
  } catch {
    // skip invalid shape without crashing board
  }
}

function renderPlanToTldraw(
  editor: Editor,
  plan: SmartboardPlan,
  visibleSteps: number,
  showAll: boolean
) {
  const existing = editor.getCurrentPageShapeIds();
  if (existing.size > 0) {
    editor.deleteShapes(Array.from(existing));
  }

  const activeCount = showAll ? plan.steps.length : Math.max(1, visibleSteps);

  // ─── LEFT ZONE: Visual Diagram Board (x: 40..530) ───────────────────────────
  safeCreateShape(editor, {
    id: makeShapeId("diag_frame"),
    type: "geo",
    x: 40,
    y: 40,
    props: {
      geo: "rectangle",
      w: 500,
      h: 520,
      color: "light-blue",
      fill: "semi",
      dash: "solid",
    },
  });

  safeCreateShape(editor, {
    id: makeShapeId("diag_title"),
    type: "text",
    x: 64,
    y: 58,
    props: {
      richText: toRichText(cleanLatexForCanvas(`Diagram: ${plan.diagram.title || plan.title}`)),
      color: "blue",
      size: "m",
      w: 450,
      autoSize: false,
    },
  });

  const nodes = (plan.diagram.nodes?.length ? plan.diagram.nodes : plan.steps.map((s) => s.title)).slice(0, 6);
  const dType = plan.diagram.type || "concept_map";

  if (dType === "coulomb" || dType === "dipole") {
    // Two charges + force/field vector arrow
    safeCreateShape(editor, {
      id: makeShapeId("q1"),
      type: "geo",
      x: 110,
      y: 230,
      props: {
        geo: "ellipse",
        w: 72,
        h: 72,
        color: "red",
        fill: "solid",
        richText: toRichText("+q₁"),
      },
    });
    safeCreateShape(editor, {
      id: makeShapeId("q2"),
      type: "geo",
      x: 380,
      y: 230,
      props: {
        geo: "ellipse",
        w: 72,
        h: 72,
        color: dType === "dipole" ? "blue" : "red",
        fill: "solid",
        richText: toRichText(dType === "dipole" ? "-q₂" : "+q₂"),
      },
    });
    safeCreateShape(editor, {
      id: makeShapeId("vec_r"),
      type: "arrow",
      x: 190,
      y: 266,
      props: {
        start: { x: 0, y: 0 },
        end: { x: 180, y: 0 },
        color: "blue",
        richText: toRichText("r / F⃗₁₂"),
      },
    });
  } else if (dType === "capacitor") {
    // Parallel plates + E-field arrows
    safeCreateShape(editor, {
      id: makeShapeId("plate_l"),
      type: "geo",
      x: 150,
      y: 160,
      props: { geo: "rectangle", w: 22, h: 240, color: "red", fill: "solid" },
    });
    safeCreateShape(editor, {
      id: makeShapeId("plate_r"),
      type: "geo",
      x: 400,
      y: 160,
      props: { geo: "rectangle", w: 22, h: 240, color: "blue", fill: "solid" },
    });
    [200, 270, 340].forEach((ay, i) => {
      safeCreateShape(editor, {
        id: makeShapeId(`efield_${i}`),
        type: "arrow",
        x: 185,
        y: ay,
        props: {
          start: { x: 0, y: 0 },
          end: { x: 205, y: 0 },
          color: "violet",
          richText: toRichText(i === 1 ? "E⃗ = σ/ε₀" : ""),
        },
      });
    });
  } else if (dType === "rlc") {
    // R - L - C series loop
    const labels = ["R (Resistor)", "L (Inductor)", "C (Capacitor)"];
    labels.forEach((lbl, i) => {
      safeCreateShape(editor, {
        id: makeShapeId(`rlc_${i}`),
        type: "geo",
        x: 75 + i * 150,
        y: 210,
        props: {
          geo: "rectangle",
          w: 120,
          h: 64,
          color: i < activeCount ? "blue" : "grey",
          fill: "semi",
          richText: toRichText(lbl),
        },
      });
    });
    safeCreateShape(editor, {
      id: makeShapeId("rlc_ac"),
      type: "geo",
      x: 220,
      y: 360,
      props: {
        geo: "ellipse",
        w: 130,
        h: 70,
        color: "violet",
        fill: "semi",
        richText: toRichText("V = V₀ sin(ωt)"),
      },
    });
  } else {
    // Domain-structured Concept / Process Flow (progressively highlighted)
    nodes.forEach((nodeLabel, idx) => {
      const isHighlighted = idx < activeCount;
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const nx = 70 + col * 230;
      const ny = 125 + row * 130;

      safeCreateShape(editor, {
        id: makeShapeId(`node_${idx}`),
        type: "geo",
        x: nx,
        y: ny,
        props: {
          geo: "rectangle",
          w: 205,
          h: 82,
          color: isHighlighted ? "blue" : "grey",
          fill: isHighlighted ? "semi" : "none",
          richText: toRichText(cleanLatexForCanvas(nodeLabel)),
        },
      });

      if (idx > 0) {
        const prevCol = (idx - 1) % 2;
        const prevRow = Math.floor((idx - 1) / 2);
        const px = 70 + prevCol * 230 + 102;
        const py = 125 + prevRow * 130 + 41;
        safeCreateShape(editor, {
          id: makeShapeId(`edge_${idx}`),
          type: "arrow",
          x: px,
          y: py,
          props: {
            start: { x: 0, y: 0 },
            end: { x: nx + 102 - px, y: ny + 41 - py },
            color: isHighlighted ? "blue" : "grey",
          },
        });
      }
    });
  }

  // ─── RIGHT ZONE: Step-by-Step Pedagogical Cards (x: 580..1160) ─────────────
  let curY = 40;

  // Header Card
  safeCreateShape(editor, {
    id: makeShapeId("hdr_box"),
    type: "geo",
    x: 580,
    y: curY,
    props: {
      geo: "rectangle",
      w: 580,
      h: 108,
      color: "blue",
      fill: "semi",
    },
  });
  safeCreateShape(editor, {
    id: makeShapeId("hdr_txt"),
    type: "text",
    x: 600,
    y: curY + 14,
    props: {
      richText: toRichText(
        cleanLatexForCanvas(
          `${plan.title}\n${plan.whyItMatters || plan.summary || ""}`
        )
      ),
      color: "black",
      size: "s",
      w: 540,
      autoSize: false,
    },
  });
  curY += 128;

  // Progressive Step Cards
  let activeShapeId: any = null;
  for (let i = 0; i < Math.min(activeCount, plan.steps.length); i++) {
    const st = plan.steps[i];
    const isCurrent = i === activeCount - 1 && !showAll;
    const body = [
      st.title,
      st.formula ? `Formula: ${st.formula}` : "",
      st.detail,
    ]
      .filter(Boolean)
      .join("\n");

    const boxId = makeShapeId(`step_box_${i}`);
    if (isCurrent) activeShapeId = boxId;

    safeCreateShape(editor, {
      id: boxId,
      type: "geo",
      x: 580,
      y: curY,
      props: {
        geo: "rectangle",
        w: 580,
        h: 136,
        color: isCurrent ? "blue" : "grey",
        fill: isCurrent ? "semi" : "none",
      },
    });
    safeCreateShape(editor, {
      id: makeShapeId(`step_txt_${i}`),
      type: "text",
      x: 600,
      y: curY + 14,
      props: {
        richText: toRichText(cleanLatexForCanvas(body)),
        color: "black",
        size: "s",
        w: 540,
        autoSize: false,
      },
    });
    curY += 154;
  }

  // Pro Tip / Common Mistake Callout when all steps are revealed
  if ((activeCount >= plan.steps.length || showAll) && plan.tip) {
    safeCreateShape(editor, {
      id: makeShapeId("tip_box"),
      type: "geo",
      x: 580,
      y: curY,
      props: {
        geo: "rectangle",
        w: 580,
        h: 92,
        color: "yellow",
        fill: "semi",
      },
    });
    safeCreateShape(editor, {
      id: makeShapeId("tip_txt"),
      type: "text",
      x: 600,
      y: curY + 14,
      props: {
        richText: toRichText(cleanLatexForCanvas(`Pro Tip / Watch Out: ${plan.tip}`)),
        color: "black",
        size: "s",
        w: 540,
        autoSize: false,
      },
    });
  }

  // Guarded zoomToFit
  requestAnimationFrame(() => {
    try {
      const ids = editor.getCurrentPageShapeIds();
      if (ids.size > 0) {
        editor.zoomToFit({ animation: { duration: 250 } });
        const cam = editor.getCamera();
        if (cam.z < 0.35) {
          editor.setCamera({ x: cam.x, y: cam.y, z: 0.5 });
        }
      }
      if (activeShapeId) {
        editor.select(activeShapeId);
      }
    } catch {
      // ignore camera error
    }
  });
}

const Html5FallbackCanvas: React.FC<{
  plan: SmartboardPlan;
  visibleSteps: number;
  showAll: boolean;
}> = ({ plan, visibleSteps, showAll }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);

    // Subtle classroom grid
    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth = 1;
    for (let y = 32; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Left diagram box
    ctx.strokeStyle = "#cbd5e1";
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(24, 24, 420, h - 48);
    ctx.strokeRect(24, 24, 420, h - 48);
    ctx.fillStyle = "#2563eb";
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillText(cleanLatexForCanvas(`Diagram: ${plan.diagram.title}`), 40, 52);

    const nodes = plan.diagram.nodes || [];
    const activeCount = showAll ? plan.steps.length : Math.max(1, visibleSteps);
    nodes.slice(0, 5).forEach((n, idx) => {
      const ny = 82 + idx * 78;
      ctx.fillStyle = idx < activeCount ? "#eff6ff" : "#ffffff";
      ctx.strokeStyle = idx < activeCount ? "#2563eb" : "#cbd5e1";
      ctx.fillRect(48, ny, 370, 54);
      ctx.strokeRect(48, ny, 370, 54);
      ctx.fillStyle = "#0f172a";
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.fillText(cleanLatexForCanvas(n).slice(0, 48), 64, ny + 32);
    });

    // Right steps
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(cleanLatexForCanvas(plan.title).slice(0, 55), 475, 48);

    for (let i = 0; i < Math.min(activeCount, plan.steps.length); i++) {
      const sy = 74 + i * 112;
      const isCur = i === activeCount - 1 && !showAll;
      ctx.fillStyle = isCur ? "#eff6ff" : "#ffffff";
      ctx.strokeStyle = isCur ? "#2563eb" : "#cbd5e1";
      ctx.fillRect(475, sy, w - 500, 96);
      ctx.strokeRect(475, sy, w - 500, 96);
      ctx.fillStyle = "#1d4ed8";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText(cleanLatexForCanvas(plan.steps[i].title).slice(0, 62), 490, sy + 24);
      ctx.fillStyle = "#334155";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText(cleanLatexForCanvas(plan.steps[i].detail).slice(0, 74), 490, sy + 48);
      if (plan.steps[i].formula) {
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 12px monospace";
        ctx.fillText(cleanLatexForCanvas(plan.steps[i].formula).slice(0, 65), 490, sy + 72);
      }
    }
  }, [plan, visibleSteps, showAll]);

  return (
    <canvas
      ref={canvasRef}
      width={1140}
      height={580}
      className="w-full h-full object-contain bg-white rounded-2xl"
    />
  );
};

export const TldrawSmartboardCanvas = forwardRef<
  TldrawSmartboardHandle,
  {
    plan: SmartboardPlan;
    onSaveNotes?: () => void;
    onPrintNotes?: () => void;
    isFullscreen?: boolean;
    onToggleFullscreen?: () => void;
  }
>(({ plan, onSaveNotes, onPrintNotes, isFullscreen, onToggleFullscreen }, ref) => {
  const editorRef = useRef<Editor | null>(null);
  const [visibleSteps, setVisibleSteps] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  const totalSteps = Math.max(1, plan.steps.length);

  useEffect(() => {
    setVisibleSteps(1);
    setShowAll(false);
  }, [plan]);

  useEffect(() => {
    if (editorRef.current && !useFallback) {
      renderPlanToTldraw(editorRef.current, plan, visibleSteps, showAll);
    }
  }, [plan, visibleSteps, showAll, useFallback]);

  const handleNext = useCallback(() => {
    setShowAll(false);
    setVisibleSteps((s) => Math.min(totalSteps, s + 1));
  }, [totalSteps]);

  const handlePrev = useCallback(() => {
    setShowAll(false);
    setVisibleSteps((s) => Math.max(1, s - 1));
  }, []);

  const handleShowAll = useCallback(() => {
    setShowAll(true);
    setVisibleSteps(totalSteps);
  }, [totalSteps]);

  const handleFitScreen = useCallback(() => {
    try {
      const ed = editorRef.current;
      if (ed && ed.getCurrentPageShapeIds().size > 0) {
        ed.zoomToFit({ animation: { duration: 250 } });
      }
    } catch {
      // ignore
    }
  }, []);

  const handleClear = useCallback(() => {
    setShowAll(false);
    setVisibleSteps(1);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      fitScreen: handleFitScreen,
      clearBoard: handleClear,
      getSvgSnapshot: async () => {
        try {
          const ed = editorRef.current;
          if (!ed) return null;
          const ids = Array.from(ed.getCurrentPageShapeIds());
          if (ids.length === 0) return null;
          const svg = await ed.getSvgString(ids);
          return svg?.svg || null;
        } catch {
          return null;
        }
      },
    }),
    [handleFitScreen, handleClear]
  );

  // Keyboard classroom controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "Escape" && isFullscreen && onToggleFullscreen) {
        onToggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNext, handlePrev, isFullscreen, onToggleFullscreen]);

  const wrapperCls = isFullscreen
    ? "fixed inset-0 z-50 bg-white flex flex-col"
    : "relative w-full h-[640px] bg-white rounded-2xl border border-[#cbd5e1] shadow-sm overflow-hidden";

  return (
    <div className={wrapperCls}>
      {/* Floating Top-Left Control Pill */}
      <div
        id="whiteboard-overlay-badge"
        className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 px-3.5 py-2 border border-[#cbd5e1] shadow-md"
        style={{
          background: "rgba(255, 255, 255, 0.96)",
          backdropFilter: "blur(10px)",
          borderRadius: "20px",
        }}
      >
        <span
          className="w-2.5 h-2.5 rounded-full bg-[#16a34a] animate-pulse shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs font-bold text-[#0f172a] max-w-[200px] truncate">
          {plan.title}
        </span>
        <span className="text-[11px] font-mono font-semibold text-slate-500 px-1.5 py-0.5 rounded-md bg-slate-100">
          Step {showAll ? totalSteps : visibleSteps} / {totalSteps}
        </span>
        <button
          type="button"
          onClick={handlePrev}
          disabled={!showAll && visibleSteps <= 1}
          className="wb-pacing-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-[#cbd5e1] text-[#0f172a] bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={!showAll && visibleSteps >= totalSteps}
          className="wb-pacing-btn inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#2563eb] hover:bg-blue-700 text-white disabled:opacity-40 cursor-pointer"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleShowAll}
          className="wb-pacing-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-[#cbd5e1] text-[#0f172a] bg-white hover:bg-slate-50 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          Show All
        </button>
      </div>

      {/* Floating Top-Right Action Bar */}
      <div
        className="absolute top-3 right-3 z-20 flex flex-wrap items-center gap-1.5 px-3 py-1.5 border border-[#cbd5e1] shadow-md"
        style={{
          background: "rgba(255, 255, 255, 0.96)",
          backdropFilter: "blur(10px)",
          borderRadius: "20px",
        }}
      >
        <button
          type="button"
          onClick={handleFitScreen}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-[#0f172a] hover:bg-slate-100 cursor-pointer"
          title="Fit Screen"
        >
          <Scan className="w-3.5 h-3.5 text-[#2563eb]" />
          <span className="hidden sm:inline">Fit</span>
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-[#0f172a] hover:bg-slate-100 cursor-pointer"
          title="Reset to Step 1"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
          <span className="hidden sm:inline">Reset</span>
        </button>
        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-[#0f172a] hover:bg-slate-100 cursor-pointer"
            title="Present (Fullscreen)"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#2563eb]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-[#2563eb]" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? "Exit" : "Present"}</span>
          </button>
        )}
        {onSaveNotes && (
          <button
            type="button"
            onClick={onSaveNotes}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#2563eb] text-white hover:bg-blue-700 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            Save Notes
          </button>
        )}
        {onPrintNotes && (
          <button
            type="button"
            onClick={onPrintNotes}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-[#cbd5e1] text-[#0f172a] hover:bg-slate-50 cursor-pointer"
            title="Print / Save as PDF"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Loading Overlay */}
      {!mounted && !useFallback && (
        <div
          id="whiteboard-loading"
          className="absolute inset-0 z-10 bg-white flex flex-col items-center justify-center gap-2 transition-opacity duration-200"
        >
          <div
            className="w-8 h-8 rounded-full animate-spin"
            style={{
              border: "3px solid rgba(37, 99, 235, 0.18)",
              borderTopColor: "#2563eb",
            }}
          />
          <span className="text-xs font-semibold text-slate-500">
            Preparing Smartboard canvas...
          </span>
        </div>
      )}

      {/* Primary tldraw v5 Engine with ErrorBoundary + HTML5 Canvas Fallback */}
      {useFallback ? (
        <div className="w-full h-full pt-14 p-3">
          <Html5FallbackCanvas plan={plan} visibleSteps={visibleSteps} showAll={showAll} />
        </div>
      ) : (
        <TldrawErrorBoundary onFallback={() => setUseFallback(true)}>
          <div className="w-full h-full tldraw__editor">
            <Tldraw
              hideUi
              onMount={(editor) => {
                editorRef.current = editor;
                setMounted(true);
                renderPlanToTldraw(editor, plan, visibleSteps, showAll);
              }}
            />
          </div>
        </TldrawErrorBoundary>
      )}
    </div>
  );
});

TldrawSmartboardCanvas.displayName = "TldrawSmartboardCanvas";
