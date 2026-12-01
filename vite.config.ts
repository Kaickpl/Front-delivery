import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// O proxy evita CORS no desenvolvimento: o front chama /api/<serviço> e o Vite repassa
// para o serviço local. Os destinos padrão são as portas do Docker-compose.yml da raiz;
// para a pilha de integração (18001-18003), defina PROXY_AUTH, PROXY_PERFIS e
// PROXY_AUTORIZACAO no .env.local.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const auth = env.PROXY_AUTH || 'http://127.0.0.1:8001'
  const destino = (alvo: string) => ({
    target: alvo,
    changeOrigin: true,
    rewrite: (caminho: string) => caminho.replace(/^\/api\/[a-z]+/, ''),
  })

  const proxy = {
    '/api/auth': destino(auth),
    '/api/perfis': destino(env.PROXY_PERFIS || 'http://127.0.0.1:8002'),
    '/api/autorizacao': destino(env.PROXY_AUTORIZACAO || 'http://127.0.0.1:8003'),
    // A página de login é servida pelo Auth e envia o formulário para /v1/oauth/entrar
    // na mesma origem; o Auth então redireciona para /oauth/callback com o código.
    '/v1/oauth/autorizar': { target: auth, changeOrigin: true },
    '/v1/oauth/entrar': { target: auth, changeOrigin: true },
  }

  // https://vite.dev/config/
  return {
    plugins: [react()],
    // A porta 3000 é a do OAUTH_REDIRECT_URI padrão do Auth (http://localhost:3000/oauth/callback).
    server: { port: 3000, strictPort: true, proxy },
    preview: { port: 3000, strictPort: true, proxy },
  }
})
