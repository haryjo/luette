# Parley

[English version](README.md)

**Parley** est un playground pour tester des chats IA, un peu comme Expo Go pour les apps : vous ouvrez une session avec un LLM (OpenAI, Anthropic, toute API compatible OpenAI) ou avec votre propre API de chat, vous la partagez par QR code, puis vous relisez chaque conversation faite par vos testeurs.

- Sessions enregistrées : ouvrir, reprendre, renommer, relire, supprimer
- Aperçu du chat dans un cadre téléphone ou bureau, style messagerie, mobile d'abord, thème sombre et clair
- Plusieurs fournisseurs et modèles, sélectionnables en pleine conversation
- Connexions configurées depuis l'interface (OpenAI, Anthropic, API compatibles OpenAI ou n'importe quelle API HTTP), avec bouton **Tester**
- Branchement de n'importe quelle API de chat HTTP (URL, en-têtes, format de requête et de réponse)
- Partage par QR code avec lien signé et expirable, code d'accès, limitation du débit
- Clés API chiffrées côté serveur, jamais renvoyées au navigateur
- Lancement en une commande avec Docker

---

## Sommaire

1. [Démarrage rapide](#démarrage-rapide)
2. [Utilisation](#utilisation)
3. [Connexions depuis l'interface](#connexions-depuis-linterface)
4. [Variables d'environnement](#variables-denvironnement)
5. [Fournisseurs par fichier ou variables](#fournisseurs-par-fichier-ou-variables)
6. [Brancher une API de chat personnalisée](#brancher-une-api-de-chat-personnalisée)
7. [Sécurité et partage](#sécurité-et-partage)
8. [Docker](#docker)
9. [Déploiement](#déploiement)
10. [Partie développeur](#partie-développeur)

---

## Démarrage rapide

Avec Docker :

```bash
git clone https://github.com/haryjo/parley.git
cd parley
cp .env.example .env
docker compose up -d --build
```

Sans Docker (Node.js 20.9 ou plus récent, 22 recommandé) :

```bash
npm install
npm run dev
```

Ouvrez http://localhost:3000 :

1. **Premier lancement** : choisissez votre code d'accès propriétaire (8 caractères minimum).
2. L'écran **Connexions** s'ouvre : ajoutez une clé API ou l'URL de votre agent, cliquez sur **Tester**, puis **Enregistrer**.
3. Ouvrez une session et discutez. Aucun fichier à modifier.

Sans connexion, un modèle **Démo (hors ligne)** permet d'essayer l'interface.

---

## Utilisation

**Sur ordinateur**, l'écran est découpé comme un outil de conception :

| Zone | Contenu |
| --- | --- |
| Gauche | Liste des sessions (recherche, regroupées par jour), bouton **Nouvelle** |
| Centre | Le chat dans un aperçu **téléphone** ou **bureau** |
| Droite | Modèle, instructions système, nom et détails de la session |

1. Cliquez sur **Nouvelle**, choisissez un modèle, écrivez : la session est créée au premier message.
2. Changez de modèle ou d'instructions à tout moment ; chaque réponse garde le modèle qui l'a produite.
3. **Partager** affiche un QR code. Vos testeurs arrivent directement dans l'app sur leur téléphone, on leur demande leur prénom (facultatif), puis ils ouvrent leurs propres sessions.
4. Leurs sessions apparaissent dans votre liste (rafraîchie toutes les 20 secondes), avec leur prénom : il suffit de cliquer pour relire la conversation.

**Sur téléphone**, l'app passe en mode messagerie : liste des sessions, puis conversation plein écran ; les réglages s'ouvrent dans un panneau en bas.

Qui voit quoi :

- le propriétaire (code d'accès) voit et peut supprimer toutes les sessions ;
- un testeur (QR code) ne voit que les sessions ouvertes depuis son téléphone ;
- sans `ACCESS_CODE` (mode ouvert), tout le monde voit tout.

> Pour un test sur le même réseau Wi‑Fi, définissez `PUBLIC_URL` avec l'adresse IP locale de votre machine (par exemple `http://192.168.1.20:3000`), sinon le QR code pointera vers `localhost`, inaccessible depuis un téléphone.

### Où sont stockées les données ?

Tout est dans `DATA_DIR` (par défaut `data/`), sans base de données à installer :

| Fichier | Contenu |
| --- | --- |
| `sessions/*.json` | Une session par fichier |
| `connections.json` | Connexions ajoutées depuis l'interface (clés et en-têtes chiffrés) |
| `settings.json` | Code propriétaire (haché avec scrypt) |
| `secret.key` | Secret du serveur, généré au premier lancement si `AUTH_SECRET` est vide |

Avec Docker, ce dossier est dans le volume `parley-data`. Sauvegardez-le et gardez-le privé : sans `secret.key`, les clés enregistrées ne peuvent plus être déchiffrées (il faut alors les ressaisir). Pour un usage intensif, remplacez `src/lib/sessions/store.ts` par une base de données.

---

## Connexions depuis l'interface

L'icône **Connexions** (barre de gauche sur ordinateur, en-tête sur téléphone) est réservée au propriétaire.

- **OpenAI et compatibles** : choisissez un service préréglé (OpenAI, OpenRouter, Groq, Mistral, DeepSeek, Google Gemini, Ollama, LM Studio) ou « Autre ». Le bouton **Récupérer** interroge l'API pour proposer la liste des modèles.
- **Anthropic** : clé API et modèles.
- **API personnalisée** : URL, méthode, en-têtes, corps JSON avec des variables insérables en un clic, format de réponse et chemin du texte (voir [plus bas](#brancher-une-api-de-chat-personnalisée)).

Le bouton **Tester** envoie un court message avec la configuration en cours, sans l'enregistrer. Il affiche le texte obtenu, le temps de réponse et, pour une API personnalisée, la réponse brute : pratique pour trouver le bon chemin.

Chaque connexion peut être désactivée sans être supprimée. Les clés et les valeurs d'en-têtes sont chiffrées (AES-256-GCM) ; l'interface n'affiche qu'un indice comme `sk-…a4F2`. Pour garder une clé enregistrée en modifiant une connexion, laissez le champ vide.

Les fournisseurs définis par variables d'environnement ou par `config/providers.json` apparaissent aussi dans la liste, en lecture seule.

---

## Variables d'environnement

Toutes les variables sont facultatives. Le fichier [`.env.example`](.env.example) les documente une à une.

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `PUBLIC_URL` | URL de la requête | Adresse utilisée dans les liens et QR codes |
| `ACCESS_CODE` | vide | Code propriétaire ; vide = choisi dans le navigateur au premier lancement |
| `OPEN_MODE` | `false` | Aucun code (usage local uniquement) |
| `AUTH_SECRET` | généré | Signe les sessions et chiffre les clés ; créé dans `data/secret.key` si vide |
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
| `DATA_DIR` | `data` | Sessions, connexions, code propriétaire, secret |
| `MAX_SESSION_MESSAGES` | `200` | Nombre maximal de messages par session |

Les variables des fournisseurs sont détaillées ci-dessous.

---

## Fournisseurs par fichier ou variables

Facultatif : tout peut se faire depuis l'écran Connexions. Les variables et le fichier restent utiles pour un déploiement automatisé. Un fournisseur apparaît dans le sélecteur dès que sa clé ou son URL est définie. La liste des modèles est séparée par des virgules ; le premier est celui par défaut.

### OpenAI

```env
OPENAI_API_KEY=sk-...
OPENAI_MODELS=gpt-4o-mini,gpt-4o
```

### Anthropic

```env
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODELS=claude-sonnet-4-5,claude-haiku-4-5
```

### Toute API compatible OpenAI

OpenRouter, Groq, Mistral, Together, DeepSeek, Ollama, LM Studio, vLLM… : il suffit de l'URL de base (celle qui précède `/chat/completions`).

```env
COMPAT_LABEL=Groq
COMPAT_BASE_URL=https://api.groq.com/openai/v1
COMPAT_API_KEY=gsk_...
COMPAT_MODELS=llama-3.3-70b-versatile
```

Exemple avec Ollama installé sur votre machine :

```env
COMPAT_LABEL=Ollama
COMPAT_BASE_URL=http://localhost:11434/v1          # en local
# COMPAT_BASE_URL=http://host.docker.internal:11434/v1   # depuis Docker
COMPAT_MODELS=llama3.2
```

### Plusieurs fournisseurs : le fichier de configuration

Pour déclarer autant de fournisseurs que vous voulez, créez `config/providers.json` à partir de [`config/providers.example.json`](config/providers.example.json). Les fournisseurs du fichier s'ajoutent à ceux des variables d'environnement.

Dans ce fichier, `${NOM}` est remplacé par la variable d'environnement `NOM` : les secrets restent dans `.env`.

```json
{
  "providers": [
    {
      "id": "openrouter",
      "type": "openai-compatible",
      "label": "OpenRouter",
      "baseUrl": "https://openrouter.ai/api/v1",
      "apiKey": "${OPENROUTER_API_KEY}",
      "models": ["meta-llama/llama-3.3-70b-instruct"],
      "params": { "temperature": 0.7 }
    },
    {
      "id": "claude",
      "type": "anthropic",
      "label": "Claude",
      "apiKey": "${ANTHROPIC_API_KEY}",
      "models": ["claude-sonnet-4-5"],
      "maxTokens": 4096
    }
  ]
}
```

| Champ | Types | Description |
| --- | --- | --- |
| `id` | tous | Identifiant unique (minuscules, chiffres, `-`, `_`) |
| `type` | tous | `openai`, `openai-compatible`, `anthropic` ou `custom` |
| `label` | tous | Nom affiché dans le sélecteur |
| `models` | tous | Liste des modèles (facultatif pour `custom`) |
| `baseUrl` | openai, anthropic | URL de base de l'API |
| `apiKey` | openai, anthropic | Clé API, de préférence `"${VARIABLE}"` |
| `headers` | tous | En-têtes HTTP supplémentaires |
| `params` | openai, anthropic | Champs ajoutés au corps de la requête (`temperature`, `top_p`…) |
| `maxTokens` | anthropic | `max_tokens` (2048 par défaut) |

Le fichier est validé au démarrage ; en cas d'erreur, le détail s'affiche dans les logs du serveur et le fichier est ignoré. Redémarrez le serveur après une modification.

---

## Brancher une API de chat personnalisée

Le type `custom` permet de tester n'importe quel agent exposé en HTTP : votre propre backend, un webhook d'outil d'automatisation, une fonction serverless…

Parley envoie une requête `POST` (ou `PUT`) dont le corps est construit à partir d'un **modèle JSON**, puis lit la réponse selon un **mode**.

### Variables disponibles dans le modèle de corps

| Variable | Contenu |
| --- | --- |
| `{{lastMessage}}` | Dernier message de l'utilisateur (texte) |
| `{{messages}}` | Historique `[{ "role": "user" \| "assistant", "content": "..." }]` |
| `{{chatMessages}}` | Historique précédé du message `system`, au format OpenAI |
| `{{system}}` | Instructions système saisies dans l'interface |
| `{{conversationId}}` | Identifiant stable de la conversation (pratique pour la mémoire côté agent) |
| `{{model}}` | Modèle choisi dans le sélecteur |

Une valeur qui vaut exactement `"{{messages}}"` est remplacée par le tableau lui-même ; à l'intérieur d'une chaîne plus longue, la variable est insérée sous forme de texte. Sans modèle, le corps envoyé est :

```json
{ "message": "{{lastMessage}}", "messages": "{{messages}}", "conversationId": "{{conversationId}}" }
```

### Modes de réponse

| `response.mode` | Réponse attendue | Lecture |
| --- | --- | --- |
| `json` (défaut) | Un objet JSON | Texte lu à `response.path` |
| `text` | Texte brut, éventuellement en flux | Affiché tel quel, au fil de l'eau |
| `sse` | Server-Sent Events (`data: {...}`) | Chaque `data` lu à `response.path`, arrêt sur `[DONE]` |
| `ndjson` | Une ligne JSON par fragment | Chaque ligne lue à `response.path` |

`response.path` est un chemin à points : `data.reply`, `choices.0.message.content`… S'il est absent, Parley cherche le texte dans les champs courants (`reply`, `response`, `answer`, `output`, `text`, `content`, `message`, `choices.0.message.content`, etc.).

### Exemple 1 : agent qui répond en JSON

Votre API reçoit `{"message": "Bonjour", "sessionId": "abc"}` et répond `{"data": {"reply": "Salut !"}}`.

```json
{
  "id": "my-agent",
  "type": "custom",
  "label": "Mon agent",
  "url": "https://agent.example.com/api/chat",
  "headers": { "Authorization": "Bearer ${MY_AGENT_TOKEN}" },
  "body": { "message": "{{lastMessage}}", "sessionId": "{{conversationId}}" },
  "response": { "mode": "json", "path": "data.reply" }
}
```

### Exemple 2 : webhook d'un outil d'automatisation

```json
{
  "id": "workflow",
  "type": "custom",
  "label": "Workflow",
  "url": "https://automation.example.com/webhook/chat",
  "body": { "chatInput": "{{lastMessage}}", "sessionId": "{{conversationId}}" },
  "response": { "path": "output" }
}
```

### Exemple 3 : agent en streaming (SSE)

L'API émet `data: {"delta": "Bon"}`, `data: {"delta": "jour"}`, puis `data: [DONE]`.

```json
{
  "id": "streaming-agent",
  "type": "custom",
  "label": "Agent streaming",
  "url": "https://agent.example.com/api/stream",
  "body": { "messages": "{{chatMessages}}", "model": "{{model}}" },
  "response": { "mode": "sse", "path": "delta" }
}
```

### Sans fichier : une API personnalisée via `.env`

```env
CUSTOM_API_LABEL=Mon agent
CUSTOM_API_URL=https://agent.example.com/api/chat
CUSTOM_API_HEADERS={"Authorization":"Bearer xxx"}
CUSTOM_API_BODY={"message":"{{lastMessage}}","sessionId":"{{conversationId}}"}
CUSTOM_API_RESPONSE_MODE=json
CUSTOM_API_RESPONSE_PATH=data.reply
```

### Tester son API à la main

Parley expose une route de chat sans enregistrement ; pratique pour vérifier qu'un fournisseur répond :

```bash
curl -N http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"providerId":"my-agent","model":"default","messages":[{"role":"user","content":"Bonjour"}]}'
```

La réponse est un flux NDJSON : `{"type":"delta","text":"..."}`, puis `{"type":"done"}` ou `{"type":"error","message":"..."}`.

---

## Sécurité et partage

**Modes d'accès** :

| Mode | Quand | Effet |
| --- | --- | --- |
| Premier lancement | ni `ACCESS_CODE`, ni code enregistré, ni `OPEN_MODE` | Le premier visiteur choisit le code propriétaire |
| Privé | code choisi dans l'interface ou `ACCESS_CODE` | Code ou QR code obligatoire |
| Ouvert | `OPEN_MODE=true` | Tout le monde discute **et gère les connexions** : usage local uniquement |

> Sur un serveur public, ouvrez l'application juste après le déploiement pour choisir le code, ou définissez `ACCESS_CODE` dans `.env`.

En mode privé :

1. Le propriétaire saisit le code sur `/access` et obtient une session signée (`SESSION_TTL_HOURS`). Il peut changer un code choisi dans l'interface depuis l'écran Connexions.
2. Il génère un QR code. Le lien `/join?t=…` contient un jeton HMAC-SHA256 signé avec le secret du serveur, avec une date d'expiration.
3. Le téléphone qui scanne reçoit un cookie de session invité, `HttpOnly`, qui expire en même temps que le lien. Les invités ouvrent leurs propres sessions, sans voir celles des autres, ni gérer les connexions, ni créer de liens.
4. Pour déconnecter tout le monde et invalider tous les liens, changez `AUTH_SECRET` (ou supprimez `data/secret.key`) et redémarrez. Les clés enregistrées devront alors être ressaisies.

Autres protections :

- clés API et URLs des fournisseurs uniquement côté serveur ; les testeurs ne reçoivent que les noms des fournisseurs et des modèles ;
- clés et en-têtes enregistrés depuis l'interface chiffrés (AES-256-GCM), code propriétaire haché (scrypt) ;
- validation de chaque requête (`zod`) : rôles, longueur des messages, taille de l'historique, fournisseur et modèle autorisés ;
- limitation du débit par appareil (ou par IP) et plafond global ; 5 essais de code d'accès par 10 minutes ;
- comparaison du code en temps constant, redirections limitées aux chemins internes ;
- réponses Markdown rendues sans `innerHTML`, liens limités à `http(s)` ;
- en-têtes `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.

> La limitation du débit est en mémoire : elle convient à une instance unique. Pour plusieurs instances, remplacez `src/lib/security/rate-limit.ts` par un stockage partagé (Redis par exemple).

---

## Docker

```bash
cp .env.example .env          # configurez vos clés
docker compose up -d --build  # http://localhost:3000
docker compose logs -f        # suivre les logs
docker compose down           # arrêter
```

- L'image utilise la sortie `standalone` de Next.js : seul le serveur compilé est copié, exécuté par un utilisateur non root, avec un healthcheck sur `/api/health`.
- Le dossier `./config` est monté en lecture seule dans le conteneur : placez-y `providers.json`.
- Le volume Docker `parley-data` (monté sur `/app/data`) garde les sessions, les connexions et le code entre deux redémarrages. Sauvegarde : `docker compose cp parley:/app/data ./sauvegarde`.
- Image prête à l'emploi publiée à chaque version : `ghcr.io/haryjo/parley:latest`.
- Le port publié se règle avec `PORT` dans `.env`.
- Pour joindre un serveur de modèles qui tourne sur la machine hôte (Ollama, LM Studio), utilisez `http://host.docker.internal:<port>`.

---

## Déploiement

**Sur un serveur (VPS) avec Docker**

1. Copiez le projet, créez `.env` avec `ACCESS_CODE`, `AUTH_SECRET` et `PUBLIC_URL=https://chat.votre-domaine.com`.
2. `docker compose up -d --build`.
3. Placez un reverse proxy HTTPS devant (Caddy, Traefik, nginx), puis `TRUST_PROXY=true`.

Exemple minimal avec Caddy :

```
chat.votre-domaine.com {
  reverse_proxy localhost:3000
}
```

Avec nginx, gardez le streaming actif : `proxy_buffering off;` (Parley envoie déjà `X-Accel-Buffering: no`).

**Sur une plateforme Node.js** (Railway, Render, Fly.io, Dokploy, Coolify…) : déployez le dépôt tel quel avec le `Dockerfile`, ou avec `npm run build` puis `npm start`, et renseignez les variables d'environnement dans l'interface de la plateforme.

**Sur Vercel** : l'application fonctionne, mais la limitation du débit en mémoire n'est pas partagée entre les fonctions et les réponses longues dépendent de la durée maximale des fonctions de votre offre.

---

## Partie développeur

### Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement sur http://localhost:3000 |
| `npm run build` | Build de production (sortie `standalone`) |
| `npm start` | Serveur de production après build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Vérification TypeScript |

Pour tester depuis un téléphone pendant le développement : `npm run dev -- -H 0.0.0.0` et `PUBLIC_URL=http://<ip-locale>:3000`.

### Structure

```
src/
├── app/
│   ├── page.tsx              Playground (sessions, aperçu, réglages)
│   ├── access/               Page d'accès (code du propriétaire)
│   ├── setup/                Premier lancement (choix du code)
│   ├── join/route.ts         Cible du QR code : jeton → cookie de session
│   └── api/
│       ├── sessions/         Liste, création, lecture, mise à jour, suppression
│       │   └── [id]/messages Envoi d'un message, réponse en flux NDJSON
│       ├── connections/      Connexions : liste, ajout, modification, test, modèles
│       ├── setup/route.ts    Enregistrement du code au premier lancement
│       ├── chat/route.ts     Chat sans enregistrement (tests avec curl)
│       ├── share/route.ts    Lien de partage + QR code SVG
│       ├── access/route.ts   Connexion, déconnexion, changement de code
│       └── health/route.ts   Sonde de santé
├── components/
│   ├── workspace/            Workspace, sessions, connexions, réglages, dialogues
│   ├── chat/                 ChatScreen (bulles, saisie), Markdown
│   └── Avatar, Brand, ThemeToggle
├── lib/
│   ├── config.ts             Lecture des variables d'environnement
│   ├── validation.ts         Schémas zod des requêtes
│   ├── providers/            Fournisseurs (openai, anthropic, custom, demo) + registre
│   ├── connections/          Connexions enregistrées depuis l'interface (chiffrées)
│   ├── sessions/             Stockage des sessions (fichiers JSON) et droits de lecture
│   ├── chat/                 Historique envoyé au modèle, streaming, rate limiting
│   ├── security/             Jetons, code propriétaire, chiffrement, session, rate limiting
│   └── client/               Code navigateur (appels API, formats de date)
├── proxy.ts                  Protection des pages et de l'API en mode privé
└── styles/globals.css        Thème et styles
config/providers.example.json Exemple de configuration multi-fournisseurs
```

Interface : police [Inter](https://rsms.me/inter/), icônes [Phosphor](https://phosphoricons.com), couleur principale `#6852D6`, définie avec les autres couleurs en variables CSS en haut de `globals.css`.

### API des sessions

| Méthode | Route | Rôle |
| --- | --- | --- |
| `GET` | `/api/sessions` | Sessions visibles, les plus récentes d'abord |
| `POST` | `/api/sessions` | Ouvre une session `{ providerId, model, system?, testerName? }` |
| `GET` | `/api/sessions/:id` | Session complète avec ses messages |
| `PATCH` | `/api/sessions/:id` | `{ title?, system?, providerId?, model? }` |
| `DELETE` | `/api/sessions/:id` | Supprime la session |
| `POST` | `/api/sessions/:id/messages` | `{ content }` ou `{ regenerate: true }`, réponse en NDJSON |

### API des connexions (propriétaire)

| Méthode | Route | Rôle |
| --- | --- | --- |
| `GET` | `/api/connections` | Toutes les connexions (secrets masqués) et la liste des modèles |
| `POST` | `/api/connections` | Ajoute une connexion |
| `PATCH` | `/api/connections/:id` | Modifie, ou `{ enabled }` pour activer / désactiver |
| `DELETE` | `/api/connections/:id` | Supprime |
| `POST` | `/api/connections/test` | Teste une configuration `{ connection, id? }` sans l'enregistrer |
| `POST` | `/api/connections/models` | Liste les modèles proposés par l'API |

### Fonctionnement d'un message

1. L'interface envoie `POST /api/sessions/:id/messages` avec le texte.
2. La route vérifie la session et les droits, applique le rate limiting, enregistre le message puis appelle `provider.stream()` avec l'historique.
3. Chaque fragment de texte est renvoyé en NDJSON ; à la fin (ou à l'interruption), la réponse est enregistrée dans la session.
4. Si l'utilisateur arrête ou quitte la page, la requête vers le fournisseur est annulée (`AbortSignal`).

### Ajouter un nouveau type de fournisseur

Si l'API n'est ni compatible OpenAI ni couverte par le type `custom`, ajoutez un type dédié :

1. Créez `src/lib/providers/mon-api.ts` qui retourne un `ChatProvider` :

   ```ts
   import { assertOk } from "./errors";
   import { readSse, tryParseJson } from "./stream";
   import type { ChatProvider } from "./types";

   export function createMonApiProvider(options: { id: string; label: string; apiKey: string; models: string[] }): ChatProvider {
     return {
       id: options.id,
       label: options.label,
       type: "custom",
       models: options.models,
       defaultModel: options.models[0],
       async *stream({ model, messages, system, signal }) {
         const res = await fetch("https://api.mon-api.com/v1/generate", {
           method: "POST",
           signal,
           headers: { "Content-Type": "application/json", "X-Api-Key": options.apiKey },
           body: JSON.stringify({ model, system, messages, stream: true }),
         });
         await assertOk(res, options.label);
         for await (const { data } of readSse(res.body!)) {
           const chunk = tryParseJson(data) as { token?: string } | undefined;
           if (chunk?.token) yield chunk.token;
         }
       },
     };
   }
   ```

2. Dans `src/lib/providers/registry.ts`, ajoutez une variante au schéma `providerSchema`, un cas dans `build()` et, si besoin, une lecture de variables dans `fromEnv()`.
   Pour le rendre configurable depuis l'interface, ajoutez aussi le type à `src/lib/connections/schema.ts`, à `configFromConnection()` et au formulaire `ConnectionDialog.tsx`.
3. Ajoutez le type à `ProviderType` dans `types.ts` et documentez les variables dans `.env.example`.

`stream()` doit seulement produire des morceaux de texte : le streaming vers le navigateur, l'enregistrement, les erreurs, l'annulation et le délai maximal sont gérés par `src/lib/chat/stream-response.ts`.

### Conventions

- TypeScript strict, App Router, composants serveur par défaut ; `"use client"` uniquement pour l'interactivité.
- Aucun secret dans le code client : tout ce qui touche aux fournisseurs vit dans `src/lib/providers` et n'est importé que côté serveur.
- Commits au format conventionnel (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`).

---

## Licence

MIT
