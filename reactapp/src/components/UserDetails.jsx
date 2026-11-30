import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Trash2 } from "lucide-react";
import { getUserById, updateUser, deleteUser } from "../utils/api.js";
import { Badge, Button, Input, Panel, SectionHeader, Spinner } from "../design/primitives";

const UserDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({});
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await getUserById(id);
        setFormData(res.data);
      } catch (err) {
        console.error("Error fetching user:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [id]);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleUpdate = async () => {
    setSaving(true);
    try {
      // Keep the API contract explicit: immutable/audit fields and role are
      // display-only and never sent back as a mass-assignment payload.
      await updateUser(id, {
        name: formData.name,
        email: formData.email,
        active: formData.active,
        ...(newPassword ? { password: newPassword } : {}),
      });
      navigate("/admin/users");
    } catch (err) {
      console.error("Error updating user:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (window.confirm("Are you sure you want to delete this user?")) {
      try {
        await deleteUser(id);
        navigate("/admin/users");
      } catch (err) {
        console.error("Error deleting user:", err);
      }
    }
  };

  const fieldLabel = (field) =>
    field.charAt(0).toUpperCase() + field.slice(1).replace(/([A-Z])/g, " $1");

  if (loading) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" label="" />
          <p className="text-label text-ink-muted">Loading user...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <SectionHeader
        level={1}
        eyebrow="Accounts"
        title="Edit User Profile"
        description="Update user information and settings."
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate("/admin/users")}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Users
          </Button>
        }
      />

      <Panel>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {["name", "email", "active"]
            .filter((field) => field in formData)
            .map((field) => {
              if (field.toLowerCase().includes("password")) return null;

              if (field === "active") {
                const isActive = Boolean(formData.active);

                return (
                  <div key={field} className="flex flex-col justify-end">
                    <span className="mb-1.5 block text-label font-medium text-ink-muted">
                      {fieldLabel(field)}
                    </span>
                    <label
                      htmlFor="user-active"
                      className="flex cursor-pointer items-center gap-3 rounded-field border border-white/10 bg-surface-inset/60 px-3 py-2.5 transition-colors hover:bg-surface-inset"
                    >
                      <input
                        id="user-active"
                        type="checkbox"
                        name={field}
                        checked={isActive}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, active: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-white/20 bg-surface-inset text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                      />
                      <span className="text-label text-ink">
                        {isActive ? "Active account" : "Inactive account"}
                      </span>
                      <span className="ml-auto">
                        <Badge tone={isActive ? "success" : "neutral"}>
                          {isActive ? "Enabled" : "Disabled"}
                        </Badge>
                      </span>
                    </label>
                  </div>
                );
              }

              return (
                <Input
                  key={field}
                  type="text"
                  name={field}
                  label={fieldLabel(field)}
                  value={formData[field] || ""}
                  onChange={handleChange}
                />
              );
            })}

          <Input
            type="password"
            label="New password (optional)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            hint="Leave blank to keep the current password."
          />
        </div>

        {formData.role && (
          <div className="mt-4 flex items-center gap-3 border-t border-white/[0.06] pt-4">
            <span className="text-label text-ink-muted">Role:</span>
            <Badge tone="accent" uppercase size="md">
              {formData.role}
            </Badge>
            <span className="text-caption text-ink-subtle">
              Roles are managed by the backend and are read-only here.
            </span>
          </div>
        )}
      </Panel>

      {/* Actions */}
      <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-4 sm:flex-row sm:justify-between">
        <Button variant="secondary" onClick={() => navigate("/admin/users")}>
          Cancel
        </Button>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button variant="danger" onClick={handleDelete}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete User
          </Button>

          <Button onClick={handleUpdate} disabled={saving} loading={saving}>
            {saving ? (
              "Saving..."
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default UserDetails;
