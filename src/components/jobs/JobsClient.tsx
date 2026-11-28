"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import {
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/ui/FormControls";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";
import { TabPanel, Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import type {
  CandidateProfileDTO,
  GmailConnectionDTO,
  JobApplicationDTO,
  JobApplicationMode,
  JobApplicationStatus,
  JobScanSummary,
} from "@/types/gmail";
import type { LLMConfigDTO } from "@/types/llm";

const STATUS_META: Record<
  JobApplicationStatus,
  { label: string; tone: BadgeTone }
> = {
  pending_approval: { label: "Pending Approval", tone: "amber" },
  draft_created: { label: "Gmail Draft Saved", tone: "sky" },
  applied_email: { label: "Applied via Email", tone: "emerald" },
  portal_action_required: { label: "Portal Link Ready", tone: "indigo" },
  applied_manual: { label: "Applied Manually", tone: "emerald" },
  skipped: { label: "Skipped", tone: "neutral" },
  failed: { label: "Send Failed", tone: "rose" },
};

const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

function matchScoreTone(score: number): BadgeTone {
  if (score >= 80) return "emerald";
  if (score >= 60) return "indigo";
  return "amber";
}

function splitCommaList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function JobsClient() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("applications");
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [applications, setApplications] = useState<JobApplicationDTO[]>([]);
  const [gmail, setGmail] = useState<GmailConnectionDTO | null>(null);
  const [llms, setLlms] = useState<LLMConfigDTO[]>([]);

  // Candidate Profile form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [headline, setHeadline] = useState("");
  const [yearsOfExperience, setYearsOfExperience] = useState(0);
  const [targetRolesInput, setTargetRolesInput] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [preferredLlmConfigId, setPreferredLlmConfigId] = useState("");
  const [autoScanOnSync, setAutoScanOnSync] = useState(true);
  const [autoApplyEnabled, setAutoApplyEnabled] = useState(false);
  const [applicationMode, setApplicationMode] =
    useState<JobApplicationMode>("draft_and_approve");
  const [minMatchScore, setMinMatchScore] = useState(65);

  // Modal state for reviewing/sending an application
  const [selectedJob, setSelectedJob] = useState<JobApplicationDTO | null>(null);
  const [editRecipient, setEditRecipient] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [acting, setActing] = useState(false);

  function hydrateProfile(p: CandidateProfileDTO) {
    setFullName(p.fullName);
    setEmail(p.email);
    setPhone(p.phone);
    setLocation(p.location);
    setHeadline(p.headline);
    setYearsOfExperience(p.yearsOfExperience);
    setTargetRolesInput(p.targetRoles.join(", "));
    setSkillsInput(p.skills.join(", "));
    setLinkedinUrl(p.linkedinUrl);
    setGithubUrl(p.githubUrl);
    setPortfolioUrl(p.portfolioUrl);
    setSummary(p.summary);
    setResumeText(p.resumeText);
    setPreferredLlmConfigId(p.preferredLlmConfigId ?? "");
    setAutoScanOnSync(p.autoScanOnSync);
    setAutoApplyEnabled(p.autoApplyEnabled);
    setApplicationMode(p.applicationMode);
    setMinMatchScore(p.minMatchScore);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{
        applications: JobApplicationDTO[];
        profile: CandidateProfileDTO;
        gmail: GmailConnectionDTO;
      }>("/api/jobs"),
      apiFetch<{ llms: LLMConfigDTO[] }>("/api/llms"),
    ])
      .then(([jobsRes, llmsRes]) => {
        if (!active) return;
        setApplications(jobsRes.applications);
        setGmail(jobsRes.gmail);
        setLlms(llmsRes.llms);
        hydrateProfile(jobsRes.profile);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          title: "Failed to load Job Auto-Apply workspace",
          description: err instanceof Error ? err.message : "Unexpected error.",
          tone: "error",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const hasSendScope = Boolean(gmail?.scopes?.includes(GMAIL_SEND_SCOPE));
  const profileReady =
    fullName.trim().length > 0 &&
    (resumeText.trim().length > 0 ||
      summary.trim().length > 0 ||
      splitCommaList(skillsInput).length > 0);

  async function handleConnectGmail() {
    try {
      const { url } = await apiFetch<{ url: string }>(
        "/api/auth/google/url?mode=connect_gmail"
      );
      window.location.assign(url);
    } catch (err) {
      toast({
        title: "Unable to connect Gmail",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Google OAuth credentials are missing.",
        tone: "error",
      });
    }
  }

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { profile } = await apiFetch<{ profile: CandidateProfileDTO }>(
        "/api/profile",
        {
          method: "PUT",
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            location: location.trim(),
            headline: headline.trim(),
            yearsOfExperience: Number(yearsOfExperience) || 0,
            targetRoles: splitCommaList(targetRolesInput),
            skills: splitCommaList(skillsInput),
            linkedinUrl: linkedinUrl.trim(),
            githubUrl: githubUrl.trim(),
            portfolioUrl: portfolioUrl.trim(),
            summary: summary.trim(),
            resumeText: resumeText.trim(),
            preferredLlmConfigId: preferredLlmConfigId || undefined,
            autoScanOnSync,
            autoApplyEnabled,
            applicationMode,
            minMatchScore: Math.max(0, Math.min(100, Number(minMatchScore) || 0)),
          }),
        }
      );
      hydrateProfile(profile);
      toast({
        title: "Candidate Profile saved",
        description:
          "Your profile and auto-apply preferences are ready for incoming job emails.",
        tone: "success",
      });
    } catch (err) {
      toast({
        title: "Failed to save profile",
        description: err instanceof ApiClientError ? err.message : "Error saving.",
        tone: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleScanNow(onlyUnscanned = true) {
    setScanning(true);
    try {
      const res = await apiFetch<{
        summary: JobScanSummary;
        applications: JobApplicationDTO[];
      }>("/api/jobs/scan", {
        method: "POST",
        body: JSON.stringify({ syncFirst: true, onlyUnscanned, maxEmails: 12 }),
      });
      setApplications(res.applications);
      if (res.summary.reason) {
        toast({
          title: "Scan paused",
          description: res.summary.reason,
          tone: "error",
        });
      } else {
        toast({
          title: `Scanned ${res.summary.scannedCount} email(s)`,
          description: `Found ${res.summary.detectedJobsCount} job opening(s) · Auto-applied: ${res.summary.autoAppliedCount} · Drafted: ${res.summary.draftedCount} · Queued: ${res.summary.queuedCount}`,
          tone: "success",
        });
      }
      setActiveTab("applications");
    } catch (err) {
      toast({
        title: "Job scan failed",
        description: err instanceof ApiClientError ? err.message : "Scan failed.",
        tone: "error",
      });
    } finally {
      setScanning(false);
    }
  }

  function openReviewModal(job: JobApplicationDTO) {
    setSelectedJob(job);
    setEditRecipient(job.recipientEmail ?? "");
    setEditSubject(job.tailoredSubject);
    setEditBody(job.tailoredCoverLetter);
  }

  async function handleApplicationAction(
    action: "send" | "draft" | "mark_applied" | "skip"
  ) {
    if (!selectedJob) return;
    setActing(true);
    try {
      const { application } = await apiFetch<{
        application: JobApplicationDTO;
      }>(`/api/jobs/${selectedJob.id}/action`, {
        method: "POST",
        body: JSON.stringify({
          action,
          recipientEmail: editRecipient.trim() || undefined,
          tailoredSubject: editSubject.trim() || undefined,
          tailoredCoverLetter: editBody.trim() || undefined,
        }),
      });

      setApplications((prev) =>
        prev.map((item) => (item.id === application.id ? application : item))
      );
      setSelectedJob(null);
      const label =
        action === "send"
          ? "Application sent via Gmail"
          : action === "draft"
            ? "Saved as Gmail draft"
            : action === "mark_applied"
              ? "Marked as applied"
              : "Job skipped";
      toast({ title: label, tone: "success" });
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof ApiClientError ? err.message : "Could not complete action.",
        tone: "error",
      });
    } finally {
      setActing(false);
    }
  }

  async function handleCopyCoverLetter(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Cover letter copied", tone: "success" });
    } catch {
      toast({ title: "Copy failed", tone: "error" });
    }
  }

  const appliedCount = applications.filter(
    (a) => a.status === "applied_email" || a.status === "applied_manual"
  ).length;
  const actionNeededCount = applications.filter(
    (a) =>
      a.status === "pending_approval" ||
      a.status === "draft_created" ||
      a.status === "portal_action_required"
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Auto-Apply"
        description="Save your Candidate Profile so Agentra detects job openings in Gmail, tailors your application, and drafts or applies automatically."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {!gmail?.connected || !hasSendScope ? (
              <Button variant="outline" size="sm" onClick={() => void handleConnectGmail()}>
                <Mail className="h-3.5 w-3.5" />
                {gmail?.connected ? "Reconnect Gmail (Enable Send)" : "Connect Gmail"}
              </Button>
            ) : null}
            <Button
              size="sm"
              loading={scanning}
              onClick={() => void handleScanNow(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync &amp; Scan Gmail
            </Button>
          </div>
        }
      />

      {loading ? (
        <PageCardsSkeleton count={3} />
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="text-xs text-muted">Gmail Permission</p>
                  <p className="mt-1 text-sm font-semibold">
                    {!gmail?.connected
                      ? "Not Connected"
                      : hasSendScope
                        ? "Read + Send Active"
                        : "Read-Only (Reconnect Needed)"}
                  </p>
                </div>
                <Badge
                  tone={
                    !gmail?.connected
                      ? "neutral"
                      : hasSendScope
                        ? "emerald"
                        : "amber"
                  }
                >
                  {gmail?.connected ? gmail.googleEmail ?? "Connected" : "Offline"}
                </Badge>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="text-xs text-muted">Candidate Profile</p>
                  <p className="mt-1 text-sm font-semibold">
                    {profileReady ? fullName : "Incomplete"}
                  </p>
                </div>
                <Badge tone={profileReady ? "emerald" : "amber"}>
                  {autoApplyEnabled
                    ? applicationMode === "auto_send_email"
                      ? "Auto-Send On"
                      : "Draft & Approve"
                    : "Scan Only"}
                </Badge>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="text-xs text-muted">Applications Tracked</p>
                  <p className="mt-1 text-sm font-semibold tabular-nums">
                    {appliedCount} Applied · {actionNeededCount} Ready
                  </p>
                </div>
                <Badge tone="indigo">{applications.length} Total</Badge>
              </CardContent>
            </Card>
          </div>

          {!profileReady ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Complete your Candidate Profile first</p>
                  <p className="mt-0.5 text-muted">
                    Add your full name and skills, summary, or resume text so the agent can
                    match openings accurately without inventing experience.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setActiveTab("profile")}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Edit Candidate Profile
              </Button>
            </div>
          ) : null}

          <Tabs
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              {
                id: "applications",
                label: "Detected Job Openings",
                count: applications.length,
              },
              { id: "profile", label: "Candidate Profile & Auto-Apply Rules" },
            ]}
          />

          <TabPanel tabId="applications" activeTab={activeTab}>
            {applications.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Briefcase className="mx-auto h-9 w-9 text-muted" />
                  <h2 className="mt-3 text-sm font-semibold">
                    No job openings detected yet
                  </h2>
                  <p className="mx-auto mt-1 max-w-md text-xs text-muted">
                    Save your Candidate Profile, connect Gmail, and click{" "}
                    <strong>Sync &amp; Scan Gmail</strong> (or sync from{" "}
                    <Link href="/inbox" className="text-indigo-400 hover:underline">
                      Inbox
                    </Link>
                    ). Agentra will scan incoming emails and prepare or send applications.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveTab("profile")}
                    >
                      Configure Profile
                    </Button>
                    <Button
                      size="sm"
                      loading={scanning}
                      onClick={() => void handleScanNow(false)}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Scan Cached Emails
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {applications.map((job) => {
                  const statusMeta = STATUS_META[job.status];
                  return (
                    <Card key={job.id}>
                      <CardContent className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold">{job.jobTitle}</h3>
                              <Badge tone={matchScoreTone(job.matchScore)}>
                                {job.matchScore}% Match
                              </Badge>
                              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                              <Badge tone="neutral">
                                {job.applicationChannel === "email_reply"
                                  ? "Direct Email"
                                  : job.applicationChannel === "external_portal"
                                    ? "Web Portal"
                                    : "Info Only"}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted">
                              {job.company} · {job.location} · From: {job.from} ·{" "}
                              {new Date(job.receivedAt).toLocaleDateString()}
                            </p>
                            <p className="text-xs leading-relaxed text-foreground/85">
                              {job.matchReason}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {job.applicationUrl ? (
                              <a
                                href={job.applicationUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Button size="sm" variant="outline">
                                  Open Portal <ExternalLink className="h-3 w-3" />
                                </Button>
                              </a>
                            ) : null}
                            <Button
                              size="sm"
                              onClick={() => openReviewModal(job)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Review &amp; Apply
                            </Button>
                          </div>
                        </div>

                        {job.errorMessage ? (
                          <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{job.errorMessage}</span>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabPanel>

          <TabPanel tabId="profile" activeTab={activeTab}>
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Candidate Profile</CardTitle>
                  <CardDescription>
                    Agentra uses only the facts you save here when matching job emails and
                    writing your cover letters.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField label="Full Name" htmlFor="cp-name" required>
                      <Input
                        id="cp-name"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Kumar Harsh"
                      />
                    </FormField>
                    <FormField label="Contact Email" htmlFor="cp-email">
                      <Input
                        id="cp-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </FormField>
                    <FormField label="Phone" htmlFor="cp-phone">
                      <Input
                        id="cp-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXXXXX"
                      />
                    </FormField>
                    <FormField label="Location" htmlFor="cp-location">
                      <Input
                        id="cp-location"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Bengaluru / Remote"
                      />
                    </FormField>
                    <FormField label="Professional Headline" htmlFor="cp-headline">
                      <Input
                        id="cp-headline"
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        placeholder="Full-Stack Engineer (Next.js, TypeScript, AI Agents)"
                      />
                    </FormField>
                    <FormField label="Years of Experience" htmlFor="cp-yoe">
                      <Input
                        id="cp-yoe"
                        type="number"
                        min={0}
                        max={60}
                        value={yearsOfExperience}
                        onChange={(e) =>
                          setYearsOfExperience(Number(e.target.value) || 0)
                        }
                      />
                    </FormField>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Target Roles"
                      htmlFor="cp-roles"
                      hint="Comma-separated roles you want to apply for"
                    >
                      <Input
                        id="cp-roles"
                        value={targetRolesInput}
                        onChange={(e) => setTargetRolesInput(e.target.value)}
                        placeholder="Frontend Engineer, Full-Stack Developer, AI Engineer"
                      />
                    </FormField>
                    <FormField
                      label="Core Skills"
                      htmlFor="cp-skills"
                      hint="Comma-separated technical & domain skills"
                    >
                      <Input
                        id="cp-skills"
                        value={skillsInput}
                        onChange={(e) => setSkillsInput(e.target.value)}
                        placeholder="TypeScript, Next.js, React, Node.js, MongoDB, Python"
                      />
                    </FormField>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <FormField label="LinkedIn URL" htmlFor="cp-linkedin">
                      <Input
                        id="cp-linkedin"
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="https://linkedin.com/in/..."
                      />
                    </FormField>
                    <FormField label="GitHub URL" htmlFor="cp-github">
                      <Input
                        id="cp-github"
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        placeholder="https://github.com/..."
                      />
                    </FormField>
                    <FormField label="Portfolio / Resume Link" htmlFor="cp-portfolio">
                      <Input
                        id="cp-portfolio"
                        value={portfolioUrl}
                        onChange={(e) => setPortfolioUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </FormField>
                  </div>

                  <FormField label="Short Pitch / Summary" htmlFor="cp-summary">
                    <Textarea
                      id="cp-summary"
                      rows={3}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="2-4 sentences highlighting your strongest achievements and what roles you're targeting."
                    />
                  </FormField>

                  <FormField
                    label="Resume / Experience Details"
                    htmlFor="cp-resume"
                    required
                    hint="Paste plain text from your resume (work history, projects, education, achievements)."
                  >
                    <Textarea
                      id="cp-resume"
                      rows={8}
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Paste your work experience, projects, education, and measurable results..."
                    />
                  </FormField>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Automation &amp; Gmail Apply Rules</CardTitle>
                  <CardDescription>
                    Control whether Agentra drafts for 1-click approval or automatically
                    emails direct recruiters.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-3">
                    <FormField label="Preferred LLM" htmlFor="cp-llm">
                      <Select
                        id="cp-llm"
                        value={preferredLlmConfigId}
                        onChange={(e) => setPreferredLlmConfigId(e.target.value)}
                      >
                        <option value="">Auto-select connected LLM / server default</option>
                        {llms.map((llm) => (
                          <option key={llm.id} value={llm.id}>
                            {llm.name} ({llm.provider} · {llm.modelName})
                          </option>
                        ))}
                      </Select>
                    </FormField>

                    <FormField label="Application Mode" htmlFor="cp-mode">
                      <Select
                        id="cp-mode"
                        value={applicationMode}
                        onChange={(e) =>
                          setApplicationMode(e.target.value as JobApplicationMode)
                        }
                      >
                        <option value="draft_and_approve">
                          Draft &amp; 1-Click Approve (Recommended)
                        </option>
                        <option value="auto_send_email">
                          Auto-Send to Recruiter Emails
                        </option>
                      </Select>
                    </FormField>

                    <FormField
                      label="Minimum Match Score (%)"
                      htmlFor="cp-score"
                      hint="Ignore jobs scoring below this threshold"
                    >
                      <Input
                        id="cp-score"
                        type="number"
                        min={0}
                        max={100}
                        value={minMatchScore}
                        onChange={(e) => setMinMatchScore(Number(e.target.value) || 0)}
                      />
                    </FormField>
                  </div>

                  <div className="space-y-2.5 rounded-xl border border-border bg-background p-4 text-xs">
                    <label className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={autoScanOnSync}
                        onChange={(e) => setAutoScanOnSync(e.target.checked)}
                      />
                      <span>
                        Automatically scan incoming emails for job openings on{" "}
                        <strong>Inbox Sync</strong> and scheduled{" "}
                        <strong>Cron</strong> runs
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={autoApplyEnabled}
                        onChange={(e) => setAutoApplyEnabled(e.target.checked)}
                      />
                      <span>
                        Enable <strong>Job Auto-Apply</strong> (automatically drafts or
                        sends direct recruiter replies based on Application Mode; external web
                        portals always create a Ready-to-Apply packet &amp; task)
                      </span>
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" loading={savingProfile}>
                      <CheckCircle2 className="h-4 w-4" />
                      Save Candidate Profile
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </form>
          </TabPanel>
        </>
      )}

      <ModalDialog
        open={Boolean(selectedJob)}
        onClose={() => setSelectedJob(null)}
        title={selectedJob ? `${selectedJob.jobTitle} · ${selectedJob.company}` : "Job"}
        description={
          selectedJob
            ? `Match ${selectedJob.matchScore}% — ${selectedJob.matchReason}`
            : ""
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedJob ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Badge tone={STATUS_META[selectedJob.status].tone}>
                {STATUS_META[selectedJob.status].label}
              </Badge>
              <span>From: {selectedJob.from}</span>
              <span>· Subject: {selectedJob.emailSubject}</span>
            </div>

            {selectedJob.applicationUrl ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-indigo-300">
                    External Application Portal Detected
                  </p>
                  <p className="truncate text-muted">{selectedJob.applicationUrl}</p>
                </div>
                <a
                  href={selectedJob.applicationUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button size="sm" variant="outline">
                    Open Portal <ExternalLink className="h-3 w-3" />
                  </Button>
                </a>
              </div>
            ) : null}

            <FormField
              label="Recipient Recruiter Email (for Direct Gmail Apply)"
              htmlFor="job-recipient"
              hint="Leave blank for portal-only jobs; automated noreply senders are blocked from auto-send."
            >
              <Input
                id="job-recipient"
                type="email"
                value={editRecipient}
                onChange={(e) => setEditRecipient(e.target.value)}
                placeholder="recruiter@company.com"
              />
            </FormField>

            <FormField label="Application Email Subject" htmlFor="job-subject">
              <Input
                id="job-subject"
                value={editSubject}
                onChange={(e) => setEditSubject(e.target.value)}
              />
            </FormField>

            <FormField
              label="Tailored Cover Letter / Application Message"
              htmlFor="job-body"
            >
              <Textarea
                id="job-body"
                rows={8}
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
              />
            </FormField>

            {selectedJob.screeningNotes ? (
              <div className="rounded-xl border border-border bg-background p-3 text-xs">
                <p className="font-semibold text-foreground">
                  Suggested Screening Notes / Checklist
                </p>
                <p className="mt-1 whitespace-pre-wrap text-muted">
                  {selectedJob.screeningNotes}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleCopyCoverLetter(editBody)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Letter
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={acting}
                  onClick={() => void handleApplicationAction("skip")}
                >
                  Skip
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedJob.applicationUrl ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={acting}
                    onClick={() => void handleApplicationAction("mark_applied")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Applied
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!editRecipient.trim()}
                  loading={acting}
                  onClick={() => void handleApplicationAction("draft")}
                >
                  Save Gmail Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!editRecipient.trim()}
                  loading={acting}
                  onClick={() => void handleApplicationAction("send")}
                >
                  <Send className="h-3.5 w-3.5" />
                  Send Application
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
