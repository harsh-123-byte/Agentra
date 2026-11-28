import "server-only";
import { z } from "zod";
import { getLLMProvider } from "./registry";
import type {
  LLMCompletionRequest,
  LLMCompletionResponse,
  LLMProviderId,
  LLMTestResult,
} from "@/types/llm";
import type {
  CandidateProfileDTO,
  EmailAnalysisResult,
  JobOpportunityAnalysis,
} from "@/types/gmail";

const EmailAnalysisSchema = z.object({
  summary: z.string().min(1),
  category: z.enum(["urgent", "action_required", "fyi", "newsletter", "other"]),
  priority: z.enum(["low", "medium", "high"]),
  suggestedReply: z.string().default(""),
  extractedTasks: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().default(""),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
      })
    )
    .default([]),
});

const JobOpportunitySchema = z.object({
  isJobOpening: z.boolean(),
  jobTitle: z.string().default(""),
  company: z.string().default("Unknown Company"),
  location: z.string().default("Remote / Unspecified"),
  matchScore: z.number().min(0).max(100).default(0),
  matchReason: z.string().default(""),
  applicationChannel: z
    .enum(["email_reply", "external_portal", "none"])
    .default("none"),
  recipientEmail: z.string().default(""),
  applicationUrl: z.string().default(""),
  tailoredSubject: z.string().default(""),
  tailoredCoverLetter: z.string().default(""),
  screeningNotes: z.string().default(""),
});

function parseJsonFromModelOutput(raw: string): unknown {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

export class LLMService {
  static async complete(request: LLMCompletionRequest): Promise<LLMCompletionResponse> {
    const provider = getLLMProvider(request.provider);
    return provider.generateCompletion(request);
  }

  static async testConnection(params: {
    provider: LLMProviderId;
    modelName: string;
    apiKey?: string;
  }): Promise<LLMTestResult> {
    const provider = getLLMProvider(params.provider);
    const startedAt = Date.now();
    try {
      const response = await provider.generateCompletion({
        provider: params.provider,
        model: params.modelName,
        apiKey: params.apiKey,
        messages: [{ role: "user", content: "Reply with OK." }],
        maxTokens: 16,
        temperature: 0,
      });

      return {
        connected: true,
        provider: params.provider,
        modelName: response.model,
        message: `Connected successfully to ${provider.displayName} (${response.model}).`,
        latencyMs: response.latencyMs,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Connection test failed.";
      return {
        connected: false,
        provider: params.provider,
        modelName: params.modelName,
        message,
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  static async analyzeEmail(params: {
    provider: LLMProviderId;
    model: string;
    apiKey?: string;
    systemPrompt?: string;
    from: string;
    subject: string;
    bodyText: string;
  }): Promise<{ analysis: EmailAnalysisResult; completion: LLMCompletionResponse }> {
    const prompt = [
      "Analyze the following email and return ONLY valid JSON matching this schema:",
      "{",
      '  "summary": "2-3 sentence concise summary",',
      '  "category": "urgent" | "action_required" | "fyi" | "newsletter" | "other",',
      '  "priority": "low" | "medium" | "high",',
      '  "suggestedReply": "Polite, ready-to-send reply draft (or empty string if no reply needed)",',
      '  "extractedTasks": [{ "title": "Short action item", "description": "Details", "priority": "low" | "medium" | "high" }]',
      "}",
      "",
      `From: ${params.from}`,
      `Subject: ${params.subject}`,
      "Body:",
      params.bodyText.slice(0, 8000),
    ].join("\n");

    const completion = await this.complete({
      provider: params.provider,
      model: params.model,
      apiKey: params.apiKey,
      systemPrompt:
        params.systemPrompt ??
        "You are Agentra's executive inbox triage agent. Extract accurate summaries, replies, and actionable tasks.",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      responseFormat: "json",
    });

    const parsed = EmailAnalysisSchema.parse(parseJsonFromModelOutput(completion.content));
    return {
      analysis: parsed,
      completion,
    };
  }

  static async analyzeJobOpeningEmail(params: {
    provider: LLMProviderId;
    model: string;
    apiKey?: string;
    profile: CandidateProfileDTO;
    from: string;
    replyTo?: string;
    subject: string;
    bodyText: string;
  }): Promise<{ analysis: JobOpportunityAnalysis; completion: LLMCompletionResponse }> {
    const profileBlock = [
      `Full Name: ${params.profile.fullName}`,
      `Email: ${params.profile.email}`,
      params.profile.phone ? `Phone: ${params.profile.phone}` : "",
      params.profile.location ? `Location: ${params.profile.location}` : "",
      params.profile.headline ? `Headline: ${params.profile.headline}` : "",
      `Years of Experience: ${params.profile.yearsOfExperience}`,
      params.profile.targetRoles.length > 0
        ? `Target Roles: ${params.profile.targetRoles.join(", ")}`
        : "",
      params.profile.skills.length > 0
        ? `Skills: ${params.profile.skills.join(", ")}`
        : "",
      params.profile.linkedinUrl ? `LinkedIn: ${params.profile.linkedinUrl}` : "",
      params.profile.githubUrl ? `GitHub: ${params.profile.githubUrl}` : "",
      params.profile.portfolioUrl ? `Portfolio: ${params.profile.portfolioUrl}` : "",
      params.profile.summary ? `Summary:\n${params.profile.summary}` : "",
      params.profile.resumeText
        ? `Resume / Experience:\n${params.profile.resumeText.slice(0, 5000)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const prompt = [
      "Evaluate whether this email announces a real job opening, internship, freelance contract, or recruiter hiring outreach, and compare it against the candidate profile.",
      "Rules:",
      "- Return ONLY valid JSON matching the schema below.",
      "- Set isJobOpening=false for newsletters without active openings, receipts, OTPs, promotional spam, or unrelated messages.",
      "- Set applicationChannel='email_reply' ONLY if a human recruiter/hiring email or explicit mailto/reply address accepts direct email applications (NEVER select email_reply if the sender/replyTo is a noreply/no-reply/notifications/automated address unless a different explicit hiring email is written inside the email body).",
      "- Set applicationChannel='external_portal' if applying requires visiting a web link (LinkedIn, Workday, Greenhouse, Lever, Indeed, company career portal, Google Form, etc.) and put the best URL in applicationUrl.",
      "- Never invent skills, companies, degrees, or experience not present in the Candidate Profile.",
      "- Write a concise, natural, professional tailoredCoverLetter signed with the candidate's real name and links.",
      "",
      "JSON Schema:",
      "{",
      '  "isJobOpening": boolean,',
      '  "jobTitle": "Role title or empty string",',
      '  "company": "Company name or Unknown Company",',
      '  "location": "Location / Remote",',
      '  "matchScore": number (0 to 100),',
      '  "matchReason": "1-2 sentence explanation of fit",',
      '  "applicationChannel": "email_reply" | "external_portal" | "none",',
      '  "recipientEmail": "Direct recruiter/hiring email if email_reply else empty string",',
      '  "applicationUrl": "Direct job apply URL if external_portal else empty string",',
      '  "tailoredSubject": "Application email subject line",',
      '  "tailoredCoverLetter": "Tailored application email / cover letter grounded strictly in Candidate Profile",',
      '  "screeningNotes": "Key details or suggested answers for application forms"',
      "}",
      "",
      "### CANDIDATE PROFILE",
      profileBlock,
      "",
      "### INCOMING EMAIL",
      `From: ${params.from}`,
      params.replyTo ? `Reply-To: ${params.replyTo}` : "",
      `Subject: ${params.subject}`,
      "Body:",
      params.bodyText.slice(0, 8000),
    ]
      .filter(Boolean)
      .join("\n");

    const completion = await this.complete({
      provider: params.provider,
      model: params.model,
      apiKey: params.apiKey,
      systemPrompt:
        "You are Agentra's Job Search & Application Agent. Be strictly factual to the candidate profile and cautious about automated noreply senders.",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      responseFormat: "json",
    });

    const parsed = JobOpportunitySchema.parse(parseJsonFromModelOutput(completion.content));
    return { analysis: parsed, completion };
  }
}
