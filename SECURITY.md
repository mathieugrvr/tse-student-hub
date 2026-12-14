# Politique de sécurité

Campus est un projet étudiant indépendant en développement. L'authentification et la synchronisation Supabase sont expérimentales : elles ne constituent pas encore un service audité pour des données sensibles.

## Signaler une vulnérabilité
N'exploitez pas une faille sur les données d'autres personnes et ne publiez pas de secrets ou de données personnelles dans une issue publique. Utilisez les coordonnées privées du mainteneur indiquées sur son profil GitHub pour transmettre un signalement responsable.

## Bonnes pratiques
- Aucune clé Supabase `service_role` ou clé secrète ne doit être publiée dans le frontend.
- La clé `sb_publishable_` est conçue pour être utilisée côté navigateur ; elle n'est pas un secret. La sécurité dépend des privilèges SQL et des politiques RLS.
- Toutes les tables exposées (`profiles`, `courses`, `tasks`, `schedule_sessions`, `grades`) ont RLS activé et des politiques qui limitent les lignes à `auth.uid()`.
- La fonction de synchronisation `campus_sync_snapshot` s'exécute avec les droits de l'appelant, exige un utilisateur authentifié et remplace les données dans une transaction atomique.
- La fonction de trigger `handle_new_user` n'est pas exposée comme RPC aux rôles publics.
- Les données personnelles des étudiants ne doivent pas être utilisées dans des jeux de démonstration publics.
- Les sauvegardes exportées peuvent contenir des informations personnelles : conserve-les dans un endroit privé.
- Le service worker ne met en cache que les ressources publiques de l'application, jamais les réponses d'API ni les données utilisateur.

## État des vérifications
Les permissions Data API, les index de clés étrangères et les fonctions SQL ont été vérifiés dans le projet Supabase. L'isolation RLS et le parcours complet d'inscription/synchronisation doivent encore être testés avec plusieurs comptes réels dans un navigateur avant toute ouverture publique. Évite d'y saisir des informations sensibles tant que ces tests ne sont pas terminés.
