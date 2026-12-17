L'API Ciklik donne accès aux données d'un site marchand : abonnements, commandes, clients, adresses, bons de livraison, transactions et produits. Elle permet aussi d'agir (mettre à jour un abonnement, créer un client, demander un remboursement) et d'être prévenu de chaque changement par webhook.

- Production : `https://app.ciklik.co/api/v3`
- Démonstration : `https://demonstration.ciklik.co/api/v3`

Les requêtes et les réponses sont en JSON, les dates en UTC.

## Premier appel

Le jeton d'API est fourni par Ciklik, un par site. `GET /whoiam` renvoie le site du jeton : c'est la façon la plus simple de vérifier qu'il fonctionne.

```bash
curl https://app.ciklik.co/api/v3/whoiam \
  -H "Authorization: Bearer $CIKLIK_API_TOKEN" \
  -H "Accept: application/json"
```

Chaque route de cette documentation a un bouton **Tester la requête** : collez votre jeton dans le champ d'authentification et l'appel part de votre navigateur, directement vers l'API Ciklik, sans intermédiaire. Le jeton n'est pas conservé après la fermeture de la page. En production, une requête d'écriture modifie réellement les données du site : préférez l'environnement de démonstration pour vos essais.

Les exemples de code de chaque route sont générés dans plusieurs langages (curl, PHP, JavaScript, Python...) et reprennent les paramètres saisis.

## Authentification

Le jeton (opaque, ce n'est pas un JWT) s'envoie dans l'en-tête `Authorization` de chaque requête :

```http
Authorization: Bearer <jeton>
```

Une requête sans jeton ou avec un jeton invalide reçoit `401`. Un jeton valide qui n'a pas accès à la ressource reçoit `403`. Un jeton ne voit que les données de son site : une ressource d'un autre site répond `404`.

## Niveaux de jeton

| Niveau | Ce qu'il permet |
|---|---|
| Complet (droit `*`) | Lecture et écriture sur toutes les routes du site. |
| Lecture seule | Toutes les lectures. Une écriture est refusée en `403`, avec `code` = `read_only_token`. Certains champs ne lui sont pas rendus : le lien d'arrêt `stop_url` d'un abonnement vaut toujours `null`, et `GET /whoiam` ne rend que les métadonnées déclarées par le module. |
| Extension de boutique | Jeton de l'extension installée sur la boutique (WooCommerce par exemple), limité aux droits de l'extension, comme `subscriptions:write`. Sur certaines routes, il ne peut modifier qu'une partie des champs : la description de la route le précise. |

Pour une synchronisation vers un outil d'analyse ou un entrepôt de données, un jeton en lecture seule suffit.

## Erreurs

Une erreur répond avec un code HTTP et un corps JSON qui porte au moins `message`. Une erreur de validation (`422`) détaille le problème champ par champ dans `errors` :

```json
{
  "message": "…",
  "errors": {
    "email": ["…"]
  }
}
```

| Code | Signification |
|---|---|
| `400` | Filtre ou tri qui n'est pas dans la liste de la route. |
| `401` | Jeton absent ou invalide. |
| `403` | Accès interdit à la ressource, ou écriture avec un jeton en lecture seule (`code` = `read_only_token`). |
| `404` | Ressource introuvable, ou qui appartient à un autre site. |
| `409` | Action impossible dans l'état actuel ; le corps précise la raison (champ `error`). |
| `422` | Données ou valeur de filtre invalides ; le détail est dans `errors`. |
| `429` | Limite d'appels atteinte (voir ci-dessous). |

## Limites d'appels

<!-- spec: Request Limit -->

Chaque réponse indique où vous en êtes : `X-RateLimit-Limit` (requêtes permises par minute) et `X-RateLimit-Remaining` (requêtes restantes dans la minute en cours). Une réponse `429` porte `Retry-After`, le nombre de secondes à attendre avant de reprendre.

## Pagination

<!-- spec: Pagination -->

Le journal d'activité (`GET /activities`) fait exception : il se lit par curseur, sans total ni numéro de page (voir sa description).

## Filtres et tri

<!-- spec: Filtres -->

## Dates et fuseaux horaires

<!-- spec: Dates -->

## Synchroniser les changements

<!-- spec: Synchroniser les changements -->

## Webhooks

Ciklik peut appeler une adresse de votre serveur à chaque création, modification ou suppression d'un abonnement, d'une commande, d'une transaction, d'un client, d'une adresse ou d'un bon de livraison. L'enregistrement des adresses, le journal des envois et le renvoi sont décrits dans la rubrique **Webhooks** (groupe Suivi et intégration), avec la forme de chaque contenu envoyé.
