import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Protegida } from "./components/Protegida";
import { AdminEntregadores, AdminNovo, AdminPerfil, AdminPerfis } from "./pages/Admin";
import { Cadastro } from "./pages/Cadastro";
import { Conta } from "./pages/Conta";
import { Entrar } from "./pages/Entrar";
import { EsqueciSenha } from "./pages/EsqueciSenha";
import { PainelEntregador } from "./pages/Entregador";
import { Home } from "./pages/Home";
import { LojaPage } from "./pages/Loja";
import { MinhaLoja } from "./pages/MinhaLoja";
import { Permissoes } from "./pages/Permissoes";
import { RedefinirSenha } from "./pages/RedefinirSenha";
import { OAuthCallback } from "./pages/Callback";
import { Provedores } from "./store";

export default function App() {
  return (
    <Provedores>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="loja/:id" element={<LojaPage />} />
            <Route path="cadastro" element={<Cadastro />} />
            <Route path="entrar" element={<Entrar />} />
            <Route path="esqueci-senha" element={<EsqueciSenha />} />
            <Route path="redefinir-senha" element={<RedefinirSenha />} />
            <Route path="oauth/callback" element={<OAuthCallback />} />
            <Route path="conta" element={<Protegida><Conta /></Protegida>} />
            <Route path="minha-loja" element={<Protegida papel="LOJA"><MinhaLoja /></Protegida>} />
            <Route path="entregador" element={<Protegida papel="ENTREGADOR"><PainelEntregador /></Protegida>} />
            <Route path="admin" element={<Protegida permissao="perfis:listar"><AdminPerfis /></Protegida>} />
            <Route path="admin/perfis/:id" element={<Protegida permissao="perfis:listar"><AdminPerfil /></Protegida>} />
            <Route path="admin/novo" element={<Protegida permissao="admins:criar"><AdminNovo /></Protegida>} />
            <Route path="admin/entregadores" element={<Protegida permissao="entregadores:listar"><AdminEntregadores /></Protegida>} />
            <Route path="permissoes" element={<Protegida permissao="rbac:gerenciar"><Permissoes /></Protegida>} />
            <Route path="*" element={<p className="vazio">Página não encontrada.</p>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </Provedores>
  );
}
