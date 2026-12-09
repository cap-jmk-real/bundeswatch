import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ImpressumPage } from './pages/ImpressumPage';
import { LeistungsgehaltPage } from './pages/LeistungsgehaltPage';
import { MemberDetailPage } from './pages/MemberDetailPage';
import { MethodikLeistungsgehaltPage } from './pages/MethodikLeistungsgehaltPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="mdb/:slug" element={<MemberDetailPage />} />
        <Route path="leistungsgehalt" element={<LeistungsgehaltPage />} />
        <Route path="leistungsgehalt/methodik" element={<MethodikLeistungsgehaltPage />} />
        <Route path="impressum" element={<ImpressumPage />} />
      </Route>
    </Routes>
  );
}