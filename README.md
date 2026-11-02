# Parley

**Parley** est un petit espace web pour tester des chats IA en tant qu'utilisateur : discutez avec un ou plusieurs LLM (OpenAI, Anthropic, toute API compatible OpenAI) ou avec votre propre API de chat, puis partagez l'accès par QR code pour que d'autres personnes testent depuis leur téléphone.

---

## Démarrage rapide

Prérequis : Node.js 20.9 ou plus récent (22 recommandé), ou Docker.

```bash
git clone <url-du-depot> parley
cd parley
cp .env.example .env      # puis renseignez au moins une clé API
npm install
npm run dev
```

Ouvrez http://localhost:3000. Sans aucun fournisseur configuré, un modèle **Démo (hors ligne)** est proposé pour essayer l'interface.

---

