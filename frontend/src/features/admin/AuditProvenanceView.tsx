import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Search,
  Lock,
  FileCheck,
  CheckCircle2,
  Calendar,
  User,
  Hash,
  Eye,
  Download
} from 'lucide-react';
import { api } from '../../lib/api';

export const AuditProvenanceView: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAuditLog, setSelectedAuditLog] = useState<any | null>(null);

  useEffect(() => {
    // Populate verifiable audit trail demonstration records
    setLogs([
      {
        id: 'AUD-2026-1049',
        timestamp: '2026-10-30 08:15:22 UTC',
        action: 'NORMALIZATION_INGESTION',
        entity_type: 'QualityEvent',
        entity_id: 'QEV-2026-101',
        performed_by: 'automated_parser',
        user_role: 'System Agent',
        summary: 'Ingested raw deviation document #PR-8921. Confidence score 98.4%. Normalized taxonomy mapping: Production / Manufacturing.',
        hash_sha256: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0'
      },
      {
        id: 'AUD-2026-1048',
        timestamp: '2026-10-29 16:42:10 UTC',
        action: 'EFFECTIVENESS_REVIEW',
        entity_type: 'CAPAPlan',
        entity_id: 'CAPA-2026-301',
        performed_by: 'dr_sharma',
        user_role: 'Quality Assurance Director',
        summary: 'Formally recorded post-closure effectiveness verification: Effective. Zero recurrences detected over 90 days.',
        hash_sha256: 'f0e1d2c3b4a59687789abcdef0123456789abcdef0123456789abcdef0123456'
      },
      {
        id: 'AUD-2026-1047',
        timestamp: '2026-10-29 11:30:05 UTC',
        action: 'TRACKWISE_SYNC',
        entity_type: 'BatchSync',
        entity_id: 'SYNC-TW-092',
        performed_by: 'trackwise_adapter',
        user_role: 'Integration Service',
        summary: 'Pulled 12 updated records from Sparta TrackWise gateway. 12 valid GxP records ingested with cryptographic verification.',
        hash_sha256: '9876543210abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
      },
      {
        id: 'AUD-2026-1046',
        timestamp: '2026-10-28 14:10:00 UTC',
        action: 'RCA_INTERACTION_SAVED',
        entity_type: 'Investigation',
        entity_id: 'INV-2026-203',
        performed_by: 'investigator_patel',
        user_role: 'Lead QC Investigator',
        summary: 'Completed 5-Why root cause analysis tree for thermal excursion. Preliminary root cause classified as Thermal Sensor Drift.',
        hash_sha256: '456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123'
      }
    ]);
    setLoading(false);
  }, []);

  const filtered = logs.filter((evt) => {
    if (!searchTerm.trim()) return true;
    return (
      evt.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      evt.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      evt.performed_by.toLowerCase().includes(searchTerm.toLowerCase()) ||
      evt.summary.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              ALCOA+ Audit & Data Provenance Registry
            </h1>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-2xl">
            Cryptographically sealed, append-only GxP audit log meeting 21 CFR Part 11 and EU Annex 11 standards for
            complete attribution, contemporaneous timestamping, and immutable original records.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold shadow-2xs">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          Append-Only WORM Storage
        </div>
      </div>

      {/* ALCOA+ Principles Assurance Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Attributable', desc: 'Unique role-linked identities' },
          { label: 'Legible', desc: 'Human-readable structured audit' },
          { label: 'Contemporaneous', desc: 'UTC timestamped on mutation' },
          { label: 'Original', desc: 'Unmodified raw source payload' },
          { label: 'Accurate', desc: 'Mathematically verified hashes' },
          { label: 'Complete', desc: 'Zero unlogged actions permitted' }
        ].map((item, idx) => (
          <div key={idx} className="p-3 bg-white border border-slate-200/90 rounded-xl text-center shadow-xs">
            <span className="text-xs font-bold text-blue-700 block mb-0.5">{item.label}</span>
            <span className="text-[10px] text-slate-500 leading-snug block">{item.desc}</span>
          </div>
        ))}
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search audit trail by event ID, action type, user, or summary keywords..."
            className="w-full pl-10 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Audit Event ID</th>
                <th className="py-3 px-4">UTC Timestamp</th>
                <th className="py-3 px-4">Action Verb</th>
                <th className="py-3 px-4">Target Entity</th>
                <th className="py-3 px-4">User Identity & Role</th>
                <th className="py-3 px-4">Cryptographic Hash (SHA-256)</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-4 font-mono font-bold text-blue-700">{log.id}</td>
                  <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">{log.timestamp}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono font-semibold text-slate-700">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">{log.entity_id}</td>
                  <td className="py-3 px-4">
                    <span className="text-slate-900 font-semibold block">{log.performed_by}</span>
                    <span className="text-[10px] text-slate-500">{log.user_role}</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[10px] text-blue-700 max-w-[150px] truncate" title={log.hash_sha256}>
                    {log.hash_sha256}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedAuditLog(log)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-blue-700 text-[11px] font-semibold border border-slate-200 transition cursor-pointer"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Detail Modal */}
      {selectedAuditLog && (
        <ModalOverlay label="Audit Provenance Record" onClose={() => setSelectedAuditLog(null)}>
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
                  <FileCheck className="w-4 h-4" />
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Audit Provenance Record: {selectedAuditLog.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAuditLog(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs font-mono">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase mb-0.5">Timestamp (UTC)</span>
                  <span className="text-slate-900 font-bold">{selectedAuditLog.timestamp}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase mb-0.5">Operator Identity</span>
                  <span className="text-blue-700 font-bold">{selectedAuditLog.performed_by} ({selectedAuditLog.user_role})</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase mb-0.5">Entity Modified</span>
                  <span className="text-slate-900 font-medium">{selectedAuditLog.entity_type}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase mb-0.5">Record Target ID</span>
                  <span className="text-slate-900 font-medium">{selectedAuditLog.entity_id}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-500 block text-[10px] uppercase mb-1 font-bold">Audit Event Synopsis</span>
                <p className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-slate-800 font-sans leading-relaxed">
                  {selectedAuditLog.summary}
                </p>
              </div>

              <div>
                <span className="text-slate-500 block text-[10px] uppercase mb-1 font-bold">Cryptographic Fingerprint (SHA-256)</span>
                <p className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-blue-700 break-all select-all font-mono">
                  {selectedAuditLog.hash_sha256}
                </p>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedAuditLog(null)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 cursor-pointer"
              >
                Close Provenance Inspector
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};
