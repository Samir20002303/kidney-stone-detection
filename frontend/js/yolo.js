const YOLO_MODEL_URL = "models/best.onnx";
const YOLO_INPUT_SIZE = 416;
const YOLO_CONF_THRESHOLD = 0.35;
const YOLO_IOU_THRESHOLD = 0.45;

let yoloSession = null;
let yoloLoading = null;

async function loadYoloModel() {
    if (yoloSession) return yoloSession;
    if (yoloLoading) return yoloLoading;
    yoloLoading = (async () => {
        if (typeof ort === "undefined") {
            throw new Error("onnxruntime-web n'est pas chargé");
        }

        ort.env.wasm.wasmPaths = "./wasm/";

        const response = await fetch(YOLO_MODEL_URL, { cache: 'force-cache' });
        const buffer = await response.arrayBuffer();

        yoloSession = await ort.InferenceSession.create(buffer, {
            executionProviders: ["wasm"],
        });
        return yoloSession;
    })();
    try {
        return await yoloLoading;
    } finally {
        yoloLoading = null;
    }
}

function letterbox(image, size) {
    const scale = Math.min(size / image.width, size / image.height);
    const newW = Math.round(image.width * scale);
    const newH = Math.round(image.height * scale);
    const dx = Math.floor((size - newW) / 2);
    const dy = Math.floor((size - newH) / 2);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "rgb(114, 114, 114)";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, dx, dy, newW, newH);
    const { data } = ctx.getImageData(0, 0, size, size);
    const float32 = new Float32Array(3 * size * size);
    const plane = size * size;
    for (let i = 0; i < plane; i++) {
        float32[i] = data[i * 4] / 255;
        float32[plane + i] = data[i * 4 + 1] / 255;
        float32[2 * plane + i] = data[i * 4 + 2] / 255;
    }
    return { float32, scale, dx, dy };
}

function iou(a, b) {
    const x1 = Math.max(a.x1, b.x1);
    const y1 = Math.max(a.y1, b.y1);
    const x2 = Math.min(a.x2, b.x2);
    const y2 = Math.min(a.y2, b.y2);
    const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
    const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
    return inter / (areaA + areaB - inter + 1e-6);
}

function nms(boxes, iouThreshold) {
    const sorted = [...boxes].sort((a, b) => b.score - a.score);
    const kept = [];
    for (const box of sorted) {
        if (kept.every((k) => iou(box, k) < iouThreshold)) {
            kept.push(box);
        }
    }
    return kept;
}

function parseYoloOutput(output, meta, origW, origH) {
    const data = output.data;
    const dims = output.dims;
    let numAttrs;
    let numPred;
    let getter;
    if (dims.length === 3 && dims[1] <= dims[2]) {
        numAttrs = dims[1];
        numPred = dims[2];
        getter = (attr, i) => data[attr * numPred + i];
    } else if (dims.length === 3) {
        numPred = dims[1];
        numAttrs = dims[2];
        getter = (attr, i) => data[i * numAttrs + attr];
    } else {
        throw new Error(`Sortie ONNX inattendue: ${dims}`);
    }
    const nc = numAttrs - 4;
    const raw = [];
    for (let i = 0; i < numPred; i++) {
        let score = 0;
        for (let c = 0; c < nc; c++) {
            score = Math.max(score, getter(4 + c, i));
        }
        if (score < YOLO_CONF_THRESHOLD) continue;
        const cx = getter(0, i);
        const cy = getter(1, i);
        const w = getter(2, i);
        const h = getter(3, i);
        let x1 = (cx - w / 2 - meta.dx) / meta.scale;
        let y1 = (cy - h / 2 - meta.dy) / meta.scale;
        let x2 = (cx + w / 2 - meta.dx) / meta.scale;
        let y2 = (cy + h / 2 - meta.dy) / meta.scale;
        x1 = Math.max(0, Math.min(origW, x1));
        y1 = Math.max(0, Math.min(origH, y1));
        x2 = Math.max(0, Math.min(origW, x2));
        y2 = Math.max(0, Math.min(origH, y2));
        if (x2 - x1 < 2 || y2 - y1 < 2) continue;
        raw.push({ x1, y1, x2, y2, score });
    }
    return nms(raw, YOLO_IOU_THRESHOLD);
}

function loadHtmlImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Impossible de lire l'image"));
        img.src = src;
    });
}

async function runBrowserPrediction(imageSrc) {
    const session = await loadYoloModel();
    const image = await loadHtmlImage(imageSrc);
    const meta = letterbox(image, YOLO_INPUT_SIZE);
    const tensor = new ort.Tensor("float32", meta.float32, [1, 3, YOLO_INPUT_SIZE, YOLO_INPUT_SIZE]);
    const inputName = session.inputNames[0];
    const results = await session.run({ [inputName]: tensor });
    const output = results[session.outputNames[0]];
    const boxes = parseYoloOutput(output, meta, image.width, image.height);
    const detections = boxes
        .map((box, i) => buildDetection(i, [box.x1, box.y1, box.x2, box.y2], box.score, image.width, image.height))
        .sort((a, b) => b.confidence - a.confidence)
        .map((det, i) => {
            det.id = i;
            det.color = getColor(i);
            return det;
        });
    const avg = detections.length
        ? detections.reduce((sum, d) => sum + d.confidence, 0) / detections.length
        : 0;
    return {
        success: true,
        disclaimer: "Outil de démonstration. Ne pas utiliser pour un diagnostic médical.",
        detections,
        count: detections.length,
        original_size: { width: image.width, height: image.height },
        statistics: {
            avg_confidence: `${(avg * 100).toFixed(1)}%`,
            threshold_used: `${YOLO_CONF_THRESHOLD * 100}%`,
        },
    };
}
