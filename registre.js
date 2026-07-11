const BASE_URL = "https://kadea-chat-api.onrender.com";
const WORKSPACE_ID = "wksp_bb5ea72bf344dc70f7a78568029ba8d2";

// On attend que le DOM soit chargé
document.addEventListener("DOMContentLoaded", () => {
    const formulaire = document.getElementById("formulaire");

    // On vérifie si le formulaire existe bien sur CETTE page
    if (formulaire) {
        formulaire.addEventListener("submit", async (e) => {
            e.preventDefault();
            console.log("Formulaire soumis !");

            const fullName = document.getElementById("nom").value.trim();
            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("mdp").value;
            const confirmPassword = document.getElementById("mdp-confirm").value;

            if (password !== confirmPassword) {
                alert("Les mots de passe ne correspondent pas.");
                return;
            }

            try {
                const response = await fetch(`${BASE_URL}/auth/register`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "x-api-key": WORKSPACE_ID
                    },
                    body: JSON.stringify({ fullName, email, password })
                });

                const data = await response.json();

                if (response.ok) {
                    alert("Inscription réussie !");
                    window.location.assign("connexion.html");
                } else {
                    alert("Erreur : " + (data.message || "Impossible de s'inscrire"));
                }
            } catch (error) {
                alert("Erreur réseau.");
            }
        });
    } else {
        console.warn("Attention : L'élément #formulaire n'a pas été trouvé sur cette page.");
    }
});