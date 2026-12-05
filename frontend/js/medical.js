function getColor(index) {
    const hue = (index * 0.618033988749895) % 1.0;
    const rgb = hsvToRgb(hue, 0.8, 0.9);
    return [Math.round(rgb[0] * 255), Math.round(rgb[1] * 255), Math.round(rgb[2] * 255)];
}

function hsvToRgb(h, s, v) {
    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);
    switch (i % 6) {
        case 0: return [v, t, p];
        case 1: return [q, v, p];
        case 2: return [p, v, t];
        case 3: return [p, q, v];
        case 4: return [t, p, v];
        default: return [v, p, q];
    }
}

function getSizeCategory(area) {
    const sizeMm = Math.sqrt(area) * 0.2;
    if (sizeMm < 3) return "Très petite (<3mm)";
    if (sizeMm < 5) return "Petite (3-5mm)";
    if (sizeMm < 10) return "Moyenne (5-10mm)";
    if (sizeMm < 15) return "Grande (10-15mm)";
    return "Très grande (>15mm)";
}

function getPosition(bbox, imgWidth, imgHeight) {
    const [x1, y1, x2, y2] = bbox;
    const centerX = (x1 + x2) / 2 / imgWidth;
    const centerY = (y1 + y2) / 2 / imgHeight;
    const hPos = centerX < 0.33 ? "Gauche" : centerX > 0.67 ? "Droite" : "Centrale";
    const vPos = centerY < 0.33 ? "Pôle supérieur" : centerY > 0.67 ? "Pôle inférieur" : "Pôle moyen";
    return `${hPos} - ${vPos}`;
}

function getMedicalAdvice(confidence, sizeCategory, position) {
    const advices = [];
    if (confidence < 0.5) advices.push("⚠️ Confiance faible - Vérification manuelle recommandée");
    if (sizeCategory.includes("Très petite") || sizeCategory.includes("Petite")) {
        advices.push("💧 Petits calculs : Hydratation abondante recommandée");
    } else if (sizeCategory.includes("Moyenne")) {
        advices.push("🏥 Calcul de taille moyenne : Consultation urologique conseillée");
    } else {
        advices.push("⚠️ Calcul volumineux : Traitement médical nécessaire");
    }
    if (position.includes("Pôle inférieur")) {
        advices.push("📍 Position basse : Drainage naturel difficile");
    }
    return advices;
}

function getRiskLevel(sizeCategory, position, confidence) {
    let riskScore = 0;
    if (sizeCategory.includes("Très grande") || sizeCategory.includes("Grande")) riskScore += 3;
    else if (sizeCategory.includes("Moyenne")) riskScore += 2;
    else if (sizeCategory.includes("Petite")) riskScore += 1;
    if (position.includes("Pôle inférieur")) riskScore += 2;
    else if (position.includes("Pôle supérieur")) riskScore += 1;
    if (confidence < 0.5) riskScore += 1;
    if (riskScore >= 4) return "Élevé ⚠️";
    if (riskScore >= 2) return "Modéré ⚠️";
    return "Faible ✓";
}

function getRecommendation(sizeCategory, position, confidence) {
    const recommendations = [];
    if (sizeCategory.includes("Très petite")) {
        recommendations.push("💧 Hydratation abondante (2-3L/jour)");
        recommendations.push("🏃 Activité physique modérée");
    } else if (sizeCategory.includes("Petite")) {
        recommendations.push("💧 Hydratation ++ (2.5-3L/jour)");
        recommendations.push("🩺 Contrôle dans 3 mois");
    } else if (sizeCategory.includes("Moyenne")) {
        recommendations.push("🏥 Consultation urologique");
        recommendations.push("🔬 Analyse sanguine et urinaire");
    } else {
        recommendations.push("⚠️ Traitement médical nécessaire");
        recommendations.push("🏥 Consultation urgente");
    }
    if (position.includes("Pôle inférieur")) {
        recommendations.push("🔄 Drainage postural recommandé");
    }
    if (confidence < 0.6) {
        recommendations.push("📷 Nouvelle imagerie recommandée pour confirmation");
    }
    return recommendations;
}

function getStoneTypeBySize(sizeCategory) {
    if (sizeCategory.includes("Très petite") || sizeCategory.includes("Petite")) {
        return "Calculs de petite taille (souvent oxalate de calcium)";
    }
    if (sizeCategory.includes("Moyenne")) {
        return "Calculs de taille moyenne (oxalate ou phosphate)";
    }
    return "Calculs volumineux (risque de staghorn)";
}

function getFollowUpTiming(sizeCategory) {
    if (sizeCategory.includes("Très petite")) return "6 mois";
    if (sizeCategory.includes("Petite")) return "3 mois";
    if (sizeCategory.includes("Moyenne")) return "1-2 mois";
    return "Immédiat / Urgent";
}

function getEstimatedPassingTime(sizeCategory) {
    if (sizeCategory.includes("Très petite")) return "Quelques jours à 2 semaines";
    if (sizeCategory.includes("Petite")) return "2-4 semaines";
    if (sizeCategory.includes("Moyenne")) return "Peu probable sans traitement";
    return "Évacuation naturelle impossible";
}

function getDensityDescription(area) {
    const density = area / 100;
    if (density < 1) return "Faible densité";
    if (density < 2) return "Densité moyenne";
    return "Haute densité";
}

function buildDetection(id, bbox, confidence, imgWidth, imgHeight) {
    const [x1, y1, x2, y2] = bbox;
    const width = Math.round(x2 - x1);
    const height = Math.round(y2 - y1);
    const area = width * height;
    const diameter = Math.sqrt(area / Math.PI);
    const sizeCategory = getSizeCategory(area);
    const position = getPosition(bbox, imgWidth, imgHeight);
    const now = new Date();
    const dateStr = now.toLocaleString("fr-FR");
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    return {
        id,
        bbox,
        confidence,
        confidence_percent: `${(confidence * 100).toFixed(1)}%`,
        confidence_level: confidence > 0.7 ? "Élevée" : confidence > 0.5 ? "Moyenne" : "Faible",
        width,
        height,
        area,
        diameter_estimate_mm: Math.round(diameter * 0.2 * 10) / 10,
        size_category: sizeCategory,
        position,
        position_simple: position.includes("Centrale") ? "Périphérique" : position,
        color: getColor(id),
        risk_level: getRiskLevel(sizeCategory, position, confidence),
        recommendations: getRecommendation(sizeCategory, position, confidence),
        stone_type: getStoneTypeBySize(sizeCategory),
        follow_up_timing: getFollowUpTiming(sizeCategory),
        estimated_passing_time: getEstimatedPassingTime(sizeCategory),
        density_description: getDensityDescription(area),
        analysis_date: dateStr,
        stone_id_formatted: `KSN-${ymd}-${String(id + 1).padStart(3, "0")}`,
        medical_advice: getMedicalAdvice(confidence, sizeCategory, position),
    };
}
