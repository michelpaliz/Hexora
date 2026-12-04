import { Check } from "lucide-react";
import "./compact-stepper.css";

/** Horizontal step indicator; owners keep step state, availability and data. */
export function CompactStepper({
  label,
  steps,
  current,
  onSelect,
}: {
  label: string;
  steps: { label: string; disabled?: boolean }[];
  current: number;
  onSelect: (index: number) => void;
}) {
  return (
    <nav className="compact-stepper" aria-label={label}>
      <ol>
        {steps.map((step, index) => (
          <li key={step.label} data-state={index < current ? "done" : index === current ? "current" : "todo"}>
            <button
              type="button"
              disabled={step.disabled}
              aria-current={index === current ? "step" : undefined}
              onClick={() => onSelect(index)}
            >
              <span className="compact-stepper-marker" aria-hidden="true">
                {index < current ? <Check size={13} /> : index + 1}
              </span>
              <span className="compact-stepper-label">{step.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
