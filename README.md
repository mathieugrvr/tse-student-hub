# Campus

**L'espace de travail étudiant pour organiser son semestre au même endroit.**

Campus est un projet indépendant et open source qui réunit progressivement l'organisation des cours, le planning hebdomadaire, les tâches et le suivi des résultats dans une interface accessible sur ordinateur comme sur mobile.

> **Statut :** prototype en développement. Campus n'est ni un service officiel de TSE ni un service de l'Université Toulouse Capitole.

## Fonctionnalités du prototype
- Tableau de bord personnel
- Gestion des tâches et priorités
- Organisation des cours
- Emploi du temps hebdomadaire
- Calcul et suivi des notes
- Export et import des données locales

## Architecture en cours
- Frontend : HTML, CSS et JavaScript
- Hébergement du site : GitHub Pages
- Authentification et base de données prévues : Supabase
- Base de données : PostgreSQL avec Row Level Security (RLS)

Le schéma de base de données et les instructions de configuration sont disponibles dans [supabase/schema.sql](supabase/schema.sql) et [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

## Lancer en local
Ouvre `index.html` dans un navigateur moderne.

## Sécurité et confidentialité
La version actuelle stocke les données dans le navigateur utilisé. Elle ne propose pas encore de comptes ni de synchronisation cloud. N'y saisis pas de données sensibles. La future version connectée appliquera des politiques RLS afin d'isoler les données de chaque compte.

## Contribuer
Les retours, idées et signalements de bugs sont les bienvenus via les GitHub Issues. Merci de ne pas publier d'informations personnelles ou de données d'étudiants dans les issues.

## Licence
MIT — voir [LICENSE](LICENSE).
