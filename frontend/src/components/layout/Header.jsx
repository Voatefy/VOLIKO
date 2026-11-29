
// import { useLocation } from "react-router-dom";
// import { useAuth } from "../../auth/AuthContext";
// import { Menu } from "lucide-react";

// const pageTitles = {
//   "/agriculteur": "Tableau de bord",
//   "/agronome": "Tableau de bord",
//   "/candidat-agronome": "Tableau de bord",
//   "/administration": "Tableau de bord",
// };

// function Header({ ouvrirMenu }) {
//   const { user } = useAuth();
//   const location = useLocation();

//   const title =
//     pageTitles[location.pathname] ||
//     location.pathname.split("/").filter(Boolean).pop()
//       ?.replaceAll("-", " ")
//       .replace(/\b\w/g, (letter) => letter.toUpperCase()) ||
//     "Tableau de bord";

//   return (
//     <header className="dashboard-header">
//       <button
//         className="mobile-menu-button"
//         onClick={ouvrirMenu}
//         aria-label="Ouvrir le menu"
//       >
//         <Menu size={25} />
//       </button>

//       <div>
//         <span className="header-eyebrow">VOLIKO / ESPACE DE TRAVAIL</span>
//         <h1>{title}</h1>
//       </div>

//       <div className="header-profile">
//         <span>{user?.first_name || user?.username}</span>
//         <div className="header-avatar">
//           {(user?.first_name || user?.username || "U")
//             .charAt(0)
//             .toUpperCase()}
//         </div>
//       </div>
//     </header>
//   );
// }

// export default Header;




import { useLocation } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { APP_ROUTES } from "../../auth/roleRoutes";
import { Menu } from "lucide-react";

const pageTitles = {
  [APP_ROUTES.AGRICULTEUR]: "Tableau de bord",
  [APP_ROUTES.AGRICULTEUR_PARCELLES]: "Mes parcelles",
  [APP_ROUTES.AGRONOME]: "Tableau de bord",
  [APP_ROUTES.CANDIDAT_AGRONOME]: "Tableau de bord",
  [APP_ROUTES.ADMINISTRATION]: "Tableau de bord",
  [APP_ROUTES.ADMIN_CANDIDATURES]: "Gestion des candidatures",
};

function Header({ ouvrirMenu }) {
  const { user } = useAuth();
  const location = useLocation();

  const title =
    pageTitles[location.pathname] ||
    location.pathname
      .split("/")
      .filter(Boolean)
      .pop()
      ?.replaceAll("-", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) ||
    "Tableau de bord";

  return (
    <header className="dashboard-header">
      <button
        className="mobile-menu-button"
        onClick={ouvrirMenu}
        aria-label="Ouvrir le menu"
        type="button"
      >
        <Menu size={25} />
      </button>

      <div>
        <span className="header-eyebrow">
          VOLIKO / ESPACE DE TRAVAIL
        </span>

        <h1>{title}</h1>
      </div>

      <div className="header-profile">
        <span>{user?.first_name || user?.username}</span>

        <div className="header-avatar">
          {(user?.first_name || user?.username || "U")
            .charAt(0)
            .toUpperCase()}
        </div>
      </div>
    </header>
  );
}

export default Header;
