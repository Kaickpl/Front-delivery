// Painel vermelho das telas de acesso (login, esqueci a senha, nova senha).
export function LadoLogin({ frase = "Lojas, entregas e pedidos de Garanhuns num lugar só." }: { frase?: string }) {
  return (
    <div className="login__lado">
      <span className="login__marca">zeppel</span>
      <p className="login__frase">{frase}</p>
      <ul className="login__icones" aria-hidden>
        <li>🍕</li>
        <li>🍔</li>
        <li>🍣</li>
        <li>🥗</li>
        <li>🛵</li>
      </ul>
    </div>
  );
}
