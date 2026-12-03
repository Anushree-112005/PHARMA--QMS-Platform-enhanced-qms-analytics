import React, { useState, useEffect } from 'react';
import {
  Building2,
  Search,
  Plus,
  CheckCircle,
  AlertTriangle,
  User,
  ShieldCheck,
  X,
  Edit2
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast, dialog } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

interface DepartmentRegisterViewProps {
  onNavigateTab?: (tab: string) => void;
}

export const DepartmentRegisterView: React.FC<DepartmentRegisterViewProps> = ({ onNavigateTab }) => {
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingDept, setEditingDept] = useState<any | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [head, setHead] = useState('');
  const [siteName, setSiteName] = useState('Baddi Plant 1 (CDSCO Scope)');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadDepartments = async () => {
    try {
      setLoading(true);
      const data = await api.getMasterDepartments(false);
      setDepartments(data || []);
      setLoading(false);
    } catch (err: any) {
      toast.error('Failed to load departments: ' + err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const handleOpenAdd = () => {
    setEditingDept(null);
    setCode('');
    setName('');
    setHead('');
    setSiteName('Baddi Plant 1 (CDSCO Scope)');
    setDescription('');
    setIsActive(true);
    setShowModal(true);
  };

  const handleOpenEdit = (dept: any) => {
    setEditingDept(dept);
    setCode(dept.code);
    setName(dept.name);
    setHead(dept.head || '');
    setSiteName(dept.site_name || 'Baddi Plant 1 (CDSCO Scope)');
    setDescription(dept.description || '');
    setIsActive(dept.is_active !== false);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      toast.warning('Department code and name are required.');
      return;
    }

    try {
      setSubmitting(true);
      if (editingDept) {
        await api.updateMasterDepartment(editingDept.id, {
          name: name.trim(),
          head: head.trim(),
          site_name: siteName.trim(),
          description: description.trim(),
          is_active: isActive,
          reason: 'Updated department configuration in master data'
        });
        toast.success(`Department ${editingDept.code} updated.`);
      } else {
        await api.createMasterDepartment({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          head: head.trim(),
          site_name: siteName.trim(),
          description: description.trim(),
          is_active: isActive,
          reason: 'Created new GxP department in master data'
        });
        toast.success(`Department ${code.trim().toUpperCase()} registered.`);
      }
      setSubmitting(false);
      setShowModal(false);
      loadDepartments();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error saving department: ' + err.message);
    }
  };

  const filteredDepts = departments.filter(d => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCode = (d.code || '').toLowerCase().includes(q);
      const matchName = (d.name || '').toLowerCase().includes(q);
      const matchHead = (d.head || '').toLowerCase().includes(q);
      if (!matchCode && !matchName && !matchHead) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Department Register</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
              Organizational Ownership & Routing
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Defines site departments, departmental leadership, investigation routing authorities, and action ownership scopes.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-2xs cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Department
        </button>
      </div>

      {/* 2. Search Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search departments by code, name, or leadership..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 text-slate-800"
          />
        </div>
      </div>

      {/* 3. Departments Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-2xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
              <th className="py-2.5 px-3">Code</th>
              <th className="py-2.5 px-3">Department Name</th>
              <th className="py-2.5 px-3">Department Head</th>
              <th className="py-2.5 px-3">Site Scope</th>
              <th className="py-2.5 px-3">Scope Description</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  Loading Department Register...
                </td>
              </tr>
            ) : filteredDepts.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  No departments found.
                </td>
              </tr>
            ) : (
              filteredDepts.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                    {d.code}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">
                    {d.name}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      {d.head || 'Unassigned'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                    {d.site_name}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 max-w-[250px] truncate" title={d.description}>
                    {d.description || '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    {d.is_active !== false ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => handleOpenEdit(d)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer transition-colors"
                    >
                      <Edit2 className="w-3 h-3" />
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 4. Add/Edit Modal */}
      {showModal && (
        <ModalOverlay label={editingDept ? "Edit Department" : "Register Department"} onClose={() => setShowModal(false)}>
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {editingDept ? `Edit Department (${editingDept.code})` : "Register GxP Department"}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editingDept}
                    placeholder="e.g. QC"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono uppercase focus:ring-1 focus:ring-slate-900 disabled:bg-slate-100"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">
                    Department Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Quality Control"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Department Head / Lead</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Vikram Malhotra"
                  value={head}
                  onChange={(e) => setHead(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Facility / Site Scope</label>
                <input
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900 text-slate-700"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Scope Description</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Analytical testing and release of finished dosage forms."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="activeCheck"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 text-slate-900 rounded border-slate-300 cursor-pointer"
                />
                <label htmlFor="activeCheck" className="text-slate-700 font-medium cursor-pointer">
                  Active department available for event routing
                </label>
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingDept ? 'Update Department' : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

