# Front-end da Identidade

Front-end web dos serviços da Equipe 1 — Identidade: Autenticação, Perfis e Autorização/RBAC
([projeto-integracao-delivery](https://github.com/Kaickpl/projeto-integracao-delivery)). Segue o padrão
do front da plataforma ([delivery-front](https://github.com/joaogabrielarj/delivery-front)): React 19,
Vite e TypeScript, rotas com `react-router-dom`, uma função por operação em `src/api` e um CSS global.

## Executar

Pré-requisitos: Node.js 20.19+ ou 22.12+ (exigência do Vite 8) e os três serviços do backend no ar. Para subir o backend,
siga o [README do projeto-integracao-delivery](https://github.com/Kaickpl/projeto-integracao-delivery#executar-localmente):
`docker compose up --build` deixa Auth, Perfis e RBAC nas portas 8001, 8002 e 8003.

```powershell
npm install
npm run dev
```

O site abre em <http://localhost:3000>. A porta é fixa porque o Auth só aceita o retorno do login nos
endereços de `OAUTH_REDIRECT_URI`/`OAUTH_REDIRECT_URIS`, e o padrão é `http://localhost:3000/oauth/callback`.
Abra por `localhost`, não por `127.0.0.1`: o front só consegue ler o código do login na mesma origem
do endereço de retorno.

O backend precisa estar com as migrações em dia (`alembic upgrade head` em cada serviço). Se o Perfis
responder "Multiple head revisions", ainda falta a migração de junção `482553a767b8`; até ela chegar à
`develop`, use `alembic upgrade heads` (no plural) no Perfis.

Rode `npm install` na pasta que tem o `package.json`, antes de abrir os arquivos no editor. Sem o
`node_modules`, o editor não acha os tipos do React e acusa o erro
"Essa marca JSX requer a existência do caminho do módulo 'react/jsx-runtime'". Se o editor já estava
aberto, rode **TypeScript: Restart TS Server** na paleta de comandos (Ctrl+Shift+P) depois de instalar.

No VS Code, use a versão de TypeScript do próprio editor (**TypeScript: Select TypeScript Version** →
**Use VS Code's Version**). O TypeScript 7 do projeto é a versão nativa e serve para o `npm run build`,
mas não traz o servidor de linguagem que o editor usa.

Outros comandos: `npm run build` (checa os tipos e gera `dist/`), `npm run preview` (serve o build
com o mesmo proxy) e `npm run lint` (oxlint).

### Endereços dos serviços

Em desenvolvimento o Vite repassa as chamadas. Os serviços também já aceitam CORS de `localhost:3000`,
mas o login depende do proxy: depois do formulário, o Auth redireciona para o endereço de retorno, e o
navegador só deixa o front ler esse redirecionamento quando o Auth está na mesma origem.

| Caminho no front | Serviço | Destino padrão |
|---|---|---|
| `/api/auth/*` | Autenticação | `http://127.0.0.1:8001` |
| `/api/perfis/*` | Perfis | `http://127.0.0.1:8002` |
| `/api/autorizacao/*` | Autorização/RBAC | `http://127.0.0.1:8003` |
| `/v1/oauth/entrar` | Autenticação (formulário da página de login) | `http://127.0.0.1:8001` |

Para a pilha de integração (portas 18001 a 18003), copie `.env.example` para `.env.local` e
descomente as variáveis `PROXY_*`. As variáveis `VITE_*` estão descritas no mesmo arquivo.

## Login e tokens

A tela de login é do próprio front (`/entrar`). Por baixo, o fluxo continua sendo o Authorization Code
com PKCE do Auth:

1. O front gera o verificador PKCE e o `state` e envia e-mail, senha e o desafio PKCE para
   `POST /v1/oauth/entrar`.
2. O Auth confere a senha, o bloqueio por tentativas, o status em Perfis e o papel no RBAC. Se estiver
   tudo certo, responde com um redirecionamento para o endereço de retorno levando `code` e `state`;
   se não, com `401` (senha errada ou login bloqueado), `403` (conta não ativa) ou `503`.
3. O front lê o código no endereço final, confere o `state` e troca o código e o verificador em
   `POST /v1/oauth/tokens`.
4. Com o access token, chama `POST /v1/tokens/validar` no RBAC, que devolve `conta_id`, papel e
   permissões. A interface mostra menus e páginas conforme essas permissões; o backend confere de novo
   em cada rota.
5. As chamadas protegidas levam `Authorization: Bearer <access token>`. Um minuto antes de o token
   vencer (25 min), ou ao receber `401`, o front renova com o refresh token, uma vez só. O refresh é
   de uso único: as abas compartilham o par novo e só uma renova por vez.
6. Sair chama `POST /v1/oauth/revogar`, que revoga a família inteira da sessão.

Os tokens ficam no `localStorage` (`identidade.sessao`), como a sessão no front da plataforma.

### Recuperação de senha

`/esqueci-senha` exibe a mensagem de confirmação do HTTP `202` para todo e-mail válido.
A pessoa abre o link recebido no endereço cadastrado e define a nova senha em
`/redefinir-senha`. A tela mantém o token em memória, remove o fragmento da URL
e retorna ao login após o Auth revogar as sessões da conta.

Configure `SENHA_RECUPERACAO_URL` no Auth com a URL pública dessa página. No
ambiente local, use `http://localhost:3000/redefinir-senha` e a caixa Mailpit.

## Páginas e rotas do backend

| Página | Quem acessa | Rotas usadas |
|---|---|---|
| `/` Lojas | Todos | `GET /lojas` (nome, cidade, categoria, só abertas) |
| `/loja/:id` | Todos | `GET /lojas/{id}`, `GET /lojas/{id}/horarios` |
| `/cadastro` | Todos | `POST /clientes`, `POST /lojas`, `POST /entregadores`, `GET /enderecos/cep/{cep}` |
| `/entrar` | Todos | `POST /v1/oauth/entrar`, `POST /v1/oauth/tokens`, `POST /v1/tokens/validar` |
| `/esqueci-senha` | Todos | `POST /v1/senha/esqueci` |
| `/redefinir-senha` | Todos | `POST /v1/senha/redefinir` |
| `/conta` | Com login | Perfil do próprio papel, permissões e sessão; o cliente também edita e apaga a conta em `GET`, `PATCH` e `DELETE /clientes/{id}` |
| `/minha-loja` | LOJA | `GET /lojas/{id}/perfil`, `PATCH /lojas/{id}`, `PATCH /lojas/{id}/informacoes`, `PUT /lojas/{id}/horarios`, `PATCH /lojas/{id}/status`, `DELETE /lojas/{id}` |
| `/entregador` | ENTREGADOR | `GET`, `PATCH` e `DELETE /entregadores/{id}`, `PATCH /entregadores/{id}/status` |
| `/admin` | `perfis:listar` | `GET /admin/perfis`, `PATCH /admin/perfis/{id}/status` |
| `/admin/perfis/:id` | `perfis:listar` | `GET`, `PATCH` e `DELETE /admin/perfis/{id}`, `GET /v1/contas/{id}/papel` |
| `/admin/novo` | `admins:criar` | `POST /admin/admins` |
| `/admin/entregadores` | `entregadores:listar` | `GET /entregadores`, `GET /entregadores/status/{status}` |
| `/permissoes` | `rbac:gerenciar` | `GET /v1/permissoes`, `GET /v1/papeis`, `PUT` e `DELETE /v1/papeis/{papel}/permissoes/{permissao}`, `GET /v1/auditoria` |

Os cadastros enviam `Idempotency-Key`. Cada conjunto de dados (sem a senha) tem a sua chave, guardada na
aba até o cadastro dar certo: repetir os mesmos dados depois de uma falha (`503`), mesmo recarregando a
página, retoma o cadastro pendente em Perfis; mudar os dados usa outra chave.

Loja e entregador ficam ativos logo depois do cadastro, porque o Perfis valida CNPJ, CPF e CNH. O cliente
começa em análise e só entra depois que um administrador aprova.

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
