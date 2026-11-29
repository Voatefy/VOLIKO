
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { APP_ROUTES, getRoleHomePath } from "../../auth/roleRoutes";

function NotFoundPage() {
  const { user } = useAuth();

  const destination = user
    ? getRoleHomePath(user.role)
    : APP_ROUTES.HOME;

  return (
    <main className="login-page">
      <section className="login-card">
        <h1>404</h1>

        <h2>Page introuvable</h2>

        <p>
          La page que vous recherchez n'existe pas
          ou n'est plus disponible.
        </p>

        <Link className="back-link" to={destination}>
          Retour à mon espace
        </Link>
      </section>
    </main>
  );
}

export default NotFoundPage;
