'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/ui/toast';
import { Modal } from '@/components/ui/modal';
import type { Department, CategorySla } from '@/types';

export default function DepartmentsPage() {
  const { addToast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [slas, setSlas] = useState<CategorySla[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state for Add/Edit Department
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptEmail, setDeptEmail] = useState('');
  const [deptCategories, setDeptCategories] = useState('');
  const [deptRadius, setDeptRadius] = useState(15000);

  // Modal state for Edit SLA
  const [slaModalOpen, setSlaModalOpen] = useState(false);
  const [editingSla, setEditingSla] = useState<CategorySla | null>(null);
  const [slaHours, setSlaHours] = useState(72);

  const loadData = async () => {
    try {
      const res = await fetch('/api/admin/departments');
      if (res.ok) {
        const data = await res.json();
        setDepartments(data.departments || []);
        setSlas(data.slas || []);
      }
    } catch (err) {
      console.error('Failed to load department data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAddDept = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptEmail('');
    setDeptCategories('pothole, road_damage, footpath');
    setDeptRadius(15000);
    setDeptModalOpen(true);
  };

  const openEditDept = (dept: Department) => {
    setEditingDept(dept);
    setDeptName(dept.name);
    setDeptEmail(dept.contact_email || '');
    setDeptCategories(dept.categories?.join(', ') || '');
    setDeptRadius(dept.radius_m || 15000);
    setDeptModalOpen(true);
  };

  const handleSaveDept = async () => {
    if (!deptName.trim()) {
      addToast('Department name is required', 'error');
      return;
    }

    const categoriesArray = deptCategories
      .split(',')
      .map((c) => c.trim().toLowerCase().replace(/\s+/g, '_'))
      .filter(Boolean);

    try {
      const res = await fetch('/api/admin/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upsert_department',
          id: editingDept?.id,
          name: deptName.trim(),
          contact_email: deptEmail.trim() || undefined,
          categories: categoriesArray,
          radius_m: deptRadius,
        }),
      });

      if (res.ok) {
        addToast(editingDept ? 'Department updated' : 'Department added', 'success');
        setDeptModalOpen(false);
        loadData();
      } else {
        const data = await res.json();
        addToast(data.error || 'Failed to save department', 'error');
      }
    } catch (err) {
      console.error('Save department error:', err);
      addToast('Error saving department', 'error');
    }
  };

  const openEditSla = (sla: CategorySla) => {
    setEditingSla(sla);
    setSlaHours(sla.sla_hours);
    setSlaModalOpen(true);
  };

  const handleSaveSla = async () => {
    if (!editingSla) return;
    try {
      const res = await fetch('/api/admin/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_sla',
          category: editingSla.category,
          sla_hours: Number(slaHours),
        }),
      });

      if (res.ok) {
        addToast(`SLA updated for ${editingSla.category}`, 'success');
        setSlaModalOpen(false);
        loadData();
      } else {
        const data = await res.json();
        addToast(data.error || 'Failed to update SLA', 'error');
      }
    } catch (err) {
      console.error('Save SLA error:', err);
      addToast('Error saving SLA', 'error');
    }
  };

  return (
    <div className="p-4 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/admin"
            className="text-xs text-zinc-500 hover:text-cyan-600 transition flex items-center gap-1 mb-1"
          >
            ← Back to Admin Dashboard
          </Link>
          <h1 className="text-xl font-bold tracking-tight">Department & SLA Management</h1>
          <p className="text-xs text-zinc-500">
            Configure automated civic routing rules, categories, and escalation SLAs
          </p>
        </div>
        <button
          onClick={openAddDept}
          className="bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold rounded-xl px-4 py-2.5 shadow-sm transition"
        >
          + Add Department
        </button>
      </div>

      {/* Departments Table */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Configured Municipal Departments ({departments.length})
        </h2>

        {loading ? (
          <div className="py-12 text-center text-xs text-zinc-500">Loading departments...</div>
        ) : (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="p-3 font-semibold">Name</th>
                    <th className="p-3 font-semibold">Contact Email</th>
                    <th className="p-3 font-semibold">Assigned Categories</th>
                    <th className="p-3 font-semibold text-center">Coverage Radius</th>
                    <th className="p-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {departments.map((dept) => (
                    <tr key={dept.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                      <td className="p-3 font-semibold text-zinc-900 dark:text-zinc-100">
                        {dept.name}
                      </td>
                      <td className="p-3 text-zinc-500">
                        {dept.contact_email || 'None'}
                      </td>
                      <td className="p-3 text-zinc-600 dark:text-zinc-300">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {dept.categories?.map((cat) => (
                            <span
                              key={cat}
                              className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[10px]"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 text-center text-zinc-500">
                        {((dept.radius_m || 10000) / 1000).toFixed(0)} km
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => openEditDept(dept)}
                          className="text-cyan-600 dark:text-cyan-400 font-medium hover:underline text-xs"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Category SLAs Table */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Category Resolution SLAs ({slas.length})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {slas.map((sla) => (
            <div
              key={sla.category}
              onClick={() => openEditSla(sla)}
              className="cursor-pointer rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3 hover:border-cyan-500/50 transition shadow-sm space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold capitalize truncate">
                  {sla.category.replace('_', ' ')}
                </span>
                <span className="text-[10px] text-zinc-400 font-mono">✏️</span>
              </div>
              <p className="text-xs text-cyan-600 font-bold">
                {sla.sla_hours} hours ({Math.round(sla.sla_hours / 24)}d)
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Department Modal */}
      <Modal
        isOpen={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title={editingDept ? 'Edit Department' : 'Add New Department'}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Department Name
            </label>
            <input
              type="text"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="e.g. Roads & Infrastructure"
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Contact / Escalation Email
            </label>
            <input
              type="email"
              value={deptEmail}
              onChange={(e) => setDeptEmail(e.target.value)}
              placeholder="e.g. roads.officer@bangalore.gov"
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Categories (comma-separated)
            </label>
            <input
              type="text"
              value={deptCategories}
              onChange={(e) => setDeptCategories(e.target.value)}
              placeholder="pothole, road_damage, footpath"
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Radius (meters)
            </label>
            <input
              type="number"
              value={deptRadius}
              onChange={(e) => setDeptRadius(Number(e.target.value))}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={() => setDeptModalOpen(false)}
              className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveDept}
              className="flex-1 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white py-2 text-xs font-semibold shadow-sm transition"
            >
              Save Department
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit SLA Modal */}
      <Modal
        isOpen={slaModalOpen}
        onClose={() => setSlaModalOpen(false)}
        title={`Edit SLA: ${editingSla?.category.replace('_', ' ')}`}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Resolution SLA (in hours)
            </label>
            <input
              type="number"
              value={slaHours}
              onChange={(e) => setSlaHours(Number(e.target.value))}
              min={1}
              max={720}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            <p className="text-[11px] text-zinc-400 mt-1">
              Approximately {Math.round(slaHours / 24)} days before an issue is marked overdue and escalated.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={() => setSlaModalOpen(false)}
              className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveSla}
              className="flex-1 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white py-2 text-xs font-semibold shadow-sm transition"
            >
              Update SLA
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
