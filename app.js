(() => {
  "use strict";

  const ASSETS = window.STAMPTOOL_ASSETS || {};

  const HANDLE_PRESETS = [
    { id: "handle_red", label: "Red" },
    { id: "handle_blue", label: "Blue" },
    { id: "handle_brown", label: "Brown" },
    { id: "handle_yellow", label: "Yellow" }
  ];

  const STORE_LABELS = {
    merchantoutpost: "Outpost",
    merchantcity: "City",
    merchantresearch: "Research",
    merchantmilitary: "Military",
    merchantmine: "Mine"
  };

  // State
  const stamps = [];
  let editingIndex = -1;
  let idManuallyEdited = false;
  let activeXmlTab = "filelist";

  // Current editor draft media
  let draftMark = null; // { name, width, height, bytes: Uint8Array, dataUrl }
  let draftHandleType = "handle_red"; // preset id or "custom"
  let draftCustomHandle = null; // { name, width, height, bytes: Uint8Array, dataUrl }
  let draftIngredients = [{ identifier: "plastic", amount: 1 }, { identifier: "rubber", amount: 1 }];

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const packNameInput = $("packName");
  const packVersionInput = $("packVersion");
  const exportZipBtn = $("exportZipBtn");
  const stampForm = $("stampForm");
  const editorTitle = $("editorTitle");
  const newStampBtn = $("newStampBtn");
  const stampNameInput = $("stampName");
  const stampIdInput = $("stampId");
  const stampDescInput = $("stampDesc");
  const stampNameRuInput = $("stampNameRu");
  const stampDescRuInput = $("stampDescRu");
  const markDropzone = $("markDropzone");
  const markFileInput = $("markFileInput");
  const markDropPrompt = $("markDropPrompt");
  const markDropLoaded = $("markDropLoaded");
  const markThumb = $("markThumb");
  const markFileName = $("markFileName");
  const markFileDims = $("markFileDims");
  const changeMarkBtn = $("changeMarkBtn");
  const markResizeBox = $("markResizeBox");
  const markScaleInput = $("markScaleInput");
  const markScaleVal = $("markScaleVal");
  const markScaleXInput = $("markScaleXInput");
  const markScaleXVal = $("markScaleXVal");
  const markScaleYInput = $("markScaleYInput");
  const markScaleYVal = $("markScaleYVal");
  const markRotInput = $("markRotInput");
  const markRotVal = $("markRotVal");
  const markQualitySelect = $("markQualitySelect");
  const markResizeResetBtn = $("markResizeResetBtn");
  const posXInput = $("posX");
  const posYInput = $("posY");
  const posXVal = $("posXVal");
  const posYVal = $("posYVal");
  const handleGrid = $("handleGrid");
  const customHandleInput = $("customHandleInput");
  const handleResizeBox = $("handleResizeBox");
  const handleDimsLabel = $("handleDimsLabel");
  const handleScaleInput = $("handleScaleInput");
  const handleScaleVal = $("handleScaleVal");
  const handleScaleXInput = $("handleScaleXInput");
  const handleScaleXVal = $("handleScaleXVal");
  const handleScaleYInput = $("handleScaleYInput");
  const handleScaleYVal = $("handleScaleYVal");
  const handleResizeResetBtn = $("handleResizeResetBtn");
  const soldAtMerchantsInput = $("soldAtMerchants");
  const merchantControls = $("merchantControls");
  const basePriceInput = $("basePrice");
  const minAvailInput = $("minAvail");
  const maxAvailInput = $("maxAvail");
  const isDestructibleInput = $("isDestructible");
  const deconstructControls = $("deconstructControls");
  const deconstructTimeInput = $("deconstructTime");
  const isCraftableInput = $("isCraftable");
  const craftControls = $("craftControls");
  const craftTimeInput = $("craftTime");
  const craftSkillInput = $("craftSkill");
  const ingredientsList = $("ingredientsList");
  const addIngredientBtn = $("addIngredientBtn");
  const formStatus = $("formStatus");
  const saveStampBtn = $("saveStampBtn");
  const resetFormBtn = $("resetFormBtn");
  const packCount = $("packCount");
  const packList = $("packList");
  const clearPackBtn = $("clearPackBtn");
  const xmlPreviewCode = $("xmlPreviewCode");

  // Preview DOM
  const paperSheet = $("paperSheet");
  const stampOverlay = $("stampOverlay");
  const stampOverlayImg = $("stampOverlayImg");
  const invHandleImg = $("invHandleImg");
  const invName = $("invName");
  const invModTag = $("invModTag");
  const invDesc = $("invDesc");
  const invPrice = $("invPrice");

  // ================= HELPERS =================

  function base64ToUint8Array(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function presetDataUrl(presetId) {
    const entry = ASSETS[presetId];
    return entry ? `data:image/png;base64,${entry.base64}` : "";
  }

  function slugify(str) {
    return (str || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 48);
  }

  function makeAutoId(name) {
    const slug = slugify(name);
    return slug ? `custom_stamp_${slug}` : "";
  }

  function sanitizeFolderName(name) {
    const cleaned = (name || "Custom Bureaucracy Stamps")
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
      .replace(/\.+$/g, "")
      .trim();
    return cleaned || "Custom Bureaucracy Stamps";
  }

  function escapeXml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function setStatus(msg, kind = "") {
    formStatus.textContent = msg;
    formStatus.className = `status-msg ${kind}`.trim();
  }

  function getSelectedKind() {
    const checked = document.querySelector('input[name="stampKind"]:checked');
    return checked ? checked.value : "BureauStamp";
  }

  function setSelectedKind(kind) {
    const radio = document.querySelector(`input[name="stampKind"][value="${kind}"]`);
    if (radio) radio.checked = true;
  }

  function getSelectedStores() {
    return Array.from(document.querySelectorAll("input[data-store]:checked")).map(
      (el) => el.dataset.store
    );
  }

  function setSelectedStores(stores) {
    const set = new Set(stores);
    document.querySelectorAll("input[data-store]").forEach((el) => {
      el.checked = set.has(el.dataset.store);
    });
  }

  function loadImageFileAsPng(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = () => {
        const dataUrl = reader.result;
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid or unsupported image file."));
        img.onload = async () => {
          const width = img.naturalWidth;
          const height = img.naturalHeight;
          if (!width || !height) {
            reject(new Error("Image has zero dimensions."));
            return;
          }
          // Keep exact bytes if already PNG; otherwise re-encode via canvas to PNG.
          if (file.type === "image/png" || file.name.toLowerCase().endsWith(".png")) {
            const buf = await file.arrayBuffer();
            const rawBytes = new Uint8Array(buf);
            resolve({
              name: file.name,
              width,
              height,
              bytes: rawBytes,
              dataUrl,
              origWidth: width,
              origHeight: height,
              origBytes: rawBytes,
              origDataUrl: dataUrl,
              origImg: img,
              scale: 100,
              scaleX: 100,
              scaleY: 100,
              rotation: 0,
              canvasSize: 512
            });
          } else {
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0);
            canvas.toBlob(async (blob) => {
              if (!blob) {
                reject(new Error("Failed to convert image to PNG."));
                return;
              }
              const buf = await blob.arrayBuffer();
              const rawBytes = new Uint8Array(buf);
              const pngUrl = canvas.toDataURL("image/png");
              const baseName = file.name.replace(/\.[^.]+$/, "") + ".png";
              resolve({
                name: baseName,
                width,
                height,
                bytes: rawBytes,
                dataUrl: pngUrl,
                origWidth: width,
                origHeight: height,
                origBytes: rawBytes,
                origDataUrl: pngUrl,
                origImg: img,
                scale: 100,
                scaleX: 100,
                scaleY: 100,
                rotation: 0,
                canvasSize: 512
              });
            }, "image/png");
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function ensureOrigImageLoaded(media) {
    if (media.origImg && media.origImg.complete && media.origImg.naturalWidth > 0) {
      return Promise.resolve(media.origImg);
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        media.origImg = img;
        resolve(img);
      };
      img.onerror = () => reject(new Error("Could not decode source image."));
      img.src = media.origDataUrl || media.dataUrl;
    });
  }

  async function renderTransformedPng(media, opts) {
    const scale = Math.max(20, Math.min(100, opts.scale ?? media.scale ?? 100));
    const scaleX = Math.max(25, Math.min(100, opts.scaleX ?? media.scaleX ?? 100));
    const scaleY = Math.max(25, Math.min(100, opts.scaleY ?? media.scaleY ?? 100));
    const rotation = Math.max(-45, Math.min(45, opts.rotation ?? media.rotation ?? 0));
    const canvasSize = Math.max(128, Math.min(1024, opts.canvasSize ?? media.canvasSize ?? 512));

    media.scale = scale;
    media.scaleX = scaleX;
    media.scaleY = scaleY;
    media.rotation = rotation;
    media.canvasSize = canvasSize;

    // Fast path: untouched transform -> keep original lossless PNG bytes if not oversized
    const untouched = scale === 100 && scaleX === 100 && scaleY === 100 && rotation === 0;
    if (untouched && media.origBytes && Math.max(media.origWidth, media.origHeight) <= canvasSize) {
      media.width = media.origWidth;
      media.height = media.origHeight;
      media.bytes = media.origBytes;
      media.dataUrl = media.origDataUrl;
      return media;
    }

    const srcImg = await ensureOrigImageLoaded(media);
    const sw = srcImg.naturalWidth;
    const sh = srcImg.naturalHeight;

    // Render onto a crisp square transparent canvas (canvasSize x canvasSize)
    // so Barotrauma's scaleToFit=true renders the exact visual size, aspect ratio, and tilt!
    const canvas = document.createElement("canvas");
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, canvasSize, canvasSize);

    const baseFit = Math.min(canvasSize / sw, canvasSize / sh);
    const drawW = sw * baseFit * (scale / 100) * (scaleX / 100);
    const drawH = sh * baseFit * (scale / 100) * (scaleY / 100);

    ctx.save();
    ctx.translate(canvasSize / 2, canvasSize / 2);
    if (rotation !== 0) {
      ctx.rotate((rotation * Math.PI) / 180);
    }
    ctx.drawImage(srcImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    if (!blob) throw new Error("Failed to render PNG.");
    const buf = await blob.arrayBuffer();
    media.width = canvasSize;
    media.height = canvasSize;
    media.bytes = new Uint8Array(buf);
    media.dataUrl = canvas.toDataURL("image/png");
    return media;
  }

  // ================= HANDLE PICKER =================

  function renderHandleGrid() {
    handleGrid.innerHTML = "";
    for (const preset of HANDLE_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "handle-card" + (draftHandleType === preset.id ? " selected" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(draftHandleType === preset.id));
      btn.innerHTML = `<img src="${presetDataUrl(preset.id)}" alt="${preset.label} stamp handle" /><span>${preset.label}</span>`;
      btn.addEventListener("click", () => {
        draftHandleType = preset.id;
        renderHandleGrid();
        updateHandleResizeUI();
        updateLivePreview();
      });
      handleGrid.appendChild(btn);
    }

    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = "handle-card" + (draftHandleType === "custom" ? " selected" : "");
    customBtn.setAttribute("role", "radio");
    customBtn.setAttribute("aria-checked", String(draftHandleType === "custom"));
    if (draftCustomHandle) {
      customBtn.innerHTML = `<img src="${draftCustomHandle.dataUrl}" alt="Custom stamp handle" /><span>Custom</span>`;
    } else {
      customBtn.innerHTML = `<div class="handle-upload-icon" aria-hidden="true">+</div><span>Custom PNG</span>`;
    }
    customBtn.addEventListener("click", () => {
      customHandleInput.click();
    });
    handleGrid.appendChild(customBtn);
  }

  // ================= CRAFT INGREDIENTS =================

  function renderIngredients() {
    ingredientsList.innerHTML = "";
    draftIngredients.forEach((ing, idx) => {
      const row = document.createElement("div");
      row.className = "ingredient-row";

      const itemInput = document.createElement("input");
      itemInput.type = "text";
      itemInput.setAttribute("list", "baroMaterialsList");
      itemInput.placeholder = "Item identifier (e.g. plastic, iron)";
      itemInput.value = ing.identifier;
      itemInput.setAttribute("aria-label", `Ingredient ${idx + 1} item identifier`);
      itemInput.addEventListener("input", () => {
        draftIngredients[idx].identifier = itemInput.value.trim().toLowerCase();
        updateLivePreview();
      });

      const amtInput = document.createElement("input");
      amtInput.type = "number";
      amtInput.min = "1";
      amtInput.max = "99";
      amtInput.value = String(ing.amount || 1);
      amtInput.setAttribute("aria-label", `Ingredient ${idx + 1} amount`);
      amtInput.addEventListener("input", () => {
        draftIngredients[idx].amount = Math.max(1, Math.min(99, parseInt(amtInput.value, 10) || 1));
        updateLivePreview();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger btn-sm";
      delBtn.textContent = "×";
      delBtn.title = "Remove ingredient";
      delBtn.disabled = draftIngredients.length <= 1;
      delBtn.addEventListener("click", () => {
        if (draftIngredients.length <= 1) return;
        draftIngredients.splice(idx, 1);
        renderIngredients();
        updateLivePreview();
      });

      row.append(itemInput, amtInput, delBtn);
      ingredientsList.appendChild(row);
    });
  }

  // ================= LIVE PREVIEW =================

  function updateMarkDropzoneUI() {
    if (draftMark) {
      markDropPrompt.hidden = true;
      markDropLoaded.hidden = false;
      markThumb.src = draftMark.dataUrl;
      markFileName.textContent = draftMark.name;
      markFileDims.textContent = `Export: ${draftMark.width} × ${draftMark.height} px (source ${draftMark.origWidth}×${draftMark.origHeight})`;

      markResizeBox.hidden = false;
      const sc = draftMark.scale ?? 100;
      const sx = draftMark.scaleX ?? 100;
      const sy = draftMark.scaleY ?? 100;
      const rot = draftMark.rotation ?? 0;
      markScaleInput.value = String(sc);
      markScaleVal.textContent = `${sc}%`;
      markScaleXInput.value = String(sx);
      markScaleXVal.textContent = `${sx}%`;
      markScaleYInput.value = String(sy);
      markScaleYVal.textContent = `${sy}%`;
      markRotInput.value = String(rot);
      markRotVal.textContent = `${rot}°`;
      markQualitySelect.value = String(draftMark.canvasSize || 512);
    } else {
      markDropPrompt.hidden = false;
      markDropLoaded.hidden = true;
      markThumb.removeAttribute("src");
      markResizeBox.hidden = true;
    }
  }

  function updateHandleResizeUI() {
    if (draftHandleType === "custom" && draftCustomHandle) {
      handleResizeBox.hidden = false;
      handleDimsLabel.textContent = `${draftCustomHandle.width} × ${draftCustomHandle.height} px`;
      const sc = draftCustomHandle.scale ?? 100;
      const sx = draftCustomHandle.scaleX ?? 100;
      const sy = draftCustomHandle.scaleY ?? 100;
      handleScaleInput.value = String(sc);
      handleScaleVal.textContent = `${sc}%`;
      handleScaleXInput.value = String(sx);
      handleScaleXVal.textContent = `${sx}%`;
      handleScaleYInput.value = String(sy);
      handleScaleYVal.textContent = `${sy}%`;
    } else {
      handleResizeBox.hidden = true;
    }
  }

  function updateLivePreview() {
    const kind = getSelectedKind();
    const x = parseFloat(posXInput.value) || 0;
    const y = parseFloat(posYInput.value) || 0;
    posXVal.textContent = x.toFixed(2);
    posYVal.textContent = y.toFixed(2);

    // Match BureauDocument.cs exact sizing: 35% for BureauStamp, 20% for BureauStampAdmin
    const sizePct = kind === "BureauStampAdmin" ? 20 : 35;

    if (draftMark) {
      stampOverlay.hidden = false;
      stampOverlayImg.src = draftMark.dataUrl;
      stampOverlay.style.left = `${x * 100}%`;
      stampOverlay.style.top = `${y * 100}%`;
      stampOverlay.style.width = `${sizePct}%`;
      stampOverlay.style.height = `${sizePct}%`;
    } else {
      stampOverlay.hidden = true;
    }

    // Inventory slot + tooltip
    if (draftHandleType === "custom" && draftCustomHandle) {
      invHandleImg.src = draftCustomHandle.dataUrl;
    } else {
      invHandleImg.src = presetDataUrl(draftHandleType === "custom" ? "handle_red" : draftHandleType);
    }

    invName.textContent = stampNameInput.value.trim() || "Your Stamp Name";
    invModTag.textContent = packNameInput.value.trim() || "Custom Bureaucracy Stamps";
    invDesc.textContent = stampDescInput.value.trim() || "Stamp description appears here in Barotrauma tooltips.";

    const metaParts = [];
    if (soldAtMerchantsInput.checked) {
      const price = Math.max(1, parseInt(basePriceInput.value, 10) || 35);
      const stores = getSelectedStores().map((s) => STORE_LABELS[s] || s);
      metaParts.push(stores.length ? `${price} mk (${stores.join(", ")})` : `${price} mk (no store selected)`);
    } else {
      metaParts.push("Not sold at merchants");
    }
    if (isCraftableInput.checked) {
      const validIngs = draftIngredients.filter((i) => i.identifier.trim());
      metaParts.push(validIngs.length ? `Craftable (${validIngs.map((i) => `${i.amount}× ${i.identifier}`).join(", ")})` : "Craftable");
    }
    if (isDestructibleInput.checked) {
      metaParts.push("Destructible");
    }
    invPrice.textContent = metaParts.join(" • ");

    updateXmlPreview();
  }

  // Interactive drag on paper preview
  let isDraggingStamp = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  stampOverlay.addEventListener("pointerdown", (e) => {
    if (!draftMark) return;
    isDraggingStamp = true;
    stampOverlay.setPointerCapture(e.pointerId);
    const sheetRect = paperSheet.getBoundingClientRect();
    const overlayRect = stampOverlay.getBoundingClientRect();
    dragOffsetX = e.clientX - overlayRect.left;
    dragOffsetY = e.clientY - overlayRect.top;
    e.preventDefault();
  });

  stampOverlay.addEventListener("pointermove", (e) => {
    if (!isDraggingStamp) return;
    const sheetRect = paperSheet.getBoundingClientRect();
    const sizeFraction = getSelectedKind() === "BureauStampAdmin" ? 0.20 : 0.35;
    const maxX = Math.max(0, 1 - sizeFraction);
    const maxY = Math.max(0, 1 - sizeFraction);
    const relX = Math.min(maxX, Math.max(0, (e.clientX - dragOffsetX - sheetRect.left) / sheetRect.width));
    const relY = Math.min(maxY, Math.max(0, (e.clientY - dragOffsetY - sheetRect.top) / sheetRect.height));
    posXInput.value = relX.toFixed(2);
    posYInput.value = relY.toFixed(2);
    updateLivePreview();
  });

  const endDrag = () => {
    isDraggingStamp = false;
  };
  stampOverlay.addEventListener("pointerup", endDrag);
  stampOverlay.addEventListener("pointercancel", endDrag);

  // ================= PACK LIST =================

  function renderPackList() {
    packCount.textContent = String(stamps.length);
    exportZipBtn.disabled = stamps.length === 0;
    clearPackBtn.hidden = stamps.length === 0;

    if (stamps.length === 0) {
      packList.innerHTML = `<p class="empty-state">No stamps added yet. Upload a stamp PNG above and click <strong>Add Stamp to Pack</strong>.</p>`;
      updateXmlPreview();
      return;
    }

    packList.innerHTML = "";
    stamps.forEach((st, idx) => {
      const row = document.createElement("div");
      row.className = "pack-item" + (idx === editingIndex ? " editing" : "");

      const handleSrc = st.handleType === "custom" ? st.customHandle.dataUrl : presetDataUrl(st.handleType);
      const kindLabel = st.kind === "BureauStampAdmin" ? "Corner Seal" : "Regular";
      const priceLabel = st.soldAtMerchants ? `${st.basePrice} mk` : "Not sold";
      const flags = [];
      if (st.isCraftable) flags.push("Craftable");
      if (st.isDestructible) flags.push("Destructible");
      const flagSuffix = flags.length ? ` &bull; ${flags.join(" &bull; ")}` : "";

      row.innerHTML = `
        <div class="pack-item-thumbs">
          <img src="${handleSrc}" alt="" />
          <img src="${st.mark.dataUrl}" alt="" />
        </div>
        <div class="pack-item-info">
          <strong>${escapeXml(st.name)}</strong>
          <small><code>${escapeXml(st.id)}</code> &bull; ${kindLabel} (${st.posX.toFixed(2)}, ${st.posY.toFixed(2)}) &bull; ${priceLabel}${flagSuffix}</small>
        </div>
        <div class="pack-item-actions">
          <button class="btn btn-ghost btn-sm" data-action="edit" type="button">Edit</button>
          <button class="btn btn-danger btn-sm" data-action="delete" type="button">Delete</button>
        </div>
      `;

      row.querySelector('[data-action="edit"]').addEventListener("click", () => loadStampIntoEditor(idx));
      row.querySelector('[data-action="delete"]').addEventListener("click", () => {
        stamps.splice(idx, 1);
        if (editingIndex === idx) resetEditor();
        else if (editingIndex > idx) editingIndex--;
        renderPackList();
        setStatus("Stamp removed from pack.", "ok");
      });

      packList.appendChild(row);
    });

    updateXmlPreview();
  }

  function loadStampIntoEditor(idx) {
    const st = stamps[idx];
    if (!st) return;
    editingIndex = idx;
    idManuallyEdited = true;

    editorTitle.textContent = `2. Editing "${st.name}"`;
    newStampBtn.hidden = false;
    saveStampBtn.textContent = "Update Stamp";

    stampNameInput.value = st.name;
    stampIdInput.value = st.id;
    stampDescInput.value = st.description;
    stampNameRuInput.value = st.nameRu || "";
    stampDescRuInput.value = st.descriptionRu || "";
    draftMark = { ...st.mark };
    setSelectedKind(st.kind);
    posXInput.value = st.posX.toFixed(2);
    posYInput.value = st.posY.toFixed(2);
    draftHandleType = st.handleType;
    draftCustomHandle = st.customHandle ? { ...st.customHandle } : null;
    soldAtMerchantsInput.checked = st.soldAtMerchants;
    merchantControls.hidden = !st.soldAtMerchants;
    basePriceInput.value = String(st.basePrice);
    minAvailInput.value = String(st.minAvail);
    maxAvailInput.value = String(st.maxAvail);
    setSelectedStores(st.stores);
    isDestructibleInput.checked = Boolean(st.isDestructible);
    deconstructControls.hidden = !st.isDestructible;
    deconstructTimeInput.value = String(st.deconstructTime || 5);
    isCraftableInput.checked = Boolean(st.isCraftable);
    craftControls.hidden = !st.isCraftable;
    craftTimeInput.value = String(st.craftTime || 10);
    craftSkillInput.value = String(st.craftSkill || 0);
    draftIngredients = (st.ingredients && st.ingredients.length)
      ? st.ingredients.map((i) => ({ ...i }))
      : [{ identifier: "plastic", amount: 1 }, { identifier: "rubber", amount: 1 }];

    updateMarkDropzoneUI();
    renderHandleGrid();
    updateHandleResizeUI();
    renderIngredients();
    updateLivePreview();
    renderPackList();
    setStatus(`Loaded "${st.name}" for editing.`);
  }

  function resetEditor() {
    editingIndex = -1;
    idManuallyEdited = false;
    editorTitle.textContent = "2. Design a Stamp";
    newStampBtn.hidden = true;
    saveStampBtn.textContent = "Add Stamp to Pack";

    stampNameInput.value = "";
    stampIdInput.value = "";
    stampDescInput.value = "";
    stampNameRuInput.value = "";
    stampDescRuInput.value = "";
    draftMark = null;
    setSelectedKind("BureauStamp");
    posXInput.value = "0.35";
    posYInput.value = "0.70";
    draftHandleType = "handle_red";
    draftCustomHandle = null;
    soldAtMerchantsInput.checked = true;
    merchantControls.hidden = false;
    basePriceInput.value = "35";
    minAvailInput.value = "1";
    maxAvailInput.value = "2";
    setSelectedStores(["merchantoutpost", "merchantcity", "merchantresearch", "merchantmilitary"]);
    isDestructibleInput.checked = false;
    deconstructControls.hidden = true;
    deconstructTimeInput.value = "5";
    isCraftableInput.checked = false;
    craftControls.hidden = true;
    craftTimeInput.value = "10";
    craftSkillInput.value = "0";
    draftIngredients = [{ identifier: "plastic", amount: 1 }, { identifier: "rubber", amount: 1 }];

    updateMarkDropzoneUI();
    renderHandleGrid();
    updateHandleResizeUI();
    renderIngredients();
    updateLivePreview();
    renderPackList();
  }

  // ================= MOD XML & FILE GENERATION =================

  function buildModFiles() {
    const packName = (packNameInput.value.trim() || "Custom Bureaucracy Stamps");
    const modVersion = (packVersionInput.value.trim() || "1.0.0");
    const gameVersion = "1.15.33.2";
    const folderName = sanitizeFolderName(packName);

    const hasRussian = stamps.some((s) => (s.nameRu && s.nameRu.trim()) || (s.descriptionRu && s.descriptionRu.trim()));

    const usedPresetHandles = new Set();
    const textureEntries = [];
    const binaryFiles = [];

    // Sound file (bundled so the add-on is 100% self-contained)
    const soundRel = "Content/Sounds/thick_stamp.ogg";
    if (ASSETS.thick_stamp_ogg) {
      binaryFiles.push({ path: `${folderName}/${soundRel}`, bytes: base64ToUint8Array(ASSETS.thick_stamp_ogg) });
    }

    // Items XML + collect textures
    const itemBlocks = [];
    const enLines = [];
    const ruLines = [];

    for (const st of stamps) {
      const markRel = `Content/Textures/${st.id}_mark.png`;
      textureEntries.push(markRel);
      binaryFiles.push({ path: `${folderName}/${markRel}`, bytes: st.mark.bytes });

      let handleRel;
      let handleW;
      let handleH;
      if (st.handleType === "custom" && st.customHandle) {
        handleRel = `Content/Textures/${st.id}_handle.png`;
        handleW = st.customHandle.width;
        handleH = st.customHandle.height;
        textureEntries.push(handleRel);
        binaryFiles.push({ path: `${folderName}/${handleRel}`, bytes: st.customHandle.bytes });
      } else {
        const presetId = st.handleType in ASSETS ? st.handleType : "handle_red";
        handleRel = `Content/Textures/${presetId}.png`;
        handleW = ASSETS[presetId].width;
        handleH = ASSETS[presetId].height;
        if (!usedPresetHandles.has(presetId)) {
          usedPresetHandles.add(presetId);
          textureEntries.push(handleRel);
          binaryFiles.push({ path: `${folderName}/${handleRel}`, bytes: base64ToUint8Array(ASSETS[presetId].base64) });
        }
      }

      // Price XML
      let priceXml = "";
      if (st.soldAtMerchants && st.stores.length > 0) {
        const storeLines = [];
        for (const storeId of Object.keys(STORE_LABELS)) {
          if (st.stores.includes(storeId)) {
            storeLines.push(`      <Price storeidentifier="${storeId}" minavailable="${st.minAvail}" maxavailable="${st.maxAvail}" />`);
          } else {
            storeLines.push(`      <Price storeidentifier="${storeId}" sold="false" />`);
          }
        }
        priceXml = `    <Price baseprice="${st.basePrice}">\n${storeLines.join("\n")}\n    </Price>\n`;
      }

      const compTag = st.kind === "BureauStampAdmin" ? "BureauStampAdmin" : "BureauStamp";
      const posAttr = `${st.posX.toFixed(2)}, ${st.posY.toFixed(2)}`;

      // Fabricate XML (optional)
      let fabricateXml = "";
      if (st.isCraftable && st.ingredients && st.ingredients.length > 0) {
        const fabLines = [];
        if (st.craftSkill > 0) {
          fabLines.push(`      <RequiredSkill identifier="mechanical" level="${st.craftSkill}" />`);
        }
        for (const ing of st.ingredients) {
          const amtAttr = ing.amount > 1 ? ` amount="${ing.amount}"` : "";
          fabLines.push(`      <RequiredItem identifier="${escapeXml(ing.identifier)}"${amtAttr} />`);
        }
        fabricateXml = `\n    <Fabricate suitablefabricators="fabricator" requiredtime="${st.craftTime}">\n${fabLines.join("\n")}\n    </Fabricate>`;
      }

      // Deconstruct to nothing XML (optional)
      let deconstructXml = "";
      if (st.isDestructible) {
        deconstructXml = `\n    <Deconstruct time="${st.deconstructTime}" />`;
      }

      itemBlocks.push(
`  <Item identifier="${escapeXml(st.id)}" name="" description="" category="Equipment" tags="smallitem,bureau_tool" scale="0.08" impactsoundtag="impact_metal_light">
${priceXml}    <${compTag} relativeposition="${posAttr}">
      <StampSprite texture="%ModDir%/${markRel}" sourcerect="0,0,${st.mark.width},${st.mark.height}" />
      <Sound file="%ModDir%/${soundRel}" type="OnUse" range="500" />
    </${compTag}>
    <Sprite texture="%ModDir%/${handleRel}" sourcerect="0,0,${handleW},${handleH}" depth="0.6" origin="0.5,0.5" />
    <Body width="20" height="30" density="20" />
    <Holdable slots="Any,RightHand,LeftHand" holdpos="45,-15" handle1="0,0" />${fabricateXml}${deconstructXml}
  </Item>`
      );

      enLines.push(`  <entityname.${st.id}>${escapeXml(st.name)}</entityname.${st.id}>`);
      if (st.description) {
        enLines.push(`  <entitydescription.${st.id}>${escapeXml(st.description)}</entitydescription.${st.id}>`);
      }

      if (hasRussian) {
        const rName = (st.nameRu && st.nameRu.trim()) ? st.nameRu.trim() : st.name;
        const rDesc = (st.descriptionRu && st.descriptionRu.trim()) ? st.descriptionRu.trim() : st.description;
        ruLines.push(`  <entityname.${st.id}>${escapeXml(rName)}</entityname.${st.id}>`);
        if (rDesc) {
          ruLines.push(`  <entitydescription.${st.id}>${escapeXml(rDesc)}</entitydescription.${st.id}>`);
        }
      }
    }

    const itemsXml = `<?xml version="1.0" encoding="utf-8"?>\n<Items>\n${itemBlocks.join("\n")}\n</Items>\n`;

    const englishXml =
`<?xml version="1.0" encoding="utf-8"?>
<infotexts language="English" nowarning="true" translatedname="English">
${enLines.join("\n")}
</infotexts>
`;

    const russianXml = hasRussian
      ? `<?xml version="1.0" encoding="utf-8"?>\n<infotexts language="Russian" nowarning="true" nowhitespace="false" translatedname="Русский">\n${ruLines.join("\n")}\n</infotexts>\n`
      : null;

    const otherEntries = [
      `  <Other file="%ModDir%/${soundRel}" />`,
      ...textureEntries.map((t) => `  <Other file="%ModDir%/${t}" />`)
    ];
    const textEntries = [
      `  <Text file="%ModDir%/Content/Localizations/English.xml" />`,
      ...(hasRussian ? [`  <Text file="%ModDir%/Content/Localizations/Russian.xml" />`] : [])
    ];

    const filelistXml =
`<?xml version="1.0" encoding="utf-8"?>
<contentpackage name="${escapeXml(packName)}" corepackage="false" modversion="${escapeXml(modVersion)}" gameversion="${gameVersion}">
  <Dependency identifier="bureaucracy" names="Bureaucracy, Please!" ids="3816792754" isoptional="false" order="None" />
  <Item file="%ModDir%/Content/Items/custom_stamps.xml" />
${otherEntries.join("\n")}
${textEntries.join("\n")}
</contentpackage>
`;

    const readmeTxt =
`${packName} (v${modVersion})
Generated with Bureaucracy, Please! Stamp Pack Creator

HOW TO INSTALL:
1. Extract this folder ("${folderName}") into:
   Barotrauma/LocalMods/${folderName}
2. In Barotrauma -> Mods, enable:
   - LuaCsForBarotrauma
   - Bureaucracy, Please!
   - ${packName}
3. For Multiplayer:
   Because this stamp pack contains only XML, textures, and sound (no C# code),
   joining players will automatically download it from the server (or you can
   publish it to the Steam Workshop via Barotrauma's Publish tab).
`;

    return {
      folderName,
      filelistXml,
      itemsXml,
      englishXml,
      russianXml,
      readmeTxt,
      binaryFiles
    };
  }

  function updateXmlPreview() {
    if (stamps.length === 0) {
      xmlPreviewCode.textContent = "<!-- Add at least one stamp to preview generated Barotrauma XML -->";
      return;
    }
    const mod = buildModFiles();
    if (activeXmlTab === "filelist") xmlPreviewCode.textContent = mod.filelistXml;
    else if (activeXmlTab === "items") xmlPreviewCode.textContent = mod.itemsXml;
    else if (activeXmlTab === "english") xmlPreviewCode.textContent = mod.englishXml;
    else if (activeXmlTab === "russian") {
      xmlPreviewCode.textContent = mod.russianXml || "<!-- No Russian translations entered yet. Expand 'Optional Russian Localization' to generate Russian.xml. -->";
    }
  }

  // ================= PURE JS ZIP WRITER (STORE + CRC-32) =================

  const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createZipBlob(files) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    for (const entry of files) {
      const nameBytes = encoder.encode(entry.path.replace(/\\/g, "/"));
      const dataBytes = entry.bytes instanceof Uint8Array ? entry.bytes : encoder.encode(entry.text);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true); // signature
      lv.setUint16(4, 20, true);         // version needed (2.0)
      lv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
      lv.setUint16(8, 0, true);          // method: STORE
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      // Central directory header (46 bytes + name)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    }

    let centralSize = 0;
    for (const part of centralParts) centralSize += part.length;

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: "application/zip" });
  }

  // ================= EVENT HANDLERS =================

  packNameInput.addEventListener("input", updateLivePreview);
  packVersionInput.addEventListener("input", updateXmlPreview);

  stampNameInput.addEventListener("input", () => {
    if (!idManuallyEdited) {
      stampIdInput.value = makeAutoId(stampNameInput.value);
    }
    updateLivePreview();
  });

  stampIdInput.addEventListener("input", () => {
    idManuallyEdited = stampIdInput.value.trim().length > 0;
  });

  stampDescInput.addEventListener("input", updateLivePreview);
  posXInput.addEventListener("input", updateLivePreview);
  posYInput.addEventListener("input", updateLivePreview);
  basePriceInput.addEventListener("input", updateLivePreview);

  document.querySelectorAll('input[name="stampKind"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.value === "BureauStampAdmin") {
        posXInput.value = "0.72";
        posYInput.value = "0.75";
      } else {
        posXInput.value = "0.35";
        posYInput.value = "0.70";
      }
      updateLivePreview();
    });
  });

  soldAtMerchantsInput.addEventListener("change", () => {
    merchantControls.hidden = !soldAtMerchantsInput.checked;
    updateLivePreview();
  });

  isDestructibleInput.addEventListener("change", () => {
    deconstructControls.hidden = !isDestructibleInput.checked;
    updateLivePreview();
  });
  deconstructTimeInput.addEventListener("input", updateXmlPreview);

  isCraftableInput.addEventListener("change", () => {
    craftControls.hidden = !isCraftableInput.checked;
    updateLivePreview();
  });
  craftTimeInput.addEventListener("input", updateXmlPreview);
  craftSkillInput.addEventListener("input", updateXmlPreview);

  addIngredientBtn.addEventListener("click", () => {
    draftIngredients.push({ identifier: "iron", amount: 1 });
    renderIngredients();
    updateLivePreview();
  });

  document.querySelectorAll("input[data-store]").forEach((cb) => {
    cb.addEventListener("change", updateLivePreview);
  });

  // Stamp Mark upload & drag-drop
  async function handleMarkFile(file) {
    if (!file) return;
    try {
      draftMark = await loadImageFileAsPng(file);
      if (!stampNameInput.value.trim()) {
        const inferred = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
        if (inferred) {
          stampNameInput.value = inferred.replace(/\b\w/g, (c) => c.toUpperCase());
          if (!idManuallyEdited) stampIdInput.value = makeAutoId(stampNameInput.value);
        }
      }
      updateMarkDropzoneUI();
      updateLivePreview();
      setStatus(`Loaded "${draftMark.name}" (${draftMark.width}×${draftMark.height} px).`, "ok");
    } catch (err) {
      setStatus(err.message || "Failed to load image.", "error");
    }
  }

  markDropzone.addEventListener("click", (e) => {
    if (e.target === changeMarkBtn) return;
    markFileInput.click();
  });
  markDropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      markFileInput.click();
    }
  });
  changeMarkBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    markFileInput.click();
  });
  markFileInput.addEventListener("change", () => {
    if (markFileInput.files[0]) handleMarkFile(markFileInput.files[0]);
    markFileInput.value = "";
  });

  markDropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    markDropzone.classList.add("drag-over");
  });
  markDropzone.addEventListener("dragleave", () => markDropzone.classList.remove("drag-over"));
  markDropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    markDropzone.classList.remove("drag-over");
    if (e.dataTransfer.files[0]) handleMarkFile(e.dataTransfer.files[0]);
  });

  // Custom Handle PNG upload
  customHandleInput.addEventListener("change", async () => {
    const file = customHandleInput.files[0];
    customHandleInput.value = "";
    if (!file) return;
    try {
      draftCustomHandle = await loadImageFileAsPng(file);
      draftCustomHandle.canvasSize = 256;
      draftHandleType = "custom";
      renderHandleGrid();
      updateHandleResizeUI();
      updateLivePreview();
      setStatus(`Loaded custom handle "${draftCustomHandle.name}" (${draftCustomHandle.width}×${draftCustomHandle.height} px).`, "ok");
    } catch (err) {
      setStatus(err.message || "Failed to load handle image.", "error");
    }
  });

  // Stamp PNG Visual Size, Aspect Stretch & Rotation handlers
  let markRenderSeq = 0;
  async function applyMarkTransform() {
    if (!draftMark) return;
    const seq = ++markRenderSeq;
    const opts = {
      scale: parseInt(markScaleInput.value, 10) || 100,
      scaleX: parseInt(markScaleXInput.value, 10) || 100,
      scaleY: parseInt(markScaleYInput.value, 10) || 100,
      rotation: parseInt(markRotInput.value, 10) || 0,
      canvasSize: parseInt(markQualitySelect.value, 10) || 512
    };
    markScaleVal.textContent = `${opts.scale}%`;
    markScaleXVal.textContent = `${opts.scaleX}%`;
    markScaleYVal.textContent = `${opts.scaleY}%`;
    markRotVal.textContent = `${opts.rotation}°`;

    try {
      await renderTransformedPng(draftMark, opts);
      if (seq !== markRenderSeq) return;
      updateMarkDropzoneUI();
      updateLivePreview();
    } catch (err) {
      setStatus(err.message || "Failed to transform stamp PNG.", "error");
    }
  }

  markScaleInput.addEventListener("input", applyMarkTransform);
  markScaleXInput.addEventListener("input", applyMarkTransform);
  markScaleYInput.addEventListener("input", applyMarkTransform);
  markRotInput.addEventListener("input", applyMarkTransform);
  markQualitySelect.addEventListener("change", applyMarkTransform);

  markResizeResetBtn.addEventListener("click", () => {
    if (!draftMark) return;
    markScaleInput.value = "100";
    markScaleXInput.value = "100";
    markScaleYInput.value = "100";
    markRotInput.value = "0";
    applyMarkTransform();
  });

  document.querySelectorAll(".preset-btn[data-aspect]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!draftMark) return;
      const spec = btn.dataset.aspect;
      if (spec === "original") {
        markScaleXInput.value = "100";
        markScaleYInput.value = "100";
        applyMarkTransform();
        return;
      }
      const [rw, rh] = spec.split(":").map(Number);
      if (!rw || !rh) return;
      // Compute scaleX / scaleY so the rendered stamp matches exact target aspect ratio rw:rh
      const origRatio = draftMark.origWidth / draftMark.origHeight;
      const targetRatio = rw / rh;
      let sx = 100;
      let sy = 100;
      if (targetRatio > origRatio) {
        // Need wider -> keep width 100%, reduce height
        sy = Math.max(25, Math.min(100, Math.round((origRatio / targetRatio) * 100)));
      } else {
        // Need taller -> keep height 100%, reduce width
        sx = Math.max(25, Math.min(100, Math.round((targetRatio / origRatio) * 100)));
      }
      markScaleXInput.value = String(sx);
      markScaleYInput.value = String(sy);
      applyMarkTransform();
    });
  });

  // Custom Handle PNG Transform handlers
  let handleRenderSeq = 0;
  async function applyHandleTransform() {
    if (!draftCustomHandle) return;
    const seq = ++handleRenderSeq;
    const opts = {
      scale: parseInt(handleScaleInput.value, 10) || 100,
      scaleX: parseInt(handleScaleXInput.value, 10) || 100,
      scaleY: parseInt(handleScaleYInput.value, 10) || 100,
      rotation: 0,
      canvasSize: 256
    };
    handleScaleVal.textContent = `${opts.scale}%`;
    handleScaleXVal.textContent = `${opts.scaleX}%`;
    handleScaleYVal.textContent = `${opts.scaleY}%`;

    try {
      await renderTransformedPng(draftCustomHandle, opts);
      if (seq !== handleRenderSeq) return;
      renderHandleGrid();
      updateHandleResizeUI();
      updateLivePreview();
    } catch (err) {
      setStatus(err.message || "Failed to transform handle PNG.", "error");
    }
  }

  handleScaleInput.addEventListener("input", applyHandleTransform);
  handleScaleXInput.addEventListener("input", applyHandleTransform);
  handleScaleYInput.addEventListener("input", applyHandleTransform);

  handleResizeResetBtn.addEventListener("click", () => {
    if (!draftCustomHandle) return;
    handleScaleInput.value = "100";
    handleScaleXInput.value = "100";
    handleScaleYInput.value = "100";
    applyHandleTransform();
  });

  // Save / Add Stamp
  stampForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const name = stampNameInput.value.trim();
    if (!name) {
      setStatus("Please enter a Stamp Name.", "error");
      stampNameInput.focus();
      return;
    }

    if (!draftMark) {
      setStatus("Please upload a Stamp Imprint PNG first.", "error");
      markDropzone.focus();
      return;
    }

    let id = slugify(stampIdInput.value.trim() || makeAutoId(name));
    if (!id) {
      setStatus("Please enter a valid ASCII identifier (letters, numbers, underscores).", "error");
      stampIdInput.focus();
      return;
    }
    if (!id.startsWith("custom_stamp_") && !id.startsWith("bureau_stamp_")) {
      // Keep user's custom ID cleanly if manually entered
    }

    // Check duplicate identifier in pack
    const dupIdx = stamps.findIndex((s, i) => s.id === id && i !== editingIndex);
    if (dupIdx !== -1) {
      setStatus(`Identifier "${id}" is already used by another stamp in this pack.`, "error");
      stampIdInput.focus();
      return;
    }

    const minAvail = Math.max(1, parseInt(minAvailInput.value, 10) || 1);
    const maxAvail = Math.max(minAvail, parseInt(maxAvailInput.value, 10) || minAvail);
    const basePrice = Math.max(1, parseInt(basePriceInput.value, 10) || 35);
    const isDestructible = isDestructibleInput.checked;
    const deconstructTime = Math.max(0.5, parseFloat(deconstructTimeInput.value) || 5);
    const isCraftable = isCraftableInput.checked;
    const craftTime = Math.max(1, parseInt(craftTimeInput.value, 10) || 10);
    const craftSkill = Math.max(0, Math.min(100, parseInt(craftSkillInput.value, 10) || 0));

    let cleanedIngredients = [];
    if (isCraftable) {
      cleanedIngredients = draftIngredients
        .map((ing) => ({
          identifier: slugify(ing.identifier),
          amount: Math.max(1, Math.min(99, parseInt(ing.amount, 10) || 1))
        }))
        .filter((ing) => ing.identifier.length > 0);
      if (cleanedIngredients.length === 0) {
        setStatus("Add at least one valid crafting ingredient identifier (e.g. plastic, iron).", "error");
        return;
      }
    }

    const record = {
      id,
      name,
      description: stampDescInput.value.trim(),
      nameRu: stampNameRuInput.value.trim(),
      descriptionRu: stampDescRuInput.value.trim(),
      mark: { ...draftMark },
      kind: getSelectedKind(),
      posX: Math.min(0.9, Math.max(0, parseFloat(posXInput.value) || 0)),
      posY: Math.min(0.9, Math.max(0, parseFloat(posYInput.value) || 0)),
      handleType: draftHandleType,
      customHandle: draftHandleType === "custom" && draftCustomHandle ? { ...draftCustomHandle } : null,
      soldAtMerchants: soldAtMerchantsInput.checked,
      basePrice,
      minAvail,
      maxAvail,
      stores: getSelectedStores(),
      isDestructible,
      deconstructTime,
      isCraftable,
      craftTime,
      craftSkill,
      ingredients: cleanedIngredients
    };

    if (editingIndex >= 0) {
      stamps[editingIndex] = record;
      setStatus(`Updated "${record.name}".`, "ok");
    } else {
      stamps.push(record);
      setStatus(`Added "${record.name}" to pack (${stamps.length} total).`, "ok");
    }

    resetEditor();
  });

  newStampBtn.addEventListener("click", () => {
    resetEditor();
    setStatus("Ready to create a new stamp.");
  });

  resetFormBtn.addEventListener("click", () => {
    resetEditor();
    setStatus("");
  });

  clearPackBtn.addEventListener("click", () => {
    if (!confirm("Remove all stamps from this pack?")) return;
    stamps.length = 0;
    resetEditor();
    setStatus("Cleared stamp pack.");
  });

  // XML Preview Tabs
  document.querySelectorAll(".xml-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".xml-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      activeXmlTab = tab.dataset.xmlTab;
      updateXmlPreview();
    });
  });

  // Export ZIP
  exportZipBtn.addEventListener("click", () => {
    if (stamps.length === 0) return;
    const mod = buildModFiles();
    const f = mod.folderName;

    const zipEntries = [
      { path: `${f}/filelist.xml`, text: mod.filelistXml },
      { path: `${f}/README.txt`, text: mod.readmeTxt },
      { path: `${f}/Content/Items/custom_stamps.xml`, text: mod.itemsXml },
      { path: `${f}/Content/Localizations/English.xml`, text: mod.englishXml },
      ...(mod.russianXml ? [{ path: `${f}/Content/Localizations/Russian.xml`, text: mod.russianXml }] : []),
      ...mod.binaryFiles
    ];

    const blob = createZipBlob(zipEntries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${f}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setStatus(`Exported "${f}.zip" (${stamps.length} stamp${stamps.length === 1 ? "" : "s"}). Extract into Barotrauma/LocalMods/.`, "ok");
  });

  // Init
  renderHandleGrid();
  updateHandleResizeUI();
  renderIngredients();
  updateMarkDropzoneUI();
  updateLivePreview();
  renderPackList();
})();
