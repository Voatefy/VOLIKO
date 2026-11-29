
export const APP_ROUTES = {
  HOME: "/",
  LOGIN: "/connexion",

  AGRICULTEUR: "/agriculteur",
  AGRICULTEUR_PARCELLES: "/agriculteur/parcelles",

  AGRONOME: "/agronome",

  CANDIDAT_AGRONOME: "/candidat-agronome",

  ADMINISTRATION: "/administration",
  ADMIN_CANDIDATURES: "/administration/candidatures",
};

export const ROLE_HOME = {
  AGRICULTEUR: APP_ROUTES.AGRICULTEUR,
  AGRONOME: APP_ROUTES.AGRONOME,
  CANDIDAT_AGRONOME: APP_ROUTES.CANDIDAT_AGRONOME,
  ADMINISTRATEUR: APP_ROUTES.ADMINISTRATION,
};

export const ROLE_MENUS = {
  AGRICULTEUR: [
    {
      label: "Tableau de bord",
      path: APP_ROUTES.AGRICULTEUR,
    },
    {
      label: "Mes parcelles",
      path: APP_ROUTES.AGRICULTEUR_PARCELLES,
    },
  ],

  AGRONOME: [
    {
      label: "Tableau de bord",
      path: APP_ROUTES.AGRONOME,
    },
  ],

  CANDIDAT_AGRONOME: [
    {
      label: "Tableau de bord",
      path: APP_ROUTES.CANDIDAT_AGRONOME,
    },
  ],

  ADMINISTRATEUR: [
    {
      label: "Tableau de bord",
      path: APP_ROUTES.ADMINISTRATION,
    },
    {
      label: "Candidatures",
      path: APP_ROUTES.ADMIN_CANDIDATURES,
    },
  ],
};

export function getRoleHomePath(role) {
  return ROLE_HOME[role] || APP_ROUTES.HOME;
}
