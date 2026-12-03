import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  BarChart3,
  CalendarCheck,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  LockKeyhole,
  LogIn,
  Mail,
  Megaphone,
  UserRound,
  Users,
} from "lucide-react";
import { api, ApiError } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { flutterUrl } from "@/app/session";

const credentials = z.object({ email: z.email(), password: z.string().min(1) });
const announcements = z.object({
  announcements: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      publishedAt: z.string().nullish(),
    }),
  ),
});
const legacy = (path: string) => `${flutterUrl.split("#")[0]}#${path}`;
export default function Login({ onLogin }: { onLogin: () => void }) {
  const { t, locale, setLocale } = useLocale();
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<z.infer<typeof credentials>>({
    resolver: zodResolver(credentials),
    mode: "onChange",
    defaultValues: { email: "", password: "" },
  });
  const news = useQuery({
    queryKey: ["public-auth-news", locale],
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `/api/announcements/public?${new URLSearchParams({ language: locale, placement: "authentication", page: "1", limit: "1" })}`,
        { signal, credentials: "omit", headers: { "Accept-Language": locale } },
      );
      if (!response.ok) throw new Error("News unavailable");
      return announcements.parse(await response.json());
    },
    staleTime: 300_000,
    retry: false,
  });
  const submit = form.handleSubmit(async (data) => {
    if (submitting.current) return;
    submitting.current = true;
    setError("");
    try {
      await api.login(data.email.trim(), data.password);
      onLogin();
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === "PASSWORD_CHANGE_REQUIRED"
          ? t("passwordChange")
          : e instanceof ApiError
            ? e.message
            : t("error"),
      );
    } finally {
      submitting.current = false;
    }
  });
  return (
    <main className="auth-page">
      <div className="auth-language" role="group" aria-label={t("language")}>
        <Globe size={19} aria-hidden="true" />
        {(["es", "en"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-label={value === "es" ? "Español" : "English"}
            aria-pressed={locale === value}
            onClick={() => setLocale(value)}
          >
            {value.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="auth-layout">
        <section className="auth-intro" aria-labelledby="auth-headline">
          <div className="auth-brand">
            <img
              src={`${import.meta.env.BASE_URL}assets/logo_icon.png`}
              alt=""
            />
            Hexora
          </div>
          <span className="auth-badge">{t("authBadge")}</span>
          <h1 id="auth-headline">{t("authHeadline")}</h1>
          <p className="auth-description">{t("authDescription")}</p>
          <div className="auth-features">
            {(
              [
                [FileText, "authBilling"],
                [CalendarCheck, "authPlanning"],
                [Users, "authTeams"],
                [BarChart3, "authReports"],
              ] as const
            ).map(([Icon, key]) => (
              <div key={key}>
                <Icon size={28} aria-hidden="true" />
                <span>{t(key)}</span>
              </div>
            ))}
          </div>
        </section>
        <div className="auth-form-column">
          <section className="auth-card" aria-labelledby="auth-welcome">
            <nav className="auth-switcher" aria-label={t("authAccount")}>
              <a href={legacy("/register")}>
                <UserRound size={18} />
                {t("authRegister")}
              </a>
              <span aria-current="page">
                <LogIn size={18} />
                {t("signIn")}
              </span>
            </nav>
            <h2 id="auth-welcome">{t("authWelcome")}</h2>
            <p className="muted">{t("authCredentials")}</p>
            <form
              onSubmit={submit}
              noValidate
              aria-busy={form.formState.isSubmitting}
            >
              <div className="auth-field">
                <label htmlFor="login-email">{t("email")}</label>
                <Mail size={21} aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  placeholder={t("authEmailHint")}
                  aria-invalid={!!form.formState.errors.email}
                  {...form.register("email")}
                />
              </div>
              <div className="auth-field">
                <label htmlFor="login-password">{t("password")}</label>
                <LockKeyhole size={21} aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder={t("authPasswordHint")}
                  {...form.register("password")}
                />
                <button
                  type="button"
                  className="auth-reveal"
                  aria-label={t(
                    showPassword ? "authHidePassword" : "authShowPassword",
                  )}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <a className="auth-recovery" href={legacy("/forgot-password")}>
                {t("authRecover")}
              </a>
              {Object.keys(form.formState.errors).length > 0 && (
                <p role="alert">{t("validation")}</p>
              )}
              {error && <p role="alert">{error}</p>}
              <Button
                className="auth-submit"
                disabled={
                  !form.formState.isValid || form.formState.isSubmitting
                }
              >
                {form.formState.isSubmitting ? t("loading") : t("signIn")}
              </Button>
            </form>
          </section>
          <a className="auth-download" href={legacy("/download-app")}>
            <Download size={19} />
            {t("authDownload")}
          </a>
        </div>
        <section className="auth-news" aria-labelledby="auth-news-title">
          <header>
            <h2 id="auth-news-title">
              <Megaphone size={20} />
              {t("welcomeNews")}
            </h2>
            <a href={legacy("/news")}>{t("authViewAll")}</a>
          </header>
          {news.isPending ? (
            <p role="status">{t("loading")}</p>
          ) : news.isError ? (
            <div>
              <p>{t("authNewsError")}</p>
              <Button variant="ghost" onClick={() => void news.refetch()}>
                {t("retry")}
              </Button>
            </div>
          ) : news.data.announcements.length ? (
            news.data.announcements.map((item, index) => (
              <article key={index}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                {item.publishedAt &&
                  Number.isFinite(Date.parse(item.publishedAt)) && (
                    <time dateTime={item.publishedAt}>
                      {new Intl.DateTimeFormat(locale, {
                        dateStyle: "medium",
                      }).format(new Date(item.publishedAt))}
                    </time>
                  )}
              </article>
            ))
          ) : (
            <p>{t("welcomeNoNews")}</p>
          )}
        </section>
      </div>
    </main>
  );
}
