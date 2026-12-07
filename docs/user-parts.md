# Pièces utilisateur (créateur type Kablix / Electra)

Phase **1** : UI créateur + catalogue local (cosmétique / LED / bouton) + bridge simu.

## Objectif

Permettre à un enseignant de définir une pièce **sans code** : dessin SVG, broches, profil de simulation parmi une liste fermée.

## Utilisation (démo web)

1. Toolbar → **Créer pièce** → choix **Créer** ou **Importer** (JSON)
2. Création : 4 étapes (Identité → Visuel → Broches → Comportement)
3. **Enregistrer** → `sessionStorage` (onglet) + catégorie **Perso**
4. Dans **Perso** : glisser ; **Éditer** / **Exporter** / **Supprimer** sur chaque vignette

Profils phase 1 dans le créateur : `cosmetic`, `led`, `pushbutton`.

Stockage **par onglet** (`sessionStorage`) : fermer l’onglet = vider Perso. Pour garder une pièce → **Exporter** puis **Importer** ailleurs.

## Format JSON (v1)

Aligné sur le JSON d’import Kablix (sous-ensemble).

| Champ | Requis | Description |
|-------|--------|-------------|
| `type` | non | Id stable ; généré à l’import si absent (`custom-…`) |
| `label` | **oui** | Nom catalogue |
| `kind` | **oui** | Un des 7 profils |
| `svg` | **oui** | Markup `<svg width height …>…</svg>` |
| `pins` | **oui** | `[{ "name", "x", "y" }]` en px (origine = coin haut-gauche) |
| `pinRoles` | non | Rôle modèle → nom de broche |
| `attrs` | non | Paramètres du profil (chaînes) |
| `description` | non | Texte catalogue |
| `category` | non | Catégorie Fritzing (`Input`, `Output`, `Basic`…) |
| `tags` | non | Recherche |
| `formatVersion` | non | Défaut `1` |

### Exemple LED

```json
{
  "type": "custom-led-atelier",
  "label": "LED atelier 5 mm",
  "kind": "led",
  "svg": "<svg width=\"40\" height=\"56\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"20\" cy=\"20\" r=\"14\" fill=\"#e00\"/></svg>",
  "pins": [
    { "name": "A", "x": 12, "y": 50 },
    { "name": "C", "x": 28, "y": 50 }
  ],
  "attrs": { "color": "#ff0000", "activeLow": "false" }
}
```

## Les 7 profils MVP

| `kind` | Rôles broches | Params (`attrs`) | Simu |
|--------|---------------|------------------|------|
| `cosmetic` | — | — | câblage seul |
| `led` | `A`, `C` | `color`, `activeLow` | GPIO → overlay |
| `pushbutton` | `1`, `2` | `mode` (`momentary`\|`toggle`), `pullUp` | entrée digitale |
| `analog-source` | `SIG`, `VCC`, `GND` | `minV`, `maxV`, `unit` | ADC + curseur |
| `neopixel` | `DIN`, `VCC`, `GND` | `count`, `layout`, `rows`, `cols` | WS2812 |
| `i2c-lcd` | `SDA`, `SCL`, `VCC`, `GND` | `address`, `cols`, `rows` | LCD backpack |
| `resistor` | `1`, `2` | `ohms` | physique série |

Les rôles peuvent être des **noms de pastilles** directs, ou mappés via `pinRoles` :

```json
"pins": [{ "name": "plus", "x": 10, "y": 40 }, { "name": "moins", "x": 30, "y": 40 }],
"pinRoles": { "A": "plus", "C": "moins" },
"kind": "led"
```

## API TypeScript

```ts
import {
  validateUserPart,
  listUserPartKinds,
  toUserPartCatalogEntry,
  USER_PART_KIND_META,
} from "../src/user-parts";

const result = validateUserPart(json);
if (result.ok) {
  const entry = toUserPartCatalogEntry(result.part);
  // → catalogue local
}
```

- `listUserPartKinds()` — métadonnées + champs formulaire  
- `validateUserPart(unknown)` — issues ou pièce normalisée  
- Ids catalogue : `USER_PART_ID_OFFSET` (20000+)
- Stockage : `sessionStorage` clé `hackCable-user-parts-v1` (scopé à l’onglet)
- Overlay : `hackcable-user-part` (`UserPartElement`)
- SVG normalisé à l’enregistrement : `width`/`height` = `viewBox` (px), pour coller pastilles et rendu

## Suite

- **Phase 2** : pot, NeoPixel, LCD, résistance + export JSON (déjà partiel)
- **Phase 3** : import sous-ensemble JSON Kablix  
