# Mapping HackCable ↔ eBlockly

But : quand on pose des composants dans HackCable (embarqué dans eBlockly), relier :

1. **MCU** → `board_id` (menu carte eBlockly)
2. **Périphériques** → `keywords` / `pack_id` (filtre « Filtrer » des blocs)

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `docs/mapping-composants-cartes.csv` | Table éditable / lisible |
| `src/eb-component-map.json` | Lookup runtime (HackCable `web/eb-host.ts`) |

Régénérer :

```bash
node scripts/export-composants.mjs
node scripts/export-mapping-table.mjs
```

## Colonnes CSV

| Colonne | Usage |
| --- | --- |
| `kind` | `board` \| `peripheral` \| `other` |
| `source` | `wokwi` \| `fritzing` |
| `id_hackcable` | Id numérique catalogue HackCable |
| `software_key` | Clé Wokwi / moduleId Fritzing |
| `board_id` | Profile µcBlockly (`arduino_uno`, …) ; `|` si alias |
| `pack_id` | Pack d’extension (`servo`, `dht`, …) |
| `keywords` | Jetons Filtrer du **composant** (pas toute la catégorie) |
| `block_types` | Blocs du pack dont les keywords croisent ce composant |
| `label_filtre` | Libellé FR proposé à l’utilisateur |

## Flux

1. Bouton « Pousser vers eBlockly » → `collectEbPushConfig` lit le MCU + tous les périphériques du canvas.
2. `postMessage` `eb-hackcable-push-config` avec `boardId`, `connectedPins`, `keywords`, `filterSuggestions`.
3. `hackcable_bridge` sélectionne la carte, applique le filtre keywords, toast avec libellés.

Les sources Wokwi / Fritzing ne sont **pas** modifiées : on enrichit seulement la table et le bridge eBlockly.

## electroBlockly (plugin)

eBlockly sert `plugins/hackcable/dist/web`. Après changement du mapping / `eb-host` :

```bash
# dans HackCable
node scripts/export-mapping-table.mjs
npm run build
# puis miroir vers electroBlockly
robocopy dist\web ..\electroBlockly\plugins\hackcable\dist\web /MIR
```

Recharge ensuite l’iframe HackCable (fermer / rouvrir le plugin).
