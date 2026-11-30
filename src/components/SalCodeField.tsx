import { useId, useRef } from "react";
import { X } from "lucide-react";
import { Input } from "./ui/input";
import { SAL_CODES_MAX_LENGTH, splitSalCodes } from "../shared/salCodes";

type SalCodeFieldProps = {
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  required?: boolean;
  error?: string;
};

export default function SalCodeField({ value, onChange, required, error }: SalCodeFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const parts = value.split(",");
  const draft = parts.pop() ?? "";
  const codes = splitSalCodes(parts.join(","));

  const update = (entries: string[], text = "") => {
    const committed = splitSalCodes(entries.join(","));
    onChange({ target: { value: [...committed, text].join(",") } });
  };
  const enter = (text: string, commit = false) => {
    const entries = text.split(",");
    const nextDraft = commit ? "" : entries.pop() ?? "";
    update([...codes, ...splitSalCodes(entries.join(","))], nextDraft);
  };

  return (
    <div className="fc-group min-w-0" onBlur={(event) => {
      if (draft.trim() && !event.currentTarget.contains(event.relatedTarget)) enter(draft, true);
    }}>
      <label htmlFor={id} className="fc-label">SAL code{required && <span className="req">*</span>}</label>
      <div className="fc-input sal-code-control flex flex-wrap items-center gap-1.5" data-invalid={!!error}>
        {codes.map((code, index) => (
          <span key={index} className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-sm border border-primary bg-[var(--primary-ghost)] py-0.5 pl-2 pr-0.5 text-xs font-semibold text-primary">
            <span className="break-all">{code}</span>
            <button
              type="button"
              className="grid size-7 shrink-0 place-items-center rounded-sm hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              aria-label={`Remove ${code}`}
              onClick={() => {
                update(codes.filter((_, position) => position !== index), draft);
                inputRef.current?.focus();
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </span>
        ))}
        <Input
          ref={inputRef}
          id={id}
          className="h-8 min-w-24 flex-1 rounded-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
          value={draft}
          autoComplete="off"
          aria-required={required}
          aria-invalid={!!error}
          aria-describedby={`${id}-help`}
          onChange={(event) => enter(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (!pasted.includes(",")) return;
            event.preventDefault();
            const { selectionStart, selectionEnd } = event.currentTarget;
            enter(draft.slice(0, selectionStart ?? 0) + pasted + draft.slice(selectionEnd ?? draft.length), true);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing || !draft.trim()) return;
            event.preventDefault();
            enter(draft, true);
          }}
        />
      </div>
      <div id={`${id}-help`} className={error ? "fc-error" : "fc-hint"}>
        {error || `Press comma or Enter to add a code. ${SAL_CODES_MAX_LENGTH} characters total.`}
      </div>
    </div>
  );
}
