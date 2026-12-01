import React, { useState } from 'react';
import ReactDOM from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { X, Printer, Package, Layers, Link2, ExternalLink, ShieldCheck } from 'lucide-react';

const QRModal = ({ isOpen, onClose, parentCarton, childPackets, batchID, proof, seedType, purityScore }) => {
  const [activeChildId, setActiveChildId] = useState(null);
  const safeChildPackets = Array.isArray(childPackets) ? childPackets : [];
  const purityPct = Number.isFinite(purityScore) ? Math.round(purityScore) : null;

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return ReactDOM.createPortal(
    <>
      <style type="text/css" media="print">
        {`
          @page { size: A4 portrait; margin: 8mm; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background-color: white !important; }
          body > *:not(#qr-print-container) { display: none !important; }

          /* Never print the On-Chain Proof card or the modal chrome/buttons —
             "Print Labels" must emit ONLY the QR label section. */
          .ocp-card,
          .mfg-modal-header,
          .mfg-modal-footer,
          .mfg-modal-close { display: none !important; }
          
          /* Aggressively force white backgrounds and dark text */
          #qr-print-container, 
          #qr-print-container .mfg-modal-overlay,
          #qr-print-container .mfg-modal-dialog,
          #qr-print-container .mfg-modal-header,
          #qr-print-container .mfg-modal-body,
          #qr-print-container .mfg-card {
            background-color: white !important;
          }
          #qr-print-container * {
            color: black !important;
            box-shadow: none !important;
            text-shadow: none !important;
          }
          #qr-print-container .mfg-card {
            border: 1px solid #ccc !important;
            padding: 8px !important;
            page-break-inside: avoid !important;
          }
          
          /* Force a tight 5-column grid for child packets to fit them all on page 1 */
          .print-grid {
            display: grid !important;
            grid-template-columns: repeat(5, 1fr) !important;
            gap: 12px !important;
            width: 100% !important;
            margin-top: 10px !important;
          }
          
          /* Scale down parent carton to save vertical space */
          .print-parent {
            padding-bottom: 0 !important;
            border-bottom: 1px solid #ddd !important;
          }
        `}
      </style>
    <div id="qr-print-container" className="mfg-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 print:static print:block print:bg-transparent print:m-0 print:p-0">
      <div className="mfg-modal-dialog bg-white rounded-xl w-full max-w-md print:bg-white print:text-black print:max-w-none print:w-full print:shadow-none print:border-none print:m-0 print:p-0" style={{ maxWidth: 640 }}>
        <div className="mfg-modal-header print:hidden" style={{ position: 'sticky', top: 0, zIndex: 10 }}>
          <div>
            <h2 className="mfg-modal-title">
              <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--fb-blue)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Package size={20} />
              </div>
              Batch #{batchID} · Digital Seal
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: 14, color: 'var(--fb-text-secondary)' }}>Carton and 10 child packet QR codes.</p>
          </div>
          <button type="button" onClick={onClose} className="mfg-modal-close"><X size={20} /></button>
        </div>

        <div className="mfg-modal-body" style={{ padding: 20 }}>
          {proof && (proof.txHash || proof.contractAddress) && (
            <div className="mfg-card ocp-card print:hidden" style={{ marginBottom: 16 }}>
              <style>{`
                .ocp-card {
                  background: linear-gradient(145deg, #0f172a 0%, #111c33 55%, #0b1626 100%);
                  border: 1px solid rgba(16,185,129,0.28);
                  border-radius: 14px;
                  padding: 14px 16px;
                  color: #e2e8f0;
                  box-shadow: 0 10px 30px -14px rgba(6,182,212,0.35), inset 0 0 0 1px rgba(255,255,255,0.02);
                  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
                }
                .ocp-card:hover {
                  transform: translateY(-2px);
                  border-color: rgba(34,211,238,0.45);
                  box-shadow: 0 16px 42px -16px rgba(6,182,212,0.5), inset 0 0 0 1px rgba(255,255,255,0.03);
                }
                .ocp-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
                .ocp-title { font-size: 13px; font-weight: 700; letter-spacing: .02em; color: #e2e8f0; margin: 0; display: flex; align-items: center; gap: 7px; }
                .ocp-badge { display: inline-flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 700; color: #6ee7b7; background: rgba(16,185,129,.12); border: 1px solid rgba(16,185,129,.35); padding: 4px 10px; border-radius: 9999px; white-space: nowrap; }
                .ocp-dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; animation: ocp-pulse 1.9s ease-out infinite; }
                @keyframes ocp-pulse {
                  0%   { box-shadow: 0 0 0 0 rgba(16,185,129,.55); }
                  70%  { box-shadow: 0 0 0 8px rgba(16,185,129,0); }
                  100% { box-shadow: 0 0 0 0 rgba(16,185,129,0); }
                }
                .ocp-why { display: flex; align-items: flex-start; gap: 7px; font-size: 11px; line-height: 1.45; color: #93c5fd; background: rgba(59,130,246,.1); border: 1px solid rgba(59,130,246,.22); border-radius: 10px; padding: 7px 10px; margin-bottom: 10px; }
                .ocp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
                .ocp-field { min-width: 0; }
                .ocp-label { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; font-weight: 700; color: #64748b; margin-bottom: 3px; }
                .ocp-val { font-family: ui-monospace, monospace; font-size: 11px; color: #cbd5e1; word-break: break-all; }
                .ocp-verify { margin-left: 6px; font-size: 11px; font-weight: 700; color: #22d3ee; text-decoration: none; white-space: nowrap; display: inline-flex; align-items: center; gap: 3px; }
                .ocp-verify:hover { color: #67e8f9; text-decoration: underline; }
                .ocp-stored { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; padding-top: 10px; border-top: 1px dashed rgba(148,163,184,.2); }
                .ocp-stored-label { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; font-weight: 700; color: #64748b; margin-right: 2px; }
                .ocp-chip { font-size: 10.5px; font-weight: 600; color: #a7f3d0; background: rgba(6,182,212,.1); border: 1px solid rgba(6,182,212,.28); padding: 3px 9px; border-radius: 9999px; white-space: nowrap; }
                @media (prefers-reduced-motion: reduce) {
                  .ocp-dot { animation: none; }
                  .ocp-card, .ocp-card:hover { transition: none; transform: none; }
                }
                @media print { .ocp-card { display: none !important; } }
              `}</style>

              <div className="ocp-head">
                <h3 className="ocp-title"><Link2 size={16} style={{ color: '#34d399' }} /> On-Chain Proof</h3>
                <span className="ocp-badge"><span className="ocp-dot" /> Polygon Amoy · 80002</span>
              </div>

              <div className="ocp-why">
                <ShieldCheck size={13} style={{ flexShrink: 0, marginTop: 1, color: '#60a5fa' }} />
                <span>Immutable seed provenance · counterfeit-proof carton → packet trail · gasless Polygon Amoy (80002) verification.</span>
              </div>

              <div className="ocp-grid">
                {proof.txHash && (
                  <div className="ocp-field" style={{ gridColumn: 'span 2' }}>
                    <span className="ocp-label">Transaction</span>
                    <span className="ocp-val">{proof.txHash}</span>
                    <a href={`https://amoy.polygonscan.com/tx/${proof.txHash}`} target="_blank" rel="noopener noreferrer" className="ocp-verify">
                      Verify <ExternalLink size={11} />
                    </a>
                  </div>
                )}
                {proof.blockNumber != null && (
                  <div className="ocp-field">
                    <span className="ocp-label">Block</span>
                    <span className="ocp-val">{proof.blockNumber}</span>
                  </div>
                )}
                {proof.contractAddress && (
                  <div className="ocp-field">
                    <span className="ocp-label">Contract</span>
                    <span className="ocp-val">{proof.contractAddress}</span>
                  </div>
                )}
                {proof.signerAddress && (
                  <div className="ocp-field" style={{ gridColumn: 'span 2' }}>
                    <span className="ocp-label">Signer</span>
                    <span className="ocp-val">{proof.signerAddress}</span>
                  </div>
                )}
              </div>

              <div className="ocp-stored">
                <span className="ocp-stored-label">Stored On-Chain</span>
                <span className="ocp-chip">Batch #{batchID}</span>
                <span className="ocp-chip">{seedType || 'Seed'}{purityPct != null ? ` · ${purityPct}%` : ''}</span>
                <span className="ocp-chip">Carton + {safeChildPackets.length} Packet Seals</span>
                <span className="ocp-chip">Signer &amp; Timestamp</span>
              </div>
            </div>
          )}
          <div className="mfg-modal-grid">
            <div className="mfg-card print-parent" style={{ marginBottom: 0 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--fb-text-secondary)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Layers size={18} style={{ color: 'var(--fb-blue)' }} />
                Parent Carton
              </h3>
              <div style={{ background: '#f7f8fa', padding: 16, borderRadius: 8, marginBottom: 12, display: 'inline-block' }}>
                <QRCodeSVG value={`${import.meta.env.VITE_LOGISTICS_PORTAL_URL}/scan?id=${parentCarton}`} size={180} level="H" includeMargin={true} />
              </div>
              <code style={{ fontSize: 11, wordBreak: 'break-all', display: 'block', textAlign: 'center', padding: '8px 12px', background: '#f7f8fa', borderRadius: 8, fontFamily: 'ui-monospace, monospace' }}>
                {parentCarton}
              </code>
            </div>

            <div style={{ gridColumn: 'span 2' }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--fb-text-secondary)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Package size={18} style={{ color: 'var(--fb-blue)' }} />
                Child Packets ({safeChildPackets.length})
              </h3>
              <div className="mfg-qr-children grid grid-cols-2 sm:grid-cols-3 print-grid mt-4">
                {safeChildPackets.map((id, index) => {
                  const isActive = activeChildId === id;
                  return (
                    <div
                      key={id}
                      onClick={() => setActiveChildId(isActive ? null : id)}
                      className="mfg-card print:break-inside-avoid flex flex-col print:flex-col print:items-center print:border print:border-gray-300 print:p-4 print:w-full"
                      style={{ marginBottom: 0, cursor: 'pointer', textAlign: 'center', border: isActive ? '2px solid var(--fb-blue)' : undefined }}
                    >
                      <div style={{ background: '#f7f8fa', padding: 8, borderRadius: 8, marginBottom: 6, width: '100%', display: 'flex', justifyContent: 'center' }}>
                        <QRCodeSVG 
                          value={`${import.meta.env.VITE_FARMER_PORTAL_URL}/verify?id=${id}`} 
                          size={isActive ? 80 : 56} 
                          level="M" 
                          style={{ height: "auto", maxWidth: "100%", width: "100%" }} 
                        />
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fb-text-secondary)' }}>#{index + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        </div>

        <div className="mfg-modal-footer print:hidden" style={{ padding: 16, borderTop: '1px solid var(--fb-divider)', display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button type="button" onClick={onClose} className="mfg-btn-secondary">Close</button>
          <button type="button" onClick={handlePrint} className="mfg-btn-primary"><Printer size={18} /> Print Labels</button>
        </div>

        {activeChildId && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 30 }}>
            <div className="mfg-card" style={{ maxWidth: 400, margin: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--fb-text-secondary)' }}>Child Packet #{safeChildPackets.indexOf(activeChildId) + 1} of {safeChildPackets.length}</p>
                </div>
                <button type="button" onClick={() => setActiveChildId(null)} className="mfg-modal-close"><X size={18} /></button>
              </div>
              <div style={{ background: '#f7f8fa', padding: 20, borderRadius: 8, display: 'flex', justifyContent: 'center' }}>
                <QRCodeSVG value={`${import.meta.env.VITE_FARMER_PORTAL_URL}/verify?id=${activeChildId}`} size={200} level="H" includeMargin={true} />
              </div>
              <p style={{ marginTop: 12, fontSize: 13, color: 'var(--fb-text-secondary)', textAlign: 'center' }}>Scan this code with your device.</p>
            </div>
          </div>
        )}

        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            button { display: none !important; }
          }
        `}} />
      </div>
    </div>
    </>,
    document.body
  );
};

export default QRModal;
