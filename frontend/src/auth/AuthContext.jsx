
import { createContext, useContext, useEffect, useState } from "react";
import {
  login as loginService,
  getProfile,
  logout as logoutService,
} from "./authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let actif = true;

    function gererExpirationSession() {
      if (actif) {
        logoutService();
        setUser(null);
      }
    }

    window.addEventListener(
      "voliko:session-expired",
      gererExpirationSession
    );

    async function loadUser() {
      const accessToken = localStorage.getItem("voliko_access");
      const refreshToken = localStorage.getItem("voliko_refresh");

      if (!accessToken && !refreshToken) {
        setLoading(false);
        return;
      }

      try {
        const profile = await getProfile();

        if (actif) setUser(profile);
      } catch (erreur) {
        if (erreur.message?.includes("Impossible de contacter le serveur")) {
          // Conserver les tokens en cas de panne réseau.
          if (actif) setUser(null);
        } else {
          logoutService();
          if (actif) setUser(null);
        }
      } finally {
        if (actif) setLoading(false);
      }
    }

    loadUser();

    return () => {
      actif = false;
      window.removeEventListener(
        "voliko:session-expired",
        gererExpirationSession
      );
    };
  }, []);

  async function login(credentials) {
    await loginService(credentials);

    const profile = await getProfile();
    setUser(profile);

    return profile;
  }

  function logout() {
    logoutService();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
