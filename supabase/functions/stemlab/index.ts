import { createHandler, ensureBootstrapMentor } from "./app.ts";
import { MissingMail, ResendMail } from "./mail.ts";
import { SupabaseFiles, MissingFiles } from "./storage.ts";
import { TursoStore } from "./store.ts";

const secret = Deno.env.get("AUTH_SECRET")?.trim() ?? "";
if (!secret) console.warn("AUTH_SECRET is not set. Logins will stop working after a restart.");

const tursoUrl = Deno.env.get("TURSO_DATABASE_URL")?.trim() ?? "";
const tursoToken = Deno.env.get("TURSO_AUTH_TOKEN")?.trim() ?? "";
if (!tursoUrl || !tursoToken) console.warn("Turso is not set. Add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.");

const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim() ?? "";
const supabaseKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_KEY") ?? "").trim();
const bucket = Deno.env.get("SUPABASE_BUCKET")?.trim() || "course-materials";

const store = new TursoStore(tursoUrl, tursoToken);
const files = supabaseUrl && supabaseKey ? new SupabaseFiles(supabaseUrl, supabaseKey, bucket) : new MissingFiles();

try {
  await ensureBootstrapMentor(
    store,
    Deno.env.get("MENTOR_EMAIL") ?? "",
    Deno.env.get("MENTOR_PASSWORD") ?? "",
    Deno.env.get("MENTOR_NAME") ?? "JOI Technical Mentor"
  );
} catch (error) {
  console.error("Mentor bootstrap skipped", error);
}

if (files instanceof SupabaseFiles) {
  try {
    const ready = await files.ensureBucket();
    if (!ready) console.warn("The file bucket is not ready. Check the service role key.");
  } catch (error) {
    console.error("Bucket check skipped", error);
  }
}

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const resendKey = Deno.env.get("RESEND_API_KEY")?.trim() ?? "";
if (!resendKey) console.warn("RESEND_API_KEY is not set. Password reset emails will not be sent.");
const mail = resendKey
  ? new ResendMail(resendKey, Deno.env.get("RESEND_FROM")?.trim() || "STEMLAB <onboarding@resend.dev>")
  : new MissingMail();

Deno.serve(
  createHandler({
    store,
    files,
    secret,
    inviteCode: Deno.env.get("MENTOR_INVITE_CODE")?.trim() ?? "",
    allowedOrigins,
    storageKind: files instanceof SupabaseFiles ? "supabase" : "missing",
    mail,
    appUrl: Deno.env.get("APP_URL")?.trim() ?? "",
  })
);
