import {
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";

import { useAuth } from "./auth/AuthContext";
import ProtectedRoute from "./auth/ProtectedRoute";

import {
  APP_ROUTES,
  getRoleHomePath,
} from "./auth/roleRoutes";

import HomePage from "./pages/home/HomePage";
import LoginPage from "./pages/auth/LoginPage";

import DashboardAgriculteur from "./pages/agriculteur/DashboardAgriculteur";
import ParcellesPage from "./pages/agriculteur/ParcellesPage";

import CandidaturesPage from "./pages/admin/CandidaturesPage";

import RoleLanding from "./components/common/RoleLanding";
import NotFoundPage from "./components/common/NotFoundPage";

import "./styles/dashboard.css";
import "./App.css";

function PublicHome() {
  const navigate = useNavigate();

  return (
    <HomePage
      onLogin={() => navigate(APP_ROUTES.LOGIN)}
    />
  );
}

function LoginRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading">
        Chargement de VOLIKO...
      </div>
    );
  }

  if (user) {
    return (
      <Navigate
        to={getRoleHomePath(user.role)}
        replace
      />
    );
  }

  return <LoginPage />;
}

function App() {
  return (
    <Routes>
      {/* Pages publiques */}
      <Route
        path={APP_ROUTES.HOME}
        element={<PublicHome />}
      />

      <Route
        path={APP_ROUTES.LOGIN}
        element={<LoginRoute />}
      />

      {/* Espace agriculteur */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["AGRICULTEUR"]} />
        }
      >
        <Route
          path={APP_ROUTES.AGRICULTEUR}
          element={<DashboardAgriculteur />}
        />

        <Route
          path={APP_ROUTES.AGRICULTEUR_PARCELLES}
          element={<ParcellesPage />}
        />
      </Route>

      {/* Espace agronome */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["AGRONOME"]} />
        }
      >
        <Route
          path={APP_ROUTES.AGRONOME}
          element={
            <RoleLanding
              title="Espace agronome"
              description="Votre espace agronome est en cours de développement. Les fonctionnalités seront accessibles progressivement."
            />
          }
        />
      </Route>

      {/* Espace candidat agronome */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["CANDIDAT_AGRONOME"]} />
        }
      >
        <Route
          path={APP_ROUTES.CANDIDAT_AGRONOME}
          element={
            <RoleLanding
              title="Espace candidat agronome"
              description="La gestion de votre candidature et de vos documents sera accessible dans une prochaine version."
            />
          }
        />
      </Route>

      {/* Espace administrateur */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["ADMINISTRATEUR"]} />
        }
      >
        <Route
          path={APP_ROUTES.ADMINISTRATION}
          element={
            <RoleLanding
              title="Espace administration"
              description="Consultez et gérez les candidatures depuis le menu de navigation."
            />
          }
        />

        <Route
          path={APP_ROUTES.ADMIN_CANDIDATURES}
          element={<CandidaturesPage />}
        />
      </Route>

      {/* Page inconnue */}
      <Route
        path="*"
        element={<NotFoundPage />}
      />
    </Routes>
  );
}

export default App;
