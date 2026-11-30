
from django.db import transaction
from django.db.models import Q

from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied, ValidationError

from collaborations.models import (
    AutorisationAcces,
    PorteeAcces,
    StatutAutorisation,
)
from utilisateurs.models import Utilisateur

from .models import (
    ActivitePlanifiee,
    ActiviteAgricole,
    StatutActivitePlanifiee,
)
from .serializers import (
    ActivitePlanifieeSerializer,
    ActiviteAgricoleSerializer,
)


def parcelles_accessibles(utilisateur):
    """
    Retourne les parcelles accessibles :
    - Agriculteur : ses parcelles, y compris supprimées (historique).
    - Agronome : uniquement les parcelles actives autorisées.
    """

    if utilisateur.role == Utilisateur.Role.AGRICULTEUR:
        return Q(parcelle__proprietaire=utilisateur)

    if utilisateur.role == Utilisateur.Role.AGRONOME:

        autorisations = AutorisationAcces.objects.filter(
            agronome=utilisateur,
            statut_demande="ACCEPTEE",
            statut_autorisation=StatutAutorisation.ACTIVE,
        )

        parcelles_individuelles = autorisations.filter(
            portee=PorteeAcces.PARCELLE,
            parcelle__date_suppression__isnull=True
        ).values_list("parcelle_id", flat=True)

        agriculteurs_toutes = autorisations.filter(
            portee=PorteeAcces.TOUTES,
            parcelle__isnull=True
        ).values_list("agriculteur_id", flat=True)

        return (
            Q(parcelle_id__in=parcelles_individuelles)
            | Q(
                parcelle__proprietaire_id__in=agriculteurs_toutes,
                parcelle__date_suppression__isnull=True
            )
        )

    return Q(pk__in=[])


def verifier_parcelle_modifiable(instance):
    if instance.parcelle.date_suppression is not None:
        raise PermissionDenied(
            "Impossible de modifier ou supprimer "
            "une activité liée à une parcelle supprimée."
        )


class ActivitePlanifieeListCreateAPIView(generics.ListCreateAPIView):

    serializer_class = ActivitePlanifieeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ActivitePlanifiee.objects.filter(
            parcelles_accessibles(self.request.user)
        ).select_related("parcelle")

    def perform_create(self, serializer):

        if self.request.user.role != Utilisateur.Role.AGRICULTEUR:
            raise PermissionDenied(
                "Seul un agriculteur peut planifier une activité."
            )

        serializer.save()


class ActivitePlanifieeDetailAPIView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = ActivitePlanifieeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ActivitePlanifiee.objects.filter(
            parcelles_accessibles(self.request.user)
        ).select_related("parcelle")

    def perform_update(self, serializer):

        if self.request.user.role != Utilisateur.Role.AGRICULTEUR:
            raise PermissionDenied(
                "Seul l'agriculteur propriétaire peut modifier cette activité."
            )

        verifier_parcelle_modifiable(self.get_object())
        serializer.save()

    def perform_destroy(self, instance):

        if self.request.user.role != Utilisateur.Role.AGRICULTEUR:
            raise PermissionDenied(
                "Seul l'agriculteur propriétaire peut supprimer cette activité."
            )

        verifier_parcelle_modifiable(instance)
        instance.delete()


class ActiviteAgricoleListCreateAPIView(generics.ListCreateAPIView):

    serializer_class = ActiviteAgricoleSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ActiviteAgricole.objects.filter(
            parcelles_accessibles(self.request.user)
        ).select_related("parcelle", "activite_planifiee")

    def perform_create(self, serializer):

        if self.request.user.role != Utilisateur.Role.AGRICULTEUR:
            raise PermissionDenied(
                "Seul un agriculteur peut enregistrer une activité réalisée."
            )

        activite_planifiee = serializer.validated_data.get(
            "activite_planifiee"
        )

        # Activité improvisée : aucun changement de planification.
        if activite_planifiee is None:
            serializer.save()
            return

        # Confirmation d'une activité planifiée :
        # création de la réalisation et passage à TERMINEE atomiques.
        with transaction.atomic():

            planifiee = ActivitePlanifiee.objects.select_for_update().get(
                pk=activite_planifiee.pk
            )

            if planifiee.parcelle.date_suppression is not None:
                raise ValidationError({
                    "activite_planifiee": "Cette parcelle est supprimée."
                })

            if planifiee.statut in [
                StatutActivitePlanifiee.ANNULEE,
                StatutActivitePlanifiee.TERMINEE,
            ]:
                raise ValidationError({
                    "activite_planifiee": (
                        "Cette activité planifiée ne peut plus être réalisée."
                    )
                })

            if ActiviteAgricole.objects.filter(
                activite_planifiee=planifiee
            ).exists():
                raise ValidationError({
                    "activite_planifiee": (
                        "Cette activité planifiée possède déjà "
                        "une réalisation."
                    )
                })

            serializer.save(activite_planifiee=planifiee)

            planifiee.statut = StatutActivitePlanifiee.TERMINEE
            planifiee.date_report = None
            planifiee.save(update_fields=["statut", "date_report"])


class ActiviteAgricoleDetailAPIView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = ActiviteAgricoleSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ActiviteAgricole.objects.filter(
            parcelles_accessibles(self.request.user)
        ).select_related("parcelle", "activite_planifiee")

    def perform_update(self, serializer):

        if self.request.user.role != Utilisateur.Role.AGRICULTEUR:
            raise PermissionDenied(
                "Seul l'agriculteur propriétaire peut modifier cette activité."
            )

        verifier_parcelle_modifiable(self.get_object())
        serializer.save()

    def perform_destroy(self, instance):

        if self.request.user.role != Utilisateur.Role.AGRICULTEUR:
            raise PermissionDenied(
                "Seul l'agriculteur propriétaire peut supprimer cette activité."
            )

        verifier_parcelle_modifiable(instance)
        instance.delete()
