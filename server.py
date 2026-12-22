
import os
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from openai import OpenAI

app = Flask(__name__)

@app.route("/<path:filename>")
def frontend_files(filename):
    if filename not in ["style.css", "script.js"]:
        return jsonify({"error": "Fichier introuvable"}), 404

    return send_from_directory(".", filename)
    
CORS(app)

client = OpenAI()

@app.route("/", methods=["GET"])
def home():
    return send_from_directory(".", "index.html")

@app.route("/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    message = data.get("message", "").strip()

    if not message:
        return jsonify({"error": "Message vide"}), 400

    try:
        response = client.responses.create(
            model="gpt-6.2-sol",
            instructions=(
                "Tu es ARIA, une assistante IA utile et prudente. "
                "Tu réponds toujours en français, avec des mots simples."
            ),
            input=message
        )

        return jsonify({"response": response.output_text})

    except Exception:
        app.logger.exception("Erreur API")
        return jsonify({
            "error": "Impossible de contacter l'intelligence artificielle."
        }), 500

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
