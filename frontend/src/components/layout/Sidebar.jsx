import { NavLink } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { ROLE_MENUS, getRoleHomePath } from "../../auth/roleRoutes";
import volikoLeaf from "../../assets/voliko-leaf.png";

function Sidebar({ menuOuvert, fermerMenu }) {
  const { user, logout } = useAuth();

  const items = ROLE_MENUS[user?.role] || [];

  function handleLogout() {
    fermerMenu?.();
    logout();
  }

  return (
    <>
      {menuOuvert && (
        <div
          className="sidebar-overlay"
          onClick={fermerMenu}
        />
      )}

      <aside
        className={`dashboard-sidebar${menuOuvert ? " sidebar-open" : ""}`}
      >
        <NavLink
          to="/"
          className="dashboard-brand"
          onClick={fermerMenu}
        >
          <img src={volikoLeaf} alt="" />
          <span>Voliko</span>
        </NavLink>

        <div className="sidebar-section-label">
          ESPACE DE TRAVAIL
        </div>

        <nav className="sidebar-nav">
          {items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === getRoleHomePath(user?.role)}
              onClick={fermerMenu}
              className={({ isActive }) =>
                `sidebar-link${isActive ? " active" : ""}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {(user?.first_name || user?.username || "U")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div className="sidebar-user-info">
              <strong>
                {user?.first_name || user?.username}
              </strong>

              <span>
                {user?.role?.replaceAll("_", " ")}
              </span>
            </div>
          </div>

          <button
            className="sidebar-logout"
            onClick={handleLogout}
          >
            Se déconnecter
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
