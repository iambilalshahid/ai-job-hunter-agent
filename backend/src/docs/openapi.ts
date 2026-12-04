import { z } from "zod";
import { updatePreferencesSchema } from "../services/profile.service";
import {
  changePasswordSchema,
  ingestSchema,
  loginSchema,
  registerSchema,
  resumeUploadSchema,
  sendApplicationSchema,
  updateResumeSkillsSchema,
} from "../validation";

/**
 * OpenAPI 3.0 contract for the frontend. Request bodies are generated from the same Zod
 * schemas the routes validate with, so they cannot drift; response shapes are written here
 * and must be updated together with src/types/** when a field changes.
 */
const body = (schema: z.ZodType) => z.toJSONSchema(schema, { io: "input", target: "openapi-3.0" });

const json = (schema: object) => ({ "application/json": { schema } });
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const ok = (description: string, schema?: object) => ({ description, ...(schema ? { content: json(schema) } : {}) });
const err = (description: string) => ok(description, ref("Error"));

const commonAuthErrors = {
  401: err("Not signed in, or the session expired (the cookie is cleared). Send the user to the login page."),
};
const idParam = (name: string, description: string, type: "string" | "integer" = "string") => ({
  name,
  in: "path",
  required: true,
  description,
  schema: { type },
});

const stringArray = { type: "array", items: { type: "string" } };
const nullableString = { type: "string", nullable: true };
const nullableInt = { type: "integer", nullable: true };

export function buildOpenApiSpec() {
  return {
    openapi: "3.0.3",
    info: {
      title: "AI Job Agent API",
      version: "1.0.0",
      description: [
        "Backend for the AI Job Agent. **Every route except health, auth and ingest needs a signed-in session.**",
        "",
        "### How auth works (frontend checklist)",
        "1. `POST /api/auth/register` only creates the account (no cookie). Then call `POST /api/auth/login`, which sets an **httpOnly cookie `sid`**. The frontend never sees or stores a token.",
        "2. Every `fetch` to this API must use **`credentials: \"include\"`**, or the cookie is not sent and you get 401.",
        "3. On app start call `GET /api/auth/me`: 200 = signed in, 401 = show login.",
        "4. Any **401** from any route means the session is gone: clear cached data and go to login.",
        "5. `POST /api/auth/logout` (needs the session) deletes it server-side and clears the cookie.",
        "",
        "Every error body is `{ error: string }`. Validate fields on the client with the same rules shown in each request schema.",
        "Login rate limit returns `429` with a `Retry-After` header (seconds; exposed to the browser via CORS).",
        "",
        "**Data is per account:** jobs, applications, resumes and the profile only ever contain the signed-in user's own data.",
        "",
        "Try it here: run **login** first; the browser keeps the cookie, so the other calls work from this page.",
      ].join("\n"),
    },
    servers: [{ url: "/", description: "This server" }],
    tags: [
      { name: "Auth", description: "Accounts and sessions" },
      { name: "Profile", description: "Matching preferences and the WhatsApp ingest key" },
      { name: "Resumes", description: "CV upload, AI extraction and intro video" },
      { name: "Jobs", description: "Scored job posts" },
      { name: "Applications", description: "Sent applications (real emails)" },
      { name: "Ingest", description: "Used by the WhatsApp worker, not the frontend" },
      { name: "Health" },
    ],
    components: {
      securitySchemes: {
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "sid",
          description: "httpOnly session cookie set by POST /api/auth/login. Browsers send it automatically with credentials: \"include\".",
        },
        ingestKey: {
          type: "apiKey",
          in: "header",
          name: "x-api-key",
          description: "Personal ingest key from GET /api/profile/ingest-key (format jak_<userId>_<signature>).",
        },
      },
      schemas: {
        Error: {
          type: "object",
          required: ["error"],
          properties: {
            error: { type: "string", example: "Invalid username or password" },
          },
        },
        AuthUser: {
          type: "object",
          required: ["id", "username", "email"],
          properties: {
            id: { type: "integer", example: 1 },
            username: { type: "string", example: "ahmer" },
            email: { type: "string", nullable: true, example: "ahmer@example.com", description: "null for accounts created before sign-up collected an email" },
          },
        },
        AuthUserResponse: { type: "object", required: ["user"], properties: { user: ref("AuthUser") } },
        AuthSessionResponse: {
          type: "object",
          required: ["user", "expiresAt"],
          properties: { user: ref("AuthUser"), expiresAt: { type: "string", format: "date-time" } },
        },
        Ok: { type: "object", required: ["ok"], properties: { ok: { type: "boolean", example: true } } },
        ProfilePreferences: {
          type: "object",
          properties: {
            extractedSkills: stringArray,
            yearsOfExperience: { type: "number", nullable: true },
            primaryRole: nullableString,
            resumeSummary: nullableString,
            baseCity: { type: "string", example: "Lahore" },
            preferredCities: stringArray,
            openToAnywhereInPakistan: { type: "boolean" },
            openToRemote: { type: "boolean" },
            minMatchScore: { type: "integer", minimum: 25, maximum: 95 },
            skillMatchStrictness: { type: "string", enum: ["FLEXIBLE", "BALANCED", "STRICT"] },
            locationStrictness: { type: "string", enum: ["STRICT", "PREFER"] },
          },
        },
        Resume: {
          type: "object",
          required: ["id", "filename", "storedName", "uploadedAt", "isActive", "skills"],
          properties: {
            id: { type: "string", example: "ce4a85d9" },
            filename: { type: "string" },
            storedName: { type: "string" },
            uploadedAt: { type: "string", format: "date-time" },
            isActive: { type: "boolean", description: "Only the active resume is used for scoring and sending." },
            skills: stringArray,
            cloudinaryUrl: nullableString,
            cloudinaryPublicId: nullableString,
            introVideoUrl: nullableString,
            introVideoPublicId: nullableString,
          },
        },
        ResumeList: { type: "object", properties: { resumes: { type: "array", items: ref("Resume") } } },
        ResumeStatus: {
          type: "object",
          properties: {
            id: { type: "string" },
            extractionStatus: { type: "string", enum: ["PENDING", "PROCESSING", "READY", "FAILED"] },
            extractionStage: nullableString,
            progress: { type: "integer", minimum: 0, maximum: 100 },
            resume: { allOf: [ref("Resume")], nullable: true },
          },
        },
        Job: {
          type: "object",
          description: "A scored job post owned by the signed-in user. JSON-array fields are strings to JSON.parse.",
          properties: {
            id: { type: "integer" },
            userId: nullableInt,
            source: { type: "string", enum: ["WHATSAPP", "CAREER_PAGE", "EMAIL_ALERT"] },
            sourceRef: nullableString,
            sourcePlatform: { type: "string" },
            sourceSubType: nullableString,
            sourceName: nullableString,
            rawText: { type: "string" },
            title: nullableString,
            companyName: nullableString,
            location: nullableString,
            locationCity: nullableString,
            workMode: { type: "string", example: "REMOTE" },
            experienceMin: nullableInt,
            experienceMax: nullableInt,
            status: { type: "string", enum: ["NEW", "SKIPPED", "PENDING", "PENDING_LINK", "APPLIED", "FAILED"] },
            isJobPosting: { type: "boolean" },
            sourceType: { type: "string", enum: ["TEXT", "IMAGE_FLYER"] },
            rawImageUrl: nullableString,
            requiredSkillsJson: { type: "string", example: "[\"React\",\"Node.js\"]" },
            matchedSkillsJson: { type: "string" },
            missingSkillsJson: { type: "string" },
            skillMatchScore: { type: "integer" },
            locationMatchPassed: { type: "boolean" },
            locationMatchReason: nullableString,
            overallScore: { type: "integer", minimum: 0, maximum: 100 },
            scoreReasoning: nullableString,
            applyChannel: { type: "string", example: "EMAIL" },
            applyEmail: nullableString,
            applyUrl: nullableString,
            scamRiskScore: { type: "integer" },
            scamFlagsJson: { type: "string" },
            isSuspectedScam: { type: "boolean" },
            tailoredEmailSubject: nullableString,
            tailoredEmailBody: nullableString,
            matchScore: nullableInt,
            matchReason: nullableString,
            companyId: nullableInt,
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        JobsPage: {
          type: "object",
          properties: {
            jobs: { type: "array", items: ref("Job") },
            items: { type: "array", items: ref("Job"), description: "Same as jobs (kept for older clients)." },
            total: { type: "integer" },
            page: { type: "integer" },
            limit: { type: "integer" },
            totalPages: { type: "integer" },
            activeMinMatchScore: { type: "integer" },
            stats: {
              type: "object",
              properties: {
                total: { type: "integer" },
                pending: { type: "integer" },
                applied: { type: "integer" },
                skipped: { type: "integer" },
              },
            },
          },
        },
        Application: {
          type: "object",
          properties: {
            id: { type: "integer" },
            userId: nullableInt,
            jobId: { type: "integer" },
            toEmail: { type: "string" },
            subject: { type: "string" },
            body: { type: "string" },
            status: { type: "string", enum: ["DRAFT", "SENT", "FAILED", "REJECTED"] },
            error: nullableString,
            sentAt: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    security: [{ sessionCookie: [] }],
    paths: {
      "/api/health": {
        get: {
          tags: ["Health"],
          summary: "Liveness check",
          security: [],
          responses: { 200: ok("Up", { type: "object", properties: { status: { type: "string" }, uptime: { type: "number" } } }) },
        },
      },

      // ---------- Auth ----------
      "/api/auth/config": {
        get: {
          tags: ["Auth"],
          summary: "Whether new accounts can be created (show or hide the sign-up link)",
          security: [],
          responses: { 200: ok("Config", { type: "object", properties: { signupOpen: { type: "boolean" } } }) },
        },
      },
      "/api/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Create an account (does NOT sign in — call login next)",
          description:
            "Username: 3-32 chars `A-Z a-z 0-9 . _ -`, case-insensitive (stored lowercase). Email: required, valid address, max 254 chars, stored lowercase, one account per email. Password: 8-128 chars. Open sign-up by default; with AUTH_ALLOW_SIGNUP=false only the first account can register.",
          security: [],
          requestBody: { required: true, content: json(body(registerSchema)) },
          responses: {
            201: ok("Account created", ref("AuthUserResponse")),
            400: err("Invalid registration payload"),
            403: err("Registration closed (AUTH_ALLOW_SIGNUP=false and an account exists)"),
            409: err("Username already taken, or Email already registered"),
          },
        },
      },
      "/api/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Sign in",
          description: "Sign in with the username (not the email). Sets the `sid` cookie; the response `user` includes the account email (null for accounts created before email was collected). The error never says whether the username or the password was wrong.",
          security: [],
          requestBody: { required: true, content: json(body(loginSchema)) },
          responses: {
            200: ok("Signed in; `sid` cookie set", ref("AuthSessionResponse")),
            400: err("Invalid login payload"),
            401: err("Invalid username or password"),
            429: {
              description: "Too many failed attempts (5 per username+IP per 15 min)",
              headers: { "Retry-After": { schema: { type: "integer" }, description: "Seconds until the next try" } },
              content: json(ref("Error")),
            },
          },
        },
      },
      "/api/auth/logout": {
        post: {
          tags: ["Auth"],
          summary: "Sign out (deletes the session and clears the cookie)",
          responses: { 200: ok("Signed out", ref("Ok")), ...commonAuthErrors },
        },
      },
      "/api/auth/me": {
        get: {
          tags: ["Auth"],
          summary: "Current user — call on app start to know if the user is signed in",
          responses: { 200: ok("Signed in", ref("AuthUserResponse")), ...commonAuthErrors },
        },
      },
      "/api/auth/change-password": {
        post: {
          tags: ["Auth"],
          summary: "Change password (signs out all OTHER devices; this one stays signed in)",
          requestBody: { required: true, content: json(body(changePasswordSchema)) },
          responses: {
            200: ok("Changed", ref("Ok")),
            400: err("Invalid password payload, or 'Current password is incorrect'"),
            ...commonAuthErrors,
          },
        },
      },

      // ---------- Profile ----------
      "/api/profile/preferences": {
        get: {
          tags: ["Profile"],
          summary: "Matching preferences of the signed-in user",
          responses: { 200: ok("Preferences", ref("ProfilePreferences")), ...commonAuthErrors },
        },
        put: {
          tags: ["Profile"],
          summary: "Update preferences (all fields optional) and re-evaluate stored jobs",
          requestBody: { required: true, content: json(body(updatePreferencesSchema)) },
          responses: {
            200: ok("Saved", {
              type: "object",
              properties: { preferences: ref("ProfilePreferences"), reevaluatedCount: { type: "integer" } },
            }),
            400: err("Invalid preferences payload"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/profile/ingest-key": {
        get: {
          tags: ["Profile"],
          summary: "Personal key for the WhatsApp worker",
          description:
            "Show it in Settings with a copy button. The worker's INGEST_API_KEY must be set to this value so forwarded jobs land in this account.",
          responses: {
            200: ok("Key", { type: "object", properties: { ingestKey: { type: "string", example: "jak_1_x0bY..." } } }),
            503: err("Server is missing INGEST_KEY_SECRET"),
            ...commonAuthErrors,
          },
        },
      },

      // ---------- Resumes ----------
      "/api/resume": {
        get: {
          tags: ["Resumes"],
          summary: "List the user's resumes",
          responses: { 200: ok("Resumes", ref("ResumeList")), ...commonAuthErrors },
        },
        post: {
          tags: ["Resumes"],
          summary: "Upload a PDF resume (base64 JSON, max 10 MB body); it becomes the active one and AI extraction starts",
          requestBody: { required: true, content: json(body(resumeUploadSchema)) },
          responses: {
            201: ok("Uploaded; poll GET /api/resume/{id}/status for extraction progress", {
              type: "object",
              properties: {
                id: { type: "string" },
                status: { type: "string", example: "PROCESSING" },
                stage: { type: "string", example: "PARSING_PDF" },
                resume: ref("Resume"),
                resumes: { type: "array", items: ref("Resume") },
              },
            }),
            400: err("filename and contentBase64 are required"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/resume/{id}/file": {
        get: {
          tags: ["Resumes"],
          summary: "Open the PDF inline (served by the backend, also for Cloudinary-stored files — QA-025)",
          parameters: [idParam("id", "Resume id")],
          responses: {
            200: { description: "PDF", content: { "application/pdf": { schema: { type: "string", format: "binary" } } } },
            302: ok("Redirect to Cloudinary"),
            404: err("Resume not found (or belongs to another user)"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/resume/{id}/reanalyze": {
        post: {
          tags: ["Resumes"],
          summary: "Run the Gemini extraction again for this resume",
          parameters: [idParam("id", "Resume id")],
          responses: {
            200: ok("Started", {
              type: "object",
              properties: { id: { type: "string" }, status: { type: "string" }, stage: { type: "string" } },
            }),
            404: err("Resume not found"),
            502: err("The PDF could not be downloaded from Cloudinary (see BugLens QA-025)"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/resume/{id}/status": {
        get: {
          tags: ["Resumes"],
          summary: "Extraction progress (poll every 2-3 s while PROCESSING)",
          parameters: [idParam("id", "Resume id")],
          responses: { 200: ok("Status", ref("ResumeStatus")), ...commonAuthErrors },
        },
      },
      "/api/resume/{id}/profile": {
        patch: {
          tags: ["Resumes"],
          summary: "Edit extracted profile parts (summary, experiences, projects, skills…)",
          parameters: [idParam("id", "Resume id")],
          requestBody: {
            required: true,
            content: json({
              type: "object",
              properties: {
                introSummary: nullableString,
                experiences: { type: "array", items: { type: "object" } },
                projects: { type: "array", items: { type: "object" } },
                certificates: { type: "array", items: { type: "object" } },
                milestones: { type: "array", items: { type: "object" } },
                confirmedSkills: stringArray,
                suggestedSkills: stringArray,
              },
            }),
          },
          responses: { 200: ok("Updated profile parts", { type: "object" }), ...commonAuthErrors },
        },
      },
      "/api/resume/{id}/skills": {
        patch: {
          tags: ["Resumes"],
          summary: "Replace the skills used for scoring (active resume updates the profile too)",
          parameters: [idParam("id", "Resume id")],
          requestBody: { required: true, content: json(body(updateResumeSkillsSchema)) },
          responses: {
            200: ok("Updated", {
              type: "object",
              properties: { resume: ref("Resume"), resumes: { type: "array", items: ref("Resume") } },
            }),
            400: err("skills array is required"),
            404: err("Resume not found"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/resume/{id}/active": {
        patch: {
          tags: ["Resumes"],
          summary: "Make this the active resume",
          parameters: [idParam("id", "Resume id")],
          responses: { 200: ok("Resumes", ref("ResumeList")), 404: err("Resume not found"), ...commonAuthErrors },
        },
      },
      "/api/resume/{id}": {
        delete: {
          tags: ["Resumes"],
          summary: "Delete a resume (and its Cloudinary files)",
          parameters: [idParam("id", "Resume id")],
          responses: {
            200: ok("Deleted", {
              type: "object",
              properties: { ok: { type: "boolean" }, resumes: { type: "array", items: ref("Resume") } },
            }),
            404: err("Resume not found"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/resume/{id}/intro-video": {
        post: {
          tags: ["Resumes"],
          summary: "Upload an intro video (base64, max 50 MB file; Cloudinary required)",
          parameters: [idParam("id", "Resume id")],
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["contentBase64"],
              properties: { filename: { type: "string" }, contentBase64: { type: "string" } },
            }),
          },
          responses: {
            201: ok("Uploaded", {
              type: "object",
              properties: { resume: ref("Resume"), thumbnailUrl: { type: "string" } },
            }),
            400: err("contentBase64 is required"),
            503: err("Cloudinary is not configured"),
            ...commonAuthErrors,
          },
        },
        delete: {
          tags: ["Resumes"],
          summary: "Remove the intro video",
          parameters: [idParam("id", "Resume id")],
          responses: {
            200: ok("Removed", { type: "object", properties: { ok: { type: "boolean" }, resume: ref("Resume") } }),
            ...commonAuthErrors,
          },
        },
      },

      // ---------- Jobs ----------
      "/api/jobs": {
        get: {
          tags: ["Jobs"],
          summary: "Paginated jobs of the signed-in user",
          parameters: [
            { name: "page", in: "query", schema: { type: "integer", default: 1, minimum: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 12, minimum: 1, maximum: 50 } },
            {
              name: "status",
              in: "query",
              schema: { type: "string", enum: ["ALL", "NEW", "SKIPPED", "PENDING", "PENDING_LINK", "APPLIED", "FAILED"] },
            },
            { name: "search", in: "query", schema: { type: "string" }, description: "Title, company, city or text" },
            { name: "hideNoise", in: "query", schema: { type: "boolean", default: true } },
          ],
          responses: { 200: ok("Page of jobs", ref("JobsPage")), ...commonAuthErrors },
        },
      },
      "/api/jobs/{id}": {
        get: {
          tags: ["Jobs"],
          summary: "One job",
          parameters: [idParam("id", "Job id", "integer")],
          responses: {
            200: ok("Job", ref("Job")),
            400: err("Invalid job id"),
            404: err("Job not found (or belongs to another user)"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/jobs/simulate": {
        post: {
          tags: ["Jobs"],
          summary: "Score a pasted post or flyer image without WhatsApp (creates a job)",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              properties: {
                rawText: { type: "string" },
                imageBase64: { type: "string" },
                imageMimeType: { type: "string", example: "image/jpeg" },
              },
            }),
          },
          responses: {
            201: ok("Created and scored job", ref("Job")),
            502: err("Gemini call failed — nothing was saved"),
            503: err("AI scoring is not configured (no AGENT_API_KEY) — nothing was saved"),
            ...commonAuthErrors,
          },
        },
      },
      "/api/jobs/ingest": {
        post: {
          tags: ["Ingest"],
          summary: "WhatsApp worker → backend (not for the frontend)",
          description: "Authenticated by the personal ingest key; the job is stored in and scored for that key's account.",
          security: [{ ingestKey: [] }],
          requestBody: { required: true, content: json(body(ingestSchema)) },
          responses: {
            200: ok("Duplicate or skipped (no row created)", {
              type: "object",
              properties: {
                status: { type: "string", enum: ["duplicate", "skipped_no_email"] },
                id: nullableInt,
              },
            }),
            201: ok("Created, or skipped_noise", {
              type: "object",
              properties: { status: { type: "string", enum: ["created", "skipped_noise"] }, id: nullableInt },
            }),
            400: err("Invalid job payload"),
            401: err("Missing or invalid ingest key"),
            502: err("Job scoring failed (Gemini unavailable) — the worker retries on its next poll"),
            503: err("Server is missing INGEST_KEY_SECRET"),
          },
        },
      },

      // ---------- Applications ----------
      "/api/applications": {
        get: {
          tags: ["Applications"],
          summary: "Last 50 applications of the signed-in user",
          responses: {
            200: ok("Applications", {
              type: "object",
              properties: { applications: { type: "array", items: ref("Application") } },
            }),
            ...commonAuthErrors,
          },
        },
      },
      "/api/applications/{jobId}/send": {
        post: {
          tags: ["Applications"],
          summary: "Send the application email with the active CV attached (REAL email — do not call in tests)",
          parameters: [idParam("jobId", "Job id", "integer")],
          requestBody: { required: true, content: json(body(sendApplicationSchema)) },
          responses: {
            201: ok("Sent", { type: "object", properties: { application: ref("Application") } }),
            400: err("Job has no applyEmail, or no active resume"),
            404: err("Job not found"),
            409: err("Already applied to this email within 30 days"),
            429: err("Daily cap of 15 applications reached (per account)"),
            502: err("Email provider failed (a FAILED application is stored)"),
            ...commonAuthErrors,
          },
        },
      },
    },
  };
}
