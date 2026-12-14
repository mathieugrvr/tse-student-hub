# Politique de sécurité

Campus est un projet étudiant indépendant en développement. Ne considère pas encore l'application comme un coffre-fort pour des données sensibles.

## Signaler une vulnérabilité
N'exploitez pas une faille sur les données d'autres personnes et ne publiez pas de secrets ou de données personnelles dans une issue publique. Pour le moment, utilisez les coordonnées privées du mainteneur indiquées sur son profil GitHub pour transmettre un signalement responsable.

## Bonnes pratiques du projet
- Aucune clé Supabase `service_role` ou clé secrète ne doit être publiée dans le frontend.
- La clé publique Supabase ne peut être utilisée côté navigateur qu'avec des politiques RLS correctement activées et testées.
- Les données personnelles des étudiants ne doivent pas être utilisées dans des jeux de démonstration publics.
- Les sauvegardes exportées peuvent contenir des informations personnelles : conservez-les dans un endroit privé.
- Le service worker ne met en cache que les ressources publiques de l'application, pas les réponses d'API ni les données utilisateur.

## État
L'authentification et la synchronisation cloud ne sont pas encore activées dans la version publiée. La politique sera complétée avant leur mise en production.
