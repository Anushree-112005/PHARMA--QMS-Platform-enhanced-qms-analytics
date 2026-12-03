import React from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Lock,
  UserCheck,
  Users,
  Info
} from 'lucide-react';

export const PlatformRolesView: React.FC = () => {
  const roles = [
    {
      role: 'System Administrator',
      desc: 'Platform infrastructure, DB connections, API keys, and pipeline configuration.',
      permissions: {
        pdfIngest: true,
        trackwiseSync: true,
        viewAnalytics: true,
        conductRCA: true,
        qaValidate: true,
        viewAudit: true,
        adminConfig: true
      }
    },
    {
      role: 'Quality Assurance Director',
      desc: 'Executive quality oversight, global KPI reconciliation, and regulatory export sign-off.',
      permissions: {
        pdfIngest: false,
        trackwiseSync: false,
        viewAnalytics: true,
        conductRCA: true,
        qaValidate: true,
        viewAudit: true,
        adminConfig: false
      }
    },
    {
      role: 'QA Analysis Reviewer',
      desc: 'Authorized to review, endorse, and formally validate completed AI Root Cause analyses.',
      permissions: {
        pdfIngest: false,
        trackwiseSync: false,
        viewAnalytics: true,
        conductRCA: true,
        qaValidate: true,
        viewAudit: true,
        adminConfig: false
      }
    },
    {
      role: 'Lead Investigator',
      desc: 'Conducts interactive AI RCA sessions, generates fishbone diagrams, drafts summaries.',
      permissions: {
        pdfIngest: true,
        trackwiseSync: false,
        viewAnalytics: true,
        conductRCA: true,
        qaValidate: false,
        viewAudit: true,
        adminConfig: false
      }
    },
    {
      role: 'Data Integration Specialist',
      desc: 'Uploads and validates PDF quality batches, reviews OCR extraction, monitors TrackWise sync.',
      permissions: {
        pdfIngest: true,
        trackwiseSync: true,
        viewAnalytics: true,
        conductRCA: false,
        qaValidate: false,
        viewAudit: false,
        adminConfig: false
      }
    },
    {
      role: 'Manufacturing Reviewer',
      desc: 'Operational personnel reviewing deviation trends and batch variation for their units.',
      permissions: {
        pdfIngest: false,
        trackwiseSync: false,
        viewAnalytics: true,
        conductRCA: false,
        qaValidate: false,
        viewAudit: false,
        adminConfig: false
      }
    },
    {
      role: 'Auditor (Read-Only)',
      desc: 'Regulatory inspector or internal auditor with read-only view of immutable ALCOA+ audit trails.',
      permissions: {
        pdfIngest: false,
        trackwiseSync: false,
        viewAnalytics: true,
        conductRCA: false,
        qaValidate: false,
        viewAudit: true,
        adminConfig: false
      }
    }
  ];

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
              Platform Roles & Access Governance
            </h1>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-2xl">
            Realigned 7-role pharmaceutical analytics access framework. Enforces strict segregation of duties between
            data ingestion, root-cause investigation, and formal QA analytical sign-off.
          </p>
        </div>

        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-center gap-2">
          <Lock className="w-4 h-4 text-blue-600" />
          <span className="text-slate-700 font-semibold">7 Confirmed Platform Roles</span>
        </div>
      </div>

      {/* Segregation of Duties Callout */}
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs text-blue-900 space-y-1">
          <span className="font-bold text-blue-950">GxP Segregation of Duties Guarantee:</span>
          <p className="leading-relaxed">
            Users with the <span className="font-bold text-slate-900">Investigator</span> role can initiate sessions and draft
            root-cause analyses, but cannot authorize the final QA Validation. Only designated <span className="font-bold text-slate-900">QA Analysis Reviewers</span> possess
            validation authority, and backend enforcement strictly blocks self-approvals.
          </p>
        </div>
      </div>

      {/* Permissions Matrix Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            RBAC Permission Authority Matrix
          </h3>
          <span className="text-[11px] text-slate-500 font-mono">21 CFR Part 11 Compliant</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Role Name</th>
                <th className="py-3 px-4 text-center">PDF Ingestion</th>
                <th className="py-3 px-4 text-center">TrackWise Sync</th>
                <th className="py-3 px-4 text-center">View Analytics</th>
                <th className="py-3 px-4 text-center">Conduct RCA</th>
                <th className="py-3 px-4 text-center">QA Validation</th>
                <th className="py-3 px-4 text-center">Audit Provenance</th>
                <th className="py-3 px-4 text-center">Admin Config</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roles.map((r) => (
                <tr key={r.role} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-4">
                    <span className="font-bold text-slate-900 block">{r.role}</span>
                    <span className="text-[11px] text-slate-500 max-w-sm block">{r.desc}</span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {r.permissions.pdfIngest ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {r.permissions.trackwiseSync ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {r.permissions.viewAnalytics ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {r.permissions.conductRCA ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {r.permissions.qaValidate ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {r.permissions.viewAudit ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {r.permissions.adminConfig ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
