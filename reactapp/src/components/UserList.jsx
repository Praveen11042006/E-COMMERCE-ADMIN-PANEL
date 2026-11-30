// UserList.js - Main user listing component
import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Pencil, Search, Trash2, Users } from "lucide-react";
import { getUsersPaged, deleteUser } from "../utils/api.js";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Panel,
  SectionHeader,
  Spinner,
} from "../design/primitives";
import { cn } from "../design/lib/cn";

const PAGE_SIZE = 10;

const UserList = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [filterRole, setFilterRole] = useState("");
  // Phase 10C: server-side pagination state.
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // Debounce the search term — the filtering happens on the server.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Any filter/sort change invalidates the current page.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, filterRole, sortBy, sortOrder]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: currentPage - 1, // the API is 0-based, the UI is 1-based
        size: PAGE_SIZE,
        sort: `${sortBy},${sortOrder}`,
      };
      if (filterRole) params.role = filterRole;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

      const res = await getUsersPaged(params);
      const data = res.data || {};
      setUsers(Array.isArray(data.content) ? data.content : []);
      setTotalPages(data.totalPages ?? 0);
      setTotalElements(data.totalElements ?? 0);
      setError("");
    } catch (err) {
      console.error("Error fetching users:", err);
      setError("Failed to load users. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [currentPage, sortBy, sortOrder, filterRole, debouncedSearch]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleDeleteUser = async (userId, userName) => {
    if (window.confirm(`Are you sure you want to delete ${userName}?`)) {
      try {
        await deleteUser(userId);
        setUsers(users.filter((user) => user.id !== userId));
        setTotalElements((prev) => Math.max(prev - 1, 0));
      } catch (err) {
        console.error("Error deleting user:", err);
        alert("Failed to delete user. Please try again.");
      }
    }
  };

  // The roles offered in the filter - the two roles the backend knows.
  const uniqueRoles = ["USER", "ADMIN"];

  const fieldBase =
    "rounded-field border border-white/10 bg-surface-inset/80 px-3 py-2.5 text-label text-ink " +
    "transition-colors focus:border-accent-soft focus:outline-none focus:ring-2 focus:ring-accent-soft/30";

  if (loading) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" label="" />
          <p className="text-label text-ink-muted">Loading users...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        level={1}
        eyebrow="Accounts"
        title="User Management"
        description={`Manage and view all user accounts (${totalElements} total).`}
      />

      <Panel padded={false} bodyClassName="p-0">
        {/* Filters */}
        <div className="flex flex-col gap-3 border-b border-white/[0.06] px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-3xl">
            <Input
              label="Search"
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              leadingIcon={<Search className="h-4 w-4" />}
            />

            {/* Sort Options — the direction is part of the sort value so
                the server can apply it (Phase 10C). */}
            <label className="block">
              <span className="mb-1.5 block text-label font-medium text-ink-muted">Sort</span>
              <select
                value={`${sortBy}-${sortOrder}`}
                onChange={(e) => {
                  const [field, order] = e.target.value.split("-");
                  setSortBy(field);
                  setSortOrder(order);
                }}
                className={cn(fieldBase, "w-full")}
              >
                <option value="name-asc">Sort by Name (A-Z)</option>
                <option value="name-desc">Sort by Name (Z-A)</option>
                <option value="email-asc">Sort by Email</option>
                <option value="role-asc">Sort by Role</option>
                <option value="createdAt-desc">Sort by Date Created</option>
              </select>
            </label>

            {/* Role Filter */}
            <label className="block">
              <span className="mb-1.5 block text-label font-medium text-ink-muted">Role</span>
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className={cn(fieldBase, "w-full")}
              >
                <option value="">All Roles</option>
                {uniqueRoles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="text-label text-ink-muted">
            Showing {users.length} of {totalElements} users
          </div>
        </div>

        {/* User List */}
        {error && (
          <div className="px-5 pt-4">
            <ErrorState title="Could not load users" message={error} onRetry={fetchUsers} compact />
          </div>
        )}

        <div className="divide-y divide-white/[0.05]">
          {users.length === 0 ? (
            <div className="px-5 py-4">
              <EmptyState
                icon={Users}
                title="No users found"
                description={
                  searchTerm || filterRole
                    ? "Try adjusting your search or filter criteria"
                    : "No users available"
                }
              />
            </div>
          ) : (
            users.map((user) => (
              <div
                key={user.id}
                className="px-5 py-3 transition-colors hover:bg-white/[0.03]"
              >
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/admin/users/${user.id}`}
                    className="group flex min-w-0 flex-1 items-center gap-3 rounded-field focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                  >
                    {/* Avatar */}
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-gradient-to-br from-accent to-accent-secondary font-medium text-white">
                      {(user.name || user.username || user.email)?.charAt(0).toUpperCase()}
                    </div>

                    {/* User Info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-medium text-ink transition-colors group-hover:text-accent-soft">
                          {user.name || user.username || "Unknown User"}
                        </h3>
                        {user.active && (
                          <span
                            aria-label="Active"
                            className="h-2 w-2 shrink-0 rounded-full bg-state-success"
                          />
                        )}
                      </div>
                      <p className="truncate text-label text-ink-muted">{user.email}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-3">
                        {user.role && (
                          <Badge tone="accent" uppercase>
                            {user.role}
                          </Badge>
                        )}
                        {user.createdAt && (
                          <span className="text-caption text-ink-subtle">
                            Joined {new Date(user.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <ChevronRight
                      aria-hidden="true"
                      className="h-5 w-5 shrink-0 text-ink-subtle transition-colors group-hover:text-accent-soft"
                    />
                  </Link>

                  {/* Quick Actions */}
                  <div className="ml-2 flex items-center gap-1">
                    <Link
                      to={`/admin/users/${user.id}`}
                      aria-label="Edit User"
                      title="Edit User"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-field text-accent-soft transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <IconButton
                      variant="danger"
                      size="sm"
                      label="Delete User"
                      onClick={() =>
                        handleDeleteUser(user.id, user.name || user.username || user.email)
                      }
                    >
                      <Trash2 />
                    </IconButton>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Phase 10C: server-side pagination controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-3">
            <p className="text-label text-ink-muted">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1 || loading}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages || loading}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default UserList;
