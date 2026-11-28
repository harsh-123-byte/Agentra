"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  LogOut,
  Monitor,
  Moon,
  Sun,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { FormField, Input } from "@/components/ui/FormControls";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { TabPanel, Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import type { PublicUser, ThemePreference } from "@/types/auth";
import type { SystemReadinessDTO } from "@/types/api";
import type { GmailConnectionDTO } from "@/types/gmail";

function applyColorSchemeToDocument(theme: ThemePreference) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const value = theme === "system" ? "light dark" : theme;
  try {
    if (theme === "dark") {
      localStorage.removeItem("color-scheme");
    } else {
      localStorage.setItem("color-scheme", value);
    }
  } catch {
    // ignore storage errors
  }
  if (meta) meta.content = value;
}

function subscribeToDarkPreference(callback: () => void): () => void {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

export function SettingsClient() {
  const router = useRouter();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState("profile");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [gmail, setGmail] = useState<GmailConnectionDTO | null>(null);
  const [readiness, setReadiness] = useState<SystemReadinessDTO | null>(null);

  const [name, setName] = useState("");
  const [theme, setTheme] = useState<ThemePreference>("dark");
  const systemIsDark = useSyncExternalStore(
    subscribeToDarkPreference,
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => true
  );

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{
      user: PublicUser;
      gmail: GmailConnectionDTO;
      readiness: SystemReadinessDTO;
    }>("/api/settings")
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setGmail(data.gmail);
        setReadiness(data.readiness);
        setName(data.user.name);

        let localTheme: ThemePreference = "dark";
        try {
          const stored = localStorage.getItem("color-scheme");
          if (stored === "light") localTheme = "light";
          else if (stored === "light dark") localTheme = "system";
        } catch {
          // ignore
        }
        setTheme(localTheme ?? data.user.preferences.theme ?? "dark");
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const data = await apiFetch<{ user: PublicUser }>("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim() }),
      });
      setUser(data.user);
      toast({ title: "Profile updated", tone: "success" });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof ApiClientError ? err.message : "Could not save profile.",
        tone: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleThemeChange(nextTheme: ThemePreference) {
    setTheme(nextTheme);
    applyColorSchemeToDocument(nextTheme);
    setSavingTheme(true);
    try {
      await apiFetch("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({ preferences: { theme: nextTheme } }),
      });
      toast({ title: `Theme set to ${nextTheme}`, tone: "success" });
    } catch {
      // client theme still applied
    } finally {
      setSavingTheme(false);
    }
  }

  async function handleLogout() {
    setSigningOut(true);
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  if (loading) return <Skeleton className="h-72" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your profile, account session, appearance, and connected workspace integrations."
      />

      <Tabs
        ariaLabel="Settings sections"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: "profile", label: "Profile" },
          { id: "account", label: "Account" },
          { id: "appearance", label: "Appearance" },
          { id: "integrations", label: "Integrations" },
        ]}
      />

      <TabPanel tabId="profile" activeTab={activeTab}>
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>Update your display name shown across the workspace.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <FormField label="Full Name" htmlFor="settings-name" required>
                <Input
                  id="settings-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </FormField>
              <FormField label="Email Address" htmlFor="settings-email">
                <Input
                  id="settings-email"
                  disabled
                  value={user?.email ?? ""}
                  className="opacity-70"
                />
              </FormField>
              <div className="flex justify-end pt-2">
                <Button type="submit" loading={savingProfile}>
                  Save Profile
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel tabId="account" activeTab={activeTab}>
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Account Details</CardTitle>
            <CardDescription>Authentication provider and active session controls.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-background p-3.5">
                <dt className="text-muted">User ID</dt>
                <dd className="mt-1 font-mono text-[11px]">{user?.id}</dd>
              </div>
              <div className="rounded-lg border border-border bg-background p-3.5">
                <dt className="text-muted">Auth Provider</dt>
                <dd className="mt-1 font-medium capitalize">{user?.authProvider}</dd>
              </div>
              <div className="rounded-lg border border-border bg-background p-3.5">
                <dt className="text-muted">Created</dt>
                <dd className="mt-1">
                  {user?.createdAt ? new Date(user.createdAt).toLocaleString() : "—"}
                </dd>
              </div>
            </dl>
            <div className="border-t border-border pt-4">
              <Button
                variant="danger"
                loading={signingOut}
                onClick={() => void handleLogout()}
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out of Agentra
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel tabId="appearance" activeTab={activeTab}>
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              Agentra defaults to dark mode. Override or follow your system preference.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  { id: "dark", label: "Dark (Default)", icon: Moon },
                  { id: "light", label: "Light", icon: Sun },
                  {
                    id: "system",
                    label: `System (${systemIsDark ? "dark" : "light"})`,
                    icon: Monitor,
                  },
                ] as const
              ).map((option) => {
                const Icon = option.icon;
                const selected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={savingTheme}
                    onClick={() => void handleThemeChange(option.id)}
                    className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-xs font-medium transition ${
                      selected
                        ? "border-brand bg-brand/10 text-foreground"
                        : "border-border bg-background text-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-brand-accent" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel tabId="integrations" activeTab={activeTab}>
        <Card className="max-w-2xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Connected Integrations &amp; Server Readiness</CardTitle>
              <CardDescription>
                Credentials remain encrypted on the server and are never exposed client-side.
              </CardDescription>
            </div>
            <Link href="/tools">
              <Button size="sm" variant="outline">
                Manage Tools <ExternalLink className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {[
              {
                name: "MongoDB Atlas (Mongoose)",
                ok: Boolean(readiness?.mongodbConnected),
                detail: readiness?.mongodbConnected
                  ? "Connected"
                  : "Set MONGODB_URI in .env.local",
              },
              {
                name: "Gmail OAuth 2.0",
                ok: Boolean(gmail?.connected),
                detail: gmail?.connected
                  ? `Connected (${gmail.googleEmail})`
                  : readiness?.googleOAuthConfigured
                    ? "Ready to connect in Tools"
                    : "Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET",
              },
              {
                name: "Server Gemini Key (.env)",
                ok: Boolean(readiness?.geminiConfigured),
                detail: readiness?.geminiConfigured
                  ? "GEMINI_API_KEY present"
                  : "Optional (or add per-user key in LLMs)",
              },
              {
                name: "Server OpenAI Key (.env)",
                ok: Boolean(readiness?.openaiConfigured),
                detail: readiness?.openaiConfigured
                  ? "OPENAI_API_KEY present"
                  : "Optional (or add per-user key in LLMs)",
              },
            ].map((row) => (
              <div
                key={row.name}
                className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3"
              >
                <span className="font-medium">{row.name}</span>
                <Badge tone={row.ok ? "emerald" : "neutral"}>
                  {row.ok ? <CheckCircle2 className="h-3 w-3" /> : null}
                  {row.detail}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </TabPanel>
    </div>
  );
}
