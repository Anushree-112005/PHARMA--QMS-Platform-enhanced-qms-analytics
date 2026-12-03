import React, { useState } from 'react';
import {
  Server,
  Save,
  CheckCircle2,
  Lock,
  Database,
  Sliders,
  FileCheck
} from 'lucide-react';

export const SourceSystemConfigView: React.FC = () => {
  const [config, setConfig] = useState({
    twBaseUrl: 'https://trackwise-gateway.internal.pharma.corp/api/v2/records',
    twAuthType: 'OAUTH_MTLS',
    twClientId: 'client-pharmaai-read-analytics',
    twSyncInterval: 240, // 4 hours in minutes
    pdfMaxFileSizeMb: 25,
    confidenceCutoff: 85.0,
    hashDeduplication: true
  });

  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
              <Server className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Source System & Ingestion Configuration
            </h1>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-2xl">
            Configure external QMS connectors, document parser thresholds, security parameters, and automated read-only sync intervals.
          </p>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Save Configuration
        </button>
      </div>

      {saved && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Source system parameters updated and applied to active ingestion listeners.
        </div>
      )}

      {/* TrackWise Adapter Configuration */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-5 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-600" />
              TrackWise® Read-Only REST Connector
            </h3>
            <p className="text-xs text-slate-500">Inbound external QMS synchronization endpoint settings</p>
          </div>
          <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold flex items-center gap-1">
            <Lock className="w-3 h-3" /> Read-Only Enforced
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="text-slate-600 font-semibold block mb-1">API Base Endpoint URL</label>
            <input
              type="text"
              value={config.twBaseUrl}
              onChange={(e) => setConfig({ ...config, twBaseUrl: e.target.value })}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono text-xs focus:bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-slate-600 font-semibold block mb-1">Authentication Method</label>
            <select
              value={config.twAuthType}
              onChange={(e) => setConfig({ ...config, twAuthType: e.target.value })}
              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="OAUTH_MTLS">OAuth 2.0 Client Credentials + Mutual TLS</option>
              <option value="BEARER_TOKEN">Dedicated Service Account Bearer Token</option>
            </select>
          </div>

          <div>
            <label className="text-slate-600 font-semibold block mb-1">Authorized Client Identifier</label>
            <input
              type="text"
              value={config.twClientId}
              onChange={(e) => setConfig({ ...config, twClientId: e.target.value })}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono text-xs focus:bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-slate-600 font-semibold block mb-1">Automated Sync Polling Interval (Minutes)</label>
            <input
              type="number"
              value={config.twSyncInterval}
              onChange={(e) => setConfig({ ...config, twSyncInterval: Number(e.target.value) })}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:bg-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* PDF Parser & AI Extraction Engine Configuration */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-5 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-600" />
              PDF Extraction Engine & Confidence Thresholds
            </h3>
            <p className="text-xs text-slate-500">Settings governing unstructured text parsing and field extraction validation</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="text-slate-600 font-semibold block mb-1">Max Upload File Size (MB)</label>
            <input
              type="number"
              value={config.pdfMaxFileSizeMb}
              onChange={(e) => setConfig({ ...config, pdfMaxFileSizeMb: Number(e.target.value) })}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-slate-600 font-semibold block mb-1">Auto-Validation Confidence Cutoff (%)</label>
            <input
              type="number"
              value={config.confidenceCutoff}
              onChange={(e) => setConfig({ ...config, confidenceCutoff: Number(e.target.value) })}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:bg-white focus:outline-none focus:border-blue-500"
            />
            <span className="text-[10px] text-slate-500 mt-1 block">Extractions below this threshold require manual analyst sign-off</span>
          </div>

          <div className="flex flex-col justify-center">
            <span className="text-slate-600 font-semibold block mb-2">SHA-256 Deduplication</span>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.hashDeduplication}
                onChange={(e) => setConfig({ ...config, hashDeduplication: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs font-medium">Prevent duplicate document uploads</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
