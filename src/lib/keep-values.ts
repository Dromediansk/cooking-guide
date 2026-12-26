import { startTransition, type FormEvent } from "react";

/**
 * React po dokončení akcie formulár vyprázdni, aj keď skončila chybou.
 * Pri dlhom formulári by človek písal všetko znova, preto akciu voláme sami.
 */
export function keepValues(action: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  };
}
