# NephroScan AI

Détection de calculs rénaux par intelligence artificielle, **100% dans le navigateur**.

🔗 **Live Demo** : https://samir20002303.github.io/kidney-stone-detection/

> ⚠️ **Outil de démonstration technique.** Ne remplace pas un avis médical. Les tailles en mm, le type de calcul et les recommandations sont des heuristiques, pas un diagnostic.

---

## 🎯 Le projet

NephroScan AI est une application web qui détecte des calculs rénaux sur des images médicales à l'aide d'un modèle **YOLOv8n** exécuté **directement dans le navigateur** via **onnxruntime-web** (WebAssembly). Aucune image n'est envoyée à un serveur : tout le traitement se fait côté client.

**Objectif** : démontrer un pipeline complet de computer vision — de l'entraînement du modèle jusqu'à une application web utilisable, sans backend.

---

## 🎬 Démonstration

### 🌙 Mode sombre / clair
![Toggle thème](docs/demo-theme.gif)

### 📤 Upload d'image
![Upload](docs/demo-upload.gif)

### 🧠 Analyse et rapport
![Analyse](docs/demo-analysis.gif)

### 📄 Export PDF
![Export PDF](docs/demo-pdf.gif)

---

## 📄 Rapport PDF

📎 **[Exemple de rapport PDF](docs/NephroScan_Rapport_KSN-20261229-001.pdf)**

---

## ✨ Fonctionnalités

- 📤 **Upload d'image** par glisser-déposer (PNG, JPG, max 10 Mo)
- 🧠 **Détection en temps réel** des calculs rénaux (YOLOv8n, inférence WASM)
- 📊 **Rapport détaillé** : taille estimée, position, niveau de risque, recommandations
- 🔬 **Sélection individuelle** de chaque calcul détecté sur l'image
- 🔍 **Zoom & pan** sur l'image analysée
- 📄 **Export PDF** du rapport complet
- 🔗 **Partage** des résultats (Web Share API + fallback presse-papier)
- 🌙 **Mode sombre / clair** (persistance via `localStorage`)
- 📱 **Responsive** (mobile, tablette, desktop)
- 🛡️ **Confidentialité** : aucune donnée ne quitte l'appareil

---

## 🛠 Stack technique

| Couche | Technologie |
|---|---|
| **Frontend** | HTML5, CSS3 (variables CSS, grid), JavaScript vanilla (ES2020) |
| **Modèle IA** | YOLOv8n fine-tuné (classe unique `Tas_Var`), exporté en ONNX |
| **Inférence** | [onnxruntime-web](https://onnxruntime.ai/docs/tutorials/web/) 1.17.3 — WASM, exécution CPU côté client |
| **Export PDF** | jsPDF 2.5.1 + html2canvas 1.4.1 |
| **Déploiement** | GitHub Pages (site statique) |

**Points techniques notables** :
- **Inférence 100% client** : le modèle ONNX (~12 Mo) est chargé une seule fois, puis exécuté localement via WASM. Aucun serveur, aucune API.
- **WASM self-hosted** : les fichiers `ort-wasm-*.wasm` sont servis depuis le dépôt pour éviter les problèmes CORS liés au CDN.
- **Prétraitement d'image** : letterbox (redimensionnement + padding) pour correspondre à l'entrée 416×416 du modèle.
- **Post-traitement** : décodage de la sortie YOLO, NMS (Non-Max Suppression), conversion des coordonnées.
- **Règles métier** : estimation de la taille en mm à partir de la surface en pixels, calcul du niveau de risque, génération de recommandations.

---

## 🚀 Lancer en local

```bash
git clone https://github.com/Samir20002303/kidney-stone-detection.git
cd kidney-stone-detection/frontend

# Servir les fichiers statiques
python -m http.server 8000
