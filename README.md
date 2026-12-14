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
- Export et import des données locales avec validation du fichier
- Espace de démonstration avec données fictives explicitement signalées
- Application installable (PWA) et premier mode hors ligne pour l'interface

## Architecture en cours
- Frontend : HTML, CSS et JavaScript
- Hébergement du site : GitHub Pages
- Authentification par e-mail et synchronisation cloud : Supabase (expérimentales)
- Base de données : PostgreSQL avec Row Level Security (RLS)

Le schéma de base de données et les instructions de configuration sont disponibles dans [supabase/schema.sql](supabase/schema.sql) et [SUPABASE_SETUP.md](SUPABASE_SETUP.md). La feuille de route est dans [ROADMAP.md](ROADMAP.md) ; les règles de contribution sont dans [CONTRIBUTING.md](CONTRIBUTING.md). Consulte aussi [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md) et [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Essayer la démonstration
Sur le tableau de bord, clique sur **Voir une démo** pour charger un jeu de données entièrement fictif. La bannière « Mode démonstration » reste visible tant que ces données sont actives. Quitte la démo pour effacer ce jeu de données. N'utilise pas ces exemples comme des témoignages ou des statistiques d'utilisation réelles.

## Lancer en local
Ouvre `index.html` dans un navigateur moderne, ou utilise GitHub Pages pour la version publiée.

## Sécurité et confidentialité
Le client Supabase, l’inscription/connexion par e-mail et la synchronisation atomique des cours, tâches, séances et notes sont intégrés au code. Les données sont protégées par RLS et la fonction de synchronisation exige un compte authentifié. Cette intégration reste expérimentale : l'isolation entre plusieurs comptes et le parcours complet de confirmation e-mail doivent encore être testés dans un navigateur. Le schéma active RLS pour isoler les lignes de chaque compte. Le mode hors ligne ne met en cache que l’interface publique. Évite d’y saisir des informations sensibles tant que les tests de sécurité et de restauration ne sont pas terminés.

## Contribuer
Les retours, idées et signalements de bugs sont les bienvenus via les GitHub Issues. Merci de ne pas publier d'informations personnelles ou de données d'étudiants dans les issues.

## Licence
MIT — voir [LICENSE](LICENSE).
