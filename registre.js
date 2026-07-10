const BASE_URL = "https://kadea-chat-api.onrender.com";

const formulaire = document.getElementById("formulaire");

formulaire.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fullName = document.getElementById("nom").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("mdp").value.trim();

    if (!fullName || !email || !password) {
        alert("Veuillez remplir tous les champs.");
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/auth/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": "wksp_9cab4ac763eaaac8a7adfab926f41f35"
            },
            body: JSON.stringify({
                fullName,
                email,
                password
            })
        });

        const data = await response.json();

        console.log("Réponse API :", data);

        // Vérifie que la requête HTTP est OK ET que l'API indique un succès
        if (response.ok && data.success === true) {

            alert("Inscription réussie !");

            console.log("Redirection vers connexion.html...");

            // Petite attente pour laisser l'alerte se fermer
            setTimeout(() => {
                window.location.replace("connexion.html");
            }, 200);

            return;
        }

        // Gestion des erreurs
        if (data.errors) {
            console.table(data.errors);
        }

        alert(data.message || "Erreur lors de l'inscription.");

    } catch (error) {
        console.error("Erreur :", error);
        alert("Erreur réseau.");
    }
});