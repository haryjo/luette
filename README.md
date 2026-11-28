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

## Fournisseurs LLM

Un fournisseur apparaît dans le sélecteur dès que sa clé ou son URL est définie. La liste des modèles est séparée par des virgules ; le premier est celui par défaut.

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

