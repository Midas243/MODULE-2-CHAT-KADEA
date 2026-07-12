# Kadea Chat

Kadea Chat est une application de messagerie en temps réel moderne et responsive, conçue pour faciliter la communication au sein d'environnements professionnels.

## 🚀 Fonctionnalités
- **Authentification sécurisée** : Inscription, connexion, et récupération de mot de passe par code PIN.
- **Gestion des contacts** : Recherche et visualisation des profils utilisateurs.
- **Messagerie en temps réel** : Interface fluide pour envoyer, recevoir et supprimer des messages.
- **Système de réponses** : Fonctionnalité de citation pour répondre spécifiquement à un message.
- **Profil Utilisateur** : Gestion des informations personnelles (avatar, nom, prénom) et sécurité du compte.
- **Design Adaptatif** : Interface optimisée pour mobile et desktop avec support du mode sombre (Dark Mode).

## 🛠 Architecture Technique
L'application est construite en pur JavaScript (Vanilla JS) avec une interface stylisée via **Tailwind CSS**.

### Composants principaux :
*   **`config.js`** : Fichier central contenant la configuration API (`API_BASE_URL`), la gestion des tokens JWT et les fonctions utilitaires globales (parsing, UI, thèmes).
*   **`app2.js`** : Logique principale de messagerie (gestion des conversations, affichage des messages, WebSocket/Polling).
*   **Scripts de Profil (`app3.js` + logique de profil)** : Gestion de la récupération et mise à jour des données utilisateur.
*   **Pages HTML** :
    *   `index.html` : Interface principale de messagerie.
    *   `connexion.html` & `inscription.html` : Flux d'authentification.
    *   `profil.html` : Espace personnel.
    *   `recuperation.html` : Procédure de réinitialisation de mot de passe.

## ⚙️ Configuration
L'application consomme une API externe. Assurez-vous que les constantes suivantes dans `config.js` sont correctes :

```javascript
const API_BASE_URL = "[https://kadea-chat-api.onrender.com](https://kadea-chat-api.onrender.com)";
const WORKSPACE_KEY = "wksp_bb5ea72bf344dc70f7a78568029ba8d2";