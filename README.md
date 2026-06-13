# 🌌 Aurore — jardin de lumière sonore

Une expérience web immersive et contemplative : un champ de particules « soyeux » façon
aurore boréale, que l'on **joue comme un instrument**. La souris, la molette et le clavier
pilotent chacun une couche sonore — et **chaque son sculpte les particules** en retour.

Tout est **synthétisé** (aucun fichier audio) et **rendu sur GPU** (shaders). Ça tourne
entièrement dans le navigateur.

---

## Démarrage

```bash
pnpm install
pnpm dev          # ouvre le navigateur sur le serveur de dev
```

Au chargement, **cliquez sur « AURORE »** pour démarrer le son (les navigateurs n'autorisent
l'audio qu'après une interaction). Conçu pour le **desktop**.

## Comment jouer

| Geste | Son | Effet sur les particules |
|-------|-----|--------------------------|
| **Remuer la souris** | carillon cristallin | écarte la brume + onde de choc à chaque note |
| **Molette** | change la **nappe** (l'accord du drone) | motifs de **Chladni** (cymatique) : les particules se posent sur les lignes de l'onde stationnaire de la note |
| **Rangée du milieu** (`Q S D F G H J K L`) | **violoncelle** à l'archet | chaque note crée un **vortex** qui aspire les particules en spirale et les teinte d'une couleur complémentaire |
| **Clic** | arpège | onde plus forte |

Plusieurs touches du violoncelle tenues = accord. Tout reste **toujours en harmonie**
(même gamme pour les trois voix).

### Raccourcis

| Touche | Action |
|--------|--------|
| `&` | couper / rallumer la **nappe** |
| `é` | couper / rallumer la **réaction souris** (carillon + interaction particules) |
| `'` | violoncelle : basculer **arpège** ↔ **ensemble** (accord) |
| `P` | panneau de réglages (densité, ambiance, gamme, mouvement, volume) |
| `Entrée` | plein écran |

> Les touches sont reconnues par **position physique**, donc les libellés ci-dessus
> correspondent à un clavier **AZERTY**.

## Les trois voix

- **Nappe / drone** — des oscillateurs chauds en fondu enchaîné A/B ; la molette parcourt
  les accords de la gamme. C'est elle qui dessine les **motifs de Chladni**.
- **Carillon** — des cloches FM cristallines déclenchées par le mouvement de la souris.
- **Violoncelle** — une corde frottée jouée au clavier, mono- ou polyphonique, avec un
  arpégiateur automatique optionnel. Chaque note est un **vortex** dans le champ.

Le **niveau sonore global** fait en plus respirer la luminosité et le bloom.

## Pile technique

- **TypeScript + Vite**
- **three.js** — particules simulées sur GPU (`GPUComputationRenderer`), shaders GLSL maison,
  post-traitement bloom
- **Tone.js** — toute la synthèse audio (synthés, effets, gammes, horloge d'arpège)

## Réglages

Presque tout le « feeling » se règle via des constantes nommées :

- **`src/config.ts`** — particules (`FIELD`), bloom, énergie audio-réactive, ondes (`PULSE`),
  cymatique (`CHLADNI`), vortex du violoncelle (`CELLO`), et les **palettes** de couleurs.
- **`src/audio/scales.ts`** — les **gammes** (pentatonique, dorien, lydien…).

## Structure

```
src/
  main.ts            # chef d'orchestre : boucle de rendu + câblage des entrées/sons/particules
  config.ts          # toutes les constantes de réglage + palettes
  scene/             # Stage (caméra/bloom), ParticleField (sim GPU), AuroraVeils, shaders/
  audio/             # Soundscape (master + gamme), PadEngine, ChimeEngine, CelloEngine, scales
  interaction/       # Pointer (souris → monde)
  idle/              # IdleDriver (anime la scène au repos)
  ui/                # intro, panneau, plein écran, HUD, toasts
```

## Scripts

```bash
pnpm dev          # serveur de dev
pnpm typecheck    # vérification TypeScript
pnpm test         # tests unitaires (logique des gammes)
pnpm build        # build de production
```
