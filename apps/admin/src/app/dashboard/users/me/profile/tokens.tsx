"use client";

import { authClient } from "@/app/auth-client";
import { getApiKeyOrganization } from "@/lib/auth/api-key-organization";
import { useI18n } from "@hacado/i18n/client";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@hacado/ui/alert-dialog";
import { Button } from "@hacado/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@hacado/ui/card";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { Skeleton } from "@hacado/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import { Check, Copy, KeyRound, Plus, Trash } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

export function ApiTokens({ organizationId }: { organizationId: string }) {
  const t = useI18n("admin");
  const [name, setName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tokenToRevoke, setTokenToRevoke] = useState<{
    id: string;
    name: string | null;
    start: string | null;
  } | null>(null);

  const [keys, setKeys] = useState<Array<{
    id: string;
    name: string | null;
    start: string | null;
    metadata?: unknown;
  }> | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await authClient.apiKey.list();
      if (result.error) {
        setError(t("apiTokens.loadError"));
        return;
      }

      setKeys(
        (result.data?.apiKeys ?? []).filter((key) => {
          const bound = getApiKeyOrganization(key.metadata);
          return !bound || bound === organizationId;
        }),
      );
    } catch {
      setError(t("apiTokens.loadError"));
    }
  }, [organizationId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!copied) return;

    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function create() {
    if (busy || !name.trim()) return;

    setBusy(true);
    setError(null);
    setSecret(null);
    try {
      const result = await authClient.apiKey.create({ name: name.trim() });
      if (result.error) {
        setError(t("apiTokens.createError"));
        return;
      }

      setSecret(result.data.key);
      setName("");
      await load();
    } catch {
      setError(t("apiTokens.createError"));
    } finally {
      setBusy(false);
    }
  }

  function onOpenChange(nextOpen: boolean) {
    if (busy) return;

    setOpen(nextOpen);
    if (!nextOpen) {
      setName("");
      setSecret(null);
      setError(null);
      setCopied(false);
    }
  }

  async function revoke(keyId: string) {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.apiKey.delete({ keyId });
      if (result.error) {
        setError(t("apiTokens.revokeError"));
        return;
      }

      setTokenToRevoke(null);
      await load();
    } catch {
      setError(t("apiTokens.revokeError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="border-b flex flex-col gap-2">
        <CardTitle
          variant="section"
          className="flex items-center justify-between gap-2 w-full"
        >
          {t("apiTokens.title")}
          <Dialog open={open} onOpenChange={onOpenChange} dismissible={!busy}>
            <DialogTrigger asChild>
              <Button
                className="self-end sm:self-auto sm:shrink-0"
                disabled={busy}
                variant="ghost"
                size="icon"
              >
                <Plus />
                <span className="sr-only">{t("apiTokens.create")}</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("apiTokens.create")}</DialogTitle>
                <DialogDescription>
                  {secret
                    ? t("apiTokens.copyNotice")
                    : t("apiTokens.description")}
                </DialogDescription>
              </DialogHeader>
              {secret ? (
                <InputGroup>
                  <InputGroupInput className="min-w-0">
                    <Input
                      aria-label={t("apiTokens.title")}
                      className={InputGroupInputClasses()}
                      readOnly
                      value={secret}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  </InputGroupInput>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 shrink-0 rounded-l-none"
                    aria-label={copied ? t("ai.copied") : t("apiTokens.copy")}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(secret);
                        setCopied(true);
                      } catch {
                        setCopied(false);
                      }
                    }}
                  >
                    {copied ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Copy aria-hidden="true" />
                    )}
                  </Button>
                </InputGroup>
              ) : (
                <form
                  id="create-api-token"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void create();
                  }}
                >
                  <Input
                    aria-label={t("apiTokens.name")}
                    placeholder={t("apiTokens.name")}
                    value={name}
                    maxLength={32}
                    disabled={busy}
                    onChange={(event) => setName(event.target.value)}
                  />
                </form>
              )}
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onOpenChange(false)}
                >
                  {secret
                    ? t("common.buttons.close")
                    : t("common.buttons.cancel")}
                </Button>
                {!secret && (
                  <Button
                    type="submit"
                    form="create-api-token"
                    disabled={busy || !name.trim()}
                  >
                    {t("apiTokens.create")}
                  </Button>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardTitle>
        <CardDescription>{t("apiTokens.description")}</CardDescription>
      </CardHeader>
      <CardContent className="pt-6 space-y-4">
        {error && !open && !tokenToRevoke && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        {keys === null ? (
          !error && (
            <div role="status" aria-label={t("common.labels.loading")}>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>
                      <Skeleton className="h-8 w-full" />
                    </TableHead>
                    <TableHead>
                      <Skeleton className="h-8 w-full" />
                    </TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Array.from({ length: 3 }, (_, index) => (
                    <TableRow key={index} className="hover:bg-transparent">
                      <TableCell>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="ml-auto size-8" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )
        ) : keys.length === 0 ? (
          <EmptyState
            title={t("apiTokens.emptyTitle")}
            description={t("apiTokens.emptyDescription")}
            icon={
              <KeyRound className="size-7 text-primary" strokeWidth={2.25} />
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("apiTokens.tableName")}</TableHead>
                <TableHead>{t("apiTokens.tableValue")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {keys.map((key) => (
                <TableRow key={key.id}>
                  <TableCell>
                    {key.name}
                    {!getApiKeyOrganization(key.metadata) && (
                      <p className="text-sm text-muted-foreground">
                        {t("apiTokens.recreateRequired")}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <code>{key.start ? `${key.start}…` : "—"}</code>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost-destructive"
                      disabled={busy}
                      onClick={() => {
                        setError(null);
                        setTokenToRevoke(key);
                      }}
                      title={t("apiTokens.revoke")}
                      aria-label={t("apiTokens.revoke")}
                      size="icon"
                    >
                      <Trash className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <AlertDialog
          open={tokenToRevoke !== null}
          onOpenChange={(nextOpen) => {
            if (!nextOpen && !busy) {
              setTokenToRevoke(null);
              setError(null);
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("apiTokens.revokeConfirmTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("apiTokens.revokeConfirmDescription", {
                  name:
                    tokenToRevoke?.name ||
                    tokenToRevoke?.start ||
                    t("apiTokens.token"),
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>
                {t("common.buttons.cancel")}
              </AlertDialogCancel>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  if (tokenToRevoke) void revoke(tokenToRevoke.id);
                }}
              >
                {t("apiTokens.revoke")}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
