# Parley

**Parley** est un petit espace web pour tester des chats IA en tant qu'utilisateur : discutez avec un ou plusieurs LLM (OpenAI, Anthropic, toute API compatible OpenAI) ou avec votre propre API de chat, puis partagez l'accès par QR code pour que d'autres personnes testent depuis leur téléphone.

- Interface de chat en streaming, mobile d'abord, thème sombre et clair
- Plusieurs fournisseurs et modèles, sélectionnables en pleine conversation
- Branchement de n'importe quelle API de chat HTTP (URL, en-têtes, format de requête et de réponse)
- Partage par QR code avec lien signé et expirable, code d'accès, limitation du débit
- Clés API conservées côté serveur, jamais envoyées au navigateur
- Lancement en une commande avec Docker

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

Avec Docker :

```bash
cp .env.example .env
docker compose up -d --build
```

---

## Utilisation

1. **Accueil** (`/`) : présentation de l'outil, bouton vers le chat et QR code de partage.
2. **Chat** (`/chat`) : choisissez le modèle en haut, écrivez, la réponse arrive en streaming. Vous pouvez arrêter une génération, régénérer la dernière réponse, copier une réponse, ajouter des instructions système (icône réglages) et démarrer une nouvelle conversation (`+`). La conversation en cours est gardée dans le navigateur.
3. **Partage** : scannez le QR code de l'accueil avec un téléphone. En mode privé, le lien contient un jeton signé valable pour la durée choisie (1 h à 7 jours).

> Pour un test sur le même réseau Wi‑Fi, définissez `PUBLIC_URL` avec l'adresse IP locale de votre machine (par exemple `http://192.168.1.20:3000`), sinon le QR code pointera vers `localhost`, inaccessible depuis un téléphone.

---

