# webhooks

Opérations liées aux webhooks

## Lister les derniers webhooks envoyés

`GET /webhooks`

Renvoie les trois derniers webhooks envoyés pour cet évènement, du plus récent au plus ancien. Chaque élément est la charge utile (payload) envoyée. Un `event_type` absent ou inconnu répond 404.

| Paramètre | Où | Type | Obligatoire | Description |
|---|---|---|---|---|
| `event_type` | query | string | oui | Nom de l'évènement à avoir |

Exemple de requête :

```bash
curl -X GET "https://app.ciklik.co/api/v3/webhooks?event_type=created_subscription" \
  -H "Authorization: Bearer $CIKLIK_API_TOKEN" \
  -H "Accept: application/json"
```

Réponse 200 :

```json
{
  "data": [
    {}
  ]
}
```

Erreurs : 401 (Authentification requise (jeton absent ou invalide)), 403 (Accès interdit), 404 (Paramètre `event_type` absent ou nom d'évènement inconnu), 429 (Limite de débit atteinte (200 requêtes par minute, comptées par adresse IP).).

## Ajouter un webhook

`POST /webhooks`

Enregistre l'adresse appelée pour un type d'évènement. Il n'y a qu'une adresse par type d'évènement : un nouvel enregistrement remplace l'adresse précédente pour ce type, y compris celle posée par le module PrestaShop.
La réponse renvoie le site, enveloppé dans `data`, avec la liste des webhooks actifs.

Exemple de requête :

```bash
curl -X POST "https://app.ciklik.co/api/v3/webhooks" \
  -H "Authorization: Bearer $CIKLIK_API_TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"event_type":"created_subscription","hook_url":"https://example.com"}'
```

Réponse 200 :

```json
{
  "data": {
    "id": 1,
    "name": "string",
    "host": "string",
    "paymentMethods": [
      {
        "id": 1,
        "name": {
          "fr": "string"
        },
        "description": {
          "fr": "string"
        },
        "class_key": "MollieCreditCard",
        "gateway_id": 1,
        "created_at": "string",
        "updated_at": "string",
        "deleted_at": "string",
        "checkout_manager": "string",
        "need_payable": true,
        "pivot": {
          "tenant_id": 1,
          "payment_method_id": 1,
          "created_at": "string",
          "updated_at": "string"
        }
      }
    ],
    "webhooks": {},
    "metadata": {}
  }
}
```

Erreurs : 401 (Authentification requise (jeton absent ou invalide)), 403 (Accès interdit), 422 (Erreur de validation (`event_type` inconnu, `hook_url` absente, mal formée ou non publique)), 429 (Limite de débit atteinte (200 requêtes par minute, comptées par adresse IP).).

## Supprimer un webhook

`DELETE /webhooks`

Retire l'adresse enregistrée pour ce type d'évènement. La réponse renvoie le site, enveloppé dans `data`.

Exemple de requête :

```bash
curl -X DELETE "https://app.ciklik.co/api/v3/webhooks" \
  -H "Authorization: Bearer $CIKLIK_API_TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"event_type":"created_subscription"}'
```

Réponse 200 :

```json
{
  "data": {
    "id": 1,
    "name": "string",
    "host": "string",
    "paymentMethods": [
      {
        "id": 1,
        "name": {
          "fr": "string"
        },
        "description": {
          "fr": "string"
        },
        "class_key": "MollieCreditCard",
        "gateway_id": 1,
        "created_at": "string",
        "updated_at": "string",
        "deleted_at": "string",
        "checkout_manager": "string",
        "need_payable": true,
        "pivot": {
          "tenant_id": 1,
          "payment_method_id": 1,
          "created_at": "string",
          "updated_at": "string"
        }
      }
    ],
    "webhooks": {},
    "metadata": {}
  }
}
```

Erreurs : 401 (Authentification requise (jeton absent ou invalide)), 403 (Accès interdit), 422 (Erreur de validation), 429 (Limite de débit atteinte (200 requêtes par minute, comptées par adresse IP).).

## Lister les envois de webhook

`GET /webhooks/deliveries`

Journal des envois de webhook du site, du plus récent au plus ancien, 20 par page (`meta.total` donne le total). Les envois sont conservés 20 jours, puis purgés.
Chaque envoi donne son statut : `delivered` (réponse 2xx), `http_error` (autre code HTTP), `unreachable` (aucune réponse, adresse refusée) ou `pending` (renvoi demandé, pas encore tenté). Ni le contenu envoyé ni la réponse du serveur ne sont rendus : `GET /webhooks` donne le contenu des derniers envois d'un évènement.
Pour rattraper des webhooks manqués : filtrer les envois en échec sur la période, puis renvoyer chacun avec `POST /webhooks/deliveries/{id}/redeliver`.

| Paramètre | Où | Type | Obligatoire | Description |
|---|---|---|---|---|
| `filter[status]` | query | string | non | Filtrer par statut de l'envoi |
| `filter[event_type]` | query | string | non | Filtrer par évènement (mêmes valeurs que `event_type` de `GET /webhooks`) |
| `filter[created_at_after]` | query | string | non | Envois créés à partir de cette date (incluse) |
| `filter[created_at_before]` | query | string | non | Envois créés avant cette date (exclue) |
| `page` | query | integer | non |  |

Exemple de requête :

```bash
curl -X GET "https://app.ciklik.co/api/v3/webhooks/deliveries" \
  -H "Authorization: Bearer $CIKLIK_API_TOKEN" \
  -H "Accept: application/json"
```

Réponse 200 :

```json
{
  "data": [
    {
      "id": 1,
      "event_type": "updated_subscription",
      "model_id": 1,
      "status": "delivered",
      "http_code": 1,
      "attempt": 1,
      "redelivery_of_id": 1,
      "created_at": "2026-10-12T10:00:00+02:00"
    }
  ],
  "links": {},
  "meta": {
    "current_page": 1,
    "from": 1,
    "last_page": 1,
    "links": [
      {
        "url": "string",
        "label": "string",
        "active": true
      }
    ],
    "path": "string",
    "per_page": 1,
    "to": 1,
    "total": 1
  }
}
```

Erreurs : 400 (Filtre hors liste), 401 (Authentification requise (jeton absent ou invalide)), 403 (Accès interdit), 422 (Valeur de filtre invalide), 429 (Limite de débit atteinte (200 requêtes par minute, comptées par adresse IP).).

## Renvoyer un envoi de webhook

`POST /webhooks/deliveries/{id}/redeliver`

Renvoie un envoi du journal (`GET /webhooks/deliveries`) avec son contenu d'origine, tel qu'il a été envoyé (le corps n'est pas recalculé depuis l'état actuel de l'objet), vers l'adresse enregistrée aujourd'hui pour cet évènement. La requête envoyée a la même forme que l'envoi d'origine.
Le renvoi est mis en file : la réponse `202` donne l'identifiant du nouvel envoi (statut `pending`), lié par `redelivery_of_id` à l'envoi d'origine (le premier envoi, même quand on renvoie un renvoi) ; son statut se lit ensuite dans `GET /webhooks/deliveries`.
Garde-fous : un envoi d'un autre site, inconnu ou purgé (plus de 20 jours) répond `404` ; un même envoi d'origine (renvois compris) n'est renvoyé qu'une fois par minute ; 30 renvois au plus par minute et par site (`429` au-delà).
Aucun corps de requête.

| Paramètre | Où | Type | Obligatoire | Description |
|---|---|---|---|---|
| `id` | path | integer | oui | Identifiant de l'envoi (`id` de `GET /webhooks/deliveries`) |

Exemple de requête :

```bash
curl -X POST "https://app.ciklik.co/api/v3/webhooks/deliveries/1/redeliver" \
  -H "Authorization: Bearer $CIKLIK_API_TOKEN" \
  -H "Accept: application/json"
```

Réponse 202 :

```json
{
  "data": {
    "id": 1,
    "redelivery_of_id": 1,
    "status": "pending"
  }
}
```

Erreurs : 401 (Authentification requise (jeton absent ou invalide)), 403 (Accès interdit), 404 (Envoi inconnu, d'un autre site ou purgé), 409 (Renvoi refusé, sans envoi. `error` vaut :), 429 (Plus de 30 renvois dans la minute pour ce site, ou limite générale de l'API atteinte).
