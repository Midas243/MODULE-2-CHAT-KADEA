// --- CONFIGURATION ---
const API_BASE_URL = "https://kadea-chat-api.onrender.com";
const WORKSPACE_KEY = "wksp_bb5ea72bf344dc70f7a78568029ba8d2";

let activeConversationId = null; 
let currentUser = null;
let allContacts = [];           
let contactsById = new Map();   
let lastMessagesJSON = "";      

// --- AUTHENTIFICATION ---
function getToken() {
    return localStorage.getItem('chat_token');
}

function getUserIdFromToken(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(c => 
            '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
        ).join(''));
        const data = JSON.parse(jsonPayload);
        
        // DEBUG: Voir ce qu'il y a dans votre token
        console.log("DEBUG - Contenu du Token décodé:", data);
        
        return { 
            userId: data.userId || data.id || data.sub || data._id, 
            email: data.email 
        };
    } catch (e) { 
        console.error("Erreur décodage token:", e);
        return null; 
    }
}

// Aide pour extraire un tableau de n'importe quelle réponse API
function extractArray(result) {
    if (Array.isArray(result)) return result;
    if (!result) return [];
    // Cherche n'importe quelle propriété qui est un tableau
    for (let key in result) {
        if (Array.isArray(result[key])) return result[key];
    }
    return [];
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

// --- INITIALISATION ---
async function init() {
    console.log("App Init...");
    const token = getToken();
    if (!token) {
        console.warn("Pas de token trouvé, redirection...");
        window.location.replace("connexion.html");
        return;
    }

    const tokenData = getUserIdFromToken(token);
    if (tokenData) {
        currentUser = { _id: tokenData.userId, email: tokenData.email };
        console.log("Utilisateur actuel (Moi):", currentUser);
    }

    setupTheme();
    
    if (document.getElementById('contacts-container')) {
        await fetchContacts();
        setupContactSearch();
        setupContactClickHandler();
        setupMessageActionsHandler(); 

        setInterval(() => {
            if (activeConversationId) fetchMessages(activeConversationId, false);
        }, 4000);
    }
}

// --- 1. CHARGER TOUS LES UTILISATEURS ---
async function fetchContacts() {
    const container = document.getElementById('contacts-container');
    console.log("Récupération des utilisateurs sur /users...");
    
    try {
        const response = await fetch(`${API_BASE_URL}/users`, {
            headers: { 
                "Authorization": `Bearer ${getToken()}`, 
                "x-api-key": WORKSPACE_KEY 
            }
        });

        if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`);

        const result = await response.json();
        console.log("RAW DATA (Utilisateurs) reçue:", result);

        const users = extractArray(result);
        console.log("Tableau extrait:", users);

        // Normalisation des IDs et Filtrage
        allContacts = users.map(u => ({ ...u, _id: u._id || u.id }));
        
        // On filtre pour ne pas se voir soi-même (si currentUser._id est correct)
        const filteredContacts = allContacts.filter(u => u._id !== currentUser?._id);
        
        console.log("Contacts après filtrage:", filteredContacts);

        contactsById = new Map(allContacts.map(u => [u._id, u]));
        renderContacts(filteredContacts);
    } catch (e) {
        console.error("Erreur critique fetchContacts:", e);
        container.innerHTML = `<p class="text-center text-red-500 text-xs p-4">Erreur: ${e.message}</p>`;
    }
}

function renderContacts(list) {
    const container = document.getElementById('contacts-container');
    if (!container) return;
    
    if (list.length === 0) {
        container.innerHTML = `
            <div class="text-center p-6">
                <p class="text-gray-400 text-xs">Aucun autre utilisateur trouvé.</p>
                <p class="text-[10px] text-gray-500 mt-2">Vérifiez que vous n'êtes pas le seul inscrit.</p>
            </div>`;
        return;
    }

    container.innerHTML = list.map(user => `
        <div data-contact-id="${user._id}" 
             class="flex items-center gap-3 p-4 rounded-2xl cursor-pointer hover:bg-indigo-50 dark:hover:bg-gray-800 transition-all border border-transparent hover:border-indigo-100 dark:hover:border-gray-700 mb-2">
            <img src="${getAvatarUrl(user)}" class="w-12 h-12 rounded-full object-cover border-2 border-white dark:border-gray-700 pointer-events-none">
            <div class="flex-1 pointer-events-none">
                <h4 class="text-sm font-bold dark:text-white text-gray-800">${getDisplayName(user)}</h4>
                <p class="text-xs text-gray-400 truncate">Cliquez pour discuter</p>
            </div>
        </div>`).join('');
}

// --- 2. ENTAMER UNE CONVERSATION ---
async function startConversationWith(contactId) {
    const user = contactsById.get(contactId);
    if (!user) return;

    try {
        const res = await fetch(`${API_BASE_URL}/conversations`, {
            headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
        });
        const result = await res.json();
        const convList = extractArray(result);

        // Chercher une conv privée avec ce participant
        let existing = convList.find(c => 
            c.type === "private" && c.participantIds?.includes(contactId)
        );

        if (existing) {
            openChat(existing._id || existing.id, user);
        } else {
            console.log("Création d'une nouvelle conversation...");
            const createRes = await fetch(`${API_BASE_URL}/conversations`, {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${getToken()}`, 
                    "x-api-key": WORKSPACE_KEY 
                },
                body: JSON.stringify({
                    type: "private",
                    name: `Discussion avec ${getDisplayName(user)}`,
                    participantIds: [currentUser._id, contactId]
                })
            });
            const newConv = await createRes.json();
            // On gère result.data ou result directement
            const data = newConv.data || newConv;
            const newId = data._id || data.id;
            
            if (newId) openChat(newId, user);
            else alert("Erreur lors de la création de la discussion.");
        }
    } catch (e) {
        console.error("Erreur startConversation:", e);
    }
}

function openChat(convId, user) {
    activeConversationId = convId;
    lastMessagesJSON = ""; 

    document.getElementById('chat-window').classList.remove('hidden');
    document.getElementById('input-area').classList.remove('hidden');
    document.getElementById('sidebar').classList.add('hidden', 'md:flex');
    
    document.getElementById('active-chat-name').innerText = getDisplayName(user);
    document.getElementById('active-chat-avatar').src = getAvatarUrl(user);
    document.getElementById('active-chat-avatar').classList.remove('hidden');

    fetchMessages(convId, true);
}

// --- 3. CHARGER LES MESSAGES ---
async function fetchMessages(convId, forceScroll = true) {
    const container = document.getElementById('messages-container');
    if (!container || !convId) return;

    try {
        const response = await fetch(`${API_BASE_URL}/conversations/${convId}/messages`, {
            headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
        });
        const result = await response.json();
        const messages = extractArray(result);

        const currentJSON = JSON.stringify(messages);
        if (currentJSON === lastMessagesJSON) return;
        lastMessagesJSON = currentJSON;

        const isAtBottom = container.scrollHeight - container.scrollTop <= container.clientHeight + 100;

        container.innerHTML = messages.length === 0 
            ? `<div class="flex h-full items-center justify-center text-gray-400 italic text-xs">Aucun message.</div>`
            : messages.map(msg => {
                const senderId = msg.senderId || msg.sender;
                const isMe = senderId === currentUser?._id;
                const msgId = msg._id || msg.id;
                return `
                    <div class="group flex ${isMe ? 'justify-end' : 'justify-start'} mb-4">
                        <div class="max-w-[80%] relative message-in">
                            <div class="p-3 px-4 rounded-2xl text-sm ${isMe ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white dark:bg-gray-800 dark:text-white rounded-tl-none border border-gray-100 dark:border-gray-700 shadow-sm'}">
                                ${msg.content || ""}
                            </div>
                            ${isMe ? `<button data-id="${msgId}" class="delete-btn absolute -left-8 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-2 text-red-400 hover:text-red-600 transition-all"><i class="fa-solid fa-trash-can text-xs"></i></button>` : ''}
                        </div>
                    </div>`;
            }).join('');

        if (forceScroll || isAtBottom) container.scrollTop = container.scrollHeight;
    } catch (e) { console.error("Erreur fetchMessages:", e); }
}

// --- 4. ENVOYER ET SUPPRIMER ---
const chatForm = document.getElementById('chat-form');
chatForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('message-input');
    const content = input.value.trim();
    if (!content || !activeConversationId) return;

    input.value = ""; 
    try {
        await fetch(`${API_BASE_URL}/conversations/${activeConversationId}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY },
            body: JSON.stringify({ content })
        });
        fetchMessages(activeConversationId, true);
    } catch (e) { console.error("Erreur envoi", e); }
});

function setupMessageActionsHandler() {
    document.getElementById('messages-container')?.addEventListener('click', async (e) => {
        const btn = e.target.closest('.delete-btn');
        if (!btn || !confirm("Supprimer ce message ?")) return;
        try {
            await fetch(`${API_BASE_URL}/messages/${btn.dataset.id}`, {
                method: "DELETE",
                headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
            });
            lastMessagesJSON = ""; 
            fetchMessages(activeConversationId, false);
        } catch (err) { console.error("Erreur suppression", err); }
    });
}

// --- RECHERCHE ET NAVIGATION ---
function setupContactClickHandler() {
    document.getElementById('contacts-container')?.addEventListener('click', (e) => {
        const item = e.target.closest('[data-contact-id]');
        if (item) startConversationWith(item.dataset.contactId);
    });
}

function setupContactSearch() {
    document.getElementById('contact-search')?.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const filtered = allContacts.filter(u => getDisplayName(u).toLowerCase().includes(query) && u._id !== currentUser?._id);
        renderContacts(filtered);
    });
}

function setupTheme() {
    const apply = (t) => {
        document.documentElement.classList.toggle('dark', t === 'dark');
        const icon = document.getElementById('theme-icon');
        if(icon) icon.className = t === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    };
    apply(localStorage.theme || 'light');
    document.getElementById('theme-toggle').onclick = () => {
        localStorage.theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
        apply(localStorage.theme);
    };
}

window.backToList = () => {
    document.getElementById('chat-window').classList.add('hidden');
    document.getElementById('sidebar').classList.remove('hidden');
};

window.logout = () => {
    localStorage.removeItem('chat_token');
    window.location.replace("connexion.html");
};

init();