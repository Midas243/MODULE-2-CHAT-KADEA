// =====================================================
// CONFIG.JS — Configuration et helpers partagés
// À charger EN PREMIER, avant tout autre script (app2.js,
// app3.js, registre.js, ou les scripts inline des pages
// connexion.html / recuperation.html).
//
// Exemple :
//   <script src="config.js"></script>
//   <script src="app2.js"></script>
//   <script src="app3.js"></script>
// =====================================================

// --- CONFIGURATION GLOBALE ---
const API_BASE_URL = "https://kadea-chat-api.onrender.com";
const WORKSPACE_KEY = "wksp_bb5ea72bf344dc70f7a78568029ba8d2";

// --- AUTHENTIFICATION ---

// Récupère le token stocké après connexion
function getToken() {
    return localStorage.getItem('chat_token');
}

// Décode le payload d'un JWT pour en extraire l'id utilisateur et l'email
// sans avoir à faire d'appel réseau supplémentaire.
function getUserIdFromToken(token) {
    if (!token) return null;
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(c =>
            '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
        ).join(''));
        const data = JSON.parse(jsonPayload);
        return {
            userId: data.userId || data.id || data.sub || data._id,
            email: data.email
        };
    } catch (e) {
        console.error("Erreur décodage token:", e);
        return null;
    }
}

// Redirige vers connexion.html si aucun token n'est présent.
// À appeler en tête des pages protégées (index.html, profil.html, archive.html...).
function requireAuth() {
    if (!getToken()) {
        window.location.replace("connexion.html");
        return null;
    }
    return getUserIdFromToken(getToken());
}

// --- HELPERS DE PARSING API ---

// Extrait un tableau de n'importe quelle forme de réponse API
// (réponse brute en tableau, ou objet contenant une propriété tableau).
function extractArray(result) {
    if (Array.isArray(result)) return result;
    if (!result) return [];
    for (let key in result) {
        if (Array.isArray(result[key])) return result[key];
    }
    return [];
}

// Extrait un objet unique d'une réponse API, qu'elle soit enveloppée
// dans { data: {...} } ou renvoyée directement.
function extractObject(result) {
    return result?.data || result;
}

// --- HELPERS UI ---

function getDisplayName(user) {
    if (!user) return "Utilisateur inconnu";
    return (user.firstName || user.lastName)
        ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
        : (user.name || user.username || user.email?.split('@')[0] || "Utilisateur");
}

function getAvatarUrl(user) {
    const url = user?.avatar || user?.avatarUrl || user?.photo || user?.picture;
    if (url && url !== 'undefined' && url !== 'null') return url;
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(getDisplayName(user))}&background=random`;
}

// Échappe le HTML pour éviter toute injection via des messages,
// noms d'utilisateurs, bios, etc.
function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Gère l'état visuel (spinner + désactivation) d'un bouton pendant un appel réseau.
function setButtonLoading(btn, isLoading, loadingText, defaultHtml) {
    if (!btn) return;
    if (isLoading) {
        btn.dataset.originalHtml = btn.dataset.originalHtml || defaultHtml || btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${loadingText || 'Chargement...'}`;
    } else {
        btn.disabled = false;
        btn.innerHTML = btn.dataset.originalHtml || defaultHtml || btn.innerHTML;
    }
}

// Affiche/masque un message d'erreur sous un formulaire.
function showFormError(el, message) {
    if (!el) return;
    el.textContent = message;
    el.style.display = message ? 'block' : 'none';
}

// --- THEME CLAIR / SOMBRE ---
// Ne fait rien si #theme-toggle n'existe pas sur la page (safe à appeler partout).
function setupTheme() {
    const toggleBtn = document.getElementById('theme-toggle');
    const apply = (t) => {
        document.documentElement.classList.toggle('dark', t === 'dark');
        const icon = document.getElementById('theme-icon');
        if (icon) icon.className = t === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    };
    apply(localStorage.theme || 'light');
    if (toggleBtn) {
        toggleBtn.onclick = () => {
            localStorage.theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
            apply(localStorage.theme);
        };
    }
}

// --- NAVIGATION GLOBALE ---

window.logout = () => {
    localStorage.removeItem('chat_token');
    window.location.replace("connexion.html");
};

// Utilisé sur index.html pour revenir à la liste des conversations en mobile.
// Ne fait rien si les éléments concernés n'existent pas sur la page courante.
window.backToList = () => {
    document.getElementById('chat-window')?.classList.add('hidden');
    document.getElementById('sidebar')?.classList.remove('hidden');
};

// Applique le thème dès que le DOM est prêt, sur toutes les pages qui chargent ce fichier.
document.addEventListener('DOMContentLoaded', setupTheme);