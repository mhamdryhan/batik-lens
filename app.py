from flask import Flask, render_template, request, jsonify
from ultralytics import YOLO
import cv2
import numpy as np
import base64
import time

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # Maks 16 MB

# ── Load model sekali saat server start ──────────────────────────
MODEL_PATH  = "best.pt"
CLASS_NAMES = ["Ikat Celup", "Insang", "Kawung", "Mega Mendung", "Poleng"]

model = YOLO(MODEL_PATH)
print(f"Model berhasil dimuat: {MODEL_PATH}")
print(f"Kelas yang dideteksi : {CLASS_NAMES}")

ALLOWED = {"png", "jpg", "jpeg", "webp"}

def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/detect", methods=["POST"])
def detect():
    # Validasi input
    if "file" not in request.files:
        return jsonify({"error": "Tidak ada file yang dikirim"}), 400

    file = request.files["file"]
    if file.filename == "" or not allowed_file(file.filename):
        return jsonify({"error": "Format file tidak didukung. Gunakan JPG, PNG, atau WEBP"}), 400

    # Baca gambar dari upload
    img_bytes = file.read()
    nparr     = np.frombuffer(img_bytes, np.uint8)
    img       = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        return jsonify({"error": "Gambar tidak dapat dibaca"}), 400

    # ── Inferensi YOLOv8 ─────────────────────────────────────────
    start_time = time.time()
    results    = model.predict(img, conf=0.5, verbose=False)
    elapsed_ms = (time.time() - start_time) * 1000

    # ── Gambar bounding box pada gambar ──────────────────────────
    annotated = results[0].plot()

    # ── Kumpulkan informasi setiap deteksi ───────────────────────
    detections = []
    for box in results[0].boxes:
        class_id = int(box.cls[0])
        label    = model.names[class_id]
        conf     = float(box.conf[0])
        xyxy     = box.xyxy[0].tolist()  # koordinat bounding box
        detections.append({
            "label"      : label,
            "confidence" : round(conf * 100, 2),
            "bbox"       : [round(x, 1) for x in xyxy],
        })

    # ── Encode gambar ke base64 ───────────────────────────────────
    _, buffer  = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 90])
    img_base64 = base64.b64encode(buffer).decode("utf-8")

    return jsonify({
        "image"       : f"data:image/jpeg;base64,{img_base64}",
        "detections"  : detections,
        "speed_ms"    : round(elapsed_ms, 1),
        "total_found" : len(detections),
    })

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)