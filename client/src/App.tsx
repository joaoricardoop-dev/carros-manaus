import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './components/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/admin/Login';
import Veiculos from './pages/admin/Veiculos';
import VeiculoFull from './pages/admin/VeiculoFull';
import VeiculoNovo from './pages/admin/VeiculoNovo';
import VistoriaVexa from './pages/admin/VistoriaVexa';
import Economics from './pages/admin/Economics';
import Clientes from './pages/admin/Clientes';
import Fornecedores from './pages/admin/Fornecedores';
import Usuarios from './pages/admin/Usuarios';
import Negociacoes from './pages/admin/Negociacoes';
import Comissoes from './pages/admin/Comissoes';
import Contas from './pages/admin/Contas';
import Metas from './pages/admin/Metas';
import BI from './pages/admin/BI';
import LeadsPage from './pages/admin/Leads';
import VendasPage from './pages/admin/Vendas';
import FluxoCaixa from './pages/admin/FluxoCaixa';
import Documentos from './pages/admin/Documentos';
import ContratosTemplates from './pages/admin/ContratosTemplates';

export default function App() {
  return (
    <Routes>
      {/* Portal só de ERP — não tem mais site público. Tudo entra pelo /admin. */}
      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="/admin/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Veiculos />} />
          <Route path="v/novo" element={<VeiculoNovo />} />
          <Route path="v/:id" element={<VeiculoFull />} />
          <Route path="v/:id/editar" element={<VeiculoNovo />} />
          <Route path="v/:id/vistoria" element={<VistoriaVexa />} />
          <Route path="clientes" element={<Clientes papelFiltro="cliente" />} />
          <Route path="fornecedores" element={<Fornecedores />} />
          <Route path="documentos" element={<Documentos />} />
          <Route path="leads" element={<LeadsPage />} />
          <Route path="negociacoes" element={<Negociacoes />} />
          <Route path="vendas" element={<VendasPage />} />
          <Route path="comissoes" element={<Comissoes />} />

          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="economics" element={<Economics />} />
            <Route path="usuarios" element={<Usuarios />} />
            <Route path="metas" element={<Metas />} />
            <Route path="bi" element={<BI />} />
            <Route path="fluxo-caixa" element={<FluxoCaixa />} />
            <Route path="contratos-templates" element={<ContratosTemplates />} />
            <Route path="contas-pagar" element={<Contas tipo="pagar" />} />
            <Route path="contas-receber" element={<Contas tipo="receber" />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>

      {/* Qualquer outra coisa volta pro /admin */}
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
