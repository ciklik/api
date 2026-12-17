#!/usr/bin/env node
// Construit le site statique de la documentation dans dist/ à partir de openapi.yaml.
//
// La spec n'est pas modifiée sur disque : le site sert une copie enrichie pour la
// lecture (page d'accueil de site/intro.md, noms et groupes de rubriques de
// site/presentation.yaml), plus la spec d'origine en téléchargement.
//
// Usage : node scripts/build-site.mjs

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'site');
const dist = join(root, 'dist');
const modules = join(root, 'node_modules');

const read = (path) => readFileSync(path, 'utf8');

// Clients HTTP masqués dans les exemples de code : on garde les plus courants.
// Un langage absent de cette liste reste affiché.
const HIDDEN_CLIENTS = {
  c: true,
  clojure: true,
  dart: true,
  fsharp: true,
  julia: true,
  kotlin: true,
  objc: true,
  ocaml: true,
  powershell: true,
  r: true,
  ruby: true,
  rust: true,
  swift: true,
  shell: ['httpie', 'wget'],
  js: ['axios', 'jquery', 'ofetch', 'xhr'],
  node: ['ofetch', 'undici'],
  python: ['aiohttp', 'httpx_async', 'python3'],
  java: ['asynchttp', 'okhttp', 'unirest'],
  csharp: ['restsharp'],
};

function fail(message) {
  console.error(`build-site : ${message}`);
  process.exit(1);
}

// Découpe la description générale de la spec en sections « ## Titre ».
function specSections(description) {
  const sections = new Map();
  let current = null;
  for (const line of description.split('\n')) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      current = heading[1];
      sections.set(current, []);
    } else if (current) {
      sections.get(current).push(line);
    }
  }
  return new Map([...sections].map(([title, lines]) => [title, lines.join('\n').trim()]));
}

// Remplace chaque <!-- spec: Titre --> de la page d'accueil par la section de la spec.
function buildIntro(template, description) {
  const sections = specSections(description);
  return template.replace(/<!--\s*spec:\s*(.+?)\s*-->/g, (_, title) => {
    if (!sections.has(title)) {
      fail(
        `la section « ## ${title} » n'existe plus dans info.description de openapi.yaml ` +
          `(sections présentes : ${[...sections.keys()].join(', ')}). Mettez site/intro.md à jour.`,
      );
    }
    return sections.get(title);
  });
}

function applyPresentation(doc, presentation) {
  const declared = new Map((doc.tags ?? []).map((tag) => [tag.name, tag]));
  for (const pathItem of Object.values(doc.paths ?? {})) {
    for (const operation of Object.values(pathItem)) {
      for (const name of operation?.tags ?? []) {
        if (!declared.has(name)) declared.set(name, { name });
      }
    }
  }

  for (const [name, label] of Object.entries(presentation.tags ?? {})) {
    if (!declared.has(name)) fail(`le tag « ${name} » de site/presentation.yaml n'existe pas dans la spec.`);
    declared.get(name)['x-displayName'] = label;
  }

  const grouped = new Set(presentation.groups.flatMap((group) => group.tags));
  for (const name of grouped) {
    if (!declared.has(name)) fail(`le tag « ${name} » d'un groupe de site/presentation.yaml n'existe pas dans la spec.`);
  }
  const groups = presentation.groups.map((group) => ({ name: group.name, tags: [...group.tags] }));
  const others = [...declared.keys()].filter((name) => !grouped.has(name));
  if (others.length > 0) {
    console.warn(`build-site : tags sans groupe, rangés dans « Autres » : ${others.join(', ')}`);
    groups.push({ name: 'Autres', tags: others });
  }

  // Ordre des rubriques = ordre des groupes.
  const order = groups.flatMap((group) => group.tags);
  doc.tags = order.map((name) => declared.get(name));
  doc['x-tagGroups'] = groups;
}

function inlineLogo(svg) {
  // Logo officiel de ciklik.co : le corail reste fixe, le marine suit le thème
  // (blanc en mode sombre) par currentColor.
  return svg
    .replace(/<\?xml[^>]*\?>/, '')
    .replace(/<defs>[\s\S]*?<\/defs>/, '')
    .replace(/class="d"/g, 'fill="#ff5067"')
    .replace(/class="e"/g, 'fill="currentColor"')
    .replace(/\s+id="[a-z]"/g, '')
    .replace('<svg ', '<svg role="img" aria-label="Ciklik" ')
    .trim();
}

// Ancres de l'ancien rendu Redoc encore citées ailleurs (#tag/x/paths/~1y/get,
// #operation/id, #section/Titre) : réécrites vers les ancres de Scalar avant son
// démarrage, pour que les liens existants mènent toujours au bon endroit.
function redirections(doc) {
  const operations = {};
  for (const [path, pathItem] of Object.entries(doc.paths ?? {})) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (operation?.operationId && operation.tags?.[0]) {
        operations[operation.operationId] = `tag/${operation.tags[0]}/${method.toUpperCase()}${path}`;
      }
    }
  }
  const sections = {
    'API-Endpoints': 'description/introduction',
    Authentification: 'description/authentification',
    'Request-Limit': 'description/limites-dappels',
    Filtres: 'description/filtres-et-tri',
    Pagination: 'description/pagination',
    Dates: 'description/dates-et-fuseaux-horaires',
    'Synchroniser-les-changements': 'description/synchroniser-les-changements',
  };
  return `(${redirectLegacyAnchor.toString()})(${JSON.stringify(operations)}, ${JSON.stringify(sections)});\n`;
}

// Exécutée dans le navigateur (sérialisée telle quelle dans dist/redirections.js).
function redirectLegacyAnchor(operations, sections) {
  var hash = decodeURIComponent(window.location.hash.slice(1));
  var target = null;
  var m;
  if ((m = hash.match(/^tag\/([^/]+)\/paths\/([^/]+)\/([a-z]+)$/))) {
    target = 'tag/' + m[1] + '/' + m[3].toUpperCase() + m[2].replace(/~1/g, '/').replace(/~0/g, '~');
  } else if ((m = hash.match(/^(?:tag\/[^/]+\/)?operation\/(.+)$/))) {
    target = operations[m[1]] || null;
  } else if ((m = hash.match(/^section\/(.+)$/))) {
    target = sections[m[1]] || 'description/introduction';
  }
  if (target) history.replaceState(null, '', '#' + target);
}

const scalar = join(modules, '@scalar/api-reference/dist/browser/standalone.js');
if (!existsSync(scalar)) fail('@scalar/api-reference introuvable, lancez npm ci.');

const specSource = read(join(root, 'openapi.yaml'));
const doc = yaml.load(specSource);
const presentation = yaml.load(read(join(site, 'presentation.yaml')));

doc.info.description = buildIntro(read(join(site, 'intro.md')), doc.info.description ?? '');
if (presentation.title) doc.info.title = presentation.title;
applyPresentation(doc, presentation);

const json = JSON.stringify(doc);
const version = createHash('sha256')
  .update(json)
  .update(read(join(site, 'theme.css')))
  .update(read(join(site, 'index.html')))
  .update(readFileSync(join(modules, '@scalar/api-reference/package.json')))
  .digest('hex')
  .slice(0, 10);

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'vendor'), { recursive: true });
mkdirSync(join(dist, 'fonts'), { recursive: true });

writeFileSync(join(dist, 'openapi.json'), json);
writeFileSync(join(dist, 'openapi.yaml'), specSource);

cpSync(scalar, join(dist, 'vendor/scalar.js'));

const fonts = {
  '@fontsource-variable/inter': ['inter-latin-wght-normal.woff2', 'inter-latin-ext-wght-normal.woff2'],
  '@fontsource-variable/gabarito': ['gabarito-latin-wght-normal.woff2'],
  '@fontsource-variable/jetbrains-mono': ['jetbrains-mono-latin-wght-normal.woff2'],
};
for (const [pkg, files] of Object.entries(fonts)) {
  for (const file of files) cpSync(join(modules, pkg, 'files', file), join(dist, 'fonts', file));
}

cpSync(join(site, 'assets'), join(dist, 'assets'), { recursive: true });
cpSync(join(site, 'theme.css'), join(dist, 'theme.css'));
writeFileSync(join(dist, 'redirections.js'), redirections(doc));
writeFileSync(join(dist, '.nojekyll'), '');

const title = `${doc.info.title} : documentation`;
const html = read(join(site, 'index.html'))
  .replaceAll('{{TITLE}}', title)
  .replaceAll('{{VERSION}}', version)
  .replace('{{LOGO}}', inlineLogo(read(join(site, 'assets/logo-ciklik.svg'))))
  .replace('{{HIDDEN_CLIENTS}}', JSON.stringify(HIDDEN_CLIENTS));
writeFileSync(join(dist, 'index.html'), html);

console.log(`build-site : dist/ prêt (version ${version}).`);
