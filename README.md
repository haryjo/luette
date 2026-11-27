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

## Variables d'environnement

Toutes les variables sont facultatives. Le fichier [`.env.example`](.env.example) les documente une à une.

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `PUBLIC_URL` | URL de la requête | Adresse utilisée dans les liens et QR codes |
| `ACCESS_CODE` | vide | Active le mode privé : code du propriétaire |
| `AUTH_SECRET` | dérivé du code | Secret de signature des sessions et liens (32+ caractères) |
| `SESSION_TTL_HOURS` | `12` | Durée de la session propriétaire |
| `SHARE_TTL_HOURS` / `SHARE_MAX_TTL_HOURS` | `24` / `168` | Durée par défaut et maximale d'un lien de partage |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SECONDS` | `20` / `60` | Messages autorisés par appareil et par fenêtre |
| `RATE_LIMIT_GLOBAL_MAX` | `300` | Plafond pour toute l'instance sur la même fenêtre |
| `MAX_INPUT_CHARS` | `4000` | Longueur maximale d'un message |
| `MAX_HISTORY_MESSAGES` | `40` | Nombre de messages d'historique envoyés au modèle |
| `UPSTREAM_TIMEOUT_SECONDS` | `90` | Délai maximal d'une réponse du fournisseur |
| `TRUST_PROXY` | `false` | Faire confiance à `X-Forwarded-For` (derrière un reverse proxy) |
| `PROVIDERS_CONFIG` | `config/providers.json` | Fichier de configuration des fournisseurs |
| `ENABLE_DEMO_PROVIDER` | `false` | Garder le modèle démo à côté des vrais fournisseurs |

Les variables des fournisseurs sont détaillées ci-dessous.

---

