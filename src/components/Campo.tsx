import type { InputHTMLAttributes, ReactNode } from "react";

type Props = { id: string; rotulo: string; dica?: ReactNode } & InputHTMLAttributes<HTMLInputElement>;

export function Campo({ id, rotulo, dica, ...input }: Props) {
  return (
    <>
      <label htmlFor={id}>{rotulo}</label>
      <input id={id} aria-describedby={dica ? `${id}-dica` : undefined} {...input} />
      {dica ? (
        <small id={`${id}-dica`} className="mudo">
          {dica}
        </small>
      ) : null}
    </>
  );
}
