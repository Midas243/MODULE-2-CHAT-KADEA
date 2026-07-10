const API_URL = "https://kadea-chat-api.onrender.com";
const WORKSPACE_ID = "wksp_9cab4ac763eaaac8a7adfab926f41f35";

// Éléments du DOM
const etapeEmail = document.getElementById('etape-email');
const etapePin = document.getElementById('etape-pin');
const formRecuperation = document.getElementById('form-recuperation');
const formPin = document.getElementById('form-pin');
const btnRetour = document.getElementById('btn-retour');

// 1. Gérer l'envoi de l'email pour recevoir le code
formRecuperation.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const errorMsg = document.getElementById('error-msg');
    const btn = e.target.querySelector('button');

    btn.innerText = "Envoi en cours...";
    btn.disabled = true;

    try {
        const response = await fetch(`${API_URL}/auth/forgot-password`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": WORKSPACE_ID
            },
            body: JSON.stringify({ email: email })
        });

        if (response.ok) {
            // Passer à l'étape suivante
            etapeEmail.classList.add('hidden');
            etapePin.classList.remove('hidden');
        } else {
            const data = await response.json();
            errorMsg.innerText = data.message || "Erreur lors de l'envoi.";
            errorMsg.classList.remove('hidden');
        }
    } catch (error) {
        errorMsg.innerText = "Erreur réseau. Réessayez.";
        errorMsg.classList.remove('hidden');
    } finally {
        btn.innerText = "Envoyer le code PIN";
        btn.disabled = false;
    }
});

// 2. Gérer la validation du code PIN et du nouveau mot de passe
formPin.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('pin').value;
    const newPassword = document.getElementById('new-password').value;
    const errorPinMsg = document.getElementById('error-pin-msg');
    const btn = e.target.querySelector('button');

    btn.innerText = "Vérification...";
    btn.disabled = true;

    try {
        const response = await fetch(`${API_URL}/auth/reset-password`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": WORKSPACE_ID
            },
            body: JSON.stringify({ 
                code: code, 
                newPassword: newPassword 
            })
        });

        if (response.ok) {
            // SUCCÈS : Rediriger vers success.html
            window.location.href = "success.html";
        } else {
            const data = await response.json();
            errorPinMsg.innerText = data.message || "Code invalide ou erreur.";
            errorPinMsg.classList.remove('hidden');
        }
    } catch (error) {
        errorPinMsg.innerText = "Erreur réseau.";
        errorPinMsg.classList.remove('hidden');
    } finally {
        btn.innerText = "Valider le code";
        btn.disabled = false;
    }
});

// Bouton Retour
btnRetour.addEventListener('click', () => {
    etapePin.classList.add('hidden');
    etapeEmail.classList.remove('hidden');
});