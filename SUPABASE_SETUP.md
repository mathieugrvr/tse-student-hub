# Connecter Campus à sa base de données

Campus utilise Supabase pour ajouter progressivement de vrais comptes et une base de données privée par étudiant.

## 1. Créer le projet Supabase
1. Crée un projet sur https://supabase.com/.
2. Choisis une région européenne (par exemple Paris, si proposée).
3. Garde le mot de passe de base de données dans un gestionnaire de mots de passe. Ne le mets jamais dans GitHub.

## 2. Créer les tables
1. Dans le tableau de bord Supabase, ouvre **SQL Editor**.
2. Choisis **New query**.
3. Copie-colle tout le contenu de `supabase/schema.sql`.
4. Clique sur **Run**. Les tables et les règles de sécurité seront créées.

## 3. Récupérer les paramètres publics
Dans **Project Settings → API** (ou **Connect** selon l'interface), récupère :
- l'URL du projet ;
- la clé **publishable** (ou l'ancienne clé `anon`).

Ces deux valeurs sont destinées au navigateur. N'utilise jamais la clé `service_role` / secret dans le site, le dépôt ou un message.

## 4. Configurer les redirections Auth
1. Dans Supabase, ouvre **Authentication → URL Configuration**.
2. Renseigne comme **Site URL** : `https://mathieugrvr.github.io/tse-student-hub/`.
3. Ajoute cette même adresse dans les **Redirect URLs** autorisées.
4. Dans **Authentication → Providers → Email**, vérifie que l'inscription par e-mail est activée. Garde la confirmation d'adresse e-mail activée pour les vrais utilisateurs.

La configuration d'URL est importante pour les liens de confirmation : consulte la [documentation officielle des redirections Supabase](https://supabase.com/docs/guides/auth/redirect-urls).

## 5. Intégration dans Campus
Le fichier `supabase-config.js` contient l'URL et la clé publishable du projet. La clé publishable est destinée au navigateur ; ne la confonds jamais avec une clé `service_role` ou une clé secrète. Les règles RLS doivent rester activées.

## 6. Fonctionnalités branchées
Le code de l'application utilise désormais :
- l'inscription et la connexion par e-mail ;
- les cours, tâches, séances et notes sauvegardés dans le cloud ;
- des règles Row Level Security (RLS) pour que chaque compte ne puisse lire et modifier que ses propres données.

## État actuel
Le site publié est encore un prototype côté navigateur. Le schéma SQL prépare le backend, mais il n'y a pas encore de comptes ni de synchronisation cloud. Ne saisis pas de vraies données personnelles avant que l'authentification et les tests de sécurité soient terminés.

## Déploiement
Le site statique peut rester hébergé sur GitHub Pages. La base et l'authentification sont fournies par Supabase. Il faudra ensuite configurer l'URL de redirection e-mail dans Supabase avec l'adresse publique du site.
