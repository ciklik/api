# Documentation de l'API Ciklik

Spécification OpenAPI 3.1 de l'API REST v3 de Ciklik (`openapi.yaml`) et site statique de documentation publié sur GitHub Pages : https://ciklik.github.io/api/

Le site est rendu par [Scalar](https://github.com/scalar/scalar) (licence MIT), servi entièrement depuis GitHub Pages : script, polices et spec sont copiés dans `dist/`, sans CDN ni service tiers. Les essais de requêtes partent du navigateur directement vers l'API Ciklik.

## Prérequis

- Node.js 22

## Commandes

```bash
npm ci            # installe les dépendances
npm run lint      # valide openapi.yaml (Redocly)
npm run build     # lint, puis construit le site dans dist/
npm run serve     # sert dist/ sur http://127.0.0.1:4173
npm run preview   # build puis serve
npm run docs:md   # régénère les pages Markdown de docs/ depuis la spec
```

## Organisation

```
openapi.yaml              # la spec, source de vérité (ne pas éditer pour la présentation)
site/
  intro.md                # page d'accueil ; <!-- spec: Titre --> reprend la section « ## Titre » de info.description
  presentation.yaml       # noms affichés des rubriques et groupes du menu
  index.html              # page et configuration de Scalar
  theme.css               # couleurs et polices Ciklik, clair et sombre
  assets/                 # logo et icônes
scripts/build-site.mjs    # construit dist/ (spec enrichie pour la lecture, redirection des anciens liens)
docs/                     # pages Markdown générées depuis la spec (indexation)
```

La spec n'est jamais modifiée par le build : la page d'accueil, les noms de rubriques et le regroupement du menu sont ajoutés à la copie servie par le site (`dist/openapi.json`). La spec d'origine reste téléchargeable telle quelle (`dist/openapi.yaml`).

Le build échoue si une section citée dans `site/intro.md` disparaît de la spec, ou si `site/presentation.yaml` cite un tag inconnu. Un nouveau tag de la spec, absent de `site/presentation.yaml`, est rangé dans « Autres » avec un avertissement.

Les anciens liens du rendu Redoc (`#tag/kpis/paths/~1kpis/get`, `#operation/...`, `#section/...`) sont redirigés vers les ancres de Scalar.

## Publication

Le workflow `.github/workflows/deploy.yml` valide la spec, construit `dist/` et le publie sur GitHub Pages à chaque push sur `master` qui touche la spec, `site/`, le script de build, `package.json`, `package-lock.json` ou le workflow.
