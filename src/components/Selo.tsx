import { tomDe } from "../formato";

export function Selo({ status, rotulo }: { status: string; rotulo: string }) {
  return <span className={`selo selo--${tomDe(status)}`}>{rotulo}</span>;
}
