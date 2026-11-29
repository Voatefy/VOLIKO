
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
        return "Le contour doit contenir au moins quatre points.";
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
  const mapRef = useRef(null);
  const mapSectionRef = useRef(null);
  const selectionEnCours = useRef(false);

  const [parcelles, setParcelles] = useState(COLLECTION_VIDE);
  const [parcelleSelectionnee, setParcelleSelectionnee] = useState(null);

  const [geometrieEnCours, setGeometrieEnCours] = useState(null);
  const [coucheEnCours, setCoucheEnCours] = useState(null);

  const [nomParcelle, setNomParcelle] = useState("");
  const [parcelleEnEdition, setParcelleEnEdition] = useState(null);

  const [modalFormulaireOuverte, setModalFormulaireOuverte] =
    useState(false);
  const [parcelleASupprimer, setParcelleASupprimer] = useState(null);

  const [modeDessin, setModeDessin] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [suppression, setSuppression] = useState(false);

  const [erreurCreation, setErreurCreation] = useState("");
  const [erreurSuppression, setErreurSuppression] = useState("");
  const [messageSucces, setMessageSucces] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [resultats, setResultats] = useState([]);
  const [requeteResultats, setRequeteResultats] = useState("");
  const [rechercheLoading, setRechercheLoading] = useState(false);
  const [erreurRecherche, setErreurRecherche] = useState("");
  const [locationRecherche, setLocationRecherche] = useState(null);
  const [rechercheParcelle, setRechercheParcelle] = useState("");
  const [triParcelles, setTriParcelles] = useState("nom");

  const handleMapReady = useCallback((map) => {
    mapRef.current = map;
  }, []);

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
        (feature) =>
          String(feature.id) === String(selectionActuelle)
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
    const terme = query.trim();

    if (terme.length < 2) {
      setResultats([]);
      setRequeteResultats("");
      setErreurRecherche("");
      setRechercheLoading(false);
      return;
    }

    if (selectionEnCours.current) {
      selectionEnCours.current = false;
      return;
    }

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

  const nettoyerDessin = useCallback(() => {
    const map = mapRef.current;

    if (map?.pm?.globalDrawModeEnabled?.()) {
      map.pm.disableDraw();
    }

    coucheEnCours?.remove?.();
    setGeometrieEnCours(null);
    setCoucheEnCours(null);
    setModeDessin(false);
  }, [coucheEnCours]);

  const handleGeometryCreated = useCallback((geometrie, couche) => {
    coucheEnCours?.remove?.();

    setGeometrieEnCours(geometrie);
    setCoucheEnCours(couche);
    setModeDessin(false);
    setErreurCreation("");
    setMessageSucces("");
    setModalFormulaireOuverte(true);
  }, [coucheEnCours]);

  function demarrerDessin() {
    const map = mapRef.current;

    if (!map?.pm) {
      setErreurCreation("La carte n'est pas encore prête.");
      return;
    }

    coucheEnCours?.remove?.();
    setCoucheEnCours(null);
    setGeometrieEnCours(null);
    setErreurCreation("");
    setMessageSucces("");
    setModalFormulaireOuverte(false);
    setModeDessin(true);

    map.pm.enableDraw("Polygon", {
      snappable: true,
      snapDistance: 20,
      allowSelfIntersection: false,
    });
  }

  function ouvrirNouvelleParcelle() {
    if (enregistrement || suppression) return;

    nettoyerDessin();
    setParcelleEnEdition(null);
    setNomParcelle("");
    setErreurCreation("");
    setMessageSucces("");

    setModeDessin(true);
    setModalFormulaireOuverte(false);

    centrerCarte();

    const map = mapRef.current;

    if (!map?.pm) {
      setModeDessin(false);
      setErreurCreation("La carte n'est pas encore prête.");
      return;
    }

    map.pm.enableDraw("Polygon", {
      snappable: true,
      snapDistance: 20,
      allowSelfIntersection: false,
    });
  }

  function selectionnerParcelle(feature) {
    setParcelleSelectionnee(feature.id);
    centrerCarte();
  }

  function ouvrirModification(feature) {
    if (enregistrement || suppression) return;

    nettoyerDessin();
    setParcelleSelectionnee(feature.id);
    setParcelleEnEdition(feature);
    setNomParcelle(feature.properties.nom_parcelle || "");
    setErreurCreation("");
    setMessageSucces("");
    setModalFormulaireOuverte(true);
  }

  function annulerFormulaire() {
    nettoyerDessin();
    setModalFormulaireOuverte(false);
    setParcelleEnEdition(null);
    setNomParcelle("");
    setErreurCreation("");
  }

  function handleEffacerRecherche() {
    setQuery("");
    setResultats([]);
    setRequeteResultats("");
    setErreurRecherche("");
    setLocationRecherche(null);
  }

  function centrerCarte() {
    mapSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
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
      setErreurCreation("Veuillez d'abord dessiner la parcelle.");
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
        setMessageSucces("La parcelle a été modifiée.");
      } else {
        const nouvelleParcelle = await creerParcelle({
          nom_parcelle: nomParcelle.trim(),
          geometrie: geometrieEnCours,
        });

        const data = await chargerParcelles();

        const idCree = nouvelleParcelle?.id;
        setParcelleSelectionnee(
          idCree ??
            data.features[data.features.length - 1]?.id ??
            null
        );

        setMessageSucces("La parcelle a été créée.");
      }

      nettoyerDessin();
      setModalFormulaireOuverte(false);
      setParcelleEnEdition(null);
      setNomParcelle("");
    } catch (err) {
      setErreurCreation(err.message);
    } finally {
      setEnregistrement(false);
    }
  }

  function demanderSuppression(feature) {
    setParcelleASupprimer(feature);
    setErreurSuppression("");
    setMessageSucces("");
  }

  async function confirmerSuppression() {
    if (!parcelleASupprimer) return;

    setSuppression(true);
    setErreurSuppression("");

    try {
      const id = parcelleASupprimer.id;

      await supprimerParcelle(id);

      if (String(parcelleSelectionnee) === String(id)) {
        setParcelleSelectionnee(null);
      }

      if (String(parcelleEnEdition?.id) === String(id)) {
        annulerFormulaire();
      }

      await chargerParcelles();

      setParcelleASupprimer(null);
      setMessageSucces("La parcelle a été supprimée.");
    } catch (err) {
      setErreurSuppression(err.message);
    } finally {
      setSuppression(false);
    }
  }

  const resultatsVisibles =
    query.trim().length >= 2 &&
    requeteResultats === query.trim()
      ? resultats
      : [];

  const parcelleSelectionneeData = parcelles.features.find(
    (feature) =>
      String(feature.id) === String(parcelleSelectionnee)
  );

  const superficieTotale = parcelles.features.reduce((total, feature) => {
    const superficie = Number(feature.properties.superficie || 0);
    return total + (Number.isFinite(superficie) ? superficie : 0);
  }, 0);

  const parcellesAffichees = [...parcelles.features]
    .filter((feature) =>
      (feature.properties.nom_parcelle || "")
        .toLocaleLowerCase("fr")
        .includes(rechercheParcelle.trim().toLocaleLowerCase("fr"))
    )
    .sort((a, b) => {
      if (triParcelles === "superficie") {
        return Number(b.properties.superficie || 0) -
          Number(a.properties.superficie || 0);
      }
      if (triParcelles === "superficie-asc") {
        return Number(a.properties.superficie || 0) -
          Number(b.properties.superficie || 0);
      }
      return (a.properties.nom_parcelle || "").localeCompare(
        b.properties.nom_parcelle || "",
        "fr",
        { sensitivity: "base" }
      );
    });

  return (
    <DashboardLayout>
      <section className="parcelles-page">
        <div className="parcelles-heading">
          <div>
            <span>GESTION AGRICOLE</span>
            <h2>Mes parcelles</h2>
            <p>Retrouvez et gérez l’ensemble de vos terrains agricoles.</p>
          </div>
        </div>

        {!loading && !error && (
          <div className="parcelles-overview">
            <article className="parcelle-stat-card">
              <span className="parcelle-stat-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="m3 7 9-4 9 4-9 4-9-4Z" />
                  <path d="m3 12 9 4 9-4M3 17l9 4 9-4" />
                </svg>
              </span>
              <div>
                <span className="parcelle-stat-label">Parcelles suivies</span>
                <strong>{parcelles.features.length.toLocaleString("fr-FR")}</strong>
                <small>parcelle(s) enregistrée(s)</small>
              </div>
            </article>

            <article className="parcelle-stat-card parcelle-stat-card-area">
              <span className="parcelle-stat-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M4 4h16v16H4z" />
                  <path d="M9 4v4M15 4v4M4 9h4M4 15h4M16 20v-4M20 16h-4" />
                </svg>
              </span>
              <div>
                <span className="parcelle-stat-label">Surface totale</span>
                <strong>
                  {superficieTotale.toLocaleString("fr-FR", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  m²
                </strong>
                <small>
                  {(superficieTotale / 10000).toLocaleString("fr-FR", {
                    maximumFractionDigits: 4,
                  })}{" "}
                  hectare(s)
                </small>
              </div>
            </article>
          </div>
        )}

        {loading && <p>Chargement des parcelles...</p>}

        {error && <p className="error-message">{error}</p>}

        {messageSucces && (
          <p className="success-message" role="status">
            {messageSucces}
          </p>
        )}

        {erreurSuppression && (
          <p className="error-message" role="alert">
            {erreurSuppression}
          </p>
        )}

        {!loading && !error && (
          <>
            <div
              className="parcelles-map-container"
              ref={mapSectionRef}
            >
              <div className="parcelles-map-toolbar">
                <div>
                  <h3>Carte de mes parcelles</h3>
                  <p>
                    Visualisez vos terrains et délimitez vos parcelles.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn-parcelle-pill"
                  onClick={ouvrirNouvelleParcelle}
                  disabled={enregistrement || suppression}
                >
                  <span className="btn-parcelle-pill-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                  Nouvelle parcelle
                </button>
              </div>

              {modeDessin && (
                <div className="instruction-dessin" role="status">
                  <div>
                    <strong>Délimitez votre parcelle</strong>
                    <p>
                      Cliquez sur la carte pour placer les points qui
                      suivent le contour de votre terrain. Cliquez sur
                      le premier point pour fermer le polygone.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={annulerFormulaire}
                  >
                    Annuler
                  </button>
                </div>
              )}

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
                onMapReady={handleMapReady}
                selectedParcelleId={parcelleSelectionnee}
                selectedParcelle={parcelleSelectionneeData}
              />
            </div>

            <div className="parcelles-list">
              <div className="parcelles-list-header">
                <div>
                  <span className="parcelles-section-eyebrow">VOTRE EXPLOITATION</span>
                  <h3>Liste de mes parcelles</h3>
                  <p>Consultez la superficie et sélectionnez un terrain sur la carte.</p>
                </div>
                <span className="parcelles-list-total">
                  {parcellesAffichees.length} / {parcelles.features.length}
                </span>
              </div>

              {parcelles.features.length > 0 && (
                <div className="parcelles-list-tools">
                  <label className="parcelles-list-search">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="11" cy="11" r="7" />
                      <path d="m16 16 4 4" />
                    </svg>
                    <input
                      type="search"
                      value={rechercheParcelle}
                      onChange={(e) => setRechercheParcelle(e.target.value)}
                      placeholder="Rechercher une parcelle..."
                      aria-label="Rechercher dans mes parcelles"
                    />
                  </label>

                  <label className="parcelles-sort">
                    <span>Trier par</span>
                    <select
                      value={triParcelles}
                      onChange={(e) => setTriParcelles(e.target.value)}
                      aria-label="Trier les parcelles"
                    >
                      <option value="nom">Nom (A à Z)</option>
                      <option value="superficie">Superficie (plus grande)</option>
                      <option value="superficie-asc">Superficie (plus petite)</option>
                    </select>
                  </label>
                </div>
              )}

              {parcelles.features.length === 0 ? (
                <div className="parcelles-empty">
                  <span aria-hidden="true">⌖</span>
                  <strong>Aucune parcelle enregistrée</strong>
                  <p>Commencez par délimiter votre premier terrain sur la carte.</p>
                </div>
              ) : parcellesAffichees.length === 0 ? (
                <div className="parcelles-empty parcelles-empty-search">
                  <strong>Aucun résultat</strong>
                  <p>Essayez avec un autre nom de parcelle.</p>
                </div>
              ) : (
                <div className="parcelles-cards">
                {parcellesAffichees.map((feature) => {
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
                        onClick={() => selectionnerParcelle(feature)}
                        aria-pressed={selectionnee}
                      >
                        <span className="parcelle-card-topline">
                          <span className="parcelle-card-marker" aria-hidden="true">
                            <svg viewBox="0 0 24 24">
                              <path d="m3 7 9-4 9 4-9 4-9-4Z" />
                              <path d="m3 12 9 4 9-4M3 17l9 4 9-4" />
                            </svg>
                          </span>
                          <span className="parcelle-card-name">
                            {feature.properties.nom_parcelle || "Parcelle sans nom"}
                          </span>
                          {selectionnee && (
                            <span className="parcelle-selected-tag">Sélectionnée</span>
                          )}
                        </span>

                        <span
                          className="parcelle-card-metrics"
                          aria-label={`${(superficie / 10000).toLocaleString("fr-FR", {
                            maximumFractionDigits: 4,
                          })} hectare, soit ${superficie.toLocaleString("fr-FR", {
                            maximumFractionDigits: 2,
                          })} mètres carrés`}
                        >
                          <span className="parcelle-card-primary">
                            {(superficie / 10000).toLocaleString("fr-FR", {
                              maximumFractionDigits: 4,
                            })}
                            <small>ha</small>
                          </span>
                          <span className="parcelle-card-equivalence" aria-hidden="true">=</span>
                          <span className="parcelle-card-secondary">
                            {superficie.toLocaleString("fr-FR", {
                              maximumFractionDigits: 2,
                            })}
                            <small>m²</small>
                          </span>
                        </span>
                        <span className="parcelle-card-hint">
                          {selectionnee ? "Visible sur la carte" : "Cliquer pour afficher sur la carte"}
                        </span>
                      </button>

                      <div className="parcelle-actions">
                        <button
                          type="button"
                          className="parcelle-action-edit"
                          onClick={() => ouvrirModification(feature)}
                          disabled={suppression || enregistrement}
                          title="Modifier la parcelle"
                          aria-label="Modifier la parcelle"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          className="parcelle-action-delete"
                          onClick={() => demanderSuppression(feature)}
                          disabled={suppression || enregistrement}
                          title="Supprimer la parcelle"
                          aria-label="Supprimer la parcelle"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="m19 6-1 14H6L5 6" />
                            <path d="M10 11v5M14 11v5" />
                          </svg>
                        </button>
                      </div>
                    </article>
                  );
                })}
                </div>
              )}
            </div>
          </>
        )}

        {modalFormulaireOuverte && (
          <div
            className="voliko-modal-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !enregistrement) {
                annulerFormulaire();
              }
            }}
          >
            <section
              className="voliko-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="parcelle-modal-title"
            >
              <div className="voliko-modal-header">
                <div className="modal-icon">⌖</div>
                <div>
                  <span>GESTION AGRICOLE</span>
                  <h3 id="parcelle-modal-title">
                    {parcelleEnEdition
                      ? "Modifier la parcelle"
                      : "Enregistrer la parcelle"}
                  </h3>
                </div>

                <button
                  type="button"
                  className="modal-close"
                  onClick={annulerFormulaire}
                  disabled={enregistrement}
                  aria-label="Fermer"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleEnregistrer}>
                <div className="voliko-modal-body">
                  <p className="modal-description">
                    {parcelleEnEdition
                      ? "Mettez à jour les informations de votre terrain."
                      : "Votre contour est dessiné. Donnez maintenant un nom à cette parcelle pour l'enregistrer."}
                  </p>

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
                    autoFocus
                    required
                  />

                  <p className="modal-hint">
                    Choisissez un nom facile à reconnaître, par exemple
                    « Champ de riz », « Parcelle Nord » ou « Terrain Est ».
                  </p>

                  {parcelleEnEdition && (
                    <div className="remplacement-geometrie">
                      <div>
                        <strong>Contour de la parcelle</strong>
                        <p>
                          {geometrieEnCours
                            ? "Un nouveau contour est prêt à être enregistré."
                            : "Le contour actuel sera conservé."}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={demarrerDessin}
                        disabled={enregistrement}
                      >
                        Remplacer le contour
                      </button>
                    </div>
                  )}

                  {erreurCreation && (
                    <p className="error-message" role="alert">
                      {erreurCreation}
                    </p>
                  )}
                </div>

                <div className="voliko-modal-actions">
                  <button
                    type="button"
                    className="btn-modal-secondary"
                    onClick={annulerFormulaire}
                    disabled={enregistrement}
                  >
                    Annuler
                  </button>

                  <button
                    type="submit"
                    className="btn-modal-primary"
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
            </section>
          </div>
        )}

        {parcelleASupprimer && (
          <div className="voliko-modal-overlay">
            <section
              className="voliko-modal voliko-delete-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-modal-title"
            >
              <div className="delete-modal-icon">!</div>

              <h3 id="delete-modal-title">
                Supprimer cette parcelle ?
              </h3>

              <p>
                Vous êtes sur le point de supprimer{" "}
                <strong>
                  {parcelleASupprimer.properties.nom_parcelle}
                </strong>
                .
              </p>

              <p className="delete-modal-note">
                Cette parcelle ne sera plus visible dans votre liste
                active. Son historique sera conservé.
              </p>

              {erreurSuppression && (
                <p className="error-message" role="alert">
                  {erreurSuppression}
                </p>
              )}

              <div className="voliko-modal-actions">
                <button
                  type="button"
                  className="btn-modal-secondary"
                  onClick={() => setParcelleASupprimer(null)}
                  disabled={suppression}
                >
                  Annuler
                </button>

                <button
                  type="button"
                  className="btn-modal-danger"
                  onClick={confirmerSuppression}
                  disabled={suppression}
                >
                  {suppression ? "Suppression..." : "Confirmer la suppression"}
                </button>
              </div>
            </section>
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}

export default ParcellesPage;