'use client';

import {
  Eye,
  EyeOff,
  Search,
  Shield,
  ShieldOff,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { useAuth } from '@/components/providers/AuthProvider';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ApiError, api } from '@/lib/api';
import type { AdminUserRecord, AdminUserStats, UserRole, UserStatus } from '@/types/story';

function formatRelativeDate(iso: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [stats, setStats] = useState<AdminUserStats | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRecord | null>(null);

  // Add User modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>('watcher');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.users.list({
        q: search.trim() || undefined,
        role: roleFilter === 'all' ? undefined : roleFilter,
        status: statusFilter === 'all' ? undefined : statusFilter,
      });
      setUsers(res.users);
      setStats(res.stats);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load users');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadUsers();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const handleToggleStatus = async (target: AdminUserRecord) => {
    setError('');
    const nextStatus: UserStatus = target.status === 'active' ? 'suspended' : 'active';
    try {
      await api.users.update(target.id, { status: nextStatus });
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed');
    }
  };

  const handleToggleRole = async (target: AdminUserRecord) => {
    setError('');
    const nextRole: UserRole = target.role === 'watcher' ? 'admin' : 'watcher';
    try {
      await api.users.update(target.id, { role: nextRole });
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    try {
      await api.users.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete user');
      setDeleteTarget(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const { user: created } = await api.users.create({
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
      });
      setAddModalOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('watcher');
      setNotice(
        `Created ${created.role === 'admin' ? 'Admin' : 'Customer'} account for ${created.email}.`
      );
      setTimeout(() => setNotice(''), 3500);
      await loadUsers();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'Unable to create user');
    } finally {
      setCreating(false);
    }
  };

  return (
    <AdminShell
      title="Users & Watchers"
      subtitle="Monitor newly registered readers, manage access roles, and inspect reading engagement."
      actions={
        <button
          type="button"
          onClick={() => {
            setCreateError('');
            setAddModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl gold-button-gradient px-4 py-2.5 text-sm font-semibold hover:opacity-90 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          Add User
        </button>
      }
    >
      {/* Metrics Summary */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Total Accounts</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {stats?.totalUsers ?? '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">New (Last 7 Days)</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats?.newLast7Days ?? '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Watchers</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {stats?.watchersCount ?? '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Suspended</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {stats?.suspendedCount ?? '—'}
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            aria-label="Search users"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] pl-9 pr-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Roles</option>
            <option value="watcher">Customers (Watchers)</option>
            <option value="admin">Admins</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </section>

      {notice && (
        <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {/* Responsive User Directory Table */}
      <section className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="users-table-caption"
          className="table-wrapper"
        >
          <table className="responsive-admin-table text-left text-sm">
            <caption id="users-table-caption" className="sr-only">
              Registered users sorted by newest sign-up date
            </caption>
            <thead className="bg-[var(--surface-elevated)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3.5">Member</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Joined</th>
                <th className="px-4 py-3.5">Last Active</th>
                <th className="px-4 py-3.5">Books Read</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
                    Loading user directory...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
                    No users match the selected filters.
                  </td>
                </tr>
              ) : (
                users.map((member) => {
                  const isSelf = currentAdmin?.id === member.id;
                  return (
                    <tr
                      key={member.id}
                      className="hover:bg-[var(--surface-elevated)]/35 transition-colors"
                    >
                      <th scope="row" className="px-5 py-3.5 font-normal">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-elevated)] font-display text-sm font-bold text-[var(--accent-primary)]">
                            {member.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">{member.name}</span>
                              {member.isNew && (
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                                  New
                                </span>
                              )}
                              {isSelf && (
                                <span className="rounded-full bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-[var(--text-muted)]">
                              {member.email}
                            </p>
                          </div>
                        </div>
                      </th>

                      <td data-label="Role" className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                            member.role === 'admin'
                              ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                              : 'bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                          }`}
                        >
                          {member.role}
                        </span>
                      </td>

                      <td data-label="Status" className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            member.status === 'active'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-red-500/15 text-red-600 dark:text-red-400'
                          }`}
                        >
                          {member.status}
                        </span>
                      </td>

                      <td data-label="Joined" className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                        {formatRelativeDate(member.createdAt)}
                      </td>

                      <td data-label="Last Active" className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                        {formatRelativeDate(member.lastLoginAt)}
                      </td>

                      <td data-label="Books Read" className="px-4 py-3.5 text-xs font-medium tabular-nums">
                        {member.booksStarted}
                      </td>

                      <td data-label="Actions" className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => void handleToggleRole(member)}
                            title={
                              member.role === 'watcher'
                                ? 'Promote to Admin'
                                : 'Demote to Watcher'
                            }
                            aria-label={
                              member.role === 'watcher'
                                ? `Promote ${member.name} to admin`
                                : `Demote ${member.name} to watcher`
                            }
                            className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          >
                            {member.role === 'watcher' ? (
                              <Shield className="h-3.5 w-3.5" />
                            ) : (
                              <ShieldOff className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => void handleToggleStatus(member)}
                            title={
                              member.status === 'active'
                                ? 'Suspend account'
                                : 'Reactivate account'
                            }
                            aria-label={
                              member.status === 'active'
                                ? `Suspend ${member.name}`
                                : `Reactivate ${member.name}`
                            }
                            className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          >
                            {member.status === 'active' ? (
                              <UserMinus className="h-3.5 w-3.5" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(member)}
                            title="Delete user"
                            aria-label={`Delete ${member.name}`}
                            className="rounded-lg border border-red-500/30 p-1.5 text-red-600 hover:bg-red-500/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete user account?"
        description={`${deleteTarget?.name ?? ''} (${deleteTarget?.email ?? ''}) and their reading history will be permanently removed.`}
        confirmLabel="Delete Account"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-user-title"
          onClick={() => setAddModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 id="add-user-title" className="font-display text-xl font-bold">
                Add New User
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              <div>
                <label htmlFor="new-user-name" className="block text-xs font-semibold mb-1">
                  Full Name
                </label>
                <input
                  id="new-user-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Renji Sato"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div>
                <label htmlFor="new-user-email" className="block text-xs font-semibold mb-1">
                  Email Address
                </label>
                <input
                  id="new-user-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="new-user-password" className="block text-xs font-semibold">
                    Password (min 8 characters)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    {showNewPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  id="new-user-password"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div>
                <label htmlFor="new-user-role" className="block text-xs font-semibold mb-1">
                  Account Role
                </label>
                <select
                  id="new-user-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="watcher">Customer (Watcher / Reader)</option>
                  <option value="admin">Admin (Full Studio Access)</option>
                </select>
              </div>

              {createError && (
                <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-600">
                  {createError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl gold-button-gradient px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
