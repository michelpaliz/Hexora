import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "./ui/button";
import { useLocale } from "@/i18n";
import "./conversational-form.css";

export type ConversationStep<T> = {
  id: string;
  question: string;
  description?: string;
  when?: (values: T) => boolean;
  validate: (values: T) => string | undefined;
  summary: (values: T) => ReactNode;
  render: (values: T, change: (values: T) => void) => ReactNode;
  skip?: (values: T) => T;
};

/** Deterministic presentation/navigation only. The caller owns persistence and writes. */
export function ConversationalForm<T>({
  steps,
  values,
  onChange,
  onConfirm,
  locked,
  confirmLabel,
  notice,
}: {
  steps: ConversationStep<T>[];
  values: T;
  onChange: (values: T) => void;
  onConfirm: () => void;
  locked: boolean;
  confirmLabel: string;
  notice?: ReactNode;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const active = steps.filter((step) => !step.when || step.when(values));
  const [index, setIndex] = useState(0),
    [formMode, setFormMode] = useState(false);
  const [review, setReview] = useState(false),
    [error, setError] = useState("");
  const question = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [invalidStep, setInvalidStep] = useState<{ id: string } | null>(null);
  const current = active[Math.min(index, active.length - 1)];
  useEffect(() => {
    question.current?.focus();
    question.current?.scrollIntoView({
      block: "nearest",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [index, review, formMode]);
  useEffect(() => {
    if (!invalidStep) return;
    const section = Array.from(
      form.current?.querySelectorAll<HTMLElement>("[data-step]") ?? [],
    ).find((element) => element.dataset.step === invalidStep.id);
    const inputs = Array.from(
      section?.querySelectorAll<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >("input, textarea, select") ?? [],
    );
    const target =
      inputs.find((input) => input.required && !input.value.trim()) ??
      inputs[0];
    target?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [invalidStep]);
  const change = (next: T) => {
    setError("");
    setReview(false);
    onChange(next);
  };
  const edit = (i: number) => {
    setReview(false);
    setIndex(i);
    setError("");
  };
  function advance() {
    const invalid =
      formMode || review
        ? active.findIndex((step) => step.validate(values))
        : current.validate(values)
          ? index
          : -1;
    if (invalid >= 0) {
      setError(active[invalid].validate(values)!);
      setIndex(invalid);
      setReview(false);
      setInvalidStep({ id: active[invalid].id });
      return;
    }
    setError("");
    if (review) onConfirm();
    else if (formMode || index >= active.length - 1) setReview(true);
    else setIndex(index + 1);
  }
  return (
    <div className="conversational-form">
      <div className="conversation-progress" aria-live="polite">
        <span>
          {review
            ? tr("Revisión final", "Final review")
            : tr(
                `Paso ${Math.min(index + 1, active.length)} de ${active.length}`,
                `Step ${Math.min(index + 1, active.length)} of ${active.length}`,
              )}
        </span>
        <Button
          type="button"
          variant="ghost"
          disabled={locked}
          onClick={() => {
            setFormMode(!formMode);
            setReview(false);
            setError("");
          }}
        >
          {formMode
            ? tr("Modo conversación", "Conversation mode")
            : tr("Modo formulario", "Form mode")}
        </Button>
      </div>
      <progress
        aria-label={tr("Progreso", "Progress")}
        value={review ? active.length : Math.min(index + 1, active.length)}
        max={active.length}
      />
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          advance();
        }}
        noValidate
      >
        <fieldset disabled={locked}>
          {(!formMode || review) && (
            <ol className="conversation-answers" data-review={review}>
              {active
                .slice(0, review ? active.length : index)
                .map((step, i) => (
                  <li key={step.id}>
                    <div>
                      <strong>{step.question}</strong>
                      <div>{step.summary(values)}</div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={`${tr("Editar", "Edit")}: ${step.question}`}
                      onClick={() => edit(i)}
                    >
                      {tr("Editar", "Edit")}
                    </Button>
                  </li>
                ))}
            </ol>
          )}
          <h2 ref={question} tabIndex={-1}>
            {review
              ? tr("¿Está todo correcto?", "Does everything look right?")
              : formMode
                ? tr("Configura tu grupo", "Set up your group")
                : current.question}
          </h2>
          {!review && !formMode && current.description && (
            <p className="conversation-step-description">
              {current.description}
            </p>
          )}
          {review ? (
            <p>
              {tr(
                "Solo se creará el grupo y se enviarán las invitaciones al confirmar.",
                "The group is created and invitations are sent only when you confirm.",
              )}
            </p>
          ) : (
            (formMode ? active : [current]).map((step) => (
              <section
                className="conversation-input"
                key={step.id}
                data-step={step.id}
              >
                {formMode && (
                  <>
                    <h3>{step.question}</h3>
                    {step.description && (
                      <p className="conversation-step-description">
                        {step.description}
                      </p>
                    )}
                  </>
                )}
                {step.render(values, change)}
              </section>
            ))
          )}
          {error && <p role="alert">{error}</p>}
          {notice}
          <div className="conversation-actions">
            {(index > 0 || review) && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setReview(false);
                  setIndex(Math.max(0, index - (review ? 0 : 1)));
                  setError("");
                }}
              >
                {tr("Atrás", "Back")}
              </Button>
            )}
            {!review && !formMode && current.skip && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  change(current.skip!(values));
                  if (index === active.length - 1) setReview(true);
                  else setIndex(index + 1);
                }}
              >
                {tr("Omitir", "Skip")}
              </Button>
            )}
            <Button type="submit">
              {review
                ? confirmLabel
                : formMode || index === active.length - 1
                  ? tr("Revisar", "Review")
                  : tr("Continuar", "Continue")}
            </Button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
