import React, { useState, useEffect } from 'react';
import {
  Users,
  Shield,
  Key,
  Building2,
  CheckCircle,
  AlertTriangle,
  UserCheck,
  Search,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Lock,
  ArrowRight,
  ShieldAlert,
  Info,
  Check,
  X,
  Mail,
  UserPlus
} from 'lucide-react';
import { api, UserInfo } from '../../../lib/api';
import { toast, dialog } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

interface UsersRolesPermissionsViewProps {
  onNavigateTab?: (tab: string) => void;
  currentUser?: UserInfo | null;
  onSwitchUser?: (username: string) => void;
}

const DEFAULT_DEPARTMENTS = [
  'Quality Assurance',
  'Quality Control',
  'Manufacturing / Operations',
  'Regulatory Affairs',
  'Engineering & Facilities',
  'Supply Chain & Warehouse',
  'IT & Systems Infrastructure'
];

export const UsersRolesPermissionsView: React.FC<UsersRolesPermissionsViewProps> = ({
  onNavigateTab,
  currentUser,
  onSwitchUser
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'matrix'>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [matrixData, setMatrixData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  // Create User Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('password123');
  const [newRole, setNewRole] = useState('QC Analyst / Lab Analyst');
  const [newDept, setNewDept] = useState('Quality Control');
  const [newEmail, setNewEmail] = useState('');
  const [newStatus, setNewStatus] = useState('ACTIVE');
  const [creatingUser, setCreatingUser] = useState(false);

  // Edit User Modal State
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [savingUser, setSavingUser] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [uList, mData] = await Promise.all([
        api.getUsersList(),
        api.getRolesMatrix()
      ]);
      setUsers(uList || []);
      setMatrixData(mData || null);
      if (mData?.roles?.length && !newRole) {
        setNewRole(mData.roles[0]);
      }
      setLoading(false);
    } catch (err: any) {
      toast.error('Failed to load user and permissions data: ' + err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setNewFullName('');
    setNewUsername('');
    setNewPassword('password123');
    setNewRole(matrixData?.roles?.[3] || 'QC Analyst / Lab Analyst');
    setNewDept('Quality Control');
    setNewEmail('');
    setNewStatus('ACTIVE');
    setIsCreateOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = newUsername.trim().toLowerCase();
    if (!cleanUsername) {
      toast.error('Username is required.');
      return;
    }
    if (!newFullName.trim()) {
      toast.error('Full Name is required.');
      return;
    }

    try {
      setCreatingUser(true);
      const payload = {
        username: cleanUsername,
        full_name: newFullName.trim(),
        password: newPassword.trim() || 'password123',
        role: newRole,
        department: newDept,
        email: newEmail.trim() || `${cleanUsername}@pharma.ai`,
        status: newStatus
      };

      await api.updateUserAccount(payload);
      setCreatingUser(false);
      setIsCreateOpen(false);
      toast.success(`User account "${cleanUsername}" created successfully!`);
      loadData();
    } catch (err: any) {
      setCreatingUser(false);
      toast.error('Failed to create user account: ' + err.message);
    }
  };

  const handleOpenEdit = (u: any) => {
    setEditingUser(u);
    setEditRole(u.role);
    setEditDept(u.department || 'Quality Assurance');
    setEditStatus(u.status || 'ACTIVE');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      setSavingUser(true);
      await api.updateUserAccount({
        username: editingUser.username,
        role: editRole,
        department: editDept,
        status: editStatus
      });
      setSavingUser(false);
      setEditingUser(null);
      toast.success(`Account ${editingUser.username} updated.`);
      loadData();
    } catch (err: any) {
      setSavingUser(false);
      toast.error('Error updating user: ' + err.message);
    }
  };

  const handleQuickSwitch = async (u: any) => {
    const ok = await dialog.confirm({
      title: 'Switch Active Role Persona',
      message: `Switch active session to "${u.full_name}" (${u.role})? This allows real-time verification of role-based permissions.`,
      confirmText: 'Switch Persona',
      variant: 'primary'
    });
    if (!ok) return;

    try {
      const password = u.username === 'admin' ? 'adminpassword'
        : u.username === 'qa_manager' ? 'mgrpassword'
        : u.username === 'qa_officer' ? 'qapassword'
        : u.username === 'qc_analyst' ? 'qcpassword'
        : u.username === 'investigator' ? 'invpassword'
        : u.username === 'batch_coord' ? 'batchpassword'
        : u.username === 'capa_owner' ? 'capapassword'
        : u.username === 'doc_ctrl' ? 'docpassword'
        : u.username === 'compliance_auditor' ? 'auditorpassword'
        : 'adminpassword';

      await api.login(u.username, password);
      toast.success(`Switched active user to ${u.full_name} (${u.role})`);
      window.location.reload();
    } catch (err: any) {
      toast.error('Switch user failed: ' + err.message);
    }
  };

  const filteredUsers = users.filter(u => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (u.full_name || '').toLowerCase().includes(q);
      const matchUser = (u.username || '').toLowerCase().includes(q);
      const matchRole = (u.role || '').toLowerCase().includes(q);
      const matchDept = (u.department || '').toLowerCase().includes(q);
      if (!matchName && !matchUser && !matchRole && !matchDept) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* 1. Header with Direct User Creation Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Platform Users & GxP Access Governance
            </h1>
            <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 font-mono">
              21 CFR Part 11 Scope
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-3xl">
            Create and maintain enterprise user credentials, department assignments, and enforce the 10 Core GxP Roles with segregation of duties and audit traceability.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Create New User
          </button>

          {/* Sub-Tab Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => setActiveSubTab('users')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                activeSubTab === 'users'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              User Accounts ({users.length})
            </button>
            <button
              onClick={() => setActiveSubTab('matrix')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                activeSubTab === 'matrix'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GxP Access Matrix
            </button>
          </div>
        </div>
      </div>

      {activeSubTab === 'users' && (
        <>
          {/* Active User Banner */}
          {currentUser && (
            <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 text-slate-800 rounded-xl flex items-center justify-between shadow-2xs text-xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold font-mono text-xs shadow-2xs">
                  {currentUser.username.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-slate-900">
                    Active Session: <span className="text-blue-700">{currentUser.username}</span> ({currentUser.role})
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Assigned: Quality Assurance · Security Context: Authenticated GxP Operator
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] uppercase font-bold border border-emerald-200">
                Online Session
              </span>
            </div>
          )}

          {/* Search & Role Filter Bar */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="relative flex-1 w-full md:max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search accounts by name, username, role, or department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <span className="text-xs text-slate-500 whitespace-nowrap">Filter Role:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-hidden cursor-pointer shadow-2xs"
              >
                <option value="ALL">All Roles ({users.length})</option>
                {matrixData?.roles?.map((r: string) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <button
                onClick={loadData}
                className="p-1.5 border border-slate-200 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 cursor-pointer transition shadow-2xs"
                title="Refresh user list"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">GxP Core Role</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Loading user accounts...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No user accounts found matching your query.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isCurrent = currentUser?.username === u.username;
                    return (
                      <tr key={u.id || u.username} className={`hover:bg-slate-50/80 transition-colors ${isCurrent ? 'bg-blue-50/30' : ''}`}>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {u.username}
                          {isCurrent && (
                            <span className="ml-2 px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 text-blue-700 font-sans uppercase">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">
                          {u.full_name}
                        </td>
                        <td className="py-3 px-4 font-medium">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            u.role === 'QA Manager / Authorized Approver' || u.role?.includes('Manager')
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : u.role === 'System Administrator' || u.role?.includes('Admin')
                              ? 'bg-slate-800 text-white'
                              : u.role?.includes('Auditor')
                              ? 'bg-slate-100 text-slate-600 border border-slate-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {u.department}
                        </td>
                        <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                          {u.email}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}>
                            {u.status || 'ACTIVE'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {!isCurrent ? (
                              <button
                                onClick={() => handleQuickSwitch(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs cursor-pointer transition-colors shadow-2xs"
                                title="Switch session to this role persona"
                              >
                                <UserCheck className="w-3 h-3" />
                                Test Role
                              </button>
                            ) : (
                              <span className="text-slate-400 text-xs italic pr-2">Your Account</span>
                            )}
                            <button
                              onClick={() => handleOpenEdit(u)}
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer transition"
                            >
                              Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* GxP Access Matrix Tab */}
      {activeSubTab === 'matrix' && matrixData && (
        <div className="space-y-4">
          <div className="p-3.5 bg-white border border-slate-200/90 rounded-xl text-xs text-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
            <span className="font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600" />
              GxP Authority & Segregation of Duties Legend:
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">Manage</span>
              <span className="text-slate-400 text-[10px]">Create/Modify</span>
              <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold text-[10px]">Work</span>
              <span className="text-slate-400 text-[10px]">Execute Tasks</span>
              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">Submit</span>
              <span className="text-slate-400 text-[10px]">Submit Review</span>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">Review</span>
              <span className="text-slate-400 text-[10px]">Peer Check</span>
              <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold text-[10px]">Approve</span>
              <span className="text-slate-400 text-[10px]">Final Signoff</span>
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[10px]">Read</span>
              <span className="text-slate-400 text-[10px]">Read-Only</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl overflow-x-auto shadow-xs">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/90 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                  <th className="py-3 px-4 sticky left-0 bg-slate-50/90 z-10 border-r border-slate-200">
                    Module / Regulatory Function
                  </th>
                  {matrixData.roles.map((r: string) => (
                    <th key={r} className="py-3 px-3 text-center min-w-[120px]">
                      {r.replace(" / Authorized Approver", "").replace(" / Read-Only User", "").replace(" / Lab Analyst", "").replace(" / QMS Coordinator", "").replace(" / Batch Coordinator", "").replace(" / CAPA Action Owner", "")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {Object.entries(matrixData.matrix || {}).map(([moduleName, roleMap]: [string, any]) => (
                  <tr key={moduleName} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-200">
                      {moduleName}
                    </td>
                    {matrixData.roles.map((r: string) => {
                      const perm = roleMap[r] || '—';
                      const pLower = perm.toLowerCase();
                      const isApprove = pLower.includes('approve') || pLower.includes('sign');
                      const isManage = pLower.includes('manage');
                      const isWork = pLower.includes('work') || pLower.includes('create');
                      const isSubmit = pLower.includes('submit');
                      const isReview = pLower.includes('review');
                      const isCoord = pLower.includes('coordinate');
                      const isAdmin = pLower.includes('admin');
                      const isRead = pLower.includes('read');

                      return (
                        <td key={r} className="py-2.5 px-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                            isApprove
                              ? 'bg-purple-100 text-purple-800 border border-purple-200'
                              : isManage
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : isSubmit
                              ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                              : isCoord
                              ? 'bg-teal-100 text-teal-800 border border-teal-200'
                              : isAdmin
                              ? 'bg-slate-900 text-white'
                              : isWork
                              ? 'bg-blue-100 text-blue-800 border border-blue-200'
                              : isReview
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : isRead
                              ? 'bg-slate-100 text-slate-700 border border-slate-200'
                              : 'text-slate-300'
                          }`}>
                            {perm}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE NEW USER MODAL */}
      {isCreateOpen && (
        <ModalOverlay label="Create New Platform User" onClose={() => setIsCreateOpen(false)}>
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200">
                  <UserPlus className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Create New Enterprise User Account
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Provisions active credentials, GxP core role, and department alignment.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newFullName}
                    onChange={(e) => {
                      setNewFullName(e.target.value);
                      if (!newEmail && e.target.value.trim()) {
                        const slug = e.target.value.trim().toLowerCase().replace(/\s+/g, '.');
                        setNewEmail(`${slug}@pharma.ai`);
                      }
                    }}
                    placeholder="e.g. Dr. Jane Smith"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Username <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="e.g. jsmith"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-slate-900 bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Default / Temporary Password
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg font-mono text-slate-900 bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="username@pharma.ai"
                      className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  GxP Core Role Assignment <span className="text-rose-500">*</span>
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
                >
                  {matrixData?.roles?.map((r: string) => (
                    <option key={r} value={r}>{r}</option>
                  )) || (
                    <>
                      <option value="System Administrator">System Administrator</option>
                      <option value="QA Manager / Authorized Approver">QA Manager / Authorized Approver</option>
                      <option value="QA Officer / Specialist">QA Officer / Specialist</option>
                      <option value="QC Analyst / Lab Analyst">QC Analyst / Lab Analyst</option>
                      <option value="Lead Investigator">Lead Investigator</option>
                      <option value="Production / Batch Coordinator">Production / Batch Coordinator</option>
                      <option value="CAPA Action Owner">CAPA Action Owner</option>
                      <option value="Document Controller">Document Controller</option>
                      <option value="Compliance Auditor / Read-Only User">Compliance Auditor / Read-Only User</option>
                    </>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Assigned Department <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
                  >
                    {DEFAULT_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Account Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-medium cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer disabled:opacity-50 shadow-xs transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {creatingUser ? 'Provisioning...' : 'Provision User Account'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <ModalOverlay label="Edit User Account" onClose={() => setEditingUser(null)}>
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Edit Account: {editingUser.username}
                </h3>
              </div>
              <button
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  disabled
                  value={editingUser.full_name}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 text-slate-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">GxP Core Role</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500"
                >
                  {matrixData?.roles?.map((r: string) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Assigned Department</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500"
                >
                  {DEFAULT_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Account Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-900 bg-white focus:ring-1 focus:ring-blue-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="LOCKED">LOCKED</option>
                </select>
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-3.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  {savingUser ? 'Saving...' : 'Update Account'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};
