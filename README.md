# Front-end da Identidade

Front-end web dos serviços da Equipe 1 — Identidade: Autenticação, Perfis e Autorização/RBAC
([projeto-integracao-delivery](https://github.com/Kaickpl/projeto-integracao-delivery)). Segue o padrão
do front da plataforma ([delivery-front](https://github.com/joaogabrielarj/delivery-front)): React 19,
Vite e TypeScript, rotas com `react-router-dom`, uma função por operação em `src/api` e um CSS global.

## Executar

Pré-requisitos: Node.js 20 ou mais novo e os três serviços do backend no ar. Para subir o backend,
siga o [README do projeto-integracao-delivery](https://github.com/Kaickpl/projeto-integracao-delivery#executar-localmente):
`docker compose up --build` deixa Auth, Perfis e RBAC nas portas 8001, 8002 e 8003.

```powershell
npm install
npm run dev
```

O site abre em <http://localhost:3000>. A porta é fixa porque o Auth só aceita o retorno do login em
`OAUTH_REDIRECT_URI`, cujo padrão é `http://localhost:3000/oauth/callback`. Abra por `localhost`,
não por `127.0.0.1`: o verificador PKCE fica guardado na origem que começou o login.

Outros comandos: `npm run build` (checa os tipos e gera `dist/`), `npm run preview` (serve o build
com o mesmo proxy) e `npm run lint` (oxlint).

### Endereços dos serviços

Em desenvolvimento o Vite repassa as chamadas, então os serviços não precisam de CORS:

| Caminho no front | Serviço | Destino padrão |
|---|---|---|
| `/api/auth/*` | Autenticação | `http://127.0.0.1:8001` |
| `/api/perfis/*` | Perfis | `http://127.0.0.1:8002` |
| `/api/autorizacao/*` | Autorização/RBAC | `http://127.0.0.1:8003` |
| `/v1/oauth/entrar` | Autenticação (formulário da página de login) | `http://127.0.0.1:8001` |

Para a pilha de integração (portas 18001 a 18003), copie `.env.example` para `.env.local` e
descomente as variáveis `PROXY_*`. As variáveis `VITE_*` estão descritas no mesmo arquivo.

## Login e tokens

O login segue o contrato OAuth do Auth (Authorization Code com PKCE). O front não recebe a senha:

1. `/entrar` gera o verificador PKCE e o `state`, guarda os dois na aba e leva o usuário a
   `GET /v1/oauth/autorizar`, a página de login hospedada pelo Auth.
2. O Auth confere e-mail, senha, status em Perfis e papel no RBAC e volta para `/oauth/callback`
   com `code` e `state`.
3. O front confere o `state` e troca o código em `POST /v1/oauth/tokens`.
4. Com o access token, chama `POST /v1/tokens/validar` no RBAC, que devolve `conta_id`, papel e
   permissões. A interface mostra menus e páginas conforme essas permissões; o backend confere de novo
   em cada rota.
5. As chamadas protegidas levam `Authorization: Bearer <access token>`. Um minuto antes de o token
   vencer (25 min), ou ao receber `401`, o front renova com o refresh token, uma vez só. O refresh é
   de uso único: as abas compartilham o par novo e só uma renova por vez.
6. Sair chama `POST /v1/oauth/revogar`, que revoga a família inteira da sessão.

Os tokens ficam no `localStorage` (`identidade.sessao`), como a sessão no front da plataforma.

## Páginas e rotas do backend

| Página | Quem acessa | Rotas usadas |
|---|---|---|
| `/` Lojas | Todos | `GET /lojas` (nome, cidade, categoria, só abertas) |
| `/loja/:id` | Todos | `GET /lojas/{id}`, `GET /lojas/{id}/horarios` |
| `/cadastro` | Todos | `POST /clientes`, `POST /lojas`, `POST /entregadores`, `GET /enderecos/cep/{cep}` |
| `/entrar`, `/oauth/callback` | Todos | `GET /v1/oauth/autorizar`, `POST /v1/oauth/tokens`, `POST /v1/tokens/validar` |
| `/conta` | Com login | Perfil do próprio papel, permissões e sessão |
| `/minha-loja` | LOJA | `GET /lojas/{id}/perfil`, `PATCH /lojas/{id}`, `PATCH /lojas/{id}/informacoes`, `PUT /lojas/{id}/horarios`, `PATCH /lojas/{id}/status`, `DELETE /lojas/{id}` |
| `/entregador` | ENTREGADOR | `GET`, `PATCH` e `DELETE /entregadores/{id}`, `PATCH /entregadores/{id}/status` |
| `/admin` | `perfis:listar` | `GET /admin/perfis`, `PATCH /admin/perfis/{id}/status` |
| `/admin/perfis/:id` | `perfis:listar` | `GET`, `PATCH` e `DELETE /admin/perfis/{id}`, `GET /v1/contas/{id}/papel` |
| `/admin/novo` | `admins:criar` | `POST /admin/admins` |
| `/admin/entregadores` | `entregadores:listar` | `GET /entregadores`, `GET /entregadores/status/{status}` |
| `/permissoes` | `rbac:gerenciar` | `GET /v1/permissoes`, `GET /v1/papeis`, `PUT` e `DELETE /v1/papeis/{papel}/permissoes/{permissao}`, `GET /v1/auditoria` |

Os cadastros enviam `Idempotency-Key`. A chave fica na aba até o cadastro dar certo, então repetir o
envio depois de uma falha (`503`), mesmo recarregando a página, retoma o mesmo cadastro em Perfis.

## Estrutura

```
src/
  api/index.ts     uma função por operação; sessão, PKCE e renovação de tokens
  api/types.ts     tipos iguais aos schemas do Swagger
  components/      Layout, guarda de rota, cartão de loja, campos de formulário
  pages/           uma página por arquivo
  formato.ts       moeda, datas, documentos e rótulos em português
  hooks.ts         carregamento por chave e envio com Idempotency-Key
  store.tsx        contexto da sessão (useSessao)
  index.css        estilos globais
```

## Limitações do backend que aparecem no front

- Perfis não tem rota para o cliente ler o próprio cadastro. Em `/conta`, o cliente vê só a sessão e
  as permissões.
- A página de login do Auth não tem estilo. Quando a senha está errada ou a conta não está ativa, ela
  mostra o JSON do erro em vez de voltar ao formulário.
- Mudar o e-mail em Perfis não muda o e-mail de login, que fica na credencial do Auth.
- O primeiro ADMIN é criado no backend pelo script `perfis/src/criar_admin_inicial.py`; os seguintes,
  em `/admin/novo`.
