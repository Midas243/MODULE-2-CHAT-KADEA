# Kadea Chat — Documentation du projet

Application web de messagerie (front-end statique HTML/JS + Tailwind) branchée sur l'API
`https://kadea-chat-api.onrender.com`. Ce document explique l'architecture, le rôle de
chaque fichier, les flux d'authentification et de chat, ainsi que quelques points
d'attention repérés dans le code actuel.

## 1. Arborescence des fichiers

| Fichier | Rôle |
|---|---|
| `inscription.html` + `registre.js` | Création de compte |
| `connexion.html` | Connexion (script inline) |
| `recuperation.html` + `app1.js` | Mot de passe oublié (email + code PIN) |
| `success.html` | Écran de confirmation après demande de réinitialisation |
| `index.html` + `app2.js` | Page principale du chat (contacts, conversations, messages) |

Tous les écrans partagent la même API et la même logique de stockage du token dans
`localStorage` sous la clé `chat_token`.

## 2. Configuration

Chaque script redéfinit localement l'URL de l'API et la clé du workspace :

```js
const API_URL = "https://kadea-chat-api.onrender.com";
const WORKSPACE_ID = "wksp_9cab4ac763eaaac8a7adfab926f41f35"; // app1.js, app2.js, registre.js, connexion.html
```

⚠️ **Incohérence à corriger** : le fichier `app.js` du système de chat étendu (profils /
conversations / réponses) utilisait une autre clé (`wksp_bb5ea72bf344dc70f7a78568029ba8d2`).
Toutes les pages doivent utiliser **la même** `WORKSPACE_ID`, sinon les appels API
échoueront selon la page. Idéalement, centraliser cette constante dans un seul fichier
(`config.js`) chargé par toutes les pages.

## 3. Flux d'authentification

### Inscription — `inscription.html` / `registre.js`
- Formulaire : nom complet, email, mot de passe.
- `POST /auth/register` avec `x-api-key`.
- Si `response.ok && data.success === true` → redirection vers `connexion.html`.

### Connexion — `connexion.html`
- Formulaire : email, mot de passe.
- `POST /auth/login` avec `x-api-key`.
- Si succès : le `token` renvoyé par l'API est stocké dans
  `localStorage.setItem('chat_token', data.token)`, puis redirection vers `index.html`.
- `index.html` vérifie ce token dès le chargement (`<script>` en tête de page) et renvoie
  vers `connexion.html` s'il est absent.

### Mot de passe oublié — `recuperation.html` / `app1.js`
Processus en deux étapes :
1. **Étape email** : `POST /auth/forgot-password` avec l'email → l'API envoie un code PIN.
2. **Étape PIN** : `POST /auth/reset-password` avec `{ code, newPassword }` → si succès,
   redirection vers `success.html`.

Un bouton « Retour » permet de revenir à l'étape 1 sans recharger la page.

### `success.html`
Écran de confirmation affiché après la demande de réinitialisation. Il contient aussi un
appel de démonstration à `GET /auth/me` (avec une URL d'exemple `https://votre-api.com/...`
à corriger si cette fonctionnalité doit réellement être utilisée) pour afficher le nom et
l'email de l'utilisateur si un token `authToken` existe.

## 4. Page principale — `index.html` + `app2.js`

### Structure de la page
- **Nav latérale** : logo, liens (discussions / appels / contacts / archives), bouton thème
  clair/sombre, bouton déconnexion (`logout()`).
- **Sidebar (`#sidebar`)** : profil de l'utilisateur connecté, barre de recherche, puis
  `#contacts-container` (liste injectée dynamiquement en JS).
- **Fenêtre de chat (`#chat-window`)** : en-tête avec avatar/nom du contact actif
  (`#active-chat-name`, `#active-chat-avatar`), zone des messages
  (`#messages-container`), formulaire d'envoi (`#chat-form`, `#message-input`).

### `app2.js` — état actuel
Ce fichier définit uniquement une **classe utilitaire** `KadeaChatAPI` qui encapsule les
appels réseau (`getConversations`, `createConversation`, `getMessages`, `sendMessage`,
`editMessage`, `deleteMessage`, etc.) via `Authorization` + `x-api-key`.

⚠️ **Point important** : `app2.js`, tel quel, **ne fait rien au chargement de la page** — il
n'y a ni instanciation de la classe, ni lecture du token, ni remplissage de
`#contacts-container`, ni écouteur sur `#chat-form`. C'est pourquoi `index.html` reste
bloqué sur *« Chargement de vos discussions... »* dans son état actuel.

C'est le fichier `app.js` (généré précédemment dans cette conversation) qui contient toute
la logique d'exécution réelle et doit remplacer, ou s'appuyer sur, `app2.js` dans
`index.html` :

```html
<script src="app.js"></script>
```

### Ce que fait `app.js`

**a) Authentification**
- Lit le token depuis `localStorage`, en décode le payload JWT pour récupérer `userId` /
  `email` sans appel réseau supplémentaire.

**b) Système de profils utilisateurs**
- `GET /users` pour lister tous les utilisateurs du workspace.
- Clic sur un avatar (contact, conversation ou en-tête de chat) → ouverture d'une fiche
  profil (`#profile-modal`) avec avatar, nom, email, statut/bio, et un bouton pour démarrer
  une conversation directement depuis le profil.

**c) Système de conversations**
- `GET /conversations` pour lister les conversations existantes de l'utilisateur.
- `POST /conversations` pour en créer une nouvelle (`type: "private"`, `participantIds`).
- Bascule optionnelle entre vue « Contacts » et vue « Conversations »
  (`#view-contacts-btn` / `#view-conversations-btn` + `#conversations-container`).
- Ouverture d'une conversation → affichage du chat et chargement des messages.

**d) Système de messages**
- `GET /conversations/:id/messages` toutes les 4 secondes (polling) pour simuler du temps
  réel, avec comparaison JSON pour éviter les re-rendus inutiles.
- **Écrire** : `POST /conversations/:id/messages` avec `{ content }`.
- **Répondre** : comme l'API ne propose pas de champ `replyTo` dédié, la réponse est
  encodée directement dans `content` sous forme de JSON :
  ```json
  { "__reply": true, "replyToId": "...", "replyAuthor": "...", "replyText": "...", "text": "..." }
  ```
  Ce `content` reste une chaîne de caractères du point de vue de l'API : il est donc stocké
  et renvoyé normalement, ce qui permet à **l'interlocuteur de voir la citation** au même
  titre que le texte du message. Le rendu (`decodeMessageContent`) détecte ce format et
  affiche un bloc de citation au-dessus du message ; les anciens messages en texte brut
  restent compatibles.
- **Supprimer** : `DELETE /messages/:id`, uniquement proposé sur ses propres messages.
- Échappement HTML (`escapeHtml`) appliqué à tout contenu affiché pour éviter l'injection
  de balises via les messages ou noms d'utilisateurs.

### Éléments HTML à ajouter pour activer `app.js`
`index.html` ne contient pas encore les blocs suivants, nécessaires au bon fonctionnement
de `app.js` :

| Bloc | Rôle |
|---|---|
| `#profile-modal`, `#profile-modal-content`, `#profile-modal-close` | Fenêtre modale de profil |
| `#conversations-container`, `#view-contacts-btn`, `#view-conversations-btn` | Vue « conversations » et bascule contacts/conversations |
| `#reply-preview`, `#reply-preview-text`, `#reply-preview-cancel` | Bandeau d'aperçu au-dessus du champ de saisie quand on répond à un message |

## 5. Récapitulatif des endpoints API utilisés

| Méthode | Endpoint | Utilisé dans | Description |
|---|---|---|---|
| POST | `/auth/register` | `registre.js` | Création de compte |
| POST | `/auth/login` | `connexion.html` | Connexion, renvoie un token |
| POST | `/auth/forgot-password` | `app1.js` | Envoi du code PIN par email |
| POST | `/auth/reset-password` | `app1.js` | Vérifie le PIN et change le mot de passe |
| GET | `/auth/me` | `success.html` (exemple) | Récupère le profil de l'utilisateur connecté |
| GET | `/users` | `app.js` | Liste des utilisateurs (profils, contacts) |
| GET | `/conversations` | `app.js`, `app2.js` | Liste des conversations |
| POST | `/conversations` | `app.js`, `app2.js` | Créer une conversation |
| GET | `/conversations/:id` | `app2.js` | Détail d'une conversation |
| DELETE | `/conversations/:id` | `app2.js` | Supprimer une conversation |
| GET | `/conversations/:id/messages` | `app.js`, `app2.js` | Liste des messages |
| POST | `/conversations/:id/messages` | `app.js`, `app2.js` | Envoyer un message |
| PATCH | `/messages/:id` | `app2.js` | Modifier un message |
| DELETE | `/messages/:id` | `app.js`, `app2.js` | Supprimer un message |

Toutes les requêtes nécessitent les en-têtes `x-api-key` (clé du workspace) et
`Authorization: Bearer <token>` (sauf inscription/connexion/mot de passe oublié, qui n'ont
besoin que de `x-api-key`).

## 6. Points d'attention / prochaines étapes

1. **Unifier `WORKSPACE_ID`** sur toutes les pages (une seule valeur, idéalement dans un
   fichier de config partagé).
2. **Brancher `app2.js` ou basculer sur `app.js`** dans `index.html` : dans l'état actuel,
   la classe `KadeaChatAPI` n'est jamais instanciée et aucune donnée ne s'affiche.
3. **Ajouter les blocs HTML manquants** listés en section 4 (modale de profil, bandeau de
   réponse, vue conversations) pour que les fonctionnalités de `app.js` soient visibles.
4. **Corriger l'URL de démonstration** dans `success.html` (`https://votre-api.com/...` →
   `API_BASE_URL`) si l'appel à `/auth/me` doit être utilisé en production.
5. **Fonction « modifier un message »** (`PATCH /messages/:id`, déjà présente dans
   `KadeaChatAPI.editMessage`) n'est pas encore branchée à l'interface de `app.js` — à
   ajouter si l'édition de message est souhaitée en plus de la suppression.
