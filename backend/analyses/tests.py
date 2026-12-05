
from django.contrib.gis.geos import MultiPolygon, Polygon
from django.utils import timezone

from rest_framework.test import APITestCase

from utilisateurs.models import Utilisateur
from parcelles.models import Parcelle
from collaborations.models import (
    AutorisationAcces,
    PorteeAcces,
    StatutDemandeAcces,
    StatutAutorisation,
)

from .models import (
    ObservationNDVI,
    DonneeMeteo,
    AlerteAgricole,
    ConseilAgricole,
)


class AnalysesHistoriqueTests(APITestCase):

    def setUp(self):
        self.agriculteur = Utilisateur.objects.create_user(
            username="agriculteur_analyses",
            password="test123",
            role=Utilisateur.Role.AGRICULTEUR,
        )

        self.autre_agriculteur = Utilisateur.objects.create_user(
            username="autre_agriculteur",
            password="test123",
            role=Utilisateur.Role.AGRICULTEUR,
        )

        self.agronome = Utilisateur.objects.create_user(
            username="agronome_analyses",
            password="test123",
            role=Utilisateur.Role.AGRONOME,
        )

        self.parcelle = self.creer_parcelle(
            self.agriculteur,
            "Parcelle test analyses",
            0,
        )

        self.objets_supprimes = self.creer_analyses(self.parcelle)

        maintenant = timezone.now()

        # Suppression logique de la parcelle.
        Parcelle.objects.filter(pk=self.parcelle.pk).update(
            date_suppression=maintenant
        )

        self.parcelle.refresh_from_db()

        # Autorisation globale active.
        self.autorisation_toutes = AutorisationAcces.objects.create(
            agriculteur=self.agriculteur,
            agronome=self.agronome,
            portee=PorteeAcces.TOUTES,
            statut_demande=StatutDemandeAcces.ACCEPTEE,
            statut_autorisation=StatutAutorisation.ACTIVE,
        )

        self.endpoints = [
            ("/api/analyses/ndvi/", self.objets_supprimes[0]),
            ("/api/analyses/meteo/", self.objets_supprimes[1]),
            ("/api/analyses/alertes/", self.objets_supprimes[2]),
            ("/api/analyses/conseils/", self.objets_supprimes[3]),
        ]

    def creer_parcelle(self, proprietaire, nom, decalage):
        longitude = 47.5 + decalage * 0.01
        latitude = -18.9

        polygon = Polygon((
            (longitude, latitude),
            (longitude + 0.001, latitude),
            (longitude + 0.001, latitude - 0.001),
            (longitude, latitude - 0.001),
            (longitude, latitude),
        ))

        geometrie = MultiPolygon(polygon, srid=4326)

        return Parcelle.objects.create(
            nom_parcelle=nom,
            geometrie=geometrie,
            proprietaire=proprietaire,
        )

    def creer_analyses(self, parcelle):
        maintenant = timezone.now()

        ndvi = ObservationNDVI.objects.create(
            parcelle=parcelle,
            valeur_ndvi=0.7500,
            date_acquisition_image=maintenant,
            date_traitement=maintenant,
            couverture_nuageuse=10.00,
            source_image="Sentinel-2",
            qualite_donnees="Bonne qualité",
        )

        meteo = DonneeMeteo.objects.create(
            parcelle=parcelle,
            date_meteo=maintenant,
            temperature=25.50,
            precipitation=2.50,
            humidite=70.00,
            source_meteo="Open-Meteo",
            date_recuperation=maintenant,
        )

        alerte = AlerteAgricole.objects.create(
            parcelle=parcelle,
            type_alerte="VEGETATION",
            niveau_alerte="MOYEN",
            contenu_alerte="Anomalie détectée.",
            date_alerte=maintenant,
        )

        conseil = ConseilAgricole.objects.create(
            parcelle=parcelle,
            contenu_conseil="Surveiller l'évolution de la culture.",
            source_conseil="IA",
            date_generation=maintenant,
        )

        return [ndvi, meteo, alerte, conseil]

    def creer_endpoints(self, objets):
        urls = [
            "/api/analyses/ndvi/",
            "/api/analyses/meteo/",
            "/api/analyses/alertes/",
            "/api/analyses/conseils/",
        ]

        return list(zip(urls, objets))

    # ==================================================
    # 1. HISTORIQUE AGRICULTEUR
    # ==================================================

    def test_agriculteur_peut_consulter_tout_historique(self):
        self.client.force_authenticate(user=self.agriculteur)

        for url, objet in self.endpoints:
            response = self.client.get(url)

            self.assertEqual(response.status_code, 200)

            self.assertTrue(
                any(
                    item["id"] == objet.id
                    for item in response.data
                )
            )

    def test_agriculteur_peut_consulter_details_historiques(self):
        self.client.force_authenticate(user=self.agriculteur)

        for url, objet in self.endpoints:
            response = self.client.get(f"{url}{objet.id}/")

            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.data["id"], objet.id)

    # ==================================================
    # 2. ISOLATION ENTRE AGRICULTEURS
    # ==================================================

    def test_autre_agriculteur_ne_peut_pas_consulter_donnees(self):
        self.client.force_authenticate(user=self.autre_agriculteur)

        for url, objet in self.endpoints:
            response_liste = self.client.get(url)
            response_detail = self.client.get(f"{url}{objet.id}/")

            self.assertEqual(response_liste.status_code, 200)

            self.assertFalse(
                any(
                    item["id"] == objet.id
                    for item in response_liste.data
                )
            )

            self.assertEqual(response_detail.status_code, 404)

    # ==================================================
    # 3. HISTORIQUE SUPPRIME ET AGRONOME
    # ==================================================

    def test_agronome_ne_peut_pas_consulter_historique_supprime(self):
        self.client.force_authenticate(user=self.agronome)

        for url, objet in self.endpoints:
            response_liste = self.client.get(url)
            response_detail = self.client.get(f"{url}{objet.id}/")

            self.assertEqual(response_liste.status_code, 200)

            self.assertFalse(
                any(
                    item["id"] == objet.id
                    for item in response_liste.data
                )
            )

            self.assertEqual(response_detail.status_code, 404)

    # ==================================================
    # 4. API EN LECTURE SEULE
    # ==================================================

    def test_api_est_strictement_en_lecture_seule(self):
        self.client.force_authenticate(user=self.agriculteur)

        for url, objet in self.endpoints:
            detail_url = f"{url}{objet.id}/"

            response_post = self.client.post(
                url,
                {},
                format="json",
            )

            response_put = self.client.put(
                detail_url,
                {},
                format="json",
            )

            response_patch = self.client.patch(
                detail_url,
                {},
                format="json",
            )

            response_delete = self.client.delete(detail_url)

            self.assertEqual(response_post.status_code, 405)
            self.assertEqual(response_put.status_code, 405)
            self.assertEqual(response_patch.status_code, 405)
            self.assertEqual(response_delete.status_code, 405)

        self.assertTrue(
            ObservationNDVI.objects.filter(
                pk=self.objets_supprimes[0].pk
            ).exists()
        )

        self.assertTrue(
            DonneeMeteo.objects.filter(
                pk=self.objets_supprimes[1].pk
            ).exists()
        )

        self.assertTrue(
            AlerteAgricole.objects.filter(
                pk=self.objets_supprimes[2].pk
            ).exists()
        )

        self.assertTrue(
            ConseilAgricole.objects.filter(
                pk=self.objets_supprimes[3].pk
            ).exists()
        )

    # ==================================================
    # 5. AUTORISATION INDIVIDUELLE PARCELLE
    # ==================================================

    def test_agronome_accede_aux_analyses_de_parcelle_autorisee(self):

        # Désactiver l'autorisation globale créée dans setUp().
        self.autorisation_toutes.statut_autorisation = (
            StatutAutorisation.INACTIVE
        )
        self.autorisation_toutes.save(
            update_fields=["statut_autorisation"]
        )

        parcelle_autorisee = self.creer_parcelle(
            self.agriculteur,
            "Parcelle autorisee",
            1,
        )

        parcelle_non_autorisee = self.creer_parcelle(
            self.agriculteur,
            "Parcelle non autorisee",
            2,
        )

        analyses_autorisees = self.creer_analyses(parcelle_autorisee)
        analyses_non_autorisees = self.creer_analyses(
            parcelle_non_autorisee
        )

        AutorisationAcces.objects.create(
            agriculteur=self.agriculteur,
            agronome=self.agronome,
            portee=PorteeAcces.PARCELLE,
            parcelle=parcelle_autorisee,
            statut_demande=StatutDemandeAcces.ACCEPTEE,
            statut_autorisation=StatutAutorisation.ACTIVE,
        )

        self.client.force_authenticate(user=self.agronome)

        for url, objet_autorise, objet_refuse in zip(
            [
                "/api/analyses/ndvi/",
                "/api/analyses/meteo/",
                "/api/analyses/alertes/",
                "/api/analyses/conseils/",
            ],
            analyses_autorisees,
            analyses_non_autorisees,
        ):
            response_liste = self.client.get(url)

            self.assertEqual(response_liste.status_code, 200)

            ids = [item["id"] for item in response_liste.data]

            self.assertIn(objet_autorise.id, ids)
            self.assertNotIn(objet_refuse.id, ids)

            response_detail = self.client.get(
                f"{url}{objet_autorise.id}/"
            )

            self.assertEqual(response_detail.status_code, 200)

            response_detail_refuse = self.client.get(
                f"{url}{objet_refuse.id}/"
            )

            self.assertEqual(response_detail_refuse.status_code, 404)

    # ==================================================
    # 6. AUTORISATION GLOBALE TOUTES
    # ==================================================

    def test_agronome_accede_aux_parcelles_actives_de_agriculteur(self):
        parcelle_agriculteur = self.creer_parcelle(
            self.agriculteur,
            "Parcelle active agriculteur",
            3,
        )

        parcelle_autre_agriculteur = self.creer_parcelle(
            self.autre_agriculteur,
            "Parcelle autre agriculteur",
            4,
        )

        analyses_autorisees = self.creer_analyses(parcelle_agriculteur)
        analyses_refusees = self.creer_analyses(
            parcelle_autre_agriculteur
        )

        self.client.force_authenticate(user=self.agronome)

        for url, objet_autorise, objet_refuse in zip(
            [
                "/api/analyses/ndvi/",
                "/api/analyses/meteo/",
                "/api/analyses/alertes/",
                "/api/analyses/conseils/",
            ],
            analyses_autorisees,
            analyses_refusees,
        ):
            response_liste = self.client.get(url)

            self.assertEqual(response_liste.status_code, 200)

            ids = [item["id"] for item in response_liste.data]

            self.assertIn(objet_autorise.id, ids)
            self.assertNotIn(objet_refuse.id, ids)

            response_detail = self.client.get(
                f"{url}{objet_autorise.id}/"
            )

            self.assertEqual(response_detail.status_code, 200)

            response_detail_refuse = self.client.get(
                f"{url}{objet_refuse.id}/"
            )

            self.assertEqual(response_detail_refuse.status_code, 404)

    # ==================================================
    # 7. REVOCATION IMMEDIATE DE L'ACCES
    # ==================================================

    def test_agronome_perd_acces_apres_revocation(self):
        parcelle_active = self.creer_parcelle(
            self.agriculteur,
            "Parcelle avant revocation",
            5,
        )

        analyses = self.creer_analyses(parcelle_active)
        endpoints = self.creer_endpoints(analyses)

        self.client.force_authenticate(user=self.agronome)

        # Vérifier l'accès avant révocation.
        for url, objet in endpoints:
            response = self.client.get(url)

            self.assertEqual(response.status_code, 200)

            self.assertTrue(
                any(
                    item["id"] == objet.id
                    for item in response.data
                )
            )

        # Révocation par l'agriculteur.
        self.client.force_authenticate(user=self.agriculteur)

        self.autorisation_toutes.statut_autorisation = (
            StatutAutorisation.REVOQUEE
        )
        self.autorisation_toutes.date_revocation = timezone.now()

        self.autorisation_toutes.save(
            update_fields=[
                "statut_autorisation",
                "date_revocation",
            ]
        )

        # Vérifier la perte immédiate d'accès.
        self.client.force_authenticate(user=self.agronome)

        for url, objet in endpoints:
            response_liste = self.client.get(url)

            self.assertEqual(response_liste.status_code, 200)

            self.assertFalse(
                any(
                    item["id"] == objet.id
                    for item in response_liste.data
                )
            )

            response_detail = self.client.get(
                f"{url}{objet.id}/"
            )

            self.assertEqual(response_detail.status_code, 404)
