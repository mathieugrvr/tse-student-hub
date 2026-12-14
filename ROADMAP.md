# Feuille de route Campus

Cette feuille de route décrit les prochaines étapes. Une fonctionnalité n'est considérée comme terminée qu'après implémentation et vérification.

## Version actuelle — prototype avec synchronisation cloud expérimentale
- [x] Tableau de bord étudiant
- [x] Gestion des tâches
- [x] Emploi du temps hebdomadaire
- [x] Gestion des matières
- [x] Calcul de moyenne pondérée
- [x] Export / import JSON
- [x] Interface responsive
- [x] Préparation du schéma PostgreSQL avec politiques RLS
- [x] Première couche PWA et cache du shell public
- [x] Jeu de démonstration fictif clairement identifié
- [x] Validation des sauvegardes importées

## Prochaines étapes
- [x] Intégrer le client Supabase et la configuration du projet
- [x] Ajouter inscription, connexion et déconnexion par e-mail
- [x] Brancher la synchronisation cloud des cours, tâches, séances et notes
- [ ] Configurer les URL de redirection et tester confirmation e-mail, isolation RLS et synchronisation multi-appareils
- [ ] Ajouter une page de confidentialité et une procédure de suppression de compte
- [ ] Mettre en place des tests automatisés et une intégration continue
- [ ] Recueillir des retours de vrais étudiants volontaires
- [ ] Publier des versions et documenter les changements

## Principes
- Pas de faux comptes, de faux avis, de faux chiffres d'usage ou de contributions simulées.
- Les données de démonstration doivent être clairement signalées comme telles.
- La confidentialité et la fiabilité priment sur l'ajout rapide de fonctionnalités.
