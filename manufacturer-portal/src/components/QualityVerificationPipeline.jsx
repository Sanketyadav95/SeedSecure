import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import {
  Upload, Scan, Sparkles, CheckCircle, XCircle, ArrowRight,
  ShieldCheck, Loader2, AlertTriangle, Layers, X,
} from 'lucide-react';

/* ── Scoped keyframes + responsive layout classes (no Tailwind dependency) ─ */
export const QVP_STYLES = `
@keyframes qvp-scanline { 0% { transform: translateY(-130%); } 100% { transform: translateY(130%); } }
@keyframes qvp-shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
@keyframes qvp-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
@keyframes qvp-fadein { from { opacity: 0; } to { opacity: 1; } }
@keyframes qvp-ring { 0% { box-shadow: 0 0 0 0 rgba(34,211,238,0.45); } 70% { box-shadow: 0 0 0 12px rgba(34,211,238,0); } 100% { box-shadow: 0 0 0 0 rgba(34,211,238,0); } }
@keyframes qvp-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes qvp-pop { from { opacity: 0; transform: translateY(20px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes qvp-beam { 0% { transform: translateY(-130%); } 100% { transform: translateY(430%); } }
@keyframes qvp-sweepx { 0% { transform: translateX(-130%); } 100% { transform: translateX(430%); } }
@keyframes qvp-grid { from { background-position: 0 0; } to { background-position: 0 26px; } }
@keyframes qvp-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
@keyframes qvp-pulse { 0%,100% { opacity: 0.35; } 50% { opacity: 1; } }
@keyframes qvp-blink { 0%,100% { opacity: 1; } 50% { opacity: 0.2; } }
@keyframes qvp-countdown { from { width: 100%; } to { width: 0%; } }
@keyframes qvp-glow { 0%,100% { opacity: .5; } 50% { opacity: 1; } }

/* Panel (on-page pipeline) — compact height */
.qvp-panel { padding: 16px; animation: qvp-rise 0.45s ease both; }
.qvp-head { display: flex; align-items: center; gap: 7px; margin-bottom: 12px; flex-wrap: wrap; }

/* Stepper — flexes to fit (no horizontal scroll / overflow) */
.qvp-steps { display: flex; align-items: flex-start; gap: 4px; padding-bottom: 2px; }
.qvp-step { display: flex; flex-direction: column; align-items: center; flex: 1 1 0; min-width: 72px; text-align: center; }
.qvp-step-label { margin-top: 6px; font-size: 10px; font-weight: 700; line-height: 1.3; }
.qvp-connector { flex: 0 0 14px; height: 2px; margin-top: 17px; border-radius: 2px; }

/* Cards */
.qvp-tier-card { position: relative; padding: 14px; border-radius: 14px; overflow: hidden; background: linear-gradient(180deg, rgba(30,32,44,0.55), rgba(18,20,28,0.55)); box-shadow: inset 0 1px 0 rgba(255,255,255,0.04); transition: transform .32s cubic-bezier(0.16,1,0.3,1), box-shadow .32s ease, border-color .32s ease; animation: qvp-fadein .35s ease both; }
.qvp-gate-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.qvp-gate-card { position: relative; min-width: 0; padding: 11px 13px; border-radius: 10px; transition: transform .3s cubic-bezier(0.16,1,0.3,1), box-shadow .3s ease, border-color .3s ease, background .3s ease; }

/* Modal */
.qvp-modal-overlay { position: fixed; inset: 0; z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(3,4,10,0.8); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); animation: qvp-fade .25s ease both; }
.qvp-modal { width: 100%; max-width: 42rem; max-height: 92vh; overflow-y: auto; overflow-x: hidden; border-radius: 22px; animation: qvp-pop .34s cubic-bezier(0.16,1,0.3,1) both; }
.qvp-modal-head { position: sticky; top: 0; z-index: 2; padding: 18px 20px 14px; display: flex; flex-direction: column; gap: 12px; border-bottom: 1px solid var(--neon-glass-border); background: rgba(14,16,26,0.94); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
.qvp-modal-body { padding: 18px 20px; }
.qvp-modal-foot { position: sticky; bottom: 0; padding: 14px 20px; border-top: 1px solid var(--neon-glass-border); background: rgba(14,16,26,0.94); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }

/* Hero visual */
.qvp-hero { position: relative; height: 220px; border-radius: 18px; overflow: hidden; border: 1px solid var(--neon-glass-border); background: radial-gradient(120% 120% at 30% 20%, #10162a, #05070d); }

/* 3-node track */
.qvp-track { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.qvp-node { display: flex; align-items: center; gap: 9px; padding: 8px 12px; border-radius: 12px; min-width: 0; transition: all .35s ease; }

@media (max-width: 900px) {
  .qvp-panel { padding: 14px; }
}
@media (max-width: 640px) {
  .qvp-panel { padding: 12px; }
  .qvp-steps { flex-direction: column; align-items: stretch; gap: 8px; }
  .qvp-step { flex-direction: row; align-items: center; gap: 10px; min-width: 0; text-align: left; }
  .qvp-step-label { margin-top: 0; font-size: 11px; }
  .qvp-connector { flex: 0 0 2px; width: 2px; height: 12px; margin: 0 0 0 16px; }
  .qvp-gate-grid { grid-template-columns: 1fr; }
  .qvp-modal-overlay { padding: 10px; align-items: flex-start; }
  .qvp-modal { max-height: 94vh; border-radius: 16px; }
  .qvp-modal-head { padding: 14px 14px 12px; }
  .qvp-modal-body { padding: 14px; }
  .qvp-modal-foot { padding: 12px 14px; }
  .qvp-hero { height: 168px; }
  .qvp-node { padding: 7px 10px; }
}
`;

/* ── On-page pipeline definition (unchanged behaviour) ─────────────────── */
const STEPS = [
  { key: 'precheck', short: 'Image Input & Pre-Check', icon: Upload },
  { key: 'tier1', short: 'Tier 1 · OpenCV + YOLO', icon: Scan },
  { key: 'routing', short: 'Threshold Routing Gate', icon: ArrowRight },
  { key: 'tier2', short: 'Tier 2 · Gemini Vision', icon: Sparkles },
  { key: 'verdict', short: 'Final Verdict', icon: ShieldCheck },
];
const STEP_INDEX = { precheck: 0, tier1: 1, routing: 2, tier2: 3, verdict: 4 };

const ROUTING_META = {
  'approved-tier1': { label: 'Approved at Tier 1 (Fast-Track)', color: '#10b981' },
  'rejected-tier1': { label: 'Rejected at Tier 1', color: '#ef4444' },
  escalated: { label: 'Escalated to Tier 2', color: '#f59e0b' },
};

const TIER1_BRANDS = [
  { label: 'OpenCV', color: '#22d3ee' },
  { label: 'YOLO', color: '#f59e0b' },
];
const TIER2_BRANDS = [{ label: 'Gemini Vision', color: '#a78bfa' }];

/* Seed-adjusted cut-off helpers — fall back to the base 90 / 96 / 93 rules. */
const cutReject = (th) => (th && Number.isFinite(th.reject) ? th.reject : 90);
const cutApprove = (th) => (th && Number.isFinite(th.approve) ? th.approve : 96);
const cutTier2 = (th) => (th && Number.isFinite(th.tier2Pass) ? th.tier2Pass : 93);

const buildTier1Thresholds = (th) => [
  { t: `< ${cutReject(th)}%`, s: 'Reject', c: '#ef4444' },
  { t: `${cutReject(th)}–${cutApprove(th)}%`, s: 'Escalate', c: '#f59e0b' },
  { t: `> ${cutApprove(th)}%`, s: 'Approve', c: '#10b981' },
];
const buildTier2Thresholds = (th) => [
  { t: `> ${cutTier2(th)}%`, s: 'Approve', c: '#10b981' },
  { t: `≤ ${cutTier2(th)}%`, s: 'Reject', c: '#ef4444' },
];

/* Compact "seed-adjusted" note shown when a slight leniency offset is applied. */
function SeedAdjustNote({ seedType, thresholds }) {
  if (!thresholds || !thresholds.isAdjusted) return null;
  return (
    <span
      title="Slight leniency offset applied for naturally textured / fine seeds"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 9999,
        fontSize: 9.5, fontWeight: 800, whiteSpace: 'nowrap', letterSpacing: '0.03em',
        color: '#f59e0b', background: 'rgba(245,158,11,0.14)', border: '1px solid rgba(245,158,11,0.4)',
      }}
    >
      <Sparkles size={10} />
      Seed-adjusted {thresholds.offset}%{seedType ? ` · ${seedType}` : ''}
    </span>
  );
}

/* ── Modal: 3 condensed stages + cycling status lines ──────────────────── */
const MODAL_STAGES = [
  { key: 'cv', label: 'OpenCV + YOLO', sub: 'Edge & object screening' },
  { key: 'routing', label: 'Routing Gate', sub: 'Threshold decision' },
  // Neutral 3rd node — swapped to "Gemini Vision (Tier 2)" only when the
  // borderline 90–96% band escalates; otherwise it is the direct Tier-1 verdict.
  { key: 'verdict', label: 'Final Verdict', sub: 'Direct Tier-1 decision' },
];
const MODAL_LINES = {
  precheck: ['Ingesting sample image…', 'Normalizing resolution & lighting…', 'Initializing computer-vision pipeline…'],
  tier1: ['OpenCV: extracting edge contours (Canny)…', 'YOLO: detecting seed objects… 12 regions found', 'Scoring defect-density & purity index…'],
  routing: ['Evaluating threshold routing gate…', 'Applying seed-adjusted reject / escalate / approve bands…'],
  tier2: ['Escalating to Tier 2…', 'Gemini Vision: deep second-opinion audit…', 'Cross-referencing known seed signatures…', 'Recomputing purity score…'],
  verdict: ['Finalizing verdict…'],
};
/* Overall pipeline progress per stage (%) */
const STAGE_PROGRESS = { idle: 0, precheck: 14, tier1: 45, routing: 64, tier2: 86, verdict: 100, complete: 100, error: 100 };

/* ── Brand pill ────────────────────────────────────────────────────────── */
function BrandChip({ label, color, size = 'md', dim = false }) {
  const sm = size === 'sm';
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: sm ? '2px 8px' : '3px 10px', borderRadius: 9999,
        fontSize: sm ? 9 : 10, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase',
        color, background: `${color}1f`, border: `1px solid ${color}55`, boxShadow: `0 0 12px ${color}22`,
        whiteSpace: 'nowrap', opacity: dim ? 0.42 : 1, transition: 'opacity .35s ease, box-shadow .35s ease',
      }}
    >
      {label}
    </span>
  );
}

/* ── Threshold callout chip row (on-page) ──────────────────────────────── */
function ThresholdRow({ items }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
      {items.map((it) => (
        <span
          key={it.t}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 7,
            fontSize: 9.5, fontWeight: 800, whiteSpace: 'nowrap',
            color: it.c, background: `${it.c}14`, border: `1px solid ${it.c}44`,
          }}
        >
          {it.t}
          <span style={{ fontWeight: 700, opacity: 0.75 }}>{it.s}</span>
        </span>
      ))}
    </div>
  );
}

/* ── Step-by-step pipeline tracker (on-page) ───────────────────────────── */
function PipelineTracker({ stage, routing }) {
  const activeIndex = STEP_INDEX[stage] ?? -1;
  const finished = stage === 'verdict' || stage === 'complete';
  const tier2Skipped = !!routing && routing !== 'escalated';

  return (
    <div style={{ padding: '12px 14px', borderRadius: 14, background: 'rgba(0,0,0,0.35)', border: '1px solid var(--neon-glass-border)', marginBottom: 14 }}>
      <div className="qvp-head">
        <Layers size={15} style={{ color: 'var(--neon-cyan)' }} />
        <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.12em', color: 'var(--neon-text-muted)', textTransform: 'uppercase' }}>
          Two-Tier Quality Verification Pipeline
        </span>
        {TIER1_BRANDS.map((b) => <BrandChip key={b.label} {...b} size="sm" />)}
        {TIER2_BRANDS.map((b) => <BrandChip key={b.label} {...b} size="sm" />)}
      </div>

      <div className="qvp-steps">
        {STEPS.map((s, i) => {
          const skipped = i === 3 && tier2Skipped;
          let state = 'pending';
          if (skipped) state = 'skipped';
          else if (finished) state = 'done';
          else if (i < activeIndex) state = 'done';
          else if (i === activeIndex) state = 'active';

          const Icon = s.icon;
          const color = state === 'done' ? '#10b981'
            : state === 'active' ? 'var(--neon-cyan)'
              : state === 'skipped' ? '#52525b'
                : '#3f3f46';
          const connectorOn = finished || i < activeIndex;

          return (
            <React.Fragment key={s.key}>
              <div className="qvp-step">
                <div
                  style={{
                    width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    background: state === 'active' ? 'rgba(34,211,238,0.15)' : state === 'done' ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${state === 'active' ? 'rgba(34,211,238,0.5)' : state === 'done' ? 'rgba(16,185,129,0.5)' : 'rgba(255,255,255,0.08)'}`,
                    boxShadow: state === 'active' ? '0 0 18px rgba(34,211,238,0.25)' : state === 'done' ? '0 0 14px rgba(16,185,129,0.15)' : 'none',
                    animation: state === 'active' ? 'qvp-ring 1.6s ease-out infinite' : 'none',
                    transition: 'all 0.35s ease',
                  }}
                >
                  {state === 'active'
                    ? <Loader2 size={16} className="animate-spin" style={{ color }} />
                    : state === 'done'
                      ? <CheckCircle size={16} style={{ color }} />
                      : <Icon size={16} style={{ color }} />}
                </div>
                <span className="qvp-step-label" style={{ color: state === 'pending' || state === 'skipped' ? '#52525b' : 'var(--neon-text)' }}>
                  {s.short}
                </span>
                {state === 'skipped' && <span style={{ fontSize: 9, color: '#71717a', marginLeft: 6 }}>skipped</span>}
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className="qvp-connector"
                  style={{ background: connectorOn ? 'linear-gradient(90deg,#10b981,#34d399)' : 'rgba(255,255,255,0.1)', transition: 'background 0.4s ease' }}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

/* ── Tier scan card (on-page) ──────────────────────────────────────────── */
function TierCard({ tier, title, brands = [], active, score, status, accent, subtitle, thresholds = [] }) {
  const STATUS = {
    pending: { label: 'Queued', color: '#71717a', bg: 'rgba(255,255,255,0.05)', icon: null },
    scanning: { label: 'Scanning…', color: 'var(--neon-cyan)', bg: 'rgba(34,211,238,0.12)', icon: <Loader2 size={12} className="animate-spin" /> },
    approved: { label: 'Approved', color: '#10b981', bg: 'rgba(16,185,129,0.15)', icon: <CheckCircle size={12} /> },
    rejected: { label: 'Rejected', color: '#ef4444', bg: 'rgba(239,68,68,0.15)', icon: <XCircle size={12} /> },
    escalated: { label: 'Escalated to Tier 2', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)', icon: <ArrowRight size={12} /> },
  };
  const sm = STATUS[status] || STATUS.pending;
  const hasScore = score != null && Number.isFinite(Number(score));
  const pct = hasScore ? Math.max(0, Math.min(100, Number(score))) : 0;

  const baseShadow = active ? `0 0 24px ${accent}22` : 'none';
  const restBorder = hasScore || active ? `${accent}55` : 'var(--neon-glass-border)';

  return (
    <div
      className="qvp-tier-card"
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-3px)';
        e.currentTarget.style.boxShadow = `0 14px 34px rgba(0,0,0,0.42), 0 0 26px ${accent}33`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = baseShadow;
      }}
      style={{ border: `1px solid ${restBorder}` }}
    >
      {active && status === 'scanning' && (
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, height: '40%', background: `linear-gradient(180deg, transparent, ${accent}22, transparent)`, animation: 'qvp-scanline 1.8s ease-in-out infinite' }} />
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          <div style={{ width: 30, height: 30, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${accent}1f`, border: `1px solid ${accent}44`, flexShrink: 0 }}>
            {tier === 1 ? <Scan size={15} style={{ color: accent }} /> : <Sparkles size={15} style={{ color: accent }} />}
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--neon-text)', minWidth: 0 }}>{title}</div>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 9999, fontSize: 10.5, fontWeight: 700, color: sm.color, background: sm.bg, border: `1px solid ${sm.color}55`, whiteSpace: 'nowrap' }}>
          {sm.icon}
          {sm.label}
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
        {brands.map((b) => <BrandChip key={b.label} {...b} />)}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, marginBottom: 8 }}>
        <span style={{ fontSize: 24, fontWeight: 900, color: hasScore ? sm.color : 'var(--neon-text-muted)' }}>
          {hasScore ? score : '--'}
        </span>
        <span style={{ fontSize: 12, color: 'var(--neon-text-muted)', fontWeight: 700 }}>% purity</span>
      </div>

      <div style={{ height: 6, borderRadius: 9999, background: 'rgba(255,255,255,0.07)', overflow: 'hidden', position: 'relative' }}>
        {hasScore ? (
          <div style={{ height: '100%', width: `${pct}%`, borderRadius: 9999, background: `linear-gradient(90deg, ${accent}, ${accent}aa)`, transition: 'width 0.9s cubic-bezier(0.16,1,0.3,1)' }} />
        ) : active ? (
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, transparent, ${accent}, transparent)`, backgroundSize: '200% 100%', animation: 'qvp-shimmer 1.3s linear infinite' }} />
        ) : null}
      </div>

      {subtitle && <p style={{ margin: '8px 0 0', fontSize: 10.5, lineHeight: 1.4, color: 'var(--neon-text-muted)' }}>{subtitle}</p>}
      {thresholds.length > 0 && <ThresholdRow items={thresholds} />}
    </div>
  );
}

/* ── Threshold routing gate (on-page) ──────────────────────────────────── */
function RoutingGate({ tier1Score, routing, thresholds, seedType }) {
  const rej = cutReject(thresholds);
  const app = cutApprove(thresholds);
  const gate = [
    { key: 'rejected-tier1', label: `< ${rej}%`, sub: 'Reject', color: '#ef4444' },
    { key: 'escalated', label: `${rej}% – ${app}%`, sub: 'Escalate to Tier 2', color: '#f59e0b' },
    { key: 'approved-tier1', label: `> ${app}%`, sub: 'Approve (Fast-Track)', color: '#10b981' },
  ];

  return (
    <div style={{ marginTop: 14, padding: 14, borderRadius: 14, background: 'rgba(0,0,0,0.35)', border: '1px solid var(--neon-glass-border)' }}>
      <div className="qvp-head" style={{ marginBottom: 10 }}>
        <ArrowRight size={14} style={{ color: '#f59e0b' }} />
        <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.1em', color: 'var(--neon-text-muted)', textTransform: 'uppercase' }}>
          Threshold Routing Gate
        </span>
        <SeedAdjustNote seedType={seedType} thresholds={thresholds} />
        {tier1Score != null && (
          <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: 'var(--neon-cyan)', whiteSpace: 'nowrap' }}>
            Tier 1 = {tier1Score}%
          </span>
        )}
      </div>

      <div className="qvp-gate-grid">
        {gate.map((g) => {
          const taken = routing === g.key;
          return (
            <div
              key={g.key}
              className="qvp-gate-card"
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = `0 10px 26px rgba(0,0,0,0.4), 0 0 20px ${g.color}33`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = taken ? `0 0 20px ${g.color}33` : 'none';
              }}
              style={{
                background: taken ? `${g.color}1f` : 'rgba(255,255,255,0.03)',
                border: `1px solid ${taken ? `${g.color}66` : 'rgba(255,255,255,0.07)'}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                <span style={{ fontSize: 16, fontWeight: 900, color: taken ? g.color : 'var(--neon-text-muted)' }}>{g.label}</span>
                {taken && (
                  <span style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: '0.08em', padding: '2px 7px', borderRadius: 9999, color: g.color, background: `${g.color}22`, border: `1px solid ${g.color}55` }}>
                    TAKEN
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11, marginTop: 5, fontWeight: 700, lineHeight: 1.35, color: taken ? 'var(--neon-text)' : 'var(--neon-text-muted)' }}>{g.sub}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Composite on-page pipeline (tracker + tier cards + routing gate) ──── */
export function QualityVerificationPipeline({ stage = 'idle', tier1Score, tier2Score, routing, verdict, seedType, textureClass, thresholds }) {
  if (!stage || stage === 'idle' || stage === 'error') return null;

  const showTier2 = routing === 'escalated' || tier2Score != null || stage === 'tier2';
  const tier1Thresholds = buildTier1Thresholds(thresholds);
  const tier2Thresholds = buildTier2Thresholds(thresholds);
  const detected = !!seedType;

  const tier1Status =
    stage === 'tier1' && tier1Score == null ? 'scanning'
      : tier1Score == null ? 'pending'
        : routing === 'approved-tier1' ? 'approved'
          : routing === 'rejected-tier1' ? 'rejected'
            : routing === 'escalated' ? 'escalated'
              : verdict === 'Approved' ? 'approved' : 'rejected';

  const tier2Status =
    stage === 'tier2' && tier2Score == null ? 'scanning'
      : tier2Score == null ? 'pending'
        : verdict === 'Approved' ? 'approved' : 'rejected';

  return (
    <div className="neon-glass-card qvp-panel" style={{ marginBottom: 18 }}>
      <style>{QVP_STYLES}</style>
      {detected && (
        <div className="qvp-head" style={{ marginBottom: 10 }}>
          <Sparkles size={13} style={{ color: 'var(--neon-cyan)' }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--neon-text-muted)' }}>
            Detected seed · <span style={{ color: 'var(--neon-cyan)', fontWeight: 800 }}>{seedType}</span>
            {textureClass && <span style={{ color: 'var(--neon-text-muted)', fontWeight: 600 }}> · {textureClass} texture</span>}
          </span>
        </div>
      )}
      <PipelineTracker stage={stage} routing={routing} />
      <div style={{ display: 'grid', gridTemplateColumns: showTier2 ? 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))' : '1fr', gap: 12 }}>
        <TierCard
          tier={1}
          title="Tier 1 · Initial Quality Screening"
          brands={TIER1_BRANDS}
          subtitle="OpenCV edge-contour / defect screening + YOLO object detection."
          thresholds={tier1Thresholds}
          active={stage === 'tier1'}
          score={tier1Score}
          status={tier1Status}
          accent="#22d3ee"
        />
        {showTier2 && (
          <TierCard
            tier={2}
            title="Tier 2 · Advanced AI Verification"
            brands={TIER2_BRANDS}
            subtitle="Deep second-opinion inspection via Gemini Vision (borderline band)."
            thresholds={tier2Thresholds}
            active={stage === 'tier2'}
            score={tier2Score}
            status={tier2Status}
            accent="#a78bfa"
          />
        )}
      </div>
      <RoutingGate tier1Score={tier1Score} routing={routing} thresholds={thresholds} seedType={seedType} />
    </div>
  );
}

/* ── Animated YOLO-style detection box ─────────────────────────────────── */
function DetectBox({ x, y, w, h, label }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, border: '1.5px dashed rgba(34,211,238,0.8)', borderRadius: 6, animation: 'qvp-pulse 1.7s ease-in-out infinite' }}>
      <span style={{ position: 'absolute', top: -16, left: -1, fontSize: 8, fontWeight: 800, letterSpacing: '0.04em', color: '#031018', background: 'rgba(34,211,238,0.9)', padding: '1px 5px', borderRadius: 4, whiteSpace: 'nowrap' }}>
        {label}
      </span>
    </div>
  );
}

/* ── Floating detection tag ────────────────────────────────────────────── */
function FloatTag({ label, color, style, delay = 0 }) {
  return (
    <span
      style={{
        position: 'absolute', display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '3px 9px', borderRadius: 9999, fontSize: 9, fontWeight: 800,
        letterSpacing: '0.06em', textTransform: 'uppercase',
        color, background: `${color}26`, border: `1px solid ${color}66`,
        boxShadow: `0 0 14px ${color}33`, backdropFilter: 'blur(4px)', whiteSpace: 'nowrap',
        animation: `qvp-float 3.2s ease-in-out ${delay}ms infinite`,
        ...style,
      }}
    >
      {label}
    </span>
  );
}

/* ── Animated radial live-score readout ────────────────────────────────── */
function ScoreRing({ score, color, size = 86, label = 'Purity' }) {
  const r = (size / 2) - 7;
  const c = 2 * Math.PI * r;
  const has = score != null && Number.isFinite(Number(score));
  const pct = has ? Math.max(0, Math.min(100, Number(score))) : 0;
  const off = c * (1 - pct / 100);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="5" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={has ? off : c}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.16,1,0.3,1), stroke 0.4s ease', filter: `drop-shadow(0 0 6px ${color}aa)` }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: has ? 19 : 15, fontWeight: 900, color: has ? color : 'var(--neon-text-muted)' }}>
          {has ? `${Math.round(pct)}%` : '—'}
        </span>
        <span style={{ fontSize: 8, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--neon-text-muted)' }}>{label}</span>
      </div>
    </div>
  );
}

/* ── Redesigned animated live-progress modal (portal) ──────────────────── */
export function AnalysisProgressModal({
  open, busy, stage = 'idle', tier1Score, tier2Score, routing, verdict, reason, seedType, textureClass, thresholds, imageUrl, onClose, onRetry,
}) {
  const isError = stage === 'error';
  const finished = !busy && (stage === 'verdict' || stage === 'complete');

  // Which of the 3 condensed nodes is active (0,1,2) → 3 means all done
  const nodeIndex =
    stage === 'precheck' || stage === 'tier1' ? 0
      : stage === 'routing' ? 1
        : stage === 'tier2' ? 2
          : (stage === 'verdict' || stage === 'complete') ? 3 : 0;

  // Overall progress (%)
  const overall = finished ? 100 : (STAGE_PROGRESS[stage] ?? 0);

  // Live readout score: prefer the latest tier result
  const liveScore = tier2Score != null ? tier2Score : (tier1Score != null ? tier1Score : null);
  const accentColor = verdict === 'Rejected' ? '#ef4444'
    : verdict === 'Approved' ? '#10b981'
      : stage === 'tier2' ? '#a78bfa' : '#22d3ee';

  // Cycling single live status line
  const [lineIdx, setLineIdx] = useState(0);
  useEffect(() => { setLineIdx(0); }, [stage]);
  useEffect(() => {
    if (!open || !busy) return undefined;
    const arr = MODAL_LINES[stage] || [];
    if (arr.length <= 1) return undefined;
    const t = setInterval(() => setLineIdx((i) => (i + 1) % arr.length), 1150);
    return () => clearInterval(t);
  }, [open, busy, stage]);

  if (!open) return null;

  const statusLine = finished
    ? (verdict ? `${ROUTING_META[routing]?.label || 'Verification complete'}` : 'Finalizing verdict…')
    : (MODAL_LINES[stage]?.[lineIdx] || 'Initializing pipeline…');

  // Tier-2 escalation happens ONLY for borderline 90–96% scores. For direct
  // Tier-1 verdicts (<90% reject / >96% approve) the 3rd node is the Final
  // Verdict — never a Tier-2 "second-opinion audit".
  const escalated = routing === 'escalated';
  const TRACK_STAGES = MODAL_STAGES.map((s, i) => {
    if (i !== 2) return s;
    return escalated
      ? { key: 'gemini', label: 'Gemini Vision (Tier 2)', sub: 'Second-opinion audit' }
      : { key: 'verdict', label: 'Final Verdict', sub: verdict ? `Direct Tier-1 · ${verdict.toLowerCase()}` : 'Direct Tier-1 decision' };
  });

  // Decisive threshold branch, highlighting the exact seed-adjusted cut-offs used.
  const rej = cutReject(thresholds);
  const app = cutApprove(thresholds);
  const t2 = cutTier2(thresholds);
  const thresholdChips = routing === 'escalated'
    ? [
      { t: `Tier 1 · ${rej}–${app}%`, s: 'Escalated', c: '#f59e0b', taken: true },
      { t: `Tier 2 > ${t2}%`, s: 'Approve', c: '#10b981', taken: verdict === 'Approved' },
      { t: `Tier 2 ≤ ${t2}%`, s: 'Reject', c: '#ef4444', taken: verdict === 'Rejected' },
    ]
    : routing === 'approved-tier1'
      ? [
        { t: `Tier 1 > ${app}%`, s: 'Approve', c: '#10b981', taken: true },
        { t: `Tier 1 ${rej}–${app}%`, s: 'Escalate', c: '#f59e0b', taken: false },
        { t: `Tier 1 < ${rej}%`, s: 'Reject', c: '#ef4444', taken: false },
      ]
      : routing === 'rejected-tier1'
        ? [
          { t: `Tier 1 < ${rej}%`, s: 'Reject', c: '#ef4444', taken: true },
          { t: `Tier 1 ${rej}–${app}%`, s: 'Escalate', c: '#f59e0b', taken: false },
          { t: `Tier 1 > ${app}%`, s: 'Approve', c: '#10b981', taken: false },
        ]
        : [];

  const nodeState = (i) => (i < nodeIndex ? 'done' : i === nodeIndex ? (finished ? 'done' : 'active') : 'pending');

  const statusPill = isError
    ? { t: 'Error', c: '#ef4444' }
    : finished && verdict ? { t: verdict, c: accentColor }
      : { t: 'Scanning', c: '#22d3ee' };

  const overlay = (
    <>
      <style>{QVP_STYLES}</style>
      <div className="qvp-modal-overlay" onClick={() => finished && onClose && onClose()}>
        <div
          className="qvp-modal w-full max-w-2xl"
          onClick={(e) => e.stopPropagation()}
          style={{
            background: 'linear-gradient(180deg, rgba(20,22,34,0.98), rgba(11,13,20,0.99))',
            border: `1px solid ${accentColor}44`,
            boxShadow: `0 30px 80px rgba(0,0,0,0.7), 0 0 60px ${accentColor}1a`,
          }}
        >
          {/* ── Header: glowing status pill · brand badges · overall progress ── */}
          <div className="qvp-modal-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(34,211,238,0.14)', border: '1px solid rgba(34,211,238,0.35)', flexShrink: 0, animation: busy ? 'qvp-ring 1.8s ease-out infinite' : 'none' }}>
                {busy ? <Loader2 size={20} className="animate-spin" style={{ color: 'var(--neon-cyan)' }} /> : <ShieldCheck size={20} style={{ color: accentColor }} />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--neon-text)' }}>AI Quality Verification</div>
                <div style={{ fontSize: 11, color: 'var(--neon-text-muted)' }}>Two-Tier Pipeline · OpenCV + YOLO → Gemini Vision</div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={!finished && !isError}
                title={(finished || isError) ? 'Close' : 'Analysis in progress…'}
                style={{ width: 34, height: 34, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--neon-glass-border)', color: (finished || isError) ? 'var(--neon-text)' : '#52525b', cursor: (finished || isError) ? 'pointer' : 'not-allowed', flexShrink: 0, transition: 'all 0.2s ease' }}
              >
                <X size={17} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 11px', borderRadius: 9999, fontSize: 11, fontWeight: 800, letterSpacing: '0.04em', color: statusPill.c, background: `${statusPill.c}1f`, border: `1px solid ${statusPill.c}55`, boxShadow: `0 0 16px ${statusPill.c}33`, animation: busy ? 'qvp-glow 1.8s ease-in-out infinite' : 'none' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusPill.c, boxShadow: `0 0 8px ${statusPill.c}` }} />
                {statusPill.t}
              </span>
              <BrandChip label="OpenCV" color="#22d3ee" size="sm" dim={nodeIndex !== 0 && !finished} />
              <BrandChip label="YOLO" color="#f59e0b" size="sm" dim={nodeIndex !== 0 && !finished} />
              <BrandChip label="Gemini Vision" color="#a78bfa" size="sm" dim={!escalated || (nodeIndex !== 2 && !finished)} />
              {seedType && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 11px', borderRadius: 9999, fontSize: 11, fontWeight: 800, color: 'var(--neon-cyan)', background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.35)', whiteSpace: 'nowrap' }}>
                  <Scan size={11} /> {seedType}
                </span>
              )}
              <SeedAdjustNote seedType={seedType} thresholds={thresholds} />
              <div style={{ flex: 1, minWidth: 120, height: 6, borderRadius: 9999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${overall}%`, borderRadius: 9999, background: `linear-gradient(90deg, #22d3ee, #a78bfa, ${accentColor})`, backgroundSize: '200% 100%', animation: 'qvp-shimmer 2s linear infinite', transition: 'width 0.8s cubic-bezier(0.16,1,0.3,1)' }} />
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--neon-text)', minWidth: 34, textAlign: 'right' }}>{overall}%</span>
            </div>
          </div>

          {/* ── Body ── */}
          <div className="qvp-modal-body">
            {/* Hero visual stage */}
            <div className="qvp-hero" style={{ marginBottom: 16 }}>
              {imageUrl ? (
                <img src={imageUrl} alt="Sample under analysis" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
              ) : (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(148,163,184,0.5)' }}>
                  <Scan size={44} />
                </div>
              )}

              {/* grid overlay */}
              <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'linear-gradient(rgba(34,211,238,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.08) 1px, transparent 1px)', backgroundSize: '26px 26px', animation: 'qvp-grid 2.4s linear infinite' }} />

              {/* laser sweeps */}
              {busy && (
                <>
                  <div style={{ position: 'absolute', left: 0, right: 0, height: '26%', pointerEvents: 'none', background: 'linear-gradient(180deg, transparent, rgba(34,211,238,0.5), transparent)', animation: 'qvp-beam 2.2s linear infinite' }} />
                  <div style={{ position: 'absolute', top: 0, bottom: 0, width: '16%', pointerEvents: 'none', background: 'linear-gradient(90deg, transparent, rgba(168,85,247,0.35), transparent)', animation: 'qvp-sweepx 2.9s linear infinite' }} />
                </>
              )}

              {/* corner brackets */}
              <div style={{ position: 'absolute', inset: 10, pointerEvents: 'none' }}>
                {[['0 auto auto 0', 'borderLeft,borderTop'], ['0 0 auto auto', 'borderRight,borderTop'], ['auto auto 0 0', 'borderLeft,borderBottom'], ['auto 0 0 auto', 'borderRight,borderBottom']].map((_, i) => {
                  const pos = [
                    { left: 0, top: 0, borderLeft: '2px solid rgba(34,211,238,0.6)', borderTop: '2px solid rgba(34,211,238,0.6)' },
                    { right: 0, top: 0, borderRight: '2px solid rgba(34,211,238,0.6)', borderTop: '2px solid rgba(34,211,238,0.6)' },
                    { left: 0, bottom: 0, borderLeft: '2px solid rgba(34,211,238,0.6)', borderBottom: '2px solid rgba(34,211,238,0.6)' },
                    { right: 0, bottom: 0, borderRight: '2px solid rgba(34,211,238,0.6)', borderBottom: '2px solid rgba(34,211,238,0.6)' },
                  ][i];
                  return <span key={i} style={{ position: 'absolute', width: 16, height: 16, ...pos }} />;
                })}
              </div>

              {/* detection boxes */}
              {nodeIndex >= 1 && (
                <>
                  <DetectBox x="13%" y="30%" w="28%" h="30%" label="SEED · 0.98" />
                  <DetectBox x="55%" y="44%" w="24%" h="28%" label="SEED · 0.94" />
                </>
              )}

              {/* floating detection tags */}
              <FloatTag label="OpenCV" color="#22d3ee" style={{ left: 12, top: 12 }} delay={0} />
              <FloatTag label="YOLO" color="#f59e0b" style={{ left: 12, bottom: 12 }} delay={400} />
              <FloatTag label="Gemini Vision" color="#a78bfa" style={{ right: 106, top: 12 }} delay={800} />

              {/* radial live-score readout */}
              <div style={{ position: 'absolute', right: 12, bottom: 12, padding: 6, borderRadius: 16, background: 'rgba(6,8,14,0.55)', border: `1px solid ${accentColor}44`, backdropFilter: 'blur(6px)', boxShadow: `0 0 24px ${accentColor}22` }}>
                <ScoreRing score={liveScore} color={accentColor} />
              </div>
            </div>

            {/* Compact 3-stage stepper */}
            <div className="qvp-track" style={{ marginBottom: 14 }}>
              {TRACK_STAGES.map((s, i) => {
                const st = nodeState(i);
                const last = i === TRACK_STAGES.length - 1;
                // Direct Tier-1 rejections tint the final node red (not green).
                const doneColor = last && !escalated && verdict === 'Rejected' ? '#ef4444' : '#10b981';
                const c = st === 'done' ? doneColor : st === 'active' ? 'var(--neon-cyan)' : '#3f3f46';
                const finalTint = st === 'done' && last && !escalated;
                return (
                  <React.Fragment key={s.key}>
                    <div
                      className="qvp-node"
                      style={{
                        background: st === 'active' ? 'rgba(34,211,238,0.08)' : finalTint ? `${doneColor}14` : 'rgba(255,255,255,0.03)',
                        border: `1px solid ${st === 'active' ? 'rgba(34,211,238,0.4)' : st === 'done' ? `${c}59` : 'var(--neon-glass-border)'}`,
                        boxShadow: st === 'active' ? '0 0 20px rgba(34,211,238,0.16)' : 'none',
                      }}
                    >
                      <div style={{ width: 26, height: 26, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: st === 'done' ? `${c}29` : st === 'active' ? 'rgba(34,211,238,0.16)' : 'rgba(255,255,255,0.05)', border: `1px solid ${c}55`, fontSize: 11, fontWeight: 900, color: c }}>
                        {st === 'done' ? <CheckCircle size={14} style={{ color: c }} /> : st === 'active' ? <Loader2 size={14} className="animate-spin" style={{ color: c }} /> : i + 1}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: st === 'pending' ? 'var(--neon-text-muted)' : 'var(--neon-text)', whiteSpace: 'nowrap' }}>{s.label}</div>
                        <div style={{ fontSize: 10, color: 'var(--neon-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.sub}</div>
                      </div>
                    </div>
                    {i < TRACK_STAGES.length - 1 && (
                      <ArrowRight size={15} style={{ color: nodeIndex > i ? '#10b981' : '#3f3f46', flexShrink: 0, transition: 'color .4s ease' }} />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Single animated live status line */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 12, background: isError ? 'rgba(239,68,68,0.08)' : 'rgba(0,0,0,0.4)', border: `1px solid ${isError ? 'rgba(239,68,68,0.35)' : 'var(--neon-glass-border)'}` }}>
              {isError
                ? <AlertTriangle size={16} style={{ color: '#ef4444', flexShrink: 0 }} />
                : finished
                  ? <ShieldCheck size={16} style={{ color: accentColor, flexShrink: 0 }} />
                  : <Loader2 size={15} className="animate-spin" style={{ color: 'var(--neon-cyan)', flexShrink: 0 }} />}
              <div key={statusLine} style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 600, color: isError ? '#fca5a5' : finished ? 'var(--neon-text)' : 'var(--neon-cyan)', animation: 'qvp-rise 0.35s ease both', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {isError ? 'Analysis failed. Please review and retry with a clearer sample.' : statusLine}
              </div>
              {busy && <span style={{ animation: 'qvp-blink 1s ease-in-out infinite', color: 'var(--neon-cyan)', flexShrink: 0 }}>▌</span>}
            </div>

            {/* Final result readout */}
            {finished && verdict && (
              <div style={{ marginTop: 14, padding: '16px', borderRadius: 14, background: `${accentColor}14`, border: `1px solid ${accentColor}40`, animation: 'qvp-rise 0.4s ease both' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 38, fontWeight: 900, color: accentColor, lineHeight: 1 }}>{liveScore ?? '--'}%</span>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 16, fontWeight: 900, letterSpacing: '0.06em', color: accentColor }}>
                      {verdict === 'Approved' ? <CheckCircle size={18} /> : <XCircle size={18} />}
                      {verdict === 'Approved' ? 'APPROVED' : 'REJECTED'}
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--neon-text)', marginTop: 4 }}>{ROUTING_META[routing]?.label || 'Verification complete'}</div>
                    <div style={{ fontSize: 12, color: 'var(--neon-text-muted)', marginTop: 2 }}>{reason || '—'}</div>
                    {seedType && (
                      <div style={{ fontSize: 11.5, color: 'var(--neon-text-muted)', marginTop: 6 }}>
                        Detected seed · <span style={{ color: 'var(--neon-cyan)', fontWeight: 800 }}>{seedType}</span>
                        {textureClass && <span> · {textureClass} texture</span>}
                      </div>
                    )}
                  </div>
                </div>
                {thresholdChips.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                    {thresholdChips.map((chip) => (
                      <span
                        key={chip.t}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8,
                          fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap',
                          color: chip.taken ? chip.c : 'var(--neon-text-muted)',
                          background: chip.taken ? `${chip.c}22` : 'rgba(255,255,255,0.04)',
                          border: `1px solid ${chip.taken ? `${chip.c}66` : 'rgba(255,255,255,0.08)'}`,
                          boxShadow: chip.taken ? `0 0 14px ${chip.c}33` : 'none',
                          opacity: chip.taken ? 1 : 0.7,
                        }}
                      >
                        {chip.taken && <span style={{ width: 5, height: 5, borderRadius: '50%', background: chip.c, boxShadow: `0 0 8px ${chip.c}` }} />}
                        <span style={{ color: chip.taken ? chip.c : 'var(--neon-text)', fontWeight: 900 }}>{chip.t}</span>
                        {chip.s && <span style={{ opacity: 0.8 }}>{chip.s}</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Footer: countdown / retry / progress ── */}
          <div className="qvp-modal-foot">
            {isError ? (
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => onRetry && onRetry()}
                  style={{ padding: '10px 20px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', color: '#031018', fontWeight: 800, fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7 }}
                >
                  <Loader2 size={15} /> Try Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  style={{ padding: '10px 20px', borderRadius: 12, border: '1px solid var(--neon-glass-border)', background: 'rgba(255,255,255,0.05)', color: 'var(--neon-text)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
                >
                  Close
                </button>
              </div>
            ) : finished && verdict ? (
              <div style={{ width: '100%' }}>
                <div style={{ height: 4, borderRadius: 9999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 12 }}>
                  <div key={`${stage}-${verdict}`} style={{ height: '100%', borderRadius: 9999, background: `linear-gradient(90deg, ${accentColor}, ${accentColor}99)`, animation: 'qvp-countdown 1.2s linear forwards' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700, color: 'var(--neon-text-muted)' }}>
                    <CheckCircle size={15} style={{ color: accentColor }} />
                    Completed — closing automatically…
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    style={{ padding: '9px 18px', borderRadius: 11, border: `1px solid ${accentColor}55`, background: `${accentColor}14`, color: accentColor, fontWeight: 800, fontSize: 12.5, cursor: 'pointer' }}
                  >
                    Close now
                  </button>
                </div>
              </div>
            ) : (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700, color: 'var(--neon-text-muted)' }}>
                <Loader2 size={15} className="animate-spin" style={{ color: 'var(--neon-cyan)' }} />
                Analyzing sample… please wait
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );

  return ReactDOM.createPortal(overlay, document.body);
}

export default QualityVerificationPipeline;
