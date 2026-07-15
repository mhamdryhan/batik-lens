const uploadArea    = document.getElementById("uploadArea");
const fileInput     = document.getElementById("fileInput");
const uploadPrompt  = document.getElementById("uploadPrompt");
const previewImg    = document.getElementById("previewImg");
const btnDetect     = document.getElementById("btnDetect");

const stateEmpty    = document.getElementById("stateEmpty");
const stateLoading  = document.getElementById("stateLoading");
const stateResult   = document.getElementById("stateResult");

const resultImg     = document.getElementById("resultImg");
const detectionList = document.getElementById("detectionList");
const totalFound    = document.getElementById("totalFound");
const speedTag      = document.getElementById("speedTag");
const btnReset      = document.getElementById("btnReset");

let selectedFile = null;

/**
 * showState — Tampilkan salah satu dari 3 status pada panel hasil
 * (kosong / loading / hasil) tanpa memindahkan letak panel itu sendiri,
 * jadi tidak ada perpindahan scroll saat status berganti.
 * @param {"empty"|"loading"|"result"} state
 */
function showState(state) {
  stateEmpty.hidden   = state !== "empty";
  stateLoading.hidden = state !== "loading";
  stateResult.hidden  = state !== "result";
}

// ── Upload: klik area ────────────────────────────────────────────
uploadArea.addEventListener("click", () => fileInput.click());

// ── Upload: drag & drop ──────────────────────────────────────────
uploadArea.addEventListener("dragover", (e) => {
  e.preventDefault();
  uploadArea.classList.add("dragover");
});

uploadArea.addEventListener("dragleave", () => {
  uploadArea.classList.remove("dragover");
});

uploadArea.addEventListener("drop", (e) => {
  e.preventDefault();
  uploadArea.classList.remove("dragover");
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

// ── Upload: input file biasa ─────────────────────────────────────
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) handleFile(fileInput.files[0]);
});

/**
 * handleFile — Tampilkan preview gambar yang dipilih
 * @param {File} file
 */
function handleFile(file) {
  selectedFile = file;
  const reader = new FileReader();

  reader.onload = (e) => {
    previewImg.src      = e.target.result;
    previewImg.hidden   = false;
    uploadPrompt.hidden = true;
    btnDetect.disabled  = false;
    showState("empty");
  };

  reader.readAsDataURL(file);
}

// ── Tombol Deteksi ───────────────────────────────────────────────
btnDetect.addEventListener("click", async () => {
  if (!selectedFile) return;

  showState("loading");
  btnDetect.disabled = true;

  const formData = new FormData();
  formData.append("file", selectedFile);

  try {
    const response = await fetch("/detect", {
      method : "POST",
      body   : formData,
    });

    const data = await response.json();

    if (data.error) {
      alert("Error: " + data.error);
      showState("empty");
      return;
    }

    tampilkanHasil(data);

  } catch (err) {
    alert("Gagal menghubungi server: " + err.message);
    showState("empty");
  } finally {
    btnDetect.disabled = false;
  }
});

/**
 * tampilkanHasil — Render gambar anotasi & daftar deteksi
 * @param {Object} data - Response JSON dari /detect
 */
function tampilkanHasil(data) {
  // Gambar hasil anotasi bounding box
  resultImg.src = data.image;

  // Info ringkas: jumlah deteksi & kecepatan
  totalFound.textContent = `${data.total_found} motif terdeteksi`;
  speedTag.textContent   = `⚡ ${data.speed_ms} ms`;

  // Daftar deteksi per objek
  detectionList.innerHTML = "";

  if (data.detections.length === 0) {
    detectionList.innerHTML = `
      <p class="no-det">
        Tidak ada motif batik terdeteksi.<br>
        Coba gunakan gambar dengan motif yang lebih jelas.
      </p>`;
  } else {
    data.detections.forEach((d, i) => {
      // Warna confidence: hijau >= 80%, kuning >= 60%, merah < 60%
      const confClass = d.confidence >= 80 ? "conf-high"
                      : d.confidence >= 60 ? "conf-mid"
                      : "conf-low";

      detectionList.innerHTML += `
        <div class="det-item">
          <span class="det-num">${i + 1}</span>
          <div class="det-info">
            <span class="det-label">${d.label}</span>
          </div>
          <span class="det-conf ${confClass}">${d.confidence}%</span>
        </div>`;
    });
  }

  showState("result");
}

// ── Tombol Reset ─────────────────────────────────────────────────
btnReset.addEventListener("click", () => {
  selectedFile        = null;
  fileInput.value     = "";
  previewImg.hidden   = true;
  previewImg.src      = "";
  uploadPrompt.hidden = false;
  btnDetect.disabled  = true;
  showState("empty");
});