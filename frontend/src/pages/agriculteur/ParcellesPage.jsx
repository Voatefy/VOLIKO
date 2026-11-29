
import { useCallback, useEffect, useRef, useState } from "react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import ParcelleMap from "../../components/parcelles/ParcelleMap";
import {
  getParcelles,
  creerParcelle,
  modifierParcelle,
  supprimerParcelle,
} from "../../services/parcelleService";
import { rechercherLieu } from "../../services/geocodingService";
import "./ParcellesPage.css";

const COLLECTION_VIDE = {
  type: "FeatureCollection",
  features: [],
};

function validerGeometrie(geometrie) {
  if (
    geometrie?.type !== "MultiPolygon" ||
    !Array.isArray(geometrie.coordinates) ||
    geometrie.coordinates.length === 0
  ) {
    return "Dessinez une parcelle valide sur la carte.";
  }

  for (const polygon of geometrie.coordinates) {
    if (!Array.isArray(polygon) || polygon.length === 0) {
      return "La géométrie de la parcelle est invalide.";
    }

    for (const ring of polygon) {
      if (!Array.isArray(ring) || ring.length < 4) {
        return "Chaque contour doit contenir au moins quatre points.";
      }

      for (const position of ring) {
        if (
          !Array.isArray(position) ||
          position.length < 2 ||
          !Number.isFinite(position[0]) ||
          !Number.isFinite(position[1]) ||
          position[0] < -180 ||
          position[0] > 180 ||
          position[1] < -90 ||
          position[1] > 90
        ) {
          return "Certaines coordonnées géographiques sont invalides.";
        }
      }

      const premier = ring[0];
      const dernier = ring[ring.length - 1];

      if (
        premier[0] !== dernier[0] ||
        premier[1] !== dernier[1]
      ) {
        return "Le contour de la parcelle doit être fermé.";
      }
    }
  }

  return "";
}

function ParcellesPage() {
  const [parcelles, setParcelles] = useState(COLLECTION_VIDE);
  const [parcelleSelectionnee, setParcelleSelectionnee] = useState(null);

  const [geometrieEnCours, setGeometrieEnCours] = useState(null);
  const [coucheEnCours, setCoucheEnCours] = useState(null);

  const [nomParcelle, setNomParcelle] = useState("");
  const [parcelleEnEdition, setParcelleEnEdition] = useState(null);

  const [enregistrement, setEnregistrement] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const [erreurCreation, setErreurCreation] = useState("");
  const [messageSucces, setMessageSucces] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [resultats, setResultats] = useState([]);
  const [requeteResultats, setRequeteResultats] = useState("");
  const [rechercheLoading, setRechercheLoading] = useState(false);
  const [erreurRecherche, setErreurRecherche] = useState("");
  const [erreurSuppression, setErreurSuppression] = useState("");
  const [locationRecherche, setLocationRecherche] = useState(null);

  const selectionEnCours = useRef(false);

  const chargerParcelles = useCallback(async () => {
    const data = await getParcelles();

    if (
      !data ||
      data.type !== "FeatureCollection" ||
      !Array.isArray(data.features)
    ) {
      throw new Error("Format des données des parcelles invalide.");
    }

    setParcelles(data);

    setParcelleSelectionnee((selectionActuelle) => {
      const selectionExiste = data.features.some(
        (feature) => String(feature.id) === String(selectionActuelle)
      );

      return selectionExiste
        ? selectionActuelle
        : data.features[0]?.id ?? null;
    });

    return data;
  }, []);

  useEffect(() => {
    let actif = true;

    async function initialiser() {
      try {
        const data = await getParcelles();

        if (!actif) return;

        if (
          !data ||
          data.type !== "FeatureCollection" ||
          !Array.isArray(data.features)
        ) {
          throw new Error("Format des données des parcelles invalide.");
        }

        setParcelles(data);
        setParcelleSelectionnee(data.features[0]?.id ?? null);
      } catch (err) {
        if (actif) setError(err.message);
      } finally {
        if (actif) setLoading(false);
      }
    }

    initialiser();

    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    if (selectionEnCours.current) {
      selectionEnCours.current = false;
      return;
    }

    const terme = query.trim();

    if (terme.length < 2) return;

    let actif = true;

    const timeout = setTimeout(async () => {
      setRechercheLoading(true);
      setErreurRecherche("");

      try {
        const lieux = await rechercherLieu(terme);

        if (!actif) return;

        setResultats(lieux);
        setRequeteResultats(terme);

        if (lieux.length === 0) {
          setErreurRecherche("Aucun lieu trouvé à Madagascar.");
        }
      } catch (err) {
        if (actif) {
          setResultats([]);
          setRequeteResultats(terme);
          setErreurRecherche(err.message);
        }
      } finally {
        if (actif) setRechercheLoading(false);
      }
    }, 350);

    return () => {
      actif = false;
      clearTimeout(timeout);
    };
  }, [query]);

  const handleGeometryCreated = useCallback((geometrie, couche) => {
    coucheEnCours?.remove?.();
    setGeometrieEnCours(geometrie);
    setCoucheEnCours(couche);
    setErreurCreation("");
    setMessageSucces("");
  }, [coucheEnCours]);

  function nettoyerFormulaire() {
    coucheEnCours?.remove?.();
    setGeometrieEnCours(null);
    setCoucheEnCours(null);
    setNomParcelle("");
    setParcelleEnEdition(null);
    setErreurCreation("");
  }

  function handleAnnuler() {
    nettoyerFormulaire();
  }

  function handleCommencerModification(feature) {
    nettoyerFormulaire();

    setParcelleSelectionnee(feature.id);
    setParcelleEnEdition(feature);
    setNomParcelle(feature.properties.nom_parcelle || "");
    setMessageSucces("");
  }

  function handleEffacerRecherche() {
    setQuery("");
    setResultats([]);
    setRequeteResultats("");
    setErreurRecherche("");
    setLocationRecherche(null);
  }

  async function handleEnregistrer(e) {
    e.preventDefault();

    if (!nomParcelle.trim()) {
      setErreurCreation("Veuillez saisir le nom de la parcelle.");
      return;
    }

    if (nomParcelle.trim().length > 150) {
      setErreurCreation("Le nom ne doit pas dépasser 150 caractères.");
      return;
    }

    if (!parcelleEnEdition && !geometrieEnCours) {
      setErreurCreation("Veuillez dessiner une parcelle sur la carte.");
      return;
    }

    if (geometrieEnCours) {
      const erreurGeometrie = validerGeometrie(geometrieEnCours);

      if (erreurGeometrie) {
        setErreurCreation(erreurGeometrie);
        return;
      }
    }

    setEnregistrement(true);
    setErreurCreation("");
    setMessageSucces("");

    try {
      if (parcelleEnEdition) {
        const donnees = {
          nom_parcelle: nomParcelle.trim(),
        };

        if (geometrieEnCours) {
          donnees.geometrie = geometrieEnCours;
        }

        await modifierParcelle(parcelleEnEdition.id, donnees);
        await chargerParcelles();

        setParcelleSelectionnee(parcelleEnEdition.id);
        nettoyerFormulaire();
        setMessageSucces("La parcelle a été modifiée.");
      } else {
        const nouvelleParcelle = await creerParcelle({
          nom_parcelle: nomParcelle.trim(),
          geometrie: geometrieEnCours,
        });

        const data = await chargerParcelles();

        const idCree = nouvelleParcelle?.id;
        setParcelleSelectionnee(
          idCree ?? data.features[data.features.length - 1]?.id ?? null
        );

        nettoyerFormulaire();
        setMessageSucces("La parcelle a été créée.");
      }
    } catch (err) {
      setErreurCreation(err.message);
    } finally {
      setEnregistrement(false);
    }
  }

  async function handleSupprimer(feature) {
    const nom = feature.properties.nom_parcelle || "cette parcelle";

    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer "${nom}" ?\n\nLa parcelle sera retirée de la liste active, mais son historique sera conservé.`
    );

    if (!confirmation) return;

    setSuppression(true);
    // setError("");
    setErreurSuppression("");
    setMessageSucces("");

    try {
      await supprimerParcelle(feature.id);

      if (String(parcelleSelectionnee) === String(feature.id)) {
        setParcelleSelectionnee(null);
      }

      if (
        String(parcelleEnEdition?.id) === String(feature.id)
      ) {
        nettoyerFormulaire();
      }

      await chargerParcelles();
      setMessageSucces("La parcelle a été supprimée.");
      {erreurSuppression && (
        <p className="error-message" role="alert">
          {erreurSuppression}
        </p>
      )}
    } catch (err) {
      setErreurSuppression(err.message);
    } finally {
      setSuppression(false);
    }
  }

  const resultatsVisibles =
    query.trim().length >= 2 && requeteResultats === query.trim()
      ? resultats
      : [];

  return (
    <DashboardLayout>
      <section className="parcelles-page">
        <div className="parcelles-heading">
          <div>
            <span>GESTION AGRICOLE</span>
            <h2>Mes parcelles</h2>
            <p>Consultez et gérez vos parcelles agricoles.</p>
          </div>

          <strong>{parcelles.features.length} parcelle(s)</strong>
        </div>

        {loading && <p>Chargement des parcelles...</p>}
        {error && <p className="error-message">{error}</p>}
        {messageSucces && (
          <p className="success-message" role="status">
            {messageSucces}
          </p>
        )}

        {!loading && !error && (
          <>
            <div className="parcelles-map-container">
              <div className="recherche-lieu">
                <span className="recherche-icon" />

                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un lieu à Madagascar..."
                  aria-label="Rechercher un lieu"
                />

                {query && (
                  <button
                    type="button"
                    onClick={handleEffacerRecherche}
                    className="recherche-effacer"
                    aria-label="Effacer la recherche"
                  >
                    ×
                  </button>
                )}

                {rechercheLoading && (
                  <span className="recherche-loading">...</span>
                )}
              </div>

              {erreurRecherche && (
                <p className="error-message">{erreurRecherche}</p>
              )}

              {resultatsVisibles.length > 0 && (
                <div className="resultats-recherche">
                  {resultatsVisibles.map((lieu) => {
                    const nomLieu =
                      lieu.properties.full_address ||
                      lieu.properties.name ||
                      "Lieu sans nom";

                    return (
                      <button
                        type="button"
                        key={lieu.id}
                        onClick={() => {
                          selectionEnCours.current = true;
                          setQuery(nomLieu);
                          setLocationRecherche(
                            lieu.geometry.coordinates
                          );
                          setResultats([]);
                          setRequeteResultats("");
                          setErreurRecherche("");
                        }}
                      >
                        {nomLieu}
                      </button>
                    );
                  })}
                </div>
              )}

              <ParcelleMap
                parcelles={parcelles}
                locationRecherche={locationRecherche}
                onGeometryCreated={handleGeometryCreated}
                selectedParcelleId={parcelleSelectionnee}
              />

              {(geometrieEnCours || parcelleEnEdition) && (
                <form
                  className="creation-parcelle-form"
                  onSubmit={handleEnregistrer}
                >
                  <h3>
                    {parcelleEnEdition
                      ? "Modifier la parcelle"
                      : "Nouvelle parcelle"}
                  </h3>

                  {parcelleEnEdition && (
                    <p className="edition-aide">
                      Modifiez le nom ou dessinez un nouveau polygone sur
                      la carte pour remplacer la géométrie actuelle.
                    </p>
                  )}

                  <label htmlFor="nom-parcelle">
                    Nom de la parcelle
                  </label>

                  <input
                    id="nom-parcelle"
                    type="text"
                    value={nomParcelle}
                    onChange={(e) => setNomParcelle(e.target.value)}
                    placeholder="Ex. Parcelle Nord"
                    maxLength={150}
                    required
                  />

                  {parcelleEnEdition && (
                    <p className="edition-aide">
                      {geometrieEnCours
                        ? "Une nouvelle géométrie sera enregistrée."
                        : "La géométrie actuelle sera conservée."}
                    </p>
                  )}

                  {erreurCreation && (
                    <p className="error-message" role="alert">
                      {erreurCreation}
                    </p>
                  )}

                  <div className="creation-parcelle-actions">
                    <button
                      type="button"
                      onClick={handleAnnuler}
                      disabled={enregistrement}
                    >
                      Annuler
                    </button>

                    <button
                      type="submit"
                      disabled={enregistrement}
                    >
                      {enregistrement
                        ? "Enregistrement..."
                        : parcelleEnEdition
                          ? "Enregistrer les modifications"
                          : "Enregistrer la parcelle"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="parcelles-list">
              <h3>Liste de mes parcelles</h3>

              {parcelles.features.length === 0 ? (
                <p>Aucune parcelle enregistrée pour le moment.</p>
              ) : (
                parcelles.features.map((feature) => {
                  const superficie = Number(
                    feature.properties.superficie || 0
                  );

                  const selectionnee =
                    String(parcelleSelectionnee) ===
                    String(feature.id);

                  return (
                    <article
                      key={feature.id}
                      className={
                        selectionnee
                          ? "parcelle-item selected"
                          : "parcelle-item"
                      }
                    >
                      <button
                        type="button"
                        className="parcelle-selection"
                        onClick={() =>
                          setParcelleSelectionnee(feature.id)
                        }
                      >
                        <h4>
                          {feature.properties.nom_parcelle}
                        </h4>
                        <p>
                          Superficie :{" "}
                          {superficie.toLocaleString("fr-FR", {
                            maximumFractionDigits: 2,
                          })}{" "}
                          m²
                        </p>
                        <p>
                          {(superficie / 10000).toLocaleString("fr-FR", {
                            maximumFractionDigits: 4,
                          })}{" "}
                          ha
                        </p>
                      </button>

                      <div className="parcelle-actions">
                        <button
                          type="button"
                          onClick={() =>
                            handleCommencerModification(feature)
                          }
                          disabled={suppression || enregistrement}
                        >
                          Modifier
                        </button>

                        <button
                          type="button"
                          className="parcelle-delete"
                          onClick={() => handleSupprimer(feature)}
                          disabled={suppression || enregistrement}
                        >
                          {suppression ? "Suppression..." : "Supprimer"}
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </>
        )}
      </section>
    </DashboardLayout>
  );
}

export default ParcellesPage;
