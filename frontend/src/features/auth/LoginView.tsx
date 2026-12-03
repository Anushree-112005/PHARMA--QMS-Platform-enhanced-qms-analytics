import React, { useState } from 'react';
import {
  Bot,
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  Database,
  Layers,
  Shield,
  FileCheck,
  TrendingUp,
  Activity,
  CheckCircle,
  FileText,
  Search,
  ClipboardList,
  Wrench,
  FlaskConical
} from 'lucide-react';
import { api, UserInfo } from '../../lib/api';

interface LoginViewProps {
  onLogin: (user: UserInfo) => void;
}

interface DemoAccount {
  username: string;
  password: string;
  role: string;
  label: string;
  desc: string;
  badge: string;
  badgeColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRESET_ACCOUNTS: DemoAccount[] = [
  {
    username: 'admin',
    password: 'adminpassword',
    role: 'System Administrator',
    label: 'System Administrator',
    desc: 'IT Infrastructure, user permissions & full system administration',
    badge: 'Admin',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    icon: Activity
  },
  {
    username: 'md_admin',
    password: 'adminpassword',
    role: 'Master Data Admin',
    label: 'QMS Master Data Admin',
    desc: 'Products, materials, equipment, lines & STP configuration',
    badge: 'Master Data',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Database
  },
  {
    username: 'batch_coord',
    password: 'batchpassword',
    role: 'Batch Coordinator',
    label: 'Production Coordinator',
    desc: 'Batch manufacturing runs, eBMR execution & process logging',
    badge: 'Manufacturing',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Layers
  },
  {
    username: 'qc_analyst',
    password: 'qcpassword',
    role: 'QC Analyst',
    label: 'QC Analyst / Lab Specialist',
    desc: 'Raw data sheets, testing executions, OOS/OOT logging',
    badge: 'QC Lab',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: FlaskConical
  },
  {
    username: 'qc_reviewer',
    password: 'qcpassword',
    role: 'QC Reviewer',
    label: 'QC Reviewer / Validator',
    desc: 'Analytical review, system suitability verification & signoff',
    badge: 'QC Review',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    icon: CheckCircle
  },
  {
    username: 'qa_officer',
    password: 'qapassword',
    role: 'QA Officer',
    label: 'QA Officer / Coordinator',
    desc: 'Deviation intake, triage, initial containment & notifications',
    badge: 'QA Ops',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: Shield
  },
  {
    username: 'investigator',
    password: 'invpassword',
    role: 'Investigator',
    label: 'Lead RCA Investigator',
    desc: 'Fishbone 6M, 5-Why root-cause trees & investigation reports',
    badge: 'Investigator',
    badgeColor: 'bg-orange-50 text-orange-700 border-orange-200',
    icon: Search
  },
  {
    username: 'capa_owner',
    password: 'capapassword',
    role: 'CAPA Owner',
    label: 'CAPA Action Item Owner',
    desc: 'Corrective & preventive actions, implementation evidence',
    badge: 'CAPA Owner',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: ClipboardList
  },
  {
    username: 'qa_manager',
    password: 'mgrpassword',
    role: 'QA Manager',
    label: 'QA Manager / Authorized Approver',
    desc: 'Final QA approval, extension signoff & batch release authorization',
    badge: 'QA Head',
    badgeColor: 'bg-red-50 text-red-700 border-red-200',
    icon: ShieldCheck
  },
  {
    username: 'doc_ctrl',
    password: 'docpassword',
    role: 'Document Controller',
    label: 'Document Controller',
    desc: 'Controlled documents, SOP lifecycle & regulatory change reviews',
    badge: 'Doc Control',
    badgeColor: 'bg-slate-50 text-slate-700 border-slate-200',
    icon: FileText
  },
  {
    username: 'compliance_auditor',
    password: 'auditorpassword',
    role: 'Compliance Auditor',
    label: 'Compliance Auditor / Inspector',
    desc: 'Read-only GxP records, audit trails, and 21 CFR Part 11 logs',
    badge: 'GxP Inspector',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: ShieldCheck
  }
];

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('adminpassword');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeAccount = PRESET_ACCOUNTS.find(
    (a) => a.username.toLowerCase() === username.toLowerCase()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password.trim()) {
      setError('Please provide both username and password.');
      return;
    }

    try {
      setLoading(true);
      const res = await api.login(username.trim(), password);
      onLogin({
        username: res.username,
        role: res.user_role
      });
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPreset = (acc: DemoAccount) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError(null);
  };

  return (
    <div className="w-full min-h-screen lg:h-screen flex flex-col lg:flex-row bg-slate-950 font-sans selection:bg-brand-500 selection:text-white overflow-x-hidden overflow-y-auto lg:overflow-hidden">
      {/* LEFT PANEL: Enterprise Branding & Domain Capabilities (Zero outer margin, full-bleed) */}
      <div className="w-full lg:w-5/12 xl:w-5/12 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 p-6 sm:p-10 lg:p-14 text-white flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10 relative overflow-hidden shrink-0">
        {/* Subtle ambient lighting */}
        <div className="absolute -top-32 -left-32 w-80 h-80 bg-brand-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-80 h-80 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="space-y-6 relative z-10">
          {/* Logo & Platform Name */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 via-brand-500 to-indigo-500 flex items-center justify-center text-white shadow-xl shadow-brand-500/25 shrink-0">
              <Bot className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-white text-lg tracking-tight">
                  Pharma Intelligence
                </span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-brand-500/20 text-brand-300 border border-brand-400/30 uppercase">
                  PRO
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono tracking-tight -mt-0.5">
                Quality Management Demonstration
              </p>
            </div>
          </div>

          {/* GxP Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-brand-300 font-medium backdrop-blur-md">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>21 CFR Part 11 Electronic Records & Signatures</span>
          </div>

          {/* Description */}
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            Enterprise pharmaceutical Quality Management System (QMS AI Dashboard) and Specification-Based Multi-Document Variant Analysis suite.
          </p>

          {/* 3 Domain Capability Highlights (Techstack-free, purely pharmaceutical domain) */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3 text-xs text-slate-300 bg-white/5 p-3 rounded-2xl border border-white/5 backdrop-blur-xs">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="truncate">
                <div className="font-semibold text-white">Pharmaceutical QMS AI Dashboard</div>
                <div className="text-[11px] text-slate-400">Deviations, Investigations/OOS, RCA & CAPA</div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-300 bg-white/5 p-3 rounded-2xl border border-white/5 backdrop-blur-xs">
              <div className="w-8 h-8 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="truncate">
                <div className="font-semibold text-white">Multi-Document Variant Analysis</div>
                <div className="text-[11px] text-slate-400">PDF & Word Baseline Specification Comparison</div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-300 bg-white/5 p-3 rounded-2xl border border-white/5 backdrop-blur-xs">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="truncate">
                <div className="font-semibold text-white">21 CFR Part 11 Electronic Governance</div>
                <div className="text-[11px] text-slate-400">Electronic Signatures, Effectiveness & Audit Trail</div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Status (Techstack-free) */}
        <div className="pt-6 mt-6 border-t border-white/10 flex items-center justify-between text-xs text-slate-400 relative z-10 font-mono">
          <div className="flex items-center gap-2 text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
            <span>4 Agents Operational</span>
          </div>
          <span>v1.0.0 Enterprise</span>
        </div>
      </div>

      {/* RIGHT PANEL: Sign-In Form & Role Selection (Full height, edge-to-edge, zero outer margins) */}
      <div className="w-full lg:w-7/12 xl:w-7/12 bg-white flex flex-col justify-center items-center p-6 sm:p-12 lg:p-16 overflow-y-auto">
        <div className="w-full max-w-lg space-y-6">
          {/* Header */}
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Sign In to Workspace
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Enter your enterprise credentials or click a pre-configured role below.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span className="flex-1 font-medium">{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="login-username" className="text-xs font-bold text-slate-700 uppercase tracking-wider">Username</label>
                {activeAccount && (
                  <span className="text-[11px] font-mono text-brand-600 font-semibold">
                    Role: {activeAccount.role}
                  </span>
                )}
              </div>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  autoComplete="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white focus:border-brand-500 transition-all font-medium"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="text-xs font-bold text-slate-700 uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  autoComplete="current-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white focus:border-brand-500 transition-all font-medium"
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-gradient-to-r from-brand-600 via-indigo-600 to-indigo-700 hover:from-brand-500 hover:to-indigo-600 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-brand-500/20 hover:shadow-brand-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Sign In to Quality Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Accounts Selection */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Select GxP Role Account ({PRESET_ACCOUNTS.length} Roles)
              </span>
              <span className="text-[11px] text-brand-600 font-semibold">1-Click Sign In Prep</span>
            </div>

            {/* All 11 GxP Role Accounts cleanly scrollable in 2-column grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[290px] overflow-y-auto pr-1 scrollbar-thin">
              {PRESET_ACCOUNTS.map((acc, index) => {
                const isSelected = username.toLowerCase() === acc.username.toLowerCase();
                const Icon = acc.icon;
                const isLastOdd = index === PRESET_ACCOUNTS.length - 1 && PRESET_ACCOUNTS.length % 2 !== 0;

                return (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => handleSelectPreset(acc)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      isLastOdd ? 'sm:col-span-2' : ''
                    } ${
                      isSelected
                        ? 'border-brand-500 bg-brand-50/70 shadow-sm ring-1 ring-brand-500'
                        : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="truncate flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {acc.label}
                        </span>
                        <span className={`text-[8.5px] px-1 py-0.2 rounded-full font-bold border shrink-0 ${acc.badgeColor}`}>
                          {acc.badge}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate -mt-0.5 font-mono">
                        {acc.username} · {acc.role}
                      </div>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer note without techstack mentions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>Development demonstration · not validated</span>
            <span className="font-mono">Quality audit history</span>
          </div>
        </div>
      </div>
    </div>
  );
};
