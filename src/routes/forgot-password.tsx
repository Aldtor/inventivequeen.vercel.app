import { StitchIcon } from "@/components/site/Atelier";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Mail, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SiteLayout } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
  validateSearch: (search: Record<string, unknown>): { from?: "admin" } =>
    search["from"] === "admin" ? { from: "admin" } : {},
  head: () => ({
    meta: [
      { title: "Reset password — Inventive Queen" },
      {
        name: "description",
        content: "Request a password reset link for your Inventive Queen account.",
      },
    ],
  }),
});

function ForgotPasswordPage() {
  const adminReset = Route.useSearch().from === "admin";
  const signInSearch = adminReset ? { redirect: "/admin" } : {};
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const origin =
        typeof window !== "undefined" && window.location.origin
          ? window.location.origin
          : "https://inventivequeen.vercel.app";

      const redirectUrl = `${origin}/reset-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectUrl,
      });

      if (error) throw error;
      setSubmitted(true);
    } catch (err: unknown) {
      const unavailable =
        err instanceof Error && /fetch|network|load failed|timeout/i.test(err.message);
      setErrorMessage(
        unavailable
          ? "We can’t reach the sign-in service. Please try again later."
          : "We couldn’t request a reset link. Check your email address and try again in a few minutes.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteLayout>
      <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
        <div className="liquid-glass relative overflow-hidden rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/60">
          <div className="blob absolute -top-12 -right-12 size-40 bg-lilac/50 pointer-events-none" />
          <div className="blob absolute -bottom-12 -left-12 size-40 bg-primary/40 pointer-events-none" />

          {/* Header */}
          <div className="relative text-center">
            <StitchIcon name="letter" size={72} className="mx-auto mb-3" />
            <h1 className="sheen-text font-display text-2xl sm:text-3xl font-extrabold text-lilac-deep">
              Forgot your password?
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {adminReset
                ? "Enter your store administrator email to request a password reset link."
                : "Enter your account email to request a password reset link."}
            </p>
          </div>

          {/* Success State */}
          {submitted ? (
            <div
              role="status"
              className="relative mt-8 rounded-2xl bg-emerald-50/90 border border-emerald-200 p-6 text-center space-y-3"
            >
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="size-7" />
              </div>
              <h2 className="font-display text-lg font-bold text-emerald-800">Check your inbox</h2>
              <p className="text-xs text-emerald-700 leading-relaxed">
                If there’s an account for <strong className="break-all">{email}</strong>, look for a
                reset link in your inbox or spam folder.
              </p>
              <div className="pt-2">
                <Link
                  to="/login"
                  search={signInSearch}
                  className="clay-primary liquid-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold text-white shadow-md hover:scale-102 transition-transform"
                >
                  <ArrowLeft className="size-3.5" />{" "}
                  {adminReset ? "Admin sign-in" : "Return to sign in"}
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleResetRequest} className="relative mt-8 space-y-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 leading-relaxed"
                >
                  {errorMessage}
                </div>
              )}

              <div>
                <label
                  htmlFor="forgot-password-email"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Account Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
                  <input
                    id="forgot-password-email"
                    autoComplete="email"
                    type="email"
                    required
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/80 bg-white/70 pl-10 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-lilac-deep focus:ring-2 focus:ring-lilac-deep/20 transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="clay-primary liquid-btn mt-2 w-full rounded-xl py-3 text-sm font-bold text-white shadow-lg transition-all hover:scale-102 active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  "Requesting link…"
                ) : (
                  <>
                    <Send className="size-4" /> Send Reset Link
                  </>
                )}
              </button>

              <div className="pt-4 border-t border-white/40 flex items-center justify-between text-xs">
                <Link
                  to="/login"
                  search={signInSearch}
                  className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-lilac-deep font-semibold transition-colors"
                >
                  <ArrowLeft className="size-3.5" />{" "}
                  {adminReset ? "Admin sign-in" : "Back to sign in"}
                </Link>
                <Link
                  to="/contact"
                  className="text-muted-foreground hover:text-lilac-deep font-semibold transition-colors"
                >
                  Need Support?
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </SiteLayout>
  );
}
