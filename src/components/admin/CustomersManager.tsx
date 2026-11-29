"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Search } from "lucide-react";
import { generateCustomerRecoveryLinkAction } from "@/actions/admin-gov.actions";
import { toggleCustomerActiveAction } from "@/actions/admin-ops.actions";
import type { AdminCustomerRecord } from "@/lib/services/admin.service";
import { formatShortDate } from "@/lib/utils/format";
import type { UserRole } from "@/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function CustomersManager({
  actorRole = "admin",
  customers,
}: {
  actorRole?: UserRole;
  customers: AdminCustomerRecord[];
}) {
  const router = useRouter();
  const isSuperAdmin = actorRole === "super_admin";
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recoveryInfo, setRecoveryInfo] = useState<{ email: string; recoveryUrl: string } | null>(
    null
  );
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.company_name ?? "").toLowerCase().includes(q)
    );
  }, [customers, query]);

  async function handleToggle(c: AdminCustomerRecord) {
    setBusyId(c.id);
    setError(null);
    const res = await toggleCustomerActiveAction(c.id, !c.is_active);
    setBusyId(null);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    router.refresh();
  }

  async function handleGenerateRecovery(c: AdminCustomerRecord) {
    setBusyId(c.id);
    setError(null);
    setRecoveryInfo(null);
    setCopiedRecovery(false);
    const res = await generateCustomerRecoveryLinkAction(c.id);
    setBusyId(null);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setRecoveryInfo({ email: res.data.email, recoveryUrl: res.data.recoveryUrl });
  }

  async function handleCopyRecovery() {
    if (!recoveryInfo) return;
    try {
      await navigator.clipboard.writeText(recoveryInfo.recoveryUrl);
      setCopiedRecovery(true);
    } catch {
      setCopiedRecovery(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-secondary text-xs font-semibold tracking-widest uppercase">
            Client Directory
          </p>
          <h1 className="text-foreground text-3xl font-bold tracking-tight">Customer Management</h1>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Search name, email, or company..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {recoveryInfo ? (
        <Alert>
          <KeyRound className="text-brand-green size-4" aria-hidden="true" />
          <AlertTitle>One-Time Recovery Link Ready ({recoveryInfo.email})</AlertTitle>
          <AlertDescription className="mt-2 space-y-2 text-xs">
            <p>
              Valid for 1 hour (single use). Share directly only after confirming the
              requester&apos;s identity:
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input readOnly value={recoveryInfo.recoveryUrl} className="font-mono text-xs" />
              <Button type="button" size="sm" variant="outline" onClick={handleCopyRecovery}>
                {copiedRecovery ? (
                  <>
                    <Check className="text-brand-green size-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {filtered.length === 0 ? (
        <Card className="bg-card text-muted-foreground border-dashed p-10 text-center text-sm">
          No customer profiles match the current query.
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((customer) => (
            <Card key={customer.id} className="bg-card">
              <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-foreground font-semibold">{customer.full_name}</p>
                    <Badge variant={customer.is_active ? "default" : "outline"}>
                      {customer.is_active ? "Active" : "Deactivated"}
                    </Badge>
                    <Badge variant="secondary">{customer.projectCount} project(s)</Badge>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {customer.email}
                    {customer.company_name ? ` · ${customer.company_name}` : ""}
                    {customer.phone ? ` · ${customer.phone}` : ""}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Joined {formatShortDate(customer.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isSuperAdmin && customer.is_active ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busyId === customer.id}
                      onClick={() => handleGenerateRecovery(customer)}
                    >
                      <KeyRound className="size-3.5" aria-hidden="true" />
                      <span>Reset Link</span>
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === customer.id}
                    onClick={() => handleToggle(customer)}
                  >
                    {customer.is_active ? "Deactivate" : "Reactivate"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
