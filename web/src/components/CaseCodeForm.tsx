'use client';

import { useActionState } from 'react';
import { enterCaseCode, type FormState } from '@/app/actions';

/** Four characters read out by the inspector. Exchanged on the server; the pass lands in an httpOnly cookie. */
export function CaseCodeForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(enterCaseCode, { error: null });
  return (
    <form action={action} noValidate className="grid gap-3">
      <label htmlFor="case-code" className="display text-[1.375rem]">
        Case code
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="case-code"
          name="code"
          defaultValue={state.value}
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          placeholder="K7MQ"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? 'case-code-error' : 'case-code-help'}
          className="display min-h-14 w-full rounded-control border-[3px] border-ink bg-paper px-4 text-[1.75rem] tracking-[0.15em] uppercase placeholder:text-ink-soft sm:max-w-[16rem]"
        />
        <button type="submit" disabled={pending} className="btn min-h-14 min-w-[11rem] bg-gold">
          {pending ? 'Opening…' : 'Open my case'}
        </button>
      </div>
      {state.error ? (
        <p id="case-code-error" role="alert" className="font-extrabold text-red-ink">
          {state.error}
        </p>
      ) : (
        <p id="case-code-help" className="text-ink-soft">
          The inspector reads it out on your first call, and again whenever you ask. Spaces and dashes don’t matter.
        </p>
      )}
    </form>
  );
}
