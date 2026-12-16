<img src="docs/logo.svg" width="64" alt="Logo Luette" />

# Luette

[English version](README.md)

![Espace propriétaire : sessions, conversations par testeur, aperçu en direct](docs/screenshot-desktop.png)

**Luette** est un playground pour tester des chats IA, un peu comme Expo Go pour les apps : vous créez une **session de test** reliée à un assistant (une connexion et un modèle : votre agent, un LLM, Ollama…), vous la partagez par QR code, chacun la teste de son côté, et vous relisez les conversations de chaque testeur.

Le nom vient de la *luette*, la petite partie au fond de la gorge qui aide à parler.

- Plusieurs sessions en parallèle, chacune avec son assistant, son QR code et son code PIN facultatif
- Conversations regroupées par testeur, relues en direct
- Les testeurs ne voient qu'un nom d'assistant : ni le modèle, ni la connexion, ni les instructions
- Aperçu du chat dans un cadre téléphone ou bureau, style messagerie, mobile d'abord, thème sombre et clair
- Plusieurs fournisseurs et modèles, sélectionnables en pleine conversation
- Connexions configurées depuis l'interface, en trois familles : modèles (OpenAI, Anthropic, Gemini, Mistral, Ollama…), agents (LangGraph, CrewAI, n8n) et API HTTP, avec bouton **Tester**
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
git clone https://github.com/haryjo/luette.git
cd luette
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

### Le principe

| Élément | Rôle |
| --- | --- |
| **Connexion** | Une API : clé OpenAI ou Anthropic, Ollama, votre agent HTTP… |
| **Session de test** | Un assistant (connexion + modèle + instructions + message d'accueil) partagé par QR code |
| **Conversation** | Un échange entre un testeur et l'assistant ; chaque testeur peut en ouvrir plusieurs |

Exemple : une session « SmartDesk recette » reliée à l'API de votre agent, une autre « Test Ollama » reliée à llama3.2. Chacune a son QR code ; les personnes qui scannent l'une ne voient pas l'autre.

### Côté propriétaire (sur ordinateur)

| Zone | Contenu |
| --- | --- |
| Gauche | Les sessions : statut (ouverte, fermée), PIN, nombre de testeurs et de conversations |
| Milieu | Les conversations de la session, **regroupées par testeur** (Fara, Testeur 2…) |
| Droite | La conversation choisie dans un aperçu **téléphone** ou **bureau** |

1. **Nouvelle** : nom de la session, nom de l'assistant affiché aux testeurs, connexion et modèle, message d'accueil, instructions système, code PIN oui ou non.
2. **Partager** : QR code, lien à copier, code PIN, durée de validité du lien (1 heure à 30 jours).
3. Les testeurs scannent, saisissent le PIN si besoin et leur prénom (facultatif), puis discutent.
4. Leurs conversations apparaissent au milieu, mises à jour toutes les 10 secondes ; une conversation ouverte se met à jour en direct, en lecture seule.
5. **Tester** : vous discutez vous-même avec l'assistant, exactement comme un testeur.

**Paramètres** permet de modifier la session, de la **fermer** (plus personne n'entre ni n'écrit, les conversations restent) ou de la supprimer. Dans **Partager**, « Révoquer » invalide tous les QR codes déjà envoyés et déconnecte tous les testeurs.

Sur téléphone, le propriétaire navigue de la liste des sessions à une session puis à une conversation.

### Côté testeur

<p align="center">
  <img src="docs/screenshot-join.png" width="240" alt="Entrée avec code PIN">
  <img src="docs/screenshot-mobile.png" width="240" alt="Testeur sur téléphone">
</p>

Après le scan, le testeur arrive sur une page avec le nom de l'assistant, saisit le code PIN (si la session en demande un) et son prénom (sinon il devient « Testeur 3 »). Il voit ensuite **uniquement ses conversations** dans cette session, peut en ouvrir de nouvelles et reprendre les anciennes, depuis le même téléphone, jusqu'à l'expiration du lien.

> Pour un test sur le même réseau Wi‑Fi, définissez `PUBLIC_URL` avec l'adresse IP locale de votre machine (par exemple `http://192.168.1.20:3000`), sinon le QR code pointera vers `localhost`, inaccessible depuis un téléphone.

### Où sont stockées les données ?

Tout est dans `DATA_DIR` (par défaut `data/`), sans base de données à installer :

| Fichier | Contenu |
| --- | --- |
| `spaces/<id>/space.json` | Une session de test (PIN chiffré) |
| `spaces/<id>/conversations/*.json` | Les conversations de cette session |
| `connections.json` | Connexions ajoutées depuis l'interface (clés et en-têtes chiffrés) |
| `settings.json` | Code propriétaire (haché avec scrypt) |
| `secret.key` | Secret du serveur, généré au premier lancement si `AUTH_SECRET` est vide |

Avec Docker, ce dossier est dans le volume `luette-data`. Sauvegardez-le et gardez-le privé : sans `secret.key`, les clés enregistrées ne peuvent plus être déchiffrées (il faut alors les ressaisir). Pour un usage intensif, remplacez `src/lib/sessions/store.ts` par une base de données.

---

## Connexions depuis l'interface

**Connexions** (en bas de la barre latérale sur ordinateur, en-tête sur téléphone) est réservé au propriétaire. Une connexion appartient à l'une de trois familles :

- **Modèle (LLM)** : choisissez le fournisseur par son logo (OpenAI, Anthropic, Gemini, Mistral, Groq, DeepSeek, OpenRouter, Ollama, LM Studio) ou « Autre » pour toute API compatible OpenAI. Le bouton **Récupérer** interroge l'API pour proposer la liste des modèles. Anthropic utilise son propre protocole, les autres celui d'OpenAI : Luette choisit le bon tout seul.
- **Agent** : trois champs suffisent, Luette construit la requête.
  | Agent | Adresse | Clé | Option |
  | --- | --- | --- | --- |
  | **LangGraph** | serveur `langgraph dev` (port 2024) ou déploiement LangSmith ; appel à `/runs/wait` avec tout l'historique | clé LangSmith, en-tête `X-Api-Key` (facultative en local) | assistant ou nom du graphe (`agent` par défaut) |
  | **CrewAI** | URL du crew déployé (AMP) ; Luette appelle `/kickoff` puis suit `/status/{kickoff_id}` jusqu'au résultat (`result.output`), avec une bulle d'attente | Bearer token de l'onglet Status | nom de l'input qui reçoit le message (`message` par défaut) |
  | **n8n** | URL de production du nœud Chat Trigger ; envoie `chatInput` et `sessionId` (= la conversation, pour la mémoire) | en-tête `Authorization` si le trigger est protégé | |

  Le lien **Personnaliser la requête et la réponse** ouvre la configuration complète, préremplie, pour l'adapter.
- **API** : URL, méthode, en-têtes, corps JSON avec des variables insérables en un clic, format de réponse et chemin du texte (voir [plus bas](#brancher-une-api-de-chat-personnalisée)).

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
| `SHARE_TTL_HOURS` / `SHARE_MAX_TTL_HOURS` | `24` / `720` | Durée par défaut et maximale du lien (QR code) d'une session |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SECONDS` | `20` / `60` | Messages autorisés par appareil et par fenêtre |
| `RATE_LIMIT_GLOBAL_MAX` | `300` | Plafond pour toute l'instance sur la même fenêtre |
| `MAX_INPUT_CHARS` | `4000` | Longueur maximale d'un message |
| `MAX_HISTORY_MESSAGES` | `40` | Nombre de messages d'historique envoyés au modèle |
| `UPSTREAM_TIMEOUT_SECONDS` | `90` | Délai maximal d'une réponse du fournisseur |
| `TRUST_PROXY` | `false` | Faire confiance à `X-Forwarded-For` (derrière un reverse proxy) |
| `PROVIDERS_CONFIG` | `config/providers.json` | Fichier de configuration des fournisseurs |
| `ENABLE_DEMO_PROVIDER` | `false` | Garder le modèle démo à côté des vrais fournisseurs |
| `DATA_DIR` | `data` | Sessions, connexions, code propriétaire, secret |
| `MAX_CONVERSATION_MESSAGES` | `200` | Nombre maximal de messages par conversation |
| `MAX_CONCURRENT_REPLIES` | `20` | Réponses générées en même temps, tous testeurs confondus |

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

Luette envoie une requête `POST` (ou `PUT`) dont le corps est construit à partir d'un **modèle JSON**, puis lit la réponse selon un **mode**.

### Variables disponibles dans le modèle de corps

| Variable | Contenu |
| --- | --- |
| `{{lastMessage}}` | Dernier message de l'utilisateur (texte) |
| `{{messages}}` | Historique `[{ "role": "user" \| "assistant", "content": "..." }]` |
| `{{chatMessages}}` | Historique précédé du message `system`, au format OpenAI |
| `{{system}}` | Instructions système saisies dans l'interface |
| `{{conversationId}}` | Identifiant stable de la conversation (pratique pour la mémoire côté agent) |
| `{{userName}}` | Prénom du testeur (ou « Testeur 3 »), par exemple pour un nom de client |
| `{{messageId}}` | Identifiant unique de chaque envoi, pour une clé anti-doublon |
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

`response.path` est un chemin à points : `data.reply`, `choices.0.message.content`… S'il est absent, Luette cherche le texte dans les champs courants (`reply`, `response`, `answer`, `output`, `text`, `content`, `message`, `choices.0.message.content`, etc.).

- Un **index négatif** prend un élément depuis la fin d'une liste : `replies.-1.content` est le contenu de la dernière réponse.
- Plusieurs chemins séparés par `|` sont essayés dans l'ordre : `reply | message`.

En mode JSON, deux options rendent l'affichage plus lisible :

| Option | Rôle | Exemple |
| --- | --- | --- |
| `response.template` | Compose le message avec plusieurs champs (remplace `path`) | `{{replies.-1.content}}\n\nTicket {{reference}}` |
| `response.fallback` | Message affiché quand l'API répond **sans texte**, au lieu d'une erreur rouge | `Merci, votre message est bien reçu (ticket {{reference}}).` |

`fallback` sert aux API qui ne répondent pas toujours tout de suite : demande transmise à un humain, proposition en attente de validation… Quand il est défini et que la réponse extraite est **identique à la précédente** de la conversation (une API qui renvoie tout le fil sans rien de nouveau), c'est aussi `fallback` qui s'affiche.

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

### Réponses différées (validation par un humain)

Certaines API ne répondent pas tout de suite : un agent valide ou écrit la réponse, parfois des minutes plus tard. Avec l'option **Réponse différée** (`deferred`), Luette affiche une bulle d'attente, puis la vraie réponse dès qu'elle est envoyée, sans erreur ni message de remplacement.

| Champ | Rôle |
| --- | --- |
| `deferred.when` | `empty` : attendre seulement si la première réponse est vide ; `always` : ignorer la première réponse (une suggestion non validée, par exemple) et attendre la réponse envoyée |
| `deferred.url` | Adresse interrogée en `GET`, remplie avec les champs de la première réponse : `https://…/tickets/{{reference}}`. Les en-têtes de la connexion sont réutilisés |
| `deferred.path` | Chemin de la réponse dans ce suivi. `liste[champ=valeur]` ou `liste[champ!=valeur]` filtre une liste : `messages[sender!=CUSTOMER].-1.content` |
| `deferred.intervalSeconds` | Fréquence de vérification (5 s par défaut) |
| `deferred.timeoutMinutes` | Abandon au bout de ce délai (24 h par défaut) |

Pendant l'attente, `response.fallback` sert de texte sous la bulle (« Votre message est transmis à un conseiller »). Luette vérifie l'adresse de suivi **quand quelqu'un regarde la conversation** (le testeur ou vous), au plus une fois par intervalle : rien à installer, rien de perdu si le serveur redémarre. Dès que le texte trouvé change par rapport à l'envoi, il devient la réponse. Si le testeur écrit à nouveau pendant l'attente, la nouvelle question remplace l'attente précédente.

### Exemple 4 : outil de tickets (SAV) avec validation par un agent

L'API crée un ticket par conversation et renvoie le ticket complet. La proposition de l'IA (`replies`) n'est pas montrée au testeur : Luette attend la réponse réellement envoyée par l'agent, qui s'ajoute aux `messages` du ticket.

```json
{
  "id": "helpdesk",
  "type": "custom",
  "label": "Helpdesk",
  "url": "http://host.docker.internal:8000/api/v1/tickets",
  "headers": { "X-Api-Key": "${HELPDESK_API_KEY}" },
  "body": {
    "content": "{{lastMessage}}",
    "conversation_id": "luette-{{conversationId}}",
    "customer_name": "{{userName}}",
    "message_id": "{{messageId}}"
  },
  "response": {
    "mode": "json",
    "path": "replies.-1.content",
    "fallback": "Votre message est transmis à un conseiller (ticket {{reference}})."
  },
  "deferred": {
    "when": "always",
    "url": "http://host.docker.internal:8000/api/v1/tickets/{{reference}}",
    "path": "messages[sender!=CUSTOMER].-1.content",
    "intervalSeconds": 5
  }
}
```

Chaque conversation Luette devient un ticket, et chaque message du testeur un message de ce ticket : tout est visible dans la boîte de réception de l'outil.

### Sans fichier : une API personnalisée via `.env`

```env
CUSTOM_API_LABEL=Mon agent
CUSTOM_API_URL=https://agent.example.com/api/chat
CUSTOM_API_HEADERS={"Authorization":"Bearer xxx"}
CUSTOM_API_BODY={"message":"{{lastMessage}}","sessionId":"{{conversationId}}"}
CUSTOM_API_RESPONSE_MODE=json
CUSTOM_API_RESPONSE_PATH=data.reply
# Facultatif : CUSTOM_API_RESPONSE_TEMPLATE et CUSTOM_API_RESPONSE_FALLBACK
```

### Tester son API à la main

Luette expose une route de chat sans enregistrement ; pratique pour vérifier qu'un fournisseur répond :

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

1. **Le propriétaire** se connecte sur `/access` avec son code et obtient un cookie signé (`SESSION_TTL_HOURS`). Lui seul gère les connexions, les sessions et relit toutes les conversations. Il peut changer un code choisi dans l'interface depuis l'écran Connexions.
2. **Le QR code** d'une session contient un lien `/join?t=…` : un jeton HMAC-SHA256 qui désigne **une seule session**, avec une date d'expiration et la « version d'accès » de la session.
3. **Le code PIN** (6 chiffres, au choix par session) est demandé après le scan. Il est chiffré sur le serveur et protégé contre les essais en série : 5 essais par appareil et 50 par session toutes les 10 minutes.
4. **Le testeur** reçoit un cookie `HttpOnly` valable pour cette session seulement, jusqu'à l'expiration du lien. Toutes ses requêtes sont vérifiées côté serveur : il ne peut lire ni écrire que ses propres conversations, et ne voit jamais le modèle, la connexion ni les instructions.
5. **Fermer** une session bloque immédiatement l'entrée et l'écriture. **Révoquer** change la version d'accès : tous les liens envoyés et tous les testeurs connectés sont invalidés, et un nouveau PIN est tiré.
6. Pour tout invalider d'un coup (propriétaire compris), changez `AUTH_SECRET` (ou supprimez `data/secret.key`) et redémarrez. Les clés enregistrées devront alors être ressaisies.

Autres protections :

- clés API et URLs des fournisseurs uniquement côté serveur ; les testeurs ne reçoivent que les noms des fournisseurs et des modèles ;
- clés et en-têtes enregistrés depuis l'interface chiffrés (AES-256-GCM), code propriétaire haché (scrypt) ;
- validation de chaque requête (`zod`) : rôles, longueur des messages, taille de l'historique, fournisseur et modèle autorisés ;
- limitation du débit par testeur et plafond global ; nombre maximal de réponses générées en même temps (`MAX_CONCURRENT_REPLIES`) pour protéger vos API et votre facture ;
- 5 essais de code d'accès par 10 minutes ;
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
- Le volume Docker `luette-data` (monté sur `/app/data`) garde les sessions, les connexions et le code entre deux redémarrages. Sauvegarde : `docker compose cp luette:/app/data ./sauvegarde`.
- Image prête à l'emploi publiée à chaque version : `ghcr.io/haryjo/luette:latest`.
- Le port publié se règle avec `PORT` dans `.env`.
- Pour joindre un serveur de modèles qui tourne sur la machine hôte (Ollama, LM Studio), utilisez `http://host.docker.internal:<port>`.

**Dokploy ou autre serveur avec reverse proxy** : utilisez `docker-compose.dokploy.yml`. Il ne publie aucun port sur la machine (le port 3000 y est souvent déjà pris, par Dokploy lui-même) : le proxy joint le conteneur par le réseau Docker. Dans Dokploy, mettez ce fichier comme *Compose Path*, ajoutez le domaine dans l'onglet *Domains* (service `luette`, port 3000), et dans *Environment* : `PUBLIC_URL`, `TRUST_PROXY=true`, `ACCESS_CODE`.

**Venir de Parley (ancien nom, avant la 1.8.0)** : le volume s'appelait `parley-data`. Pour garder sessions, connexions et code, copiez-le une fois dans le nouveau (remplacez `chat` par le nom du dossier du projet) :

```bash
docker compose down --remove-orphans
docker volume create chat_luette-data
docker run --rm -v chat_parley-data:/from -v chat_luette-data:/to alpine sh -c "cp -a /from/. /to/"
docker compose up -d --build
```

Les clés chiffrées restent lisibles. Il faut seulement se reconnecter une fois, et les testeurs rescannent le QR code.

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

Avec nginx, gardez le streaming actif : `proxy_buffering off;` (Luette envoie déjà `X-Accel-Buffering: no`).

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
│   ├── page.tsx              Espace propriétaire (sessions, conversations, aperçu)
│   ├── access/               Connexion du propriétaire
│   ├── setup/                Premier lancement (choix du code)
│   ├── join/                 Page d'arrivée du QR code (PIN, prénom)
│   ├── t/[id]/               Application du testeur pour une session
│   └── api/
│       ├── spaces/           Sessions de test, invitation, révocation, conversations, messages
│       ├── join/route.ts     Entrée d'un testeur (lien signé + PIN)
│       ├── connections/      Connexions : liste, ajout, modification, test, modèles
│       ├── access/, setup/   Code propriétaire
│       ├── chat/route.ts     Chat sans enregistrement (propriétaire, tests avec curl)
│       └── health/route.ts   Sonde de santé
├── components/
│   ├── workspace/            Espace propriétaire, sessions, conversations, connexions, dialogues
│   ├── tester/               Application du testeur
│   ├── chat/                 ChatScreen, useConversation, Markdown
│   └── Avatar, Brand, ThemeToggle
├── lib/
│   ├── spaces/               Sessions de test et conversations (fichiers JSON), droits d'accès
│   ├── providers/            Fournisseurs (openai, anthropic, custom, demo) + registre
│   ├── connections/          Connexions enregistrées depuis l'interface (chiffrées)
│   ├── chat/                 Historique, streaming, rate limiting, réponses simultanées
│   ├── security/             Jetons, code propriétaire, chiffrement, cookies
│   └── client/               Code navigateur (appels API, formats de date)
├── proxy.ts                  Redirection rapide vers /access en mode privé
└── styles/globals.css        Thème et styles
```

Interface : police [Inter](https://rsms.me/inter/), icônes [Phosphor](https://phosphoricons.com), couleur principale orange `#FF6A2B` (texte foncé `#1B0E05` dessus) et accent indigo `#6D6AFF`, définies avec les autres couleurs en variables CSS en haut de `globals.css`. Avatars dessinés par Luette (`src/components/Avatar.tsx`) : une teinte douce et une forme géométrique pour les assistants, une silhouette pour les testeurs.

### API des sessions de test

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/spaces` | propriétaire | Liste / création `{ name, assistantName, providerId, model, welcome?, system?, pinRequired? }` |
| `GET` / `PATCH` / `DELETE` | `/api/spaces/:id` | propriétaire | Détail (PIN compris), modification (`open`, `pinRequired`, `regeneratePin`…), suppression |
| `POST` | `/api/spaces/:id/invite` | propriétaire | Lien, QR code SVG et PIN `{ hours? }` |
| `POST` | `/api/spaces/:id/revoke` | propriétaire | Invalide tous les liens et testeurs, nouveau PIN |
| `POST` | `/api/join` | testeur | Entre dans la session `{ t, name?, pin? }` |
| `GET` / `POST` | `/api/spaces/:id/conversations` | les deux | Conversations visibles / nouvelle conversation |
| `GET` / `PATCH` / `DELETE` | `/api/spaces/:id/conversations/:cid` | les deux | Lecture, renommage, suppression |
| `POST` | `/api/spaces/:id/conversations/:cid/messages` | auteur | `{ content }` ou `{ regenerate: true }`, réponse en NDJSON |

Le modèle, la connexion et les instructions viennent toujours de la session côté serveur, jamais du navigateur.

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

1. L'interface envoie `POST /api/spaces/:id/conversations/:cid/messages` avec le texte.
2. La route vérifie l'accès (propriétaire ou cookie testeur de cette session), que l'appelant est l'auteur de la conversation, applique le rate limiting et la limite de réponses simultanées, enregistre le message puis appelle `provider.stream()` avec l'historique.
3. Chaque fragment de texte est renvoyé en NDJSON ; à la fin (ou à l'interruption), la réponse est enregistrée dans la conversation.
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

MIT. Les logos des services viennent de [@lobehub/icons](https://github.com/lobehub/lobe-icons) (MIT) ; noms et logos appartiennent à leurs propriétaires et servent seulement à identifier chaque service.
