/**
 * Converts internal database, Supabase, or unexpected errors into safe,
 * user-facing error messages without exposing schema internals or stack traces.
 */
export function toSafeErrorMessage(error: unknown, fallback = "An unexpected error occurred."): string {
  if (!error) return fallback;

  if (process.env.NODE_ENV === "development") {
    console.error("[PatchPilot Error]", error);
  }

  const message =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : typeof (error as { message?: unknown }).message === "string"
          ? String((error as { message: string }).message)
          : fallback;

  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Invalid email or password.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Please verify your email address before signing in.";
  }
  if (normalized.includes("user already registered")) {
    return "An account with this email address already exists.";
  }
  if (normalized.includes("email rate limit")) {
    return "We couldn't send the confirmation email right now because too many emails were sent recently. Please try again in a little while.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many requests")) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (normalized.includes("row-level security") || normalized.includes("permission denied")) {
    return "You do not have permission to perform this action.";
  }
  if (normalized.includes("duplicate key") || normalized.includes("unique constraint")) {
    return "A record with that identifier already exists.";
  }
  if (normalized.includes("no registered user found")) {
    return "No registered user found with that email address. Ask them to sign up first.";
  }
  if (normalized.includes("already a member")) {
    return "This user is already a member of the organization.";
  }
  if (normalized.includes("at least one admin") || normalized.includes("last admin")) {
    return "The organization must retain at least one Admin.";
  }
  if (normalized.includes("cannot modify their own") || normalized.includes("cannot remove themselves")) {
    return "Admins cannot modify or remove their own role here.";
  }
  if (normalized.includes("developers may only update")) {
    return "Developers can only update vulnerability status and remediation notes.";
  }

  return fallback;
}
