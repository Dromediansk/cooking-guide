import { startTransition, type FormEvent } from "react";

/**
 * React clears the form once the action finishes, even if it ended with an error.
 * With a long form people would have to type everything again, so we call the action ourselves.
 */
export function keepValues(action: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  };
}
