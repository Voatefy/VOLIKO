
const API_URL = import.meta.env.VITE_API_URL;

let refreshPromise = null;

function supprimerSession() {
  localStorage.removeItem("voliko_access");
  localStorage.removeItem("voliko_refresh");
  window.dispatchEvent(new Event("voliko:session-expired"));
}

async function lireReponse(response) {
  if (response.status === 204) return null;
  return response.json().catch(() => null);
}

function creerErreur(data, fallback) {
  return new Error(
    data?.detail ||
    data?.message ||
    data?.non_field_errors?.[0] ||
    fallback
  );
}

async function renouvelerAccessToken() {
  const refreshToken = localStorage.getItem("voliko_refresh");

  if (!refreshToken) {
    const erreur = new Error("Session expirée.");
    erreur.code = "SESSION_EXPIREE";
    throw erreur;
  }

  let response;

  try {
    response = await fetch(`${API_URL}/token/refresh/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ refresh: refreshToken }),
    });
  } catch {
    const erreur = new Error(
      "Impossible de contacter le serveur. Vérifie ta connexion."
    );
    erreur.code = "ERREUR_RESEAU";
    throw erreur;
  }

  const data = await lireReponse(response);

  if (!response.ok || !data?.access) {
    const erreur = creerErreur(
      data,
      "Session expirée. Veuillez vous reconnecter."
    );
    erreur.code = "SESSION_EXPIREE";
    throw erreur;
  }

  localStorage.setItem("voliko_access", data.access);

  if (data.refresh) {
    localStorage.setItem("voliko_refresh", data.refresh);
  }

  return data.access;
}

function obtenirAccessToken() {
  if (!refreshPromise) {
    refreshPromise = renouvelerAccessToken().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

async function executerRequete(endpoint, options, accessToken) {
  const headers = new Headers(options.headers || {});

  headers.set("Accept", "application/json");

  if (
    !(options.body instanceof FormData) &&
    options.body !== undefined
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  return fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });
}

export async function apiRequest(endpoint, options = {}) {
  const accessToken = localStorage.getItem("voliko_access");

  let response;

  try {
    response = await executerRequete(endpoint, options, accessToken);
  } catch {
    throw new Error(
      "Impossible de contacter le serveur. Vérifie ta connexion."
    );
  }

  if (response.status === 401 && !endpoint.includes("/token/")) {
    let nouveauToken;

    try {
      nouveauToken = await obtenirAccessToken();
    } catch (erreur) {
      if (erreur.code === "ERREUR_RESEAU") {
        throw erreur;
      }

      supprimerSession();
      throw new Error("Session expirée. Veuillez vous reconnecter.");
    }

    try {
      response = await executerRequete(
        endpoint,
        options,
        nouveauToken
      );
    } catch {
      throw new Error(
        "Impossible de contacter le serveur. Vérifie ta connexion."
      );
    }
  }

  const data = await lireReponse(response);

  if (!response.ok) {
    throw creerErreur(
      data,
      "Une erreur est survenue lors de la requête."
    );
  }

  return data;
}
