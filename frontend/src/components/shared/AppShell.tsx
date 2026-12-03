import React, { useState, useRef, useEffect } from 'react';
import {
  Activity,
  Shield,
  Layers,
  FileCheck,
  TrendingUp,
  Database,
  CheckCircle,
  BarChart3,
  Search,
  Bell,
  Building2,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  FolderArchive,
  LogOut,
  GitBranch,
  Clock,
  FileText,
  AlertTriangle,
  GitCompare,
  SlidersHorizontal,
  Workflow,
  HelpCircle,
  ChevronDown,
  LayoutDashboard,
  X,
  Loader2,
  Boxes,
  FileSpreadsheet,
  Users,
  Factory,
  FlaskConical,
  Scale,
  UserCheck,
  Package,
  Wrench,
  BookOpen,
  GraduationCap,
  Truck,
  AlertOctagon,
  ShieldAlert,
  FileCheck2,
  ThermometerSnowflake,
  FilePieChart,
  Users2,
  Wind,
  FileKey,
  Cpu,
  TestTube2,
  FileBadge,
  Server,
  Bot
} from 'lucide-react';
import { UserInfo, api } from '../../lib/api';
import { RecordDetailModal } from '../../features/qms/RecordDetailModal';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  count?: number;
}

interface NavGroup {
  groupLabel: string;
  items: NavItem[];
}

interface AppShellProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  pendingApprovalsCount: number;
  user?: UserInfo | null;
  onLogout?: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentTab,
  onTabChange,
  pendingApprovalsCount,
  user,
  onLogout,
  children
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  // Search state & refs
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [eventResults, setEventResults] = useState<any[]>([]);
  const [docResults, setDocResults] = useState<any[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentTab]);

  // Global Ctrl+K / Cmd+K and click outside
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        searchInputRef.current?.blur();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Debounced live search across events and knowledge docs
  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      setEventResults([]);
      setDocResults([]);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const [eventsRes, docsRes] = await Promise.allSettled([
          api.getQualityEvents({ search: query, page_size: 5 }),
          api.getKnowledgeDocuments('ALL', query)
        ]);

        if (eventsRes.status === 'fulfilled') {
          setEventResults(eventsRes.value?.items || []);
        } else {
          setEventResults([]);
        }

        if (docsRes.status === 'fulfilled') {
          const rawDocs = docsRes.value;
          const docs = Array.isArray(rawDocs) ? rawDocs : (rawDocs?.documents || rawDocs?.items || []);
          setDocResults(docs.slice(0, 5));
        } else {
          setDocResults([]);
        }
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setSearchLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const navGroups: NavGroup[] = [
    {
      groupLabel: "QMS Analytics",
      items: [
        {
          id: 'qms-dashboard',
          label: 'Executive Dashboard',
          icon: BarChart3
        },
        {
          id: 'analytics-deviations',
          label: 'Deviations',
          icon: Shield
        },
        {
          id: 'analytics-investigations',
          label: 'Investigations',
          icon: GitBranch
        },
        {
          id: 'analytics-capas',
          label: 'CAPA',
          icon: CheckCircle
        },
        {
          id: 'analytics-changes',
          label: 'Change Control',
          icon: Layers
        }
      ]
    },
    {
      groupLabel: "Data Sources",
      items: [
        {
          id: 'data-sources-pdf',
          label: 'Document Ingestion',
          icon: FileText
        },
        {
          id: 'data-sources-records',
          label: 'Imported Records',
          icon: FolderArchive
        },
        {
          id: 'data-sources-trackwise',
          label: 'TrackWise Sync Adapter',
          icon: Server
        }
      ]
    },
    {
      groupLabel: "Advanced Analytics",
      items: [
        {
          id: 'advanced-variant-analysis',
          label: 'Variant Analysis',
          icon: GitCompare
        },
        {
          id: 'advanced-batch-variation',
          label: 'Batch Variation Analysis',
          icon: FileSpreadsheet
        },
        {
          id: 'advanced-oos-oot',
          label: 'OOS/OOT Analytical Review',
          icon: FlaskConical
        },
        {
          id: 'advanced-ai-rca',
          label: 'AI Investigation & RCA Engine',
          icon: Sparkles
        }
      ]
    },
    {
      groupLabel: "Knowledge",
      items: [
        {
          id: 'knowledge-center',
          label: 'Knowledge Center',
          icon: BookOpen
        }
      ]
    },
    {
      groupLabel: "Administration",
      items: [
        {
          id: 'admin-users-roles',
          label: 'Platform Users & Roles',
          icon: Users
        },
        {
          id: 'admin-audit-provenance',
          label: 'Audit & Data Provenance',
          icon: ShieldCheck
        },
        {
          id: 'admin-source-config',
          label: 'Source System Configuration',
          icon: Wrench
        },
        {
          id: 'admin-field-mapping',
          label: 'Extraction & Field Mapping',
          icon: SlidersHorizontal
        }
      ]
    }
  ];

  const allItems: NavItem[] = navGroups.flatMap(g => g.items);
  const currentTabObj = allItems.find(i => i.id === currentTab);
  const currentGroup = navGroups.find(g => g.items.some(i => i.id === currentTab));

  const matchingNavItems = searchQuery.trim()
    ? allItems.filter(item =>
        item.label.toLowerCase().includes(searchQuery.toLowerCase().trim())
      )
    : [];

  return (
    <div className="h-screen flex bg-slate-50 text-slate-800 overflow-hidden font-sans antialiased">
      
      {/* 1. Sleek Modern Enterprise Sidebar */}
      <aside
        className={`bg-white border-r border-slate-200/90 flex flex-col justify-between transition-all duration-200 z-30 shrink-0 h-full ${
          isCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-14 border-b border-slate-200/90 flex items-center justify-between px-3.5 shrink-0 bg-white">
            {isCollapsed ? (
              <button
                onClick={() => setIsCollapsed(false)}
                className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center hover:opacity-90 transition-opacity cursor-pointer mx-auto shadow-2xs"
                title="Expand Navigation"
              >
                <Shield className="w-4 h-4 text-white" />
              </button>
            ) : (
              <>
                <div className="flex items-center gap-2 overflow-hidden">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Shield className="w-4 h-4 text-white" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-slate-900 text-sm tracking-tight">
                        PharmaAI
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-50 text-blue-700 border border-blue-200/60 uppercase tracking-wider font-mono">
                        QMS
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-medium truncate">Quality Intelligence</p>
                  </div>
                </div>

                <button
                  onClick={() => setIsCollapsed(true)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Collapse sidebar"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Plant / Facility Scope Pill */}
          {!isCollapsed && (
            <div className="mx-3 mt-2.5 mb-1 p-2 rounded-lg bg-slate-50/90 border border-slate-200/80 shadow-2xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-blue-600" /> Facility Scope
                </span>
                <span className="flex items-center gap-1 text-[10px] text-emerald-600 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Online
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5 font-mono">
                Baddi Plant 1 (CDSCO Scope)
              </p>
            </div>
          )}

          {/* Navigation Items (Scrollable with proper padding) */}
          <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5">
            {navGroups.map((group, gIdx) => (
              <div key={gIdx} className="space-y-0.5">
                {!isCollapsed && (
                  <div className="px-2 pt-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 select-none">
                    {group.groupLabel}
                  </div>
                )}

                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentTab === item.id;

                    return (
                      <button
                        key={item.id}
                        onClick={() => onTabChange(item.id)}
                        title={isCollapsed ? item.label : undefined}
                        className={`w-full flex items-center transition-all duration-150 rounded-lg group relative cursor-pointer ${
                          isCollapsed ? 'justify-center p-2 my-0.5' : 'justify-between px-2.5 py-1.5 my-0.5'
                        } ${
                          isActive
                            ? 'bg-blue-50/90 text-blue-700 font-semibold shadow-2xs border-l-2 border-blue-600'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 font-medium'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'
                          }`} />
                          {!isCollapsed && (
                            <span className="truncate text-xs tracking-tight">{item.label}</span>
                          )}
                        </div>

                        {!isCollapsed && item.count !== undefined && item.count > 0 && (
                          <span className="px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-amber-500 text-white shrink-0 ml-1 shadow-2xs">
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modern Sidebar Footer / User Profile Card */}
        <div className="p-2.5 border-t border-slate-200/90 bg-slate-50/70 shrink-0">
          {!isCollapsed ? (
            <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
              <div className="flex items-center gap-2 overflow-hidden min-w-0 flex-1">
                <div
                  onClick={() => onTabChange('admin-users-roles')}
                  className="w-7 h-7 rounded-md bg-gradient-to-tr from-slate-800 to-slate-950 text-white font-bold text-xs flex items-center justify-center shrink-0 uppercase shadow-2xs cursor-pointer hover:ring-2 hover:ring-blue-400 transition-all"
                  title="Manage Roles & Personas"
                >
                  {user?.username ? user.username.substring(0, 2).toUpperCase() : 'QA'}
                </div>
                <div
                  onClick={() => onTabChange('admin-users-roles')}
                  className="truncate min-w-0 cursor-pointer flex-1 group"
                  title="Click to view Users, Roles & Permissions"
                >
                  <div className="text-xs font-semibold text-slate-900 leading-tight truncate group-hover:text-blue-600 transition-colors flex items-center justify-between">
                    <span>{user?.username || 'Admin'}</span>
                    <span className="text-[9px] text-blue-600 font-normal opacity-0 group-hover:opacity-100 transition-opacity">RBAC</span>
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                    <span className="truncate">{user?.role || 'System Administrator'}</span>
                  </div>
                </div>
              </div>

              {onLogout && (
                <button
                  onClick={onLogout}
                  className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-1">
              <div
                className="w-7 h-7 rounded-md bg-gradient-to-tr from-slate-800 to-slate-950 text-white font-bold text-xs flex items-center justify-center uppercase cursor-pointer shadow-2xs"
                title={`${user?.username || 'User'} (${user?.role || 'Admin'})`}
              >
                {user?.username ? user.username.substring(0, 2).toUpperCase() : 'QA'}
              </div>
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* 2. Main Enterprise Viewport */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-slate-50">
        
        {/* Modern Trending Top Navigation Bar with Proper Spacing */}
        <header className="h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 shrink-0 z-20 flex items-center justify-between px-6 shadow-2xs gap-4">
          
          {/* Left: Clean, Single-Line Breadcrumb */}
          <div className="flex items-center gap-2 text-xs shrink-0 whitespace-nowrap">
            <span className="text-slate-400 font-medium">QMS</span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-slate-900 text-xs">
              {currentTabObj?.label || 'Dashboard'}
            </span>
          </div>

          {/* Center: Flexible, Balanced & Fully Functional Search Bar */}
          <div ref={searchContainerRef} className="hidden md:flex items-center w-72 lg:w-96 relative shrink">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              placeholder="Search records, batches, SOPs... (Ctrl+K)"
              className="w-full bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200/90 rounded-full pl-10 pr-14 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all shadow-2xs"
            />
            {searchQuery ? (
              <button
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-medium text-slate-400 bg-white border border-slate-200 rounded px-1.5 py-0.2 shadow-2xs select-none">
                Ctrl K
              </kbd>
            )}

            {/* Interactive Search Results Dropdown */}
            {isSearchOpen && (
              <div className="absolute left-0 top-full mt-2 w-[420px] lg:w-[480px] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-slate-100 text-xs">
                {/* Empty Query: Quick Navigation */}
                {!searchQuery.trim() && (
                  <div className="p-2 space-y-1">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Quick Jump to Page
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {allItems.slice(0, 8).map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            onClick={() => {
                              onTabChange(item.id);
                              setIsSearchOpen(false);
                            }}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition-colors text-left cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5 text-slate-400" />
                            <span className="truncate font-medium">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Has Query: Live Search Results */}
                {searchQuery.trim() && (
                  <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
                    {searchLoading && (
                      <div className="p-4 flex items-center justify-center gap-2 text-slate-500 text-xs">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        <span>Searching QMS records & knowledge documents...</span>
                      </div>
                    )}

                    {/* 1. Matching Navigation Items */}
                    {matchingNavItems.length > 0 && (
                      <div className="p-2 space-y-0.5">
                        <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Navigation Pages
                        </div>
                        {matchingNavItems.map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              onClick={() => {
                                onTabChange(item.id);
                                setIsSearchOpen(false);
                                setSearchQuery('');
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition-colors text-left group cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Icon className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
                                <span className="font-medium truncate">{item.label}</span>
                              </div>
                              <span className="text-[10px] text-slate-400 group-hover:text-blue-600 font-medium">Open →</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* 2. Matching Quality Events */}
                    {!searchLoading && eventResults.length > 0 && (
                      <div className="p-2 space-y-0.5">
                        <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                          <span>Quality Events</span>
                          <span className="font-mono text-slate-400">{eventResults.length} found</span>
                        </div>
                        {eventResults.map((event) => (
                          <button
                            key={event.id}
                            onClick={() => {
                              setSelectedEventId(event.id);
                              setIsSearchOpen(false);
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-blue-50/60 text-left group transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-blue-700 text-[11px]">{event.event_no}</span>
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                                  event.severity === 'Critical' ? 'bg-red-50 text-red-700 border border-red-200' :
                                  event.severity === 'Major' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                  'bg-blue-50 text-blue-700 border border-blue-200'
                                }`}>
                                  {event.severity}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono truncate">
                                  {event.batch_no || event.product_name || event.department}
                                </span>
                              </div>
                              <p className="text-xs text-slate-800 font-medium truncate mt-0.5">{event.title}</p>
                            </div>
                            <span className="text-[10px] text-blue-600 font-semibold shrink-0 group-hover:underline">Inspect →</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* 3. Matching Knowledge Documents */}
                    {!searchLoading && docResults.length > 0 && (
                      <div className="p-2 space-y-0.5">
                        <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                          <span>Knowledge Center Documents</span>
                          <span className="font-mono text-slate-400">{docResults.length} found</span>
                        </div>
                        {docResults.map((doc) => (
                          <button
                            key={doc.id || doc.filename}
                            onClick={() => {
                              onTabChange('knowledge-center');
                              setIsSearchOpen(false);
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-blue-50/60 text-left group transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-1.5">
                                <FolderArchive className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="font-semibold text-slate-800 truncate text-xs">{doc.filename || doc.title}</span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-medium block truncate mt-0.5">
                                {doc.category || 'Regulatory'} • {doc.chunk_count || 0} chunks
                              </span>
                            </div>
                            <span className="text-[10px] text-blue-600 font-semibold shrink-0 group-hover:underline">View in Docs →</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* No Results */}
                    {!searchLoading && matchingNavItems.length === 0 && eventResults.length === 0 && docResults.length === 0 && (
                      <div className="p-6 text-center text-slate-400">
                        <p className="text-xs font-semibold text-slate-600">No records found for "{searchQuery}"</p>
                        <p className="text-[11px] text-slate-400 mt-1">Search by Event # (e.g. DEV-2026), Batch number, Product, or SOP title.</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Dropdown Footer */}
                <div className="px-3 py-1.5 bg-slate-50 flex items-center justify-between text-[10px] text-slate-400">
                  <span>Live QMS & Knowledge Search</span>
                  <span>Press <kbd className="px-1 py-0.2 bg-white border border-slate-200 rounded font-mono">ESC</kbd> to close</span>
                </div>
              </div>
            )}
          </div>

          {/* Right: Regulatory Status & Clean Icon Actions (No Overcrowding) */}
          <div className="flex items-center gap-3 shrink-0">
            {/* CDSCO Schedule M Compact Micro-Badge */}
            <div className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 rounded-full whitespace-nowrap shadow-2xs">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>Schedule M</span>
            </div>

            {/* Approvals Bell */}
            <button
              onClick={() => onTabChange('approvals')}
              className="relative p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Approvals & Tasks"
            >
              <Bell className="w-4 h-4" />
              {pendingApprovalsCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
              )}
            </button>

            {/* Docs / Knowledge Center Quick Icon */}
            <button
              onClick={() => onTabChange('knowledge-center')}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Knowledge Center & Docs"
            >
              <FolderArchive className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Dynamic Scrollable Page Content */}
        <div ref={mainScrollRef} className="flex-1 overflow-y-auto">
          <main className="p-4 sm:p-5 max-w-7xl w-full mx-auto space-y-4">
            {children}
          </main>
        </div>

      </div>

      {/* Global Event Inspection Detail Modal from Command Search */}
      {selectedEventId && (
        <RecordDetailModal
          eventId={selectedEventId}
          onClose={() => setSelectedEventId(null)}
        />
      )}
    </div>
  );
};
