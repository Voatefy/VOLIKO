
import { useEffect, useMemo } from "react";
import L from "leaflet";

import {
  MapContainer,
  TileLayer,
  GeoJSON,
  useMap,
  LayersControl,
  LayerGroup,
  Circle,
  CircleMarker,
  Marker,
  Tooltip,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import "@geoman-io/leaflet-geoman-free";

const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;

function MapNavigation({ location, parcelles }) {
  const map = useMap();

  useEffect(() => {
    if (location) {
      const [longitude, latitude] = location;

      map.flyTo([latitude, longitude], 16, {
        duration: 1.5,
      });
      return;
    }

    if (parcelles?.features?.length > 0) {
      const bounds = L.geoJSON(parcelles).getBounds();

      if (bounds.isValid()) {
        map.flyToBounds(bounds, {
          padding: [50, 50],
          duration: 1.5,
          maxZoom: 15,
        });
        return;
      }
    }

    map.flyTo([-18.8792, 47.5079], 6, {
      duration: 1.5,
    });
  }, [map, location, parcelles]);

  return null;
}

function ParcelleSelectionNavigation({
  parcelles,
  selectedParcelleId,
}) {
  const map = useMap();

  useEffect(() => {
    if (!selectedParcelleId) return;

    const feature = parcelles.features.find(
      (item) => String(item.id) === String(selectedParcelleId)
    );

    if (!feature) return;

    const bounds = L.geoJSON(feature).getBounds();

    if (bounds.isValid()) {
      map.flyToBounds(bounds, {
        padding: [90, 90],
        duration: 1.2,
        maxZoom: 18,
      });
    }
  }, [map, parcelles, selectedParcelleId]);

  return null;
}

function MapDrawControl({ onGeometryCreated, onMapReady }) {
  const map = useMap();

  useEffect(() => {
    onMapReady?.(map);

    const handleCreate = (event) => {
      if (event.shape !== "Polygon") return;

      map.pm.disableDraw();

      const geometry = event.layer.toGeoJSON().geometry;

      const multiPolygon =
        geometry.type === "Polygon"
          ? {
              type: "MultiPolygon",
              coordinates: [geometry.coordinates],
            }
          : geometry;

      onGeometryCreated?.(multiPolygon, event.layer);
    };

    map.on("pm:create", handleCreate);

    return () => {
      map.off("pm:create", handleCreate);
      map.pm?.disableDraw();
    };
  }, [map, onGeometryCreated, onMapReady]);

  return null;
}

function RechercheMarker({ location }) {
  if (!location) return null;

  const [longitude, latitude] = location;
  const position = [latitude, longitude];

  return (
    <>
      <Circle
        center={position}
        radius={400}
        pathOptions={{
          color: "#f47721",
          fillColor: "#f47721",
          fillOpacity: 0.12,
          weight: 2,
        }}
      />

      <CircleMarker
        center={position}
        radius={9}
        pathOptions={{
          color: "#ffffff",
          weight: 3,
          fillColor: "#f47721",
          fillOpacity: 1,
        }}
      />
    </>
  );
}

function ParcelleMapLabel({ feature }) {
  const position = useMemo(() => {
    if (!feature) return null;

    const bounds = L.geoJSON(feature).getBounds();

    return bounds.isValid() ? bounds.getCenter() : null;
  }, [feature]);

  if (!feature || !position) return null;

  const nom = feature.properties.nom_parcelle || "Parcelle";
  const superficie = Number(feature.properties.superficie || 0);

  const superficieFormatee = superficie.toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  });

  const superficieHa = (superficie / 10000).toLocaleString("fr-FR", {
    maximumFractionDigits: 4,
  });

  const labelIcon = L.divIcon({
    className: "parcelle-label-anchor",
    html: '<span></span>',
    iconSize: [1, 1],
    iconAnchor: [0, 0],
  });

  return (
    <Marker
      position={position}
      icon={labelIcon}
      interactive={false}
      keyboard={false}
    >
      <Tooltip
        permanent
        direction="top"
        offset={[0, -12]}
        opacity={1}
        className="parcelle-map-label"
      >
        <div className="parcelle-label-content">
          <span className="parcelle-label-caption">
            PARCELLE SÉLECTIONNÉE
          </span>

          <strong>{nom}</strong>

          <span className="parcelle-label-area">
            {superficieFormatee} m² · {superficieHa} ha
          </span>
        </div>
      </Tooltip>
    </Marker>
  );
}

function getParcelleStyle(feature, selectedParcelleId) {
  const isSelected =
    String(feature.id) === String(selectedParcelleId);

  return {
    color: isSelected ? "#168044" : "#456b4b",
    weight: isSelected ? 4 : 2,
    opacity: 1,
    fillColor: isSelected ? "#39a765" : "#8aaa8e",
    fillOpacity: isSelected ? 0.28 : 0.12,
  };
}

function ParcelleMap({
  parcelles,
  onGeometryCreated,
  onMapReady,
  locationRecherche,
  selectedParcelleId,
  selectedParcelle,
}) {
  const geojson = useMemo(
    () =>
      parcelles || {
        type: "FeatureCollection",
        features: [],
      },
    [parcelles]
  );

  return (
    <div className="parcelle-map">
      <MapContainer
        center={[-18.8792, 47.5079]}
        zoom={6}
        scrollWheelZoom
        style={{ height: "500px", width: "100%" }}
      >
        <MapNavigation
          location={locationRecherche}
          parcelles={geojson}
        />

        <ParcelleSelectionNavigation
          parcelles={geojson}
          selectedParcelleId={selectedParcelleId}
        />

        <RechercheMarker location={locationRecherche} />

        <LayersControl position="topleft">
          <LayersControl.BaseLayer name="Esri Satellite + rues">
            <LayerGroup>
              <TileLayer
                attribution="Tiles © Esri, Maxar, Earthstar Geographics"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />

              <TileLayer
                attribution="© Esri, HERE, Garmin, © OpenStreetMap contributors"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />

              <TileLayer
                attribution="© Esri, HERE, Garmin"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />
            </LayerGroup>
          </LayersControl.BaseLayer>

          <LayersControl.BaseLayer
            checked={Boolean(mapboxToken)}
            name="Mapbox Satellite + rues"
          >
            <TileLayer
              attribution='© <a href="https://www.mapbox.com/about/maps/">Mapbox</a>'
              url={`https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/tiles/256/{z}/{x}/{y}?access_token=${mapboxToken}`}
              maxZoom={20}
            />
          </LayersControl.BaseLayer>

          <LayersControl.BaseLayer
            checked={!mapboxToken}
            name="Carte classique"
          >
            <TileLayer
              attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </LayersControl.BaseLayer>
        </LayersControl>

        <GeoJSON
          key={JSON.stringify(geojson)}
          data={geojson}
          style={(feature) =>
            getParcelleStyle(feature, selectedParcelleId)
          }
        />

        <ParcelleMapLabel feature={selectedParcelle} />

        <MapDrawControl
          onGeometryCreated={onGeometryCreated}
          onMapReady={onMapReady}
        />
      </MapContainer>
    </div>
  );
}

export default ParcelleMap;
