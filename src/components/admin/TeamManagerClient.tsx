"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  deleteTeamMemberAction,
  inviteOrCreateTeamMemberAction,
  resendTeamInviteAction,
  updateUserRoleAction,
} from "@/actions/admin-gov.actions";
import {
  TEAM_DEPARTMENT_OPTIONS,
  TEAM_ROLE_TITLE_OPTIONS,
  TEAM_SKILL_PRESETS,
} from "@/lib/admin/presets";
import type {
  AdminUserWithRole,
  PermissionRow,
  RoleRow,
  TeamMemberRow,
} from "@/lib/services/admin.service";
import type { UserRole } from "@/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const CUSTOM_ROLE_VALUE = "__custom__";

type TeamRbacRole = "staff" | "admin" | "super_admin";

function normalizeTeamRole(slug: UserRole): TeamRbacRole {
  if (slug === "super_admin" || slug === "admin") return slug;
  return "staff";
}

export function TeamManagerClient({
  teamMembers,
  users,
  roles,
  permissions,
  rolePermissions,
  actorId,
  actorRole,
}: {
  teamMembers: TeamMemberRow[];
  users: AdminUserWithRole[];
  roles: RoleRow[];
  permissions: PermissionRow[];
  rolePermissions: Array<{ role_id: string; permission_id: string }>;
  actorId: string;
  actorRole: UserRole;
}) {
  const router = useRouter();
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | undefined>(undefined);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roleTitleSelect, setRoleTitleSelect] = useState<string>(TEAM_ROLE_TITLE_OPTIONS[2]);
  const [customRoleTitle, setCustomRoleTitle] = useState("");
  const [department, setDepartment] = useState<string>(TEAM_DEPARTMENT_OPTIONS[0]);
  const [rbacRole, setRbacRole] = useState<TeamRbacRole>("staff");
  const [skills, setSkills] = useState<string[]>(["Next.js", "TypeScript"]);
  const [bio, setBio] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isFounder, setIsFounder] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [sendInviteEmail, setSendInviteEmail] = useState(true);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [generatedInvite, setGeneratedInvite] = useState<{
    email: string;
    url: string;
    emailSent: boolean;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const teamByProfileId = useMemo(
    () =>
      new Map(
        teamMembers.filter((m) => Boolean(m.profile_id)).map((m) => [m.profile_id as string, m])
      ),
    [teamMembers]
  );

  const unlinkedTeamMembers = useMemo(
    () => teamMembers.filter((m) => !m.profile_id),
    [teamMembers]
  );

  const nonCustomerRoles = useMemo(() => roles.filter((r) => r.slug !== "customer"), [roles]);

  const permSetByRole = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const rp of rolePermissions) {
      const set = map.get(rp.role_id) ?? new Set<string>();
      set.add(rp.permission_id);
      map.set(rp.role_id, set);
    }
    return map;
  }, [rolePermissions]);

  const resolvedRoleTitle =
    roleTitleSelect === CUSTOM_ROLE_VALUE ? customRoleTitle.trim() : roleTitleSelect;

  function resetForm() {
    setEditingMemberId(null);
    setProfileId(undefined);
    setFullName("");
    setEmail("");
    setPhone("");
    setRoleTitleSelect(TEAM_ROLE_TITLE_OPTIONS[2]);
    setCustomRoleTitle("");
    setDepartment(TEAM_DEPARTMENT_OPTIONS[0]);
    setRbacRole("staff");
    setSkills(["Next.js", "TypeScript"]);
    setBio("");
    setLinkedinUrl("");
    setGithubUrl("");
    setDisplayOrder(0);
    setIsFounder(false);
    setIsPublic(true);
    setIsActive(true);
    setSendInviteEmail(true);
    setError(null);
  }

  function loadUnifiedEntry(user: AdminUserWithRole, member?: TeamMemberRow) {
    setEditingMemberId(member?.id ?? null);
    setProfileId(user.id);
    setFullName(member?.full_name ?? user.full_name);
    setEmail(member?.email ?? user.email);
    setPhone(member?.phone ?? user.phone ?? "");

    const titleCandidate = member?.role_title ?? user.job_title ?? TEAM_ROLE_TITLE_OPTIONS[2];
    if ((TEAM_ROLE_TITLE_OPTIONS as readonly string[]).includes(titleCandidate)) {
      setRoleTitleSelect(titleCandidate);
      setCustomRoleTitle("");
    } else {
      setRoleTitleSelect(CUSTOM_ROLE_VALUE);
      setCustomRoleTitle(titleCandidate);
    }

    const deptCandidate = member?.department ?? TEAM_DEPARTMENT_OPTIONS[0];
    setDepartment(
      (TEAM_DEPARTMENT_OPTIONS as readonly string[]).includes(deptCandidate)
        ? deptCandidate
        : TEAM_DEPARTMENT_OPTIONS[0]
    );
    setRbacRole(normalizeTeamRole(user.roleSlug));
    setSkills(member?.skills?.length ? member.skills : ["Next.js"]);
    setBio(member?.bio ?? "");
    const social = (member?.social_links ?? {}) as Record<string, string>;
    setLinkedinUrl(social.linkedin ?? "");
    setGithubUrl(social.github ?? "");
    setDisplayOrder(member?.display_order ?? 0);
    setIsFounder(member?.is_founder ?? false);
    setIsPublic(member?.is_public ?? false);
    setIsActive(user.is_active);
    setSendInviteEmail(!user.isVerified);
    setError(null);
    setNotice(null);
  }

  function loadUnlinkedShowcase(member: TeamMemberRow) {
    setEditingMemberId(member.id);
    setProfileId(undefined);
    setFullName(member.full_name);
    setEmail(member.email ?? "");
    setPhone(member.phone ?? "");
    if ((TEAM_ROLE_TITLE_OPTIONS as readonly string[]).includes(member.role_title)) {
      setRoleTitleSelect(member.role_title);
      setCustomRoleTitle("");
    } else {
      setRoleTitleSelect(CUSTOM_ROLE_VALUE);
      setCustomRoleTitle(member.role_title);
    }
    setDepartment(member.department ?? TEAM_DEPARTMENT_OPTIONS[0]);
    setRbacRole("staff");
    setSkills(member.skills ?? []);
    setBio(member.bio ?? "");
    const social = (member.social_links ?? {}) as Record<string, string>;
    setLinkedinUrl(social.linkedin ?? "");
    setGithubUrl(social.github ?? "");
    setDisplayOrder(member.display_order);
    setIsFounder(member.is_founder);
    setIsPublic(member.is_public);
    setIsActive(member.is_active);
    setSendInviteEmail(true);
    setError(null);
    setNotice(null);
  }

  function toggleSkill(skill: string) {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((item) => item !== skill) : [...prev, skill]
    );
  }

  async function saveTeamMember(e: React.FormEvent) {
    e.preventDefault();
    if (!resolvedRoleTitle || resolvedRoleTitle.length < 2) {
      setError("Select or enter a valid Role Title.");
      return;
    }

    setBusyKey("save_member");
    setError(null);
    setNotice(null);
    setCopiedInvite(false);
    try {
      const res = await inviteOrCreateTeamMemberAction({
        id: editingMemberId ?? undefined,
        profileId,
        fullName,
        email,
        phone,
        roleTitle: resolvedRoleTitle,
        department,
        rbacRole,
        skills,
        bio,
        linkedinUrl,
        githubUrl,
        displayOrder,
        isFounder,
        isPublic,
        isActive,
        sendInviteEmail,
      });

      if (!res.ok) {
        setError(res.error.message);
        return;
      }

      if (res.data.inviteUrl) {
        setGeneratedInvite({
          email,
          url: res.data.inviteUrl,
          emailSent: res.data.emailSent,
        });
      }
      setNotice(
        editingMemberId || profileId
          ? `Updated verified team profile for ${fullName}.`
          : `Added ${fullName} to Team & Role (${rbacRole.replace("_", " ")}).`
      );
      resetForm();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleResendInvite(user: AdminUserWithRole) {
    setBusyKey(`invite:${user.id}`);
    setError(null);
    setNotice(null);
    setCopiedInvite(false);
    try {
      const res = await resendTeamInviteAction(user.id);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setGeneratedInvite({
        email: res.data.email,
        url: res.data.inviteUrl,
        emailSent: res.data.emailSent,
      });
      setNotice(
        res.data.emailSent
          ? `Verification & password setup email dispatched to ${res.data.email}.`
          : `Generated fresh 7-day verification link for ${res.data.email}. Copy and share securely below.`
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function updateAccountRole(
    user: AdminUserWithRole,
    nextRole: TeamRbacRole,
    nextActive: boolean
  ) {
    setBusyKey(`role:${user.id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await updateUserRoleAction({
        targetUserId: user.id,
        roleSlug: nextRole,
        isActive: nextActive,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setNotice(`Updated access permissions for ${user.full_name}.`);
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function removeShowcaseCard(memberId: string, name: string) {
    setBusyKey(`del:${memberId}`);
    setError(null);
    try {
      const res = await deleteTeamMemberAction(memberId);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      if (editingMemberId === memberId) resetForm();
      setNotice(`Removed public team card for ${name}.`);
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function copyInviteUrl() {
    if (!generatedInvite) return;
    await navigator.clipboard.writeText(generatedInvite.url);
    setCopiedInvite(true);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Team, Staff Onboarding & RBAC Roles
        </h1>
        <p className="text-muted-foreground text-sm">
          Unified Admin & Agency Staff directory combining access governance, email verification,
          and public About showcase cards. Customers are strictly excluded.
        </p>
      </div>

      <Alert>
        <ShieldCheck className="text-primary h-4 w-4" />
        <AlertDescription className="text-xs sm:text-sm">
          <strong>Customer Isolation Enforced:</strong> Client accounts live exclusively in{" "}
          <strong>Customer Management</strong> and cannot be auto-added or assigned roles inside
          Team & Role. Only verified Staff, Admin, and Super Admin members belong here.
        </AlertDescription>
      </Alert>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {generatedInvite ? (
        <Alert>
          <KeyRound className="h-4 w-4" />
          <AlertDescription className="space-y-2">
            <p className="font-medium">
              {generatedInvite.emailSent
                ? `Verification & setup email sent to ${generatedInvite.email}.`
                : `Share this 7-day verification & password setup link with ${generatedInvite.email}:`}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="bg-muted max-w-full overflow-x-auto rounded px-2 py-1 text-xs">
                {generatedInvite.url}
              </code>
              <Button type="button" size="sm" variant="outline" onClick={copyInviteUrl}>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copiedInvite ? "Copied Link" : "Copy Activation Link"}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="roster" className="space-y-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="roster">Verified Team & Access ({users.length})</TabsTrigger>
          <TabsTrigger value="matrix">Permission Matrix</TabsTrigger>
        </TabsList>

        <TabsContent value="roster">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Onboarding & Unified Profile Editor */}
            <Card className="h-fit lg:col-span-5">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <UserPlus className="text-primary h-4 w-4" />
                    {profileId || editingMemberId
                      ? "Edit Team Member"
                      : "Invite Verified Staff / Admin"}
                  </CardTitle>
                  <CardDescription>
                    Creates verified access credentials and optional public About card together.
                  </CardDescription>
                </div>
                {profileId || editingMemberId ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    New
                  </Button>
                ) : null}
              </CardHeader>

              <CardContent>
                <form onSubmit={saveTeamMember} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="tm-name">Full Name</Label>
                      <Input
                        id="tm-name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Pranav Lamkhade"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="tm-email">Verified Work Email</Label>
                      <Input
                        id="tm-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="member@elevantes.com"
                        required
                        disabled={Boolean(profileId)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Role Title</Label>
                      <Select value={roleTitleSelect} onValueChange={setRoleTitleSelect}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TEAM_ROLE_TITLE_OPTIONS.map((title) => (
                            <SelectItem key={title} value={title}>
                              {title}
                            </SelectItem>
                          ))}
                          <SelectItem value={CUSTOM_ROLE_VALUE}>Custom Role Title...</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Department</Label>
                      <Select value={department} onValueChange={setDepartment}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TEAM_DEPARTMENT_OPTIONS.map((dept) => (
                            <SelectItem key={dept} value={dept}>
                              {dept}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {roleTitleSelect === CUSTOM_ROLE_VALUE ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="tm-custom-title">Custom Role Title</Label>
                      <Input
                        id="tm-custom-title"
                        value={customRoleTitle}
                        onChange={(e) => setCustomRoleTitle(e.target.value)}
                        placeholder="Enter specialized title"
                        required
                      />
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>System Access Role</Label>
                      <Select
                        value={rbacRole}
                        onValueChange={(v) => setRbacRole(v as TeamRbacRole)}
                        disabled={actorRole !== "super_admin"}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="staff">Agency Staff</SelectItem>
                          <SelectItem value="admin">Administrator</SelectItem>
                          <SelectItem value="super_admin">Super Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      {actorRole !== "super_admin" ? (
                        <p className="text-muted-foreground text-[11px]">
                          Staff access default (Admin/Super Admin requires Super Admin).
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="tm-phone">Phone / WhatsApp (Optional)</Label>
                      <Input
                        id="tm-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Core Skills (Click to toggle)</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {TEAM_SKILL_PRESETS.map((skill) => {
                        const active = skills.includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleSkill(skill)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "hover:bg-muted text-muted-foreground"
                            }`}
                          >
                            {skill}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tm-bio">Bio & Delivery Focus (Optional)</Label>
                    <Textarea
                      id="tm-bio"
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Architecture specialization, credentials, and engineering background..."
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5 sm:col-span-1">
                      <Label htmlFor="tm-order">Sort Order</Label>
                      <Input
                        id="tm-order"
                        type="number"
                        min={0}
                        value={displayOrder}
                        onChange={(e) => setDisplayOrder(Number(e.target.value))}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-1">
                      <Label htmlFor="tm-li">LinkedIn URL</Label>
                      <Input
                        id="tm-li"
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="https://linkedin.com/in/..."
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-1">
                      <Label htmlFor="tm-gh">GitHub URL</Label>
                      <Input
                        id="tm-gh"
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        placeholder="https://github.com/..."
                      />
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Founder Badge</span>
                      <Switch checked={isFounder} onCheckedChange={setIsFounder} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Show on /about</span>
                      <Switch checked={isPublic} onCheckedChange={setIsPublic} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Portal Active</span>
                      <Switch checked={isActive} onCheckedChange={setIsActive} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Email Setup Link</span>
                      <Switch checked={sendInviteEmail} onCheckedChange={setSendInviteEmail} />
                    </div>
                  </div>

                  <Button type="submit" disabled={busyKey !== null} className="w-full">
                    <Save className="mr-2 h-4 w-4" />
                    {busyKey === "save_member"
                      ? "Saving & Verifying..."
                      : profileId || editingMemberId
                        ? "Update Verified Member"
                        : "Create Member & Generate Verification Link"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Unified Verified Roster */}
            <div className="space-y-4 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Verified Agency Team ({users.length})</CardTitle>
                  <CardDescription>
                    Combined access accounts and showcase profiles. Customer signups never appear
                    here.
                  </CardDescription>
                </CardHeader>
                <CardContent className="max-h-[760px] space-y-3 overflow-y-auto pr-1">
                  {users.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                      No staff or admin accounts provisioned yet.
                    </p>
                  ) : (
                    users.map((u) => {
                      const showcase = teamByProfileId.get(u.id);
                      const isSelf = u.id === actorId;
                      return (
                        <div key={u.id} className="space-y-3 rounded-xl border p-4 text-sm">
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold">{u.full_name}</p>
                                {isSelf ? <Badge variant="secondary">You</Badge> : null}
                                {showcase?.is_founder ? (
                                  <Badge variant="outline">
                                    <Sparkles className="mr-1 h-3 w-3" />
                                    Founder
                                  </Badge>
                                ) : null}
                                <Badge variant={u.is_active ? "default" : "destructive"}>
                                  {u.roleName}
                                </Badge>
                                {u.isVerified ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                                    <ShieldAlert className="h-3.5 w-3.5" />
                                    Invite Pending
                                  </span>
                                )}
                              </div>

                              <p className="text-muted-foreground text-xs">
                                {showcase?.role_title || u.job_title || u.roleName}
                                {showcase?.department ? ` · ${showcase.department}` : ""}
                                {" · "}
                                {u.email}
                                {u.phone ? ` · ${u.phone}` : ""}
                              </p>

                              {showcase?.skills?.length ? (
                                <div className="flex flex-wrap gap-1 pt-1">
                                  {showcase.skills.map((sk) => (
                                    <Badge key={sk} variant="outline" className="text-[10px]">
                                      {sk}
                                    </Badge>
                                  ))}
                                </div>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => loadUnifiedEntry(u, showcase)}
                              >
                                <Pencil className="mr-1 h-3.5 w-3.5" />
                                Edit
                              </Button>

                              {!isSelf &&
                              (actorRole === "super_admin" || u.roleSlug === "staff") ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={busyKey !== null}
                                  onClick={() => handleResendInvite(u)}
                                  title="Send fresh email verification & password setup link"
                                >
                                  <Mail className="mr-1 h-3.5 w-3.5" />
                                  {u.isVerified ? "Reset Link" : "Resend Verify"}
                                </Button>
                              ) : null}
                            </div>
                          </div>

                          <div className="bg-muted/35 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
                            <span className="text-muted-foreground">
                              {showcase
                                ? showcase.is_public
                                  ? "Shown on public /about Team Showcase"
                                  : "Hidden from public showcase (Internal)"
                                : "No public /about card created yet — click Edit to publish."}
                            </span>

                            {actorRole === "super_admin" && !isSelf ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <Select
                                  value={normalizeTeamRole(u.roleSlug)}
                                  onValueChange={(v) =>
                                    updateAccountRole(u, v as TeamRbacRole, u.is_active)
                                  }
                                  disabled={busyKey !== null}
                                >
                                  <SelectTrigger className="h-8 w-[140px] text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {nonCustomerRoles.map((r) => (
                                      <SelectItem key={r.id} value={r.slug}>
                                        {r.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={u.is_active ? "outline" : "default"}
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    updateAccountRole(
                                      u,
                                      normalizeTeamRole(u.roleSlug),
                                      !u.is_active
                                    )
                                  }
                                >
                                  {u.is_active ? "Disable" : "Enable"}
                                </Button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              {unlinkedTeamMembers.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Public-Only Showcase Profiles ({unlinkedTeamMembers.length})
                    </CardTitle>
                    <CardDescription>
                      Display-only profiles without system login credentials yet.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {unlinkedTeamMembers.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold">{m.full_name}</p>
                          <p className="text-muted-foreground text-xs">
                            {m.role_title}
                            {m.department ? ` · ${m.department}` : ""}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => loadUnlinkedShowcase(m)}
                          >
                            Edit / Verify
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            disabled={busyKey !== null}
                            onClick={() => removeShowcaseCard(m.id, m.full_name)}
                          >
                            <Trash2 className="text-destructive h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="matrix">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Shield className="text-primary h-4 w-4" />
                Agency Staff & Admin Permission Matrix
              </CardTitle>
              <CardDescription>
                Read-only capability overview for internal agency roles (Customer permissions live
                strictly outside this governance panel).
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs sm:text-sm">
                <thead className="border-b">
                  <tr className="text-muted-foreground uppercase">
                    <th className="py-2 pr-4">Capability</th>
                    {nonCustomerRoles.map((r) => (
                      <th key={r.id} className="px-3 py-2 text-center">
                        {r.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {permissions.map((perm) => (
                    <tr key={perm.id}>
                      <td className="py-2.5 pr-4">
                        <p className="font-mono text-xs font-medium">{perm.code}</p>
                        <p className="text-muted-foreground text-xs">{perm.description}</p>
                      </td>
                      {nonCustomerRoles.map((r) => {
                        const granted = permSetByRole.get(r.id)?.has(perm.id) ?? false;
                        return (
                          <td key={r.id} className="px-3 py-2.5 text-center">
                            {granted ? (
                              <Badge variant="default" className="text-[10px]">
                                Allowed
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
