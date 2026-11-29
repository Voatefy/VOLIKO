// const API_URL = import.meta.env.VITE_API_URL;

// export async function apiRequest(endpoint, options = {}) {
//   const accessToken = localStorage.getItem("voliko_access");

//   const headers = {
//     "Content-Type": "application/json",
//     ...options.headers,
//   };

//   if (accessToken) {
//     headers.Authorization = `Bearer ${accessToken}`;
//   }

//   const response = await fetch(`${API_URL}${endpoint}`, {
//     ...options,
//     headers,
//   });

//   const data = await response.json().catch(() => null);

//   if (!response.ok) {
//     throw new Error(
//       data?.detail ||
//       data?.message ||
//       "Une erreur est survenue lors de la requête."
//     );
//   }

//   return data;
// }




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
    throw new Error("Session expirée.");
  }

  const response = await fetch(`${API_URL}/token/refresh/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ refresh: refreshToken }),
  });

  const data = await lireReponse(response);

  if (!response.ok || !data?.access) {
    throw creerErreur(data, "Impossible de renouveler la session.");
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

  // Ne pas imposer Content-Type pour FormData.
  if (!(options.body instanceof FormData) && options.body !== undefined) {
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
    throw new Error("Impossible de contacter le serveur. Vérifie ta connexion.");
  }

  // Une seule tentative de renouvellement en cas de 401.
  if (response.status === 401 && !endpoint.includes("/token/")) {
    try {
      const nouveauToken = await obtenirAccessToken();

      try {
        response = await executerRequete(
          endpoint,
          options,
          nouveauToken
        );
      } catch {
        throw new Error("Impossible de contacter le serveur.");
      }
    } catch {
      supprimerSession();
      throw new Error("Session expirée. Veuillez vous reconnecter.");
    }
  }

  const data = await lireReponse(response);

  if (!response.ok) {
    throw creerErreur(data, "Une erreur est survenue lors de la requête.");
  }

  return data;
}
