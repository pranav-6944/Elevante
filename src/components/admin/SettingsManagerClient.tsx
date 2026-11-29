"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, Save, Send } from "lucide-react";
import { testEmailDeliveryAction, upsertPlatformSettingAction } from "@/actions/admin-gov.actions";
import type { EmailConfigStatus } from "@/lib/email/status";
import type { PlatformSettingRow } from "@/lib/services/admin.service";
import type { UserRole } from "@/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function SettingsManagerClient({
  actorRole,
  settings,
  emailStatus,
}: {
  actorRole: UserRole;
  settings: PlatformSettingRow[];
  emailStatus: EmailConfigStatus;
}) {
  const router = useRouter();
  const isSuperAdmin = actorRole === "super_admin";

  const [testRecipient, setTestRecipient] = useState(emailStatus.contactNotificationEmail ?? "");
  const [testingEmail, setTestingEmail] = useState(false);

  const [key, setKey] = useState(settings[0]?.key ?? "agency_profile");
  const [valueJson, setValueJson] = useState(
    JSON.stringify(settings[0]?.value ?? { name: "ELEVANTE" }, null, 2)
  );
  const [description, setDescription] = useState(settings[0]?.description ?? "");
  const [isPublic, setIsPublic] = useState(settings[0]?.is_public ?? true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  function loadSetting(item: PlatformSettingRow) {
    setKey(item.key);
    setValueJson(JSON.stringify(item.value, null, 2));
    setDescription(item.description ?? "");
    setIsPublic(item.is_public);
    setFeedback(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);

    const res = await upsertPlatformSettingAction({
      key,
      valueJson,
      description,
      isPublic,
    });

    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", message: res.error.message });
      return;
    }

    setFeedback({ type: "success", message: `Saved setting "${key}" and updated cache.` });
    router.refresh();
  }

  async function handleSendTestEmail() {
    setTestingEmail(true);
    setFeedback(null);
    const res = await testEmailDeliveryAction({ recipientEmail: testRecipient });
    setTestingEmail(false);
    if (!res.ok) {
      setFeedback({ type: "error", message: res.error.message });
      return;
    }
    setFeedback({
      type: "success",
      message: `Test email accepted for ${res.data.recipientEmail}${res.data.id ? ` (id: ${res.data.id})` : ""}.`,
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-secondary text-xs font-semibold tracking-widest uppercase">
          System Configuration
        </p>
        <h1 className="text-foreground text-3xl font-bold tracking-tight">Platform Settings</h1>
      </div>

      <Card className="bg-card">
        <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Mail className="text-secondary size-4" aria-hidden="true" />
              <span>Email Delivery &amp; Password Recovery</span>
            </CardTitle>
            <CardDescription>
              Customer verification and forgot-password links enable automatically once a verified
              custom domain sender and mail API key are active.
            </CardDescription>
          </div>
          <Badge variant={emailStatus.readyForExternalRecipients ? "default" : "outline"}>
            {emailStatus.readyForExternalRecipients
              ? "Live for Customers"
              : emailStatus.apiKeyConfigured
                ? "Sandbox Sender Only"
                : "API Key Missing"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="bg-background rounded-xl border p-3">
              <p className="text-muted-foreground">Resend API Key</p>
              <p className="text-foreground mt-1 font-semibold">
                {emailStatus.apiKeyConfigured ? "Configured in Secrets" : "Not configured"}
              </p>
            </div>
            <div className="bg-background rounded-xl border p-3">
              <p className="text-muted-foreground">Sender Domain</p>
              <p className="text-foreground mt-1 font-mono font-semibold">
                {emailStatus.fromDomain || "Unset"}
              </p>
            </div>
            <div className="bg-background rounded-xl border p-3">
              <p className="text-muted-foreground">Agency Notification Inbox</p>
              <p className="text-foreground mt-1 truncate font-semibold">
                {emailStatus.contactNotificationEmail || "Unset"}
              </p>
            </div>
          </div>

          {isSuperAdmin ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                type="email"
                placeholder="Recipient email for delivery check"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                disabled={testingEmail}
                className="sm:max-w-sm"
              />
              <Button
                type="button"
                variant="outline"
                disabled={testingEmail || !emailStatus.apiKeyConfigured}
                onClick={handleSendTestEmail}
              >
                <Send className="size-4" aria-hidden="true" />
                <span>{testingEmail ? "Sending..." : "Send Test Email"}</span>
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {!isSuperAdmin ? (
        <Alert>
          <Lock className="size-4" aria-hidden="true" />
          <AlertDescription>
            Platform settings are read-only for Admins; only Super Administrators can write
            settings.
          </AlertDescription>
        </Alert>
      ) : null}

      {feedback ? (
        <Alert variant={feedback.type === "error" ? "destructive" : "default"}>
          <AlertDescription>{feedback.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-2.5">
          {settings.length === 0 ? (
            <Card className="bg-card text-muted-foreground border-dashed p-8 text-center text-sm">
              No database settings rows yet.
            </Card>
          ) : (
            settings.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => loadSetting(item)}
                className="bg-card hover:border-secondary w-full rounded-2xl border p-4 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold">{item.key}</span>
                  <Badge variant={item.is_public ? "default" : "outline"}>
                    {item.is_public ? "Public" : "Private"}
                  </Badge>
                </div>
                {item.description ? (
                  <p className="text-muted-foreground mt-1 text-xs">{item.description}</p>
                ) : null}
              </button>
            ))
          )}
        </div>

        <Card className="bg-card h-fit">
          <CardHeader>
            <CardTitle className="text-lg">Edit Setting JSON</CardTitle>
            <CardDescription>
              Updates apply immediately to server configuration reads.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="set-key">Setting Key</Label>
                <Input
                  id="set-key"
                  required
                  disabled={!isSuperAdmin}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-desc">Description</Label>
                <Input
                  id="set-desc"
                  disabled={!isSuperAdmin}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-json">JSON Value</Label>
                <Textarea
                  id="set-json"
                  rows={6}
                  className="font-mono text-xs"
                  disabled={!isSuperAdmin}
                  value={valueJson}
                  onChange={(e) => setValueJson(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                <Label htmlFor="set-pub">Publicly Readable</Label>
                <Switch
                  id="set-pub"
                  disabled={!isSuperAdmin}
                  checked={isPublic}
                  onCheckedChange={setIsPublic}
                />
              </div>
              <Button
                type="submit"
                disabled={!isSuperAdmin || busy}
                className="bg-brand-gradient text-white"
              >
                <Save className="size-4" aria-hidden="true" />
                <span>{busy ? "Saving..." : "Save Setting"}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
