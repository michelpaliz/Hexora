import type { ReactNode } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { Button } from "./ui/button";
import { ResponsiveStepper } from "./mobile-navigation";
import { AnimatedCollapse } from "./motion/animated-collapse";
import { useLocale } from "@/i18n";
import "./workflow-stepper.css";

/** Presentation only. The owner supplies availability, callbacks and draft state. */
export function WorkflowStepper({ title, context, current, steps, detail, backLabel, onBack }: {
  title: string; context: string; current: number;
  steps: { label: string; disabled: boolean; onSelect: () => void }[];
  detail?: { step: number; content: ReactNode };
  backLabel: string; onBack: () => void;
}) {
  const { locale } = useLocale();
  const progress = locale === "es" ? `Paso ${current + 1} de ${steps.length}` : `Step ${current + 1} of ${steps.length}`;
  return <ResponsiveStepper current={current} total={steps.length} label={steps[current].label} progressLabel={progress}>
    <nav className="workflow-stepper" aria-label={title}>
      <header className="workflow-stepper-header">
        <h1>{title}</h1>
        <p title={context} className="workflow-context">{context}</p>
        <p className="workflow-progress-label">{progress}</p>
        <div className="workflow-progress" role="progressbar" aria-label={progress} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={current + 1}>
          <div style={{ width: `${(current + 1) / steps.length * 100}%` }} />
        </div>
      </header>
      <div className="workflow-stepper-scroll">
        <ol className="workflow-step-list">
          {steps.map((step, index) => <li key={index}>
            <Button className="workflow-step" type="button" variant="ghost" disabled={step.disabled} aria-current={index === current ? "step" : undefined} data-complete={index < current || undefined} onClick={step.onSelect}>
              <span className="workflow-step-marker" aria-hidden="true">{index < current ? <Check size={16} /> : index + 1}</span>
              {step.label}
            </Button>
            {detail?.step === index && <AnimatedCollapse open={current === index}>
              <div className="workflow-step-detail">{detail.content}</div>
            </AnimatedCollapse>}
          </li>)}
        </ol>
      </div>
      <footer className="workflow-stepper-back"><Button type="button" variant="ghost" onClick={onBack}><ArrowLeft size={17} aria-hidden="true" />{backLabel}</Button></footer>
    </nav>
  </ResponsiveStepper>;
}
