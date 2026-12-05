"""Export the production YOLOv8 weights to ONNX for in-browser inference."""
from pathlib import Path
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parents[1]
PT_PATH = ROOT / "models" / "production" / "best.pt"
OUT_DIR = ROOT / "frontend" / "models"


def main():
    if not PT_PATH.exists():
        raise SystemExit(f"Missing weights: {PT_PATH}")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    model = YOLO(str(PT_PATH))
    exported = model.export(
        format="onnx",
        imgsz=416,
        simplify=True,
        opset=12,
        dynamic=False,
    )
    src = Path(exported)
    dest = OUT_DIR / "best.onnx"
    dest.write_bytes(src.read_bytes())
    print(f"ONNX ready: {dest} ({dest.stat().st_size / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
