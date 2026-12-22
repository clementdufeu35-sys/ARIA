
const input = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const voiceBtn = document.getElementById("voiceBtn");
const chat = document.getElementById("chat");
const orb = document.querySelector(".orb");
const soundToggleBtn = document.getElementById("soundToggleBtn");

let soundEnabled = true;
let sending = false;

// Animation de la sphère ARIA
function setOrbState(state) {
    if (!orb) return;

    orb.classList.remove("listening", "speaking");

    if (state === "listening") {
        orb.classList.add("listening");
    }

    if (state === "speaking") {
        orb.classList.add("speaking");
    }
}

// Activer / désactiver le son
if (soundToggleBtn) {
    soundToggleBtn.addEventListener("click", () => {
        soundEnabled = !soundEnabled;

        soundToggleBtn.textContent = soundEnabled
            ? "🔊 Son activé"
            : "🔇 Son désactivé";

        if (!soundEnabled && "speechSynthesis" in window) {
            speechSynthesis.cancel();
            setOrbState("idle");
        }
    });
}

// Ajouter un message dans la discussion
function addMessage(author, text, type) {
    if (!chat) return;

    const message = document.createElement("div");
    message.className = "message " + type;

    const name = document.createElement("strong");
    name.textContent = author;

    const content = document.createElement("p");
    content.textContent = text;

    message.appendChild(name);
    message.appendChild(content);

    chat.appendChild(message);
    chat.scrollTop = chat.scrollHeight;
}

// Envoyer un message au serveur IA
async function sendMessage() {
    if (!input || sending) return;

    const text = input.value.trim();

    if (text === "") return;

    addMessage("TOI", text, "user");
    input.value = "";
    sending = true;

    if (sendBtn) sendBtn.disabled = true;

    try {
        const result = await fetch("/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: text
            })
        });

        const data = await result.json();

        if (!result.ok) {
            throw new Error(data.error || "Erreur du serveur");
        }

        if (!data.response) {
            throw new Error("Réponse vide du serveur");
        }

        addMessage("ARIA", data.response, "aria");

        setOrbState("speaking");
        speak(data.response);

    } catch (error) {
        console.error("Erreur ARIA :", error);

        addMessage(
            "ARIA",
            "Je n'arrive pas à contacter mon serveur. " +
            "Erreur : " + error.message,
            "aria"
        );

        setOrbState("idle");

    } finally {
        sending = false;
        if (sendBtn) sendBtn.disabled = false;
    }
}

// Bouton envoyer
if (sendBtn) {
    sendBtn.addEventListener("click", sendMessage);
}

// Envoyer avec la touche Entrée
if (input) {
    input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            sendMessage();
        }
    });
}

// Synthèse vocale
function speak(text) {
    if (!soundEnabled || !("speechSynthesis" in window)) {
        setOrbState("idle");
        return;
    }

    speechSynthesis.cancel();

    const voice = new SpeechSynthesisUtterance(text);

    voice.lang = "fr-FR";
    voice.rate = 1;
    voice.pitch = 1;

    voice.onend = () => setOrbState("idle");
    voice.onerror = () => setOrbState("idle");

    speechSynthesis.speak(voice);
}

// Reconnaissance vocale
if (voiceBtn) {
    voiceBtn.addEventListener("click", () => {
        const Recognition =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (!Recognition) {
            addMessage(
                "ARIA",
                "La reconnaissance vocale n'est pas disponible dans ce navigateur.",
                "aria"
            );
            return;
        }

        const recognition = new Recognition();

        recognition.lang = "fr-FR";
        recognition.interimResults = false;

        setOrbState("listening");

        recognition.onresult = (event) => {
            input.value = event.results[0][0].transcript;
            sendMessage();
        };

        recognition.onerror = () => {
            addMessage(
                "ARIA",
                "Je n'ai pas réussi à comprendre. Réessaie.",
                "aria"
            );

            setOrbState("idle");
        };

        recognition.onend = () => {
            if (!speechSynthesis.speaking) {
                setOrbState("idle");
            }
        };

        try {
            recognition.start();
        } catch (error) {
            setOrbState("idle");
        }
    });
}
