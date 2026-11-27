/* =========================================
   API YAPILANDIRMASI – Groq anahtarı yalnızca sunucuda tutulur.
   ========================================= */
const API_BASE = window.MobilGarajMobile?.isNativeApp
    ? (window.MobilGarajMobile.apiBase || "/api/__unconfigured__")
    : (/^https?:$/.test(window.location.protocol) ? "/api" : "http://localhost:3000/api");

async function apiFetch(url, options = {}) {
    const token = window.MobilGarajSession?.token?.();
    const headers = new Headers(options.headers || {});
    if (token) headers.set("Authorization", "Bearer " + token);
    let res;
    try {
        res = await fetch(url, { ...options, headers });
        window.MobilGarajConnection?.hide?.();
    } catch (error) {
        if (window.MobilGarajMobile?.isNativeApp)
            window.MobilGarajConnection?.show?.(navigator.onLine === false);
        throw new Error(navigator.onLine === false
            ? "İnternet bağlantısı gerekli. Wi-Fi veya mobil veriyi açın."
            : "Sunucuya ulaşılamıyor. İnternet bağlantını kontrol edip tekrar dene.");
    }
    if (res.status === 401 && !/\/(login|register)$/.test(String(url))) {
        window.MobilGarajSession?.clear?.();
        if (!window.location.pathname.endsWith("/login.html")) window.location.replace("login.html");
    }
    return res;
}

// Sayfanın üst menüsü en üstte görünür; aşağı kaydırırken gizlenir, yukarı çıkarken açılır.
// Login sayfasında .nav-bar olmadığı için hiçbir değişiklik yapmaz.
(function setupScrollAwareNavbar() {
    const nav = document.querySelector(".nav-bar");
    if (!nav) return;
    let previousY = Math.max(0, window.scrollY);
    let scheduled = false;
    window.addEventListener("scroll", () => {
        if (scheduled) return;
        scheduled = true;
        window.requestAnimationFrame(() => {
            const currentY = Math.max(0, window.scrollY);
            const delta = currentY - previousY;
            if (currentY <= 90 || delta < -3) {
                nav.classList.remove("nav-scroll-hidden");
            } else if (delta > 3 && currentY > nav.offsetHeight + 20) {
                nav.classList.add("nav-scroll-hidden");
            }
            previousY = currentY;
            scheduled = false;
        });
    }, { passive: true });
})();

/* =========================================
   GİRİŞ / KAYIT EKRANI FONKSİYONLARI
   ========================================= */
function switchMode(mode) {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const tabLogin = document.getElementById("tabLogin");
    const tabRegister = document.getElementById("tabRegister");
    const indicator = document.getElementById("tabIndicator");
    const alertBox = document.getElementById("authAlert");

    if (!loginForm || !registerForm) return;
    if (alertBox) alertBox.classList.add("hidden");

    if (mode === "login") {
        indicator.style.transform = "translateX(0%)";
        tabLogin.classList.add("active");
        tabRegister.classList.remove("active");
        registerForm.classList.add("hidden");
        loginForm.classList.remove("hidden", "slide-in-right");
        void loginForm.offsetWidth;
        loginForm.classList.add("slide-in-left");
    } else {
        indicator.style.transform = "translateX(100%)";
        tabRegister.classList.add("active");
        tabLogin.classList.remove("active");
        loginForm.classList.add("hidden");
        registerForm.classList.remove("hidden", "slide-in-left");
        void registerForm.offsetWidth;
        registerForm.classList.add("slide-in-right");
    }
}

function selectRegisterRole(role) {
    const userCard = document.getElementById("roleUserCard");
    const dealerCard = document.getElementById("roleDealerCard");
    const nameLabel = document.getElementById("regNameLabel");
    const nameInput = document.getElementById("regName");

    if (role === "dealer") {
        dealerCard.classList.add("active");
        userCard.classList.remove("active");
        dealerCard.querySelector("input").checked = true;
        nameLabel.textContent = "Galeri / İşletme Adı";
        nameInput.placeholder = "Örn: Yıldız Otomotiv Galeri";
    } else {
        userCard.classList.add("active");
        dealerCard.classList.remove("active");
        userCard.querySelector("input").checked = true;
        nameLabel.textContent = "Ad Soyad";
        nameInput.placeholder = "Adınız ve soyadınız";
    }
}

function togglePass(inputId, btn) {
    const input = document.getElementById(inputId);
    if (input.type === "password") {
        input.type = "text";
        btn.classList.add("active-eye");
    } else {
        input.type = "password";
        btn.classList.remove("active-eye");
    }
}

function showAuthAlert(msg) {
    const alertBox = document.getElementById("authAlert");
    if (!alertBox) return;
    alertBox.textContent = msg;
    alertBox.classList.remove("hidden");
}

async function handleAuth(e, type) {
    e.preventDefault();
    const alertBox = document.getElementById("authAlert");
    if (alertBox) alertBox.classList.add("hidden");

    try {
        if (type === "register") {
            const fullName = document.getElementById("regName").value.trim();
            const email = document.getElementById("regEmail").value.trim();
            const password = document.getElementById("regPassword").value;
            const role = document.querySelector('input[name="regRole"]:checked').value;

            const res = await apiFetch(`${API_BASE}/register`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fullName, email, password, role })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Kayıt başarısız.");

            window.MobilGarajSession.save(data);
            window.location.href = "home.html";
        } else {
            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;

            const res = await apiFetch(`${API_BASE}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Giriş başarısız.");

            window.MobilGarajSession.save(data);
            window.location.href = "home.html";
        }
    } catch (err) {
        showAuthAlert(err.message);
    }
}

/* =========================================
   MARKA -> MODEL -> YIL -> MOTOR (YEREL JSON KATALOĞU)
   ========================================= */
let currentModelDetails = null;
let catalogRequestId = 0;
const CUSTOM_ENGINE = "__other_engine__";

function setCatalogStatus(message, warning = false) {
    const status = document.getElementById("catalogStatus");
    if (status) {
        status.textContent = message;
        status.classList.toggle("catalog-warning", warning);
    }
}

function fillOptions(select, values, placeholder) {
    select.replaceChildren(new Option(placeholder, ""));
    for (const value of values) select.add(new Option(value, value));
}

async function initCarSelectors() {
    const select = document.getElementById("carBrand");
    if (!select) return;
    select.disabled = true;
    fillOptions(select, [], "Markalar yükleniyor...");
    try {
        const response = await apiFetch(`${API_BASE}/catalog/brands`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Markalar yüklenemedi.");
        fillOptions(select, data.brands || [], "Marka Seçiniz...");
        select.disabled = false;
        setCatalogStatus(`${data.meta?.totalBrands || data.brands?.length || 0} marka · ${data.meta?.totalEngines || 0} motor kaydı · Kaynakta bulunmayanlar için manuel giriş kullanılabilir.`);
        if (data.meta?.updateState === 'indiriliyor') {
            setCatalogStatus(`Geniş motor kataloğu indiriliyor. Bu sırada ${data.meta.totalEngines || 0} yerel motor kaydı kullanılabilir.`);
            watchCatalogUpdate();
        }
    } catch (error) {
        fillOptions(select, [], "Marka listesi alınamadı");
        setCatalogStatus("Markalar yüklenemedi. Node.js sunucusunu kontrol edin.", true);
        console.error(error);
    }
}

let catalogWatchTimer = null;
function watchCatalogUpdate() {
    if (catalogWatchTimer !== null) return;
    let attempts = 0;
    catalogWatchTimer = setInterval(async () => {
        attempts++;
        try {
            const r = await apiFetch(`${API_BASE}/catalog/status`);
            if (!r.ok) return;
            const state = await r.json();
            if (state.status === 'hazır') {
                clearInterval(catalogWatchTimer);
                catalogWatchTimer = null;
                setCatalogStatus(`Yeni katalog yüklendi: ${state.totalEngines} motor, ${state.totalModels} model. Yeni seçenekleri görmek için sayfayı yenileyebilirsiniz.`);
            } else if (state.status === 'indirilemedi') {
                clearInterval(catalogWatchTimer);
                catalogWatchTimer = null;
                setCatalogStatus('Geniş veri kaynağına erişilemedi; yerel motorlar kullanılabilir. Daha sonra tekrar deneyebilirsiniz.', true);
            }
        } catch (error) { /* Ağ yoksa yerel katalogla devam et. */ }
        if (attempts >= 30 && catalogWatchTimer !== null) {
            clearInterval(catalogWatchTimer);
            catalogWatchTimer = null;
        }
    }, 5000);
}

function clearModelFields() {
    currentModelDetails = null;
    const year = document.getElementById("carYear");
    const engine = document.getElementById("carEngine");
    fillOptions(year, [], "Önce Model Seçin");
    fillOptions(engine, [], "Önce Model Seçin");
    year.disabled = true;
    engine.disabled = true;
    document.getElementById("carFuel").value = "";
    document.getElementById("carFuel").readOnly = true;
    document.getElementById("manualEngineFields").classList.add("hidden");
    document.getElementById("carEngineManual").required = false;
}

async function onBrandChange() {
    const requestId = ++catalogRequestId;
    const brand = document.getElementById("carBrand").value;
    const models = document.getElementById("carModel");
    clearModelFields();
    if (!brand) {
        fillOptions(models, [], "Önce Marka Seçin");
        models.disabled = true;
        return;
    }
    fillOptions(models, [], "Modeller getiriliyor...");
    models.disabled = true;
    try {
        const response = await apiFetch(`${API_BASE}/catalog/models?brand=${encodeURIComponent(brand)}`);
        const data = await response.json();
        if (requestId !== catalogRequestId) return;
        if (!response.ok) throw new Error(data.error || "Modeller alınamadı.");
        fillOptions(models, data.models || [], "Model Seçiniz...");
        models.disabled = !data.models?.length;
        setCatalogStatus(`${brand}: ${data.models.length} model. Motor kaydı olmayan modellerde elle giriş yapılabilir.`);
    } catch (error) {
        if (requestId !== catalogRequestId) return;
        fillOptions(models, [], "Modeller yüklenemedi");
        setCatalogStatus(error.message, true);
        console.error(error);
    }
}

async function onModelChange() {
    const requestId = ++catalogRequestId;
    const brand = document.getElementById("carBrand").value;
    const model = document.getElementById("carModel").value;
    clearModelFields();
    if (!brand || !model) return;
    const yearSelect = document.getElementById("carYear");
    const engineSelect = document.getElementById("carEngine");
    fillOptions(yearSelect, [], "Yıllar getiriliyor...");
    fillOptions(engineSelect, [], "Motorlar getiriliyor...");
    try {
        const response = await apiFetch(`${API_BASE}/catalog/details?brand=${encodeURIComponent(brand)}&model=${encodeURIComponent(model)}`);
        const data = await response.json();
        if (requestId !== catalogRequestId) return;
        if (!response.ok) throw new Error(data.error || "Model detayları alınamadı.");
        currentModelDetails = data;

        // Bilinmeyen üretim yılları kesinmiş gibi sunulmaz; kullanıcı model yılını kendisi seçer.
        const thisYear = new Date().getFullYear();
        const minYear = Number.isInteger(data.minYear) ? data.minYear : 1900;
        const maxYear = Number.isInteger(data.maxYear) ? data.maxYear : thisYear;
        const years = [];
        for (let y = Math.min(maxYear, thisYear + 1); y >= Math.max(1880, minYear); y--) years.push(String(y));
        fillOptions(yearSelect, years, "Model Yılını Seçiniz...");
        yearSelect.disabled = false;
        refreshEngineOptions();
        const note = data.hasEngineData
            ? `${data.engines.length} motor seçeneği · Küresel motorların Türkiye satışı kesin değildir.`
            : "Bu model için doğrulanmış motor kaydı yok. Motoru elle girebilirsiniz.";
        setCatalogStatus(`${note} ${!data.minYear || !data.maxYear ? 'Üretim yılı aralığı kesin değil.' : ''}`, !data.hasEngineData);
    } catch (error) {
        if (requestId !== catalogRequestId) return;
        clearModelFields();
        setCatalogStatus(error.message, true);
        console.error(error);
    }
}

function refreshEngineOptions() {
    const select = document.getElementById("carEngine");
    const year = Number(document.getElementById("carYear").value);
    fillOptions(select, [], "Motor Seçiniz...");
    let availableCount=0;
    for (const eng of currentModelDetails?.engines || []) {
        if (year && eng.startYear && year < eng.startYear) continue;
        if (year && eng.endYear && year > eng.endYear) continue;
        const suffix = eng.hp == null || /\b(?:hp|ps|bg)\b/i.test(eng.name) ? "" : ` · ${eng.hp} HP`;
        const value = `${eng.name}${suffix}`;
        const uncertainYear = eng.recordType === 'referans_motor' ? ' · Yıl teyidi yok' : '';
        const option = new Option(`${value}${eng.fuel ? ' · ' + eng.fuel : ''}${uncertainYear}`, value);
        option.dataset.fuel = eng.fuel || "";
        option.dataset.hp = eng.hp == null ? "" : String(eng.hp);
        select.add(option);
        availableCount++;
    }
    select.add(new Option("Diğer / Motoru elle gireceğim", CUSTOM_ENGINE));
    select.disabled = false;
    if (select.options.length === 2) select.value = CUSTOM_ENGINE;
    if (year && currentModelDetails) {
        setCatalogStatus(availableCount
          ? `${year} için ${availableCount} motor listeleniyor. Türkiye pazarı/yıl eşleşmesi yalnızca teyitli kayıtlarda kesinleşir.`
          : `${year} için motor kaydı bulunmadı; motoru elle girebilirsiniz.`, !availableCount);
    }
    onEngineChange();
}

function onYearChange() {
    if (currentModelDetails) refreshEngineOptions();
}

function onEngineChange() {
    const select = document.getElementById("carEngine");
    const opt = select.options[select.selectedIndex];
    const manual = select.value === CUSTOM_ENGINE;
    const input = document.getElementById("carEngineManual");
    const container = document.getElementById("manualEngineFields");
    const fuel = document.getElementById("carFuel");
    container.classList.toggle("hidden", !manual);
    input.required = manual;
    fuel.value = manual ? "" : opt?.dataset.fuel || "";
    fuel.readOnly = !manual && Boolean(opt?.dataset.fuel);
    fuel.placeholder = fuel.readOnly ? "Motor seçince otomatik dolar" : "Örn: Benzin, Dizel, Elektrik";
}

/* =========================================
   KASA GÖRSELİ FALLBACK
   ========================================= */
const FALLBACK_CAR_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220" width="400" height="220">
  <rect width="400" height="220" fill="#f4f7fc"/>
  <ellipse cx="200" cy="175" rx="145" ry="12" fill="#dce5f5"/>
  <path d="M68 142 L82 108 C90 92 108 82 135 80 L235 80 C265 80 285 92 302 110 L334 118 C344 121 348 128 348 138 L348 150 C348 156 343 160 336 160 L66 160 C59 160 54 155 54 149 L54 145 C54 142 60 142 68 142 Z" fill="#1e50a2"/>
  <path d="M112 108 L138 88 L228 88 L262 108 Z" fill="#dbeafe"/>
  <circle cx="115" cy="158" r="24" fill="#111827"/>
  <circle cx="115" cy="158" r="12" fill="#9ca3af"/>
  <circle cx="285" cy="158" r="24" fill="#111827"/>
  <circle cx="285" cy="158" r="12" fill="#9ca3af"/>
  <text x="200" y="204" font-family="sans-serif" font-size="13" font-weight="600" fill="#1e50a2" text-anchor="middle">Araç Görseli</text>
</svg>`);

function applyImageFallback(imgElement, srcPath) {
    imgElement.onerror = function () {
        this.onerror = null;
        this.src = FALLBACK_CAR_SVG;
    };
    imgElement.src = srcPath;
}

/* =========================================
   UYGULAMA DURUMU (OTURUM & VERİTABANI)
   ========================================= */
let currentUser = window.MobilGarajSession.read();
let cars = [];
let activeCar = null;
let chatHistory = [];

function formatKm(num) {
    if (num === null || num === undefined || num === "") return "Belirtilmedi";
    return Number(num).toLocaleString("tr-TR") + " KM";
}

function formatDateTR(dateStr) {
    if (!dateStr) return "Belirtilmedi";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function getInitials(name) {
    if (!name) return "MG";
    return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

/* =========================================
   KULLANICI OTURUMU, TEMA & PROFİL ÖZELLEŞTİRME
   ========================================= */
function applyUserUI() {
    if (!currentUser) return;

    document.body.setAttribute("data-theme", currentUser.theme || "blue");
    document.querySelectorAll(".tema-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.theme === (currentUser.theme || "blue"));
    });

    const roleText = currentUser.role === "dealer" ? "Galerici Hesabı" : "Normal Kullanıcı";
    const initials = getInitials(currentUser.fullName);

    const navName = document.getElementById("navUserName");
    const navRole = document.getElementById("navUserRole");
    const navAvatarImg = document.getElementById("navAvatarImg");
    const navInitials = document.getElementById("navAvatarInitials");

    if (navName) navName.textContent = currentUser.fullName;
    if (navRole) navRole.textContent = currentUser.role === "dealer" ? "Galerici" : "Kullanıcı";

    if (currentUser.avatar) {
        if (navAvatarImg) {
            navAvatarImg.src = currentUser.avatar;
            navAvatarImg.classList.remove("hidden");
        }
        if (navInitials) navInitials.classList.add("hidden");
    } else {
        if (navAvatarImg) navAvatarImg.classList.add("hidden");
        if (navInitials) {
            navInitials.textContent = initials;
            navInitials.classList.remove("hidden");
        }
    }

    const mainTitle = document.getElementById("garageMainTitle");
    if (mainTitle) {
        mainTitle.textContent = currentUser.role === "dealer" ? "Galeri Portföyüm" : "Garajım";
    }

    const pName = document.getElementById("profileDisplayName");
    const pEmail = document.getElementById("profileDisplayEmail");
    const pRole = document.getElementById("profileRoleBadge");
    const pInput = document.getElementById("profileNameInput");
    const pImg = document.getElementById("profilePageAvatar");
    const pInit = document.getElementById("profilePageInitials");

    if (pName) pName.textContent = currentUser.fullName;
    if (pEmail) pEmail.textContent = currentUser.email;
    if (pRole) pRole.textContent = roleText;
    if (pInput) pInput.value = currentUser.fullName;

    if (currentUser.avatar) {
        if (pImg) {
            pImg.src = currentUser.avatar;
            pImg.classList.remove("hidden");
        }
        if (pInit) pInit.classList.add("hidden");
    } else {
        if (pImg) pImg.classList.add("hidden");
        if (pInit) {
            pInit.textContent = initials;
            pInit.classList.remove("hidden");
        }
    }
}

function updateProfileStats() {
    const statCar = document.getElementById("statCarCount");
    const statMaint = document.getElementById("statMaintCount");
    const statAcc = document.getElementById("statAccCount");

    if (statCar) statCar.textContent = cars.length;
    if (statMaint) {
        const totalM = cars.reduce((sum, c) => sum + (c.maintenances ? c.maintenances.length : 0), 0);
        statMaint.textContent = totalM;
    }
    if (statAcc) {
        const totalA = cars.reduce((sum, c) => sum + (c.accidents ? c.accidents.length : 0), 0);
        statAcc.textContent = totalA;
    }
}

function switchView(targetId, direction = "right") {
    const views = ["garageView", "carDetailView", "profileView"];
    views.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (id === targetId) {
            el.classList.remove("hidden-view", "anim-enter-right", "anim-enter-left");
            void el.offsetWidth;
            el.classList.add(direction === "right" ? "anim-enter-right" : "anim-enter-left");
        } else {
            el.classList.add("hidden-view");
        }
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showGarageView() {
    switchView("garageView", "left");
}

function openProfileView() {
    updateProfileStats();
    switchView("profileView", "right");
}

async function logoutUser() {
    try { await apiFetch(`${API_BASE}/logout`, { method: "POST" }); } catch (_) {}
    window.MobilGarajSession.clear();
    window.location.href = "login.html";
}

function compressImageFile(file, maxWidth = 900, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement("canvas");
                let w = img.width;
                let h = img.height;
                if (w > maxWidth) {
                    h = Math.round((h * maxWidth) / w);
                    w = maxWidth;
                }
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL("image/jpeg", quality));
            };
            img.onerror = reject;
            img.src = ev.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function handleAvatarUpload(e) {
    const file = e.target.files[0];
    if (!file || !currentUser) return;

    const base64Avatar = await compressImageFile(file, 360, 0.82);
    const res = await apiFetch(`${API_BASE}/users/${currentUser.id}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: base64Avatar })
    });

    if (res.ok) {
        currentUser = await res.json();
        localStorage.setItem("mobilGaraj_user", JSON.stringify(currentUser));
        applyUserUI();
    }
}

async function saveProfileName() {
    const newName = document.getElementById("profileNameInput").value.trim();
    if (!newName || !currentUser) return;

    const res = await apiFetch(`${API_BASE}/users/${currentUser.id}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: newName })
    });

    if (res.ok) {
        currentUser = await res.json();
        localStorage.setItem("mobilGaraj_user", JSON.stringify(currentUser));
        applyUserUI();
    }
}

async function changeTheme(themeName) {
    if (!currentUser) return;
    currentUser.theme = themeName;
    localStorage.setItem("mobilGaraj_user", JSON.stringify(currentUser));
    applyUserUI();

    await apiFetch(`${API_BASE}/users/${currentUser.id}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: themeName })
    });
}

/* =========================================
   VERİTABANINDAN ARAÇLARI ÇEKME VE EKRANA ÇİZME
   ========================================= */
async function loadUserCarsFromDB() {
    if (!currentUser) return;
    try {
        const res = await apiFetch(`${API_BASE}/users/${currentUser.id}/cars`);
        if (res.ok) {
            cars = await res.json();
            renderGarageList();
            updateProfileStats();
        }
    } catch (err) {
        console.error("Araçlar yüklenirken hata:", err);
    }
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;"
    }[c]));
}

function renderGarageList() {
    const listContainer = document.getElementById("garageList");
    if (!listContainer) return;

    listContainer.innerHTML = "";
    if (!cars || cars.length === 0) return;

    cars.forEach((car) => {
        const card = document.createElement("div");
        card.className = "araba-kart";
        card.onclick = () => openCarDetails(car.id);

        const lastMaint = car.maintenances && car.maintenances.length > 0
            ? car.maintenances[car.maintenances.length - 1]
            : null;

        const maintBadge = lastMaint
            ? `Son Bakım: ${lastMaint.type} (${formatKm(lastMaint.km)})`
            : "Bakım Kaydı: Belirtilmedi";

        card.innerHTML = `
            <img alt="${escapeHtml(car.brand)} ${escapeHtml(car.model)}" class="araba-gorsel">
            <div class="araba-bilgi">
                <div class="kart-durum-etiketi">${car.generation ? escapeHtml(car.generation) + " • " : ""}${escapeHtml(maintBadge)}</div>
                <h1>${escapeHtml(car.brand)} - ${escapeHtml(car.model)} - ${car.year}</h1>
                <p class="kart-alt-ozellik">${escapeHtml(car.engine)} • ${escapeHtml(car.fuel)} • ${escapeHtml(car.transmission)}</p>
                
                <div class="kart-ozet-kutular">
                    <div class="ozet-kutu">
                        <span>Güncel KM</span>
                        <strong>${formatKm(car.currentKm)}</strong>
                    </div>
                    <div class="ozet-kutu">
                        <span>Plaka</span>
                        <strong>${escapeHtml(car.plate)}</strong>
                    </div>
                </div>
            </div>
        `;

        const imgEl = card.querySelector(".araba-gorsel");
        applyImageFallback(imgEl, car.image);
        listContainer.appendChild(card);
    });
}

/* =========================================
   YENİ ARAÇ EKLEME MODALI & GROQ KASA ANALİZİ
   ========================================= */
function openAddCarModal() {
    const modal = document.getElementById("addCarModal");
    if (modal) modal.classList.add("open");
}

function closeAddCarModal() {
    const modal = document.getElementById("addCarModal");
    if (modal) modal.classList.remove("open");
}

function closeModalOnBackdrop(e, modalId) {
    if (e.target.id === modalId) {
        document.getElementById(modalId).classList.remove("open");
    }
}

function buildCarImagePath(imageSlug, brand, model) {
    if (imageSlug) {
        return `assetts/${imageSlug.toLowerCase().trim()}.png`;
    }
    const cleanBrand = brand.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanModel = model.toLowerCase().replace(/[^a-z0-9]/g, "");
    return `assetts/${cleanBrand}_${cleanModel}.png`;
}

async function analyzeCarWithGroq(brand, model, year, engine, fuel, transmission) {
    const fallbackSlug = `${brand.toLowerCase()}_${model.toLowerCase()}`.replace(/[^a-z0-9_]/g, "_");

    const prompt = `Sen Türkiye otomotiv piyasasına ve gerçek kasa kodlarına hakim bir teknik uzmansın.
Kullanıcı garajına şu aracı ekliyor:
Marka: ${brand}, Model: ${model}, Yıl: ${year}, Motor: ${engine}, Yakıt: ${fuel}, Şanzıman: ${transmission}.

KURALLAR:
1. Bu yıl ve modele ait Türkiye'deki GERÇEK kasa dönemini tespit et (Örn: Fiat Egea 2015-2020 -> "1. Dönem Kasa (Tip 356)", 2021+ -> "Makyajlı Kasa (2021+)"; Ford Focus 2015-2018 -> "Mk3.5 Kasa", 2019+ -> "Mk4 Kasa").
2. SADECE geçerli bir JSON döndür:
{
  "generation": "Gerçek kasa adı",
  "imageSlug": "marka_model_kasa formatında türkçe karaktersiz küçük harf dosya adı",
  "power": "Motor hacmi ve beygir (Örn: 1368 cc / 95 HP)",
  "torque": "Tork ve çekiş (Örn: 127 Nm / Önden Çekiş)",
  "fuelConsumption": "Ortalama tüketim (Örn: 6.4 L / 100 km)",
  "tireSize": "Orijinal lastik ebadı (Örn: 205/55 R16)",
  "trigerKm": "Fabrika triger aralığı (Örn: 90.000 KM / 5 Yıl)",
  "gearboxOilKm": "Şanzıman yağı aralığı (Örn: 60.000 KM)"
}`;

    try {
        const response = await apiFetch(`${API_BASE}/ai/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                messages: [{ role: "user", content: prompt }],
                temperature: 0.1,
                response_format: { type: "json_object" }
            })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "AI servisi kullanılamıyor.");
        const parsed = JSON.parse(data.choices[0].message.content);
        return {
            generation: parsed.generation || `${year} Kasa`,
            imageSlug: parsed.imageSlug || fallbackSlug,
            power: parsed.power || engine,
            torque: parsed.torque || "Belirtilmedi",
            fuelConsumption: parsed.fuelConsumption || "Belirtilmedi",
            tireSize: parsed.tireSize || "Belirtilmedi",
            trigerKm: parsed.trigerKm || "Belirtilmedi",
            gearboxOilKm: parsed.gearboxOilKm || "Belirtilmedi"
        };
    } catch (err) {
        return {
            generation: `${year} Kasa`,
            imageSlug: fallbackSlug,
            power: engine,
            torque: "Belirtilmedi",
            fuelConsumption: "Belirtilmedi",
            tireSize: "Belirtilmedi",
            trigerKm: "Belirtilmedi",
            gearboxOilKm: "Belirtilmedi"
        };
    }
}

async function handleAddCar(e) {
    e.preventDefault();
    if (!currentUser) return;

    const saveBtn = document.getElementById("saveCarBtn");
    const brand = document.getElementById("carBrand").value;
    const model = document.getElementById("carModel").value;
    const year = Number(document.getElementById("carYear").value);
    const selectedEngine = document.getElementById("carEngine").value;
    const customEngineName = document.getElementById("carEngineManual").value.trim();
    const customHorsepower = Number(document.getElementById("carPowerManual").value);
    const engine = selectedEngine === CUSTOM_ENGINE
        ? `${customEngineName}${customHorsepower > 0 ? ` · ${customHorsepower} HP` : ""}`
        : selectedEngine;
    const transmission = document.getElementById("carTransmission").value;
    const fuel = document.getElementById("carFuel").value;
    const currentKm = Number(document.getElementById("carKm").value);
    const plate = document.getElementById("carPlate").value.trim().toUpperCase();

    saveBtn.disabled = true;
    saveBtn.textContent = "AI Kasa Analizi & Veritabanına Kayıt...";

    const aiData = await analyzeCarWithGroq(brand, model, year, engine, fuel, transmission);
    const selectedHp = document.getElementById("carEngine").selectedOptions[0]?.dataset.hp;
    if (selectedHp) aiData.power = /\b(?:hp|ps|bg)\b/i.test(engine) ? engine : `${engine} · ${selectedHp} HP`;
    const resolvedImage = buildCarImagePath(aiData.imageSlug, brand, model);

    try {
        const res = await apiFetch(`${API_BASE}/cars`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                userId: currentUser.id,
                brand, model, year,
                generation: aiData.generation,
                engine, fuel, transmission, currentKm, plate,
                image: resolvedImage,
                specs: aiData
            })
        });

        if (!res.ok) throw new Error("Araç veritabanına kaydedilemedi.");
        const createdCar = await res.json();

        cars.push(createdCar);
        renderGarageList();
        updateProfileStats();

        document.getElementById("addCarForm").reset();
        document.getElementById("carModel").disabled = true;
        document.getElementById("carYear").disabled = true;
        document.getElementById("carEngine").disabled = true;
        clearModelFields();
        document.getElementById("carFuel").readOnly = true;
        closeAddCarModal();
    } catch (err) {
        alert("Hata: " + err.message);
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "AI ile Kasa Tanımla ve Garaja Ekle";
    }
}

/* =========================================
   BAKIM KAYDI (AYNI TÜR VARSA ÜZERİNE YAZ, YOKSA ALTA EKLE)
   ========================================= */
function openMaintModal() {
    if (!activeCar) return;
    const today = new Date().toISOString().split("T")[0];
    document.getElementById("maintDate").value = today;
    document.getElementById("maintKm").value = activeCar.currentKm || "";
    document.getElementById("maintNote").value = "";
    document.getElementById("maintModal").classList.add("open");
}

function closeMaintModal() {
    document.getElementById("maintModal").classList.remove("open");
}

async function handleSaveMaintenance(e) {
    e.preventDefault();
    if (!activeCar) return;

    const type = document.getElementById("maintType").value;
    const date = document.getElementById("maintDate").value;
    const km = Number(document.getElementById("maintKm").value);
    const note = document.getElementById("maintNote").value.trim();

    try {
        const res = await apiFetch(`${API_BASE}/cars/${activeCar.id}/maintenances`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type, date, km, note })
        });

        if (!res.ok) throw new Error("Bakım kaydedilemedi.");
        const updatedMaintenances = await res.json();

        activeCar.maintenances = updatedMaintenances;
        if (km > activeCar.currentKm) {
            activeCar.currentKm = km;
        }

        renderGarageList();
        populateCarDetail(activeCar);
        updateProfileStats();
        closeMaintModal();
    } catch (err) {
        alert("Bakım kayıt hatası: " + err.message);
    }
}

/* =========================================
   MUAYENE & SİGORTA TARİHLERİ
   ========================================= */
function openDocModal() {
    if (!activeCar) return;
    const docs = activeCar.documents || {};
    document.getElementById("docInspectionDate").value = docs.inspectionDate || "";
    document.getElementById("docInsuranceDate").value = docs.insuranceDate || "";
    document.getElementById("docKaskoDate").value = docs.kaskoDate || "";
    document.getElementById("docModal").classList.add("open");
}

function closeDocModal() {
    document.getElementById("docModal").classList.remove("open");
}

async function handleSaveDocuments(e) {
    e.preventDefault();
    if (!activeCar) return;

    const inspectionDate = document.getElementById("docInspectionDate").value || null;
    const insuranceDate = document.getElementById("docInsuranceDate").value || null;
    const kaskoDate = document.getElementById("docKaskoDate").value || null;

    try {
        const res = await apiFetch(`${API_BASE}/cars/${activeCar.id}/documents`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ inspectionDate, insuranceDate, kaskoDate })
        });

        if (!res.ok) throw new Error("Tarihler kaydedilemedi.");
        activeCar.documents = { inspectionDate, insuranceDate, kaskoDate };
        populateCarDetail(activeCar);
        closeDocModal();
    } catch (err) {
        alert("Hata: " + err.message);
    }
}

/* =========================================
   KAZA KAYDI, ÇOKLU FOTOĞRAF YÜKLEME & GALERİ LIGHTBOX
   ========================================= */
function openAccidentModal() {
    if (!activeCar) return;
    const today = new Date().toISOString().split("T")[0];
    document.getElementById("accDate").value = today;
    document.getElementById("accDescription").value = "";
    document.getElementById("accidentModal").classList.add("open");
}

function closeAccidentModal() {
    document.getElementById("accidentModal").classList.remove("open");
}

async function handleSaveAccident(e) {
    e.preventDefault();
    if (!activeCar) return;

    const saveBtn = document.getElementById("saveAccidentBtn");
    const date = document.getElementById("accDate").value;
    const description = document.getElementById("accDescription").value.trim();

    saveBtn.disabled = true;
    saveBtn.textContent = "Kaza Kaydı Kaydediliyor...";

    try {
        const res = await apiFetch(`${API_BASE}/cars/${activeCar.id}/accidents`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date, description })
        });

        if (!res.ok) throw new Error("Kaza kaydı oluşturulamadı.");
        const newAcc = await res.json();

        if (!activeCar.accidents) activeCar.accidents = [];
        activeCar.accidents.unshift(newAcc);

        populateCarDetail(activeCar);
        updateProfileStats();
        closeAccidentModal();
    } catch (err) {
        alert("Kaza kayıt hatası: " + err.message);
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Kaza Kaydını Oluştur";
    }
}

/* =========================================
   İNTERAKTİF EKSPERTİZ KAPORTA ŞEMASI
   ========================================= */
const CAR_BODY_PARTS = [
    { id: "on_tampon", label: "Ön Tampon" },
    { id: "kaput", label: "Motor Kaputu" },
    { id: "tavan", label: "Tavan" },
    { id: "bagaj", label: "Bagaj Kapağı" },
    { id: "arka_tampon", label: "Arka Tampon" },
    { id: "sol_on_camurluk", label: "Sol Ön Çamurluk" },
    { id: "sol_on_kapi", label: "Sol Ön Kapı" },
    { id: "sol_arka_kapi", label: "Sol Arka Kapı" },
    { id: "sol_arka_camurluk", label: "Sol Arka Çamurluk" },
    { id: "sag_on_camurluk", label: "Sağ Ön Çamurluk" },
    { id: "sag_on_kapi", label: "Sağ Ön Kapı" },
    { id: "sag_arka_kapi", label: "Sağ Arka Kapı" },
    { id: "sag_arka_camurluk", label: "Sağ Arka Çamurluk" }
];

const PART_STATUS_CYCLE = ["orijinal", "lokal", "boyali", "degisen"];

const PART_STATUS_META = {
    orijinal: { label: "Orijinal", fill: "#c5c8ce", stroke: "#9ca3af", textColor: "#6b7280" },
    lokal:    { label: "Lokal Boyalı", fill: "#fb923c", stroke: "#ea580c", textColor: "#ea580c" },
    boyali:   { label: "Boyalı", fill: "#2563eb", stroke: "#1d4ed8", textColor: "#2563eb" },
    degisen:  { label: "Değişen", fill: "#ef4444", stroke: "#b91c1c", textColor: "#ef4444" }
};

function getPartColor(partsMap, partId) {
    const st = (partsMap && partsMap[partId]) || "orijinal";
    return PART_STATUS_META[st] || PART_STATUS_META.orijinal;
}

function buildExpertiseSVG(partsMap, interactive = true) {
    const clickAttr = (id) => (interactive ? `onclick="cycleExpertisePart('${id}')"` : "");
    const c = (id) => getPartColor(partsMap, id);

    return `
    <svg viewBox="0 0 320 420" width="280" height="368" xmlns="http://www.w3.org/2000/svg">
        <g class="car-part-shape" ${clickAttr("on_tampon")}>
            <title>Ön Tampon (${c("on_tampon").label})</title>
            <rect x="128" y="8" width="16" height="8" rx="3" fill="${c("on_tampon").fill}" opacity="0.6"/>
            <rect x="176" y="8" width="16" height="8" rx="3" fill="${c("on_tampon").fill}" opacity="0.6"/>
            <path d="M112 22 Q160 14 208 22 L205 42 Q160 36 115 42 Z" fill="${c("on_tampon").fill}" stroke="${c("on_tampon").stroke}" stroke-width="1.6"/>
            <ellipse cx="126" cy="31" rx="8" ry="4" fill="#ffffff"/>
            <ellipse cx="194" cy="31" rx="8" ry="4" fill="#ffffff"/>
        </g>

        <g class="car-part-shape" ${clickAttr("kaput")}>
            <title>Motor Kaputu (${c("kaput").label})</title>
            <path d="M114 50 Q160 42 206 50 L212 128 Q160 118 108 128 Z" fill="${c("kaput").fill}" stroke="${c("kaput").stroke}" stroke-width="1.6"/>
        </g>

        <path d="M110 134 Q160 124 210 134 L198 182 Q160 176 122 182 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>

        <g class="car-part-shape" ${clickAttr("tavan")}>
            <title>Tavan (${c("tavan").label})</title>
            <rect x="122" y="188" width="76" height="78" rx="4" fill="${c("tavan").fill}" stroke="${c("tavan").stroke}" stroke-width="1.6"/>
        </g>

        <path d="M122 272 Q160 278 198 272 L208 312 Q160 320 112 312 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>

        <g class="car-part-shape" ${clickAttr("bagaj")}>
            <title>Bagaj Kapağı (${c("bagaj").label})</title>
            <path d="M112 318 Q160 326 208 318 L204 358 Q160 366 116 358 Z" fill="${c("bagaj").fill}" stroke="${c("bagaj").stroke}" stroke-width="1.6"/>
        </g>

        <g class="car-part-shape" ${clickAttr("arka_tampon")}>
            <title>Arka Tampon (${c("arka_tampon").label})</title>
            <path d="M114 372 Q160 380 206 372 L208 392 Q160 400 112 392 Z" fill="${c("arka_tampon").fill}" stroke="${c("arka_tampon").stroke}" stroke-width="1.6"/>
            <ellipse cx="126" cy="382" rx="7" ry="3.5" fill="#ffffff"/>
            <ellipse cx="194" cy="382" rx="7" ry="3.5" fill="#ffffff"/>
            <rect x="130" y="398" width="16" height="7" rx="3" fill="${c("arka_tampon").fill}" opacity="0.6"/>
            <rect x="174" y="398" width="16" height="7" rx="3" fill="${c("arka_tampon").fill}" opacity="0.6"/>
        </g>

        <g class="car-part-shape" ${clickAttr("sol_on_camurluk")}>
            <title>Sol Ön Çamurluk (${c("sol_on_camurluk").label})</title>
            <circle cx="30" cy="104" r="22" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="1.5"/>
            <path d="M46 52 L72 52 L74 70 L78 87 L81 104 L84 115 L46 124 Z" fill="${c("sol_on_camurluk").fill}" stroke="${c("sol_on_camurluk").stroke}" stroke-width="1.5"/>
        </g>
        <g class="car-part-shape" ${clickAttr("sol_on_kapi")}>
            <title>Sol Ön Kapı (${c("sol_on_kapi").label})</title>
            <path d="M46 132 L84 122 L106 196 L106 218 L46 218 Z" fill="${c("sol_on_kapi").fill}" stroke="${c("sol_on_kapi").stroke}" stroke-width="1.5"/>
            <path d="M84 134 L100 192 L84 192 Z" fill="#ffffff"/>
        </g>
        <g class="car-part-shape" ${clickAttr("sol_arka_kapi")}>
            <title>Sol Arka Kapı (${c("sol_arka_kapi").label})</title>
            <path d="M46 222 L106 222 L106 254 L84 294 L46 286 Z" fill="${c("sol_arka_kapi").fill}" stroke="${c("sol_arka_kapi").stroke}" stroke-width="1.5"/>
            <path d="M84 228 L100 228 L100 252 L84 282 Z" fill="#ffffff"/>
        </g>
        <g class="car-part-shape" ${clickAttr("sol_arka_camurluk")}>
            <title>Sol Arka Çamurluk (${c("sol_arka_camurluk").label})</title>
            <path d="M46 290 L82 298 L72 358 L46 358 Z" fill="${c("sol_arka_camurluk").fill}" stroke="${c("sol_arka_camurluk").stroke}" stroke-width="1.5"/>
            <circle cx="38" cy="306" r="22" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="1.5"/>
        </g>

        <g class="car-part-shape" ${clickAttr("sag_on_camurluk")}>
            <title>Sağ Ön Çamurluk (${c("sag_on_camurluk").label})</title>
            <circle cx="290" cy="104" r="22" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="1.5"/>
            <path d="M248 52 L274 52 L274 124 L236 115 L239 104 L242 87 L246 70 Z" fill="${c("sag_on_camurluk").fill}" stroke="${c("sag_on_camurluk").stroke}" stroke-width="1.5"/>
        </g>
        <g class="car-part-shape" ${clickAttr("sag_on_kapi")}>
            <title>Sağ Ön Kapı (${c("sag_on_kapi").label})</title>
            <path d="M236 122 L274 132 L274 218 L214 218 L214 196 Z" fill="${c("sag_on_kapi").fill}" stroke="${c("sag_on_kapi").stroke}" stroke-width="1.5"/>
            <path d="M236 134 L236 192 L220 192 Z" fill="#ffffff"/>
        </g>
        <g class="car-part-shape" ${clickAttr("sag_arka_kapi")}>
            <title>Sağ Arka Kapı (${c("sag_arka_kapi").label})</title>
            <path d="M214 222 L274 222 L274 286 L236 294 L214 254 Z" fill="${c("sag_arka_kapi").fill}" stroke="${c("sag_arka_kapi").stroke}" stroke-width="1.5"/>
            <path d="M220 228 L236 228 L236 282 L220 252 Z" fill="#ffffff"/>
        </g>
        <g class="car-part-shape" ${clickAttr("sag_arka_camurluk")}>
            <title>Sağ Arka Çamurluk (${c("sag_arka_camurluk").label})</title>
            <path d="M238 298 L274 290 L274 358 L248 358 Z" fill="${c("sag_arka_camurluk").fill}" stroke="${c("sag_arka_camurluk").stroke}" stroke-width="1.5"/>
            <circle cx="282" cy="306" r="22" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="1.5"/>
        </g>
    </svg>`;
}

function cycleExpertisePart(partId) {
    if (!activeCar) return;
    if (!activeCar.expertise) activeCar.expertise = { date: null, parts: {} };
    if (!activeCar.expertise.parts) activeCar.expertise.parts = {};

    const currentStatus = activeCar.expertise.parts[partId] || "orijinal";
    const nextIndex = (PART_STATUS_CYCLE.indexOf(currentStatus) + 1) % PART_STATUS_CYCLE.length;
    const nextStatus = PART_STATUS_CYCLE[nextIndex];

    if (nextStatus === "orijinal") {
        delete activeCar.expertise.parts[partId];
    } else {
        activeCar.expertise.parts[partId] = nextStatus;
    }

    renderExpertiseSection(activeCar);
}

async function saveExpertiseReport() {
    if (!activeCar) return;
    const dateVal = document.getElementById("expertiseDateInput").value || null;
    const parts = (activeCar.expertise && activeCar.expertise.parts) || {};

    try {
        const res = await apiFetch(`${API_BASE}/cars/${activeCar.id}/expertise`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: dateVal, parts })
        });

        if (!res.ok) throw new Error("Ekspertiz raporu kaydedilemedi.");
        activeCar.expertise = { date: dateVal, parts };
        renderExpertiseSection(activeCar);

        const btn = document.getElementById("saveExpertiseBtn");
        if (btn) {
            btn.textContent = "Kaydedildi ✓";
            setTimeout(() => { btn.textContent = "Ekspertiz Raporunu Kaydet"; }, 1800);
        }
    } catch (err) {
        alert("Hata: " + err.message);
    }
}

function buildExpertiseSummaryHTML(partsMap) {
    const grouped = { degisen: [], boyali: [], lokal: [] };

    CAR_BODY_PARTS.forEach((p) => {
        const st = partsMap[p.id];
        if (st && grouped[st]) {
            grouped[st].push(p.label);
        }
    });

    const hasAnyChange = grouped.degisen.length > 0 || grouped.boyali.length > 0 || grouped.lokal.length > 0;

    if (!hasAnyChange) {
        return `
        <div class="ekspertiz-durum-grup">
            <h4 style="color:#6b7280;"><span class="legend-box" style="background:#9ca3af; width:12px; height:12px;"></span> Orijinal</h4>
            <ul>
                <li>Aracın tüm parçaları orijinaldir. Değişen ve boyalı parçası bulunmamaktadır.</li>
            </ul>
        </div>`;
    }

    let html = "";
    if (grouped.degisen.length > 0) {
        html += `
        <div class="ekspertiz-durum-grup">
            <h4 style="color:#ef4444;"><span class="legend-box" style="background:#ef4444; width:12px; height:12px;"></span> Değişen (${grouped.degisen.length})</h4>
            <ul>${grouped.degisen.map((name) => `<li>${name}</li>`).join("")}</ul>
        </div>`;
    }
    if (grouped.boyali.length > 0) {
        html += `
        <div class="ekspertiz-durum-grup">
            <h4 style="color:#2563eb;"><span class="legend-box" style="background:#2563eb; width:12px; height:12px;"></span> Boyalı (${grouped.boyali.length})</h4>
            <ul>${grouped.boyali.map((name) => `<li>${name}</li>`).join("")}</ul>
        </div>`;
    }
    if (grouped.lokal.length > 0) {
        html += `
        <div class="ekspertiz-durum-grup">
            <h4 style="color:#ea580c;"><span class="legend-box" style="background:#fb923c; width:12px; height:12px;"></span> Lokal Boyalı (${grouped.lokal.length})</h4>
            <ul>${grouped.lokal.map((name) => `<li>${name}</li>`).join("")}</ul>
        </div>`;
    }
    return html;
}

function renderExpertiseSection(car) {
    const container = document.getElementById("expertiseSection");
    if (!container) return;

    const exp = car.expertise || { date: null, parts: {} };
    const partsMap = exp.parts || {};
    const dateVal = exp.date || "";

    container.innerHTML = `
        <div class="ekspertiz-ust-baslik">
            <h3>Boyalı veya Değişen Parça (Ekspertiz Şeması)</h3>
            <div class="ekspertiz-tarih-kontrol">
                <label for="expertiseDateInput">Ekspertiz Tarihi:</label>
                <input type="date" id="expertiseDateInput" value="${escapeHtml(dateVal)}">
                <button type="button" class="mini-kaydet-btn" id="saveExpertiseBtn" onclick="saveExpertiseReport()">
                    Ekspertiz Raporunu Kaydet
                </button>
            </div>
        </div>

        <div class="ekspertiz-legend">
            <span class="legend-item" style="color:#6b7280;"><span class="legend-box" style="background:#9ca3af;"></span> Orijinal</span>
            <span class="legend-item" style="color:#ea580c;"><span class="legend-box" style="background:#fb923c;"></span> Lokal Boyalı</span>
            <span class="legend-item" style="color:#2563eb;"><span class="legend-box" style="background:#2563eb;"></span> Boyalı</span>
            <span class="legend-item" style="color:#ef4444;"><span class="legend-box" style="background:#ef4444;"></span> Değişen</span>
        </div>

        <div class="ekspertiz-govde">
            <div class="ekspertiz-svg-kutu">
                ${buildExpertiseSVG(partsMap, true)}
                <span class="ekspertiz-ipucu">Parçaların üzerine tıklayarak durumunu değiştirebilirsiniz</span>
            </div>

            <div class="ekspertiz-ozet-panel">
                ${buildExpertiseSummaryHTML(partsMap)}
                <p style="font-size:12.5px; color:#6b7280; margin-top:6px;">
                    Kayıtlı Ekspertiz Tarihi: <strong>${exp.date ? formatDateTR(exp.date) : "Belirtilmedi"}</strong>
                </p>
            </div>
        </div>
    `;
}

/* =========================================
   ARAÇ DETAY EKRANI DOLDURMA
   ========================================= */
function populateCarDetail(car) {
    activeCar = car;
    const maints = car.maintenances || [];
    const lastMaint = maints.length > 0 ? maints[maints.length - 1] : null;
    const docs = car.documents || {};
    const accidents = car.accidents || [];

    document.getElementById("detailPlate").textContent = car.plate;
    const detailImg = document.getElementById("detailImage");
    applyImageFallback(detailImg, car.image);

    document.getElementById("detailStatus").textContent = lastMaint
        ? `Son İşlem: ${lastMaint.type} (${formatDateTR(lastMaint.date)})`
        : "Bakım Kaydı: Belirtilmedi";

    document.getElementById("detailTitle").textContent = `${car.brand} ${car.model} (${car.generation || car.year})`;
    document.getElementById("detailSubtitle").textContent = `${car.year} Model • ${car.engine} • ${car.fuel} • ${car.transmission}`;
    document.getElementById("detailCurrentKm").textContent = formatKm(car.currentKm);
    document.getElementById("detailLastMaint").textContent = lastMaint ? formatKm(lastMaint.km) : "Belirtilmedi";
    document.getElementById("detailNextMaint").textContent = lastMaint ? formatKm(Number(lastMaint.km) + 15000) : "Belirtilmedi";

    const maintListHTML = maints.length > 0
        ? maints.map((m) => `
            <div class="bakim-satir">
                <div class="bakim-satir-sol">
                    <strong>${escapeHtml(m.type)}</strong>
                    <small>${escapeHtml(m.note || "Not belirtilmedi")}</small>
                </div>
                <div class="bakim-satir-sag">
                    <strong>${formatKm(m.km)}</strong>
                    <small>${formatDateTR(m.date)}</small>
                </div>
            </div>
        `).join("")
        : `<p style="font-size:13.5px; color:#9ca3af;">Henüz bakım kaydı girilmedi (Belirtilmedi). Eklemek için bu karta tıklayın.</p>`;

    const accListHTML = accidents.length > 0
        ? accidents.map((a) => `
            <div class="kaza-item" onclick="event.stopPropagation()">
                <div class="kaza-item-ust">
                    <strong>Kaza Tarihi: ${formatDateTR(a.date)}</strong>
                </div>
                <p>${escapeHtml(a.description)}</p>
            </div>
        `).join("")
        : `<p style="font-size:13.5px; color:#9ca3af;">Henüz kaza veya hasar kaydı bulunmuyor. Eklemek için bu karta tıklayın.</p>`;

    const valClass = (v) => (!v || v === "Belirtilmedi" ? 'class="belirtilmedi-text"' : "");

    document.getElementById("detailGridContainer").innerHTML = `
        <div class="bilgi-karti tiklanabilir-kart" onclick="openMaintModal()" title="Yeni bakım eklemek veya mevcut bakımı güncellemek için tıklayın">
            <div class="kart-baslik">
                <h3>Bakım & Servis Geçmişi (${maints.length})</h3>
                <span class="rozet-mavi">+ Bakım Ekle / Güncelle</span>
            </div>
            <div class="bilgi-listesi">
                ${maintListHTML}
            </div>
        </div>

        <div class="bilgi-karti tiklanabilir-kart" onclick="openDocModal()" title="Muayene ve sigorta tarihlerini girmek için tıklayın">
            <div class="kart-baslik">
                <h3>Muayene & Sigorta Tarihleri</h3>
                <span class="rozet-yesil">+ Tarih Gir</span>
            </div>
            <ul class="bilgi-listesi">
                <li><span>TÜVTÜRK Araç Muayenesi</span><strong ${valClass(docs.inspectionDate)}>${docs.inspectionDate ? formatDateTR(docs.inspectionDate) : "Belirtilmedi"}</strong></li>
                <li><span>Zorunlu Trafik Sigortası</span><strong ${valClass(docs.insuranceDate)}>${docs.insuranceDate ? formatDateTR(docs.insuranceDate) : "Belirtilmedi"}</strong></li>
                <li><span>Kasko Poliçe Tarihi</span><strong ${valClass(docs.kaskoDate)}>${docs.kaskoDate ? formatDateTR(docs.kaskoDate) : "Belirtilmedi"}</strong></li>
                <li><span>Triger Periyot Rehberi</span><strong>${escapeHtml(car.specs.trigerKm || "90.000 KM / 5 Yıl")}</strong></li>
                <li><span>Şanzıman Yağı Rehberi</span><strong>${escapeHtml(car.specs.gearboxOilKm || "60.000 KM")}</strong></li>
            </ul>
        </div>

        <div class="bilgi-karti">
            <div class="kart-baslik">
                <h3>Teknik Özellikler</h3>
                <span class="rozet-gri">${escapeHtml(car.generation || car.year)}</span>
            </div>
            <ul class="bilgi-listesi">
                <li><span>Motor / Güç</span><strong>${escapeHtml(car.specs.power || car.engine)}</strong></li>
                <li><span>Yakıt / Şanzıman</span><strong>${escapeHtml(car.fuel)} • ${escapeHtml(car.transmission)}</strong></li>
                <li><span>Tork / Çekiş</span><strong ${valClass(car.specs.torque)}>${escapeHtml(car.specs.torque || "Belirtilmedi")}</strong></li>
                <li><span>Ortalama Tüketim</span><strong ${valClass(car.specs.fuelConsumption)}>${escapeHtml(car.specs.fuelConsumption || "Belirtilmedi")}</strong></li>
                <li><span>Lastik Ebatları</span><strong ${valClass(car.specs.tireSize)}>${escapeHtml(car.specs.tireSize || "Belirtilmedi")}</strong></li>
            </ul>
        </div>

        <div class="bilgi-karti tiklanabilir-kart" onclick="openAccidentModal()" title="Kaza tarihi ve açıklaması eklemek için tıklayın">
            <div class="kart-baslik">
                <h3>Kaza & Hasar Kayıtları (${accidents.length})</h3>
                <span class="rozet-turuncu">+ Kaza Kaydı Ekle</span>
            </div>
            <div class="bilgi-listesi">
                ${accListHTML}
            </div>
        </div>
    `;

    renderExpertiseSection(car);
}

function openCarDetails(carId) {
    const selected = cars.find((c) => c.id === carId) || cars[0];
    populateCarDetail(selected);
    switchView("carDetailView", "right");
}

function closeCarDetails() {
    switchView("garageView", "left");
}

/* =========================================
   SİSTEMDEN ARAÇ SİLME
   ========================================= */
function openDeleteCarModal() {
    if (!activeCar) return;
    const textEl = document.getElementById("deleteCarModalText");
    if (textEl) {
        textEl.innerHTML = `<strong>${escapeHtml(activeCar.plate)}</strong> plakalı <strong>${escapeHtml(activeCar.brand)} ${escapeHtml(activeCar.model)} (${escapeHtml(activeCar.year)})</strong> aracını ve bu araca ait tüm bakım, muayene, kaza ve ekspertiz kayıtlarını kalıcı olarak silmek üzeresiniz. Bu işlem geri alınamaz.`;
    }
    const modal = document.getElementById("deleteCarModal");
    if (modal) modal.classList.add("open");
}

function closeDeleteCarModal() {
    const modal = document.getElementById("deleteCarModal");
    if (modal) modal.classList.remove("open");
}

async function handleDeleteActiveCar() {
    if (!activeCar || !currentUser) return;

    const btn = document.getElementById("confirmDeleteCarBtn");
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Siliniyor...";
    }

    const targetId = activeCar.id;

    try {
        const res = await apiFetch(`${API_BASE}/cars/${targetId}?userId=${encodeURIComponent(currentUser.id)}`, {
            method: "DELETE"
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Araç silinemedi.");

        // Yerel listeden kaldır ve arayüzü güncelle
        cars = cars.filter((c) => c.id !== targetId);
        activeCar = null;

        renderGarageList();
        updateProfileStats();
        closeDeleteCarModal();
        closeCarDetails();
    } catch (err) {
        alert("Silme hatası: " + err.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Evet, Kalıcı Olarak Sil";
        }
    }
}

/* Android: gerçek dosyayı İndirilenler'e yazan Capacitor köprüsü. */
function getMobilePdfPlugin() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) return null;
    if (typeof cap.registerPlugin === "function") return cap.registerPlugin("MobilGarajPdf");
    return cap.Plugins?.MobilGarajPdf || null;
}

function pdfBlobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
        reader.onerror = () => reject(new Error("PDF verisi okunamadı."));
        reader.readAsDataURL(blob);
    });
}

function showSavedPdfActions(saved, plugin) {
    const old = document.getElementById("mgPdfSaveNotice");
    if (old) old.remove();

    const overlay = document.createElement("div");
    overlay.id = "mgPdfSaveNotice";
    overlay.className = "mg-pdf-overlay";
    const dialog = document.createElement("section");
    dialog.className = "mg-pdf-notice";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "mgPdfSavedTitle");

    const check = document.createElement("div");
    check.className = "mg-pdf-success-icon";
    check.setAttribute("aria-hidden", "true");
    check.textContent = "✓";
    const title = document.createElement("strong");
    title.id = "mgPdfSavedTitle";
    title.textContent = "PDF başarıyla kaydedildi";
    const desc = document.createElement("p");
    desc.textContent = saved.location === "Downloads"
        ? "Dosyalar → İndirilenler / " + saved.fileName
        : "PDF seçtiğiniz klasöre kaydedildi: " + saved.fileName;

    const actions = document.createElement("div");
    actions.className = "mg-pdf-actions";
    const open = document.createElement("button");
    open.type = "button";
    open.textContent = "PDF’yi Aç";
    const share = document.createElement("button");
    share.type = "button";
    share.textContent = "Paylaş";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "mg-pdf-close";
    close.textContent = "Kapat";
    const dismiss = () => { document.removeEventListener("keydown", onKeyDown); overlay.remove(); };
    const onKeyDown = (event) => { if (event.key === "Escape") dismiss(); };
    const run = async (method, element) => {
        element.disabled = true;
        try { await plugin[method]({ uri: saved.uri }); }
        catch (error) { alert(error.message || "PDF işlemi tamamlanamadı."); }
        finally { element.disabled = false; }
    };
    open.addEventListener("click", () => run("open", open));
    share.addEventListener("click", () => run("share", share));
    close.addEventListener("click", dismiss);
    overlay.addEventListener("click", event => { if (event.target === overlay) dismiss(); });
    actions.append(open, share, close);
    dialog.append(check, title, desc, actions);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKeyDown);
    close.focus();
}

/* =========================================
   ARAÇ RAPORUNU PDF OLARAK İNDİRME
   ========================================= */
async function downloadCarReportPDF() {
    if (!activeCar) return;
    const car = activeCar;
    const maints = car.maintenances || [];
    const docs = car.documents || {};
    const accidents = car.accidents || [];
    const exp = car.expertise || { date: null, parts: {} };

    const pdfBtn = document.querySelector(".pdf-indir-btn");
    const originalBtnHTML = pdfBtn ? pdfBtn.innerHTML : "";
    if (pdfBtn) {
        pdfBtn.disabled = true;
        pdfBtn.innerHTML = `<span>PDF Hazırlanıyor...</span>`;
    }

    // Geçici A4 kapsayıcıyı DOM'a ekle (html2canvas'ın Base64 görselleri eksiksiz çizmesi için şart)
    const wrapper = document.createElement("div");
    wrapper.style.position = "fixed";
    wrapper.style.left = "-10000px";
    wrapper.style.top = "0";
    wrapper.style.width = "794px";
    wrapper.style.backgroundColor = "#ffffff";
    wrapper.style.zIndex = "-1";

    const reportElement = document.createElement("div");
    reportElement.style.padding = "26px";
    reportElement.style.fontFamily = "'Poppins', Arial, sans-serif";
    reportElement.style.color = "#111827";
    reportElement.style.backgroundColor = "#ffffff";

    // PDF içinde yalnızca kaza tarihi ve açıklaması yer alır.
    const accidentsHTML = accidents.length > 0
        ? accidents.map((a, index) => `
            <div style="page-break-inside:avoid; border:1.5px solid #e5e7eb; border-left:5px solid #dc2626; background:#ffffff; padding:12px 14px; border-radius:10px; margin-bottom:14px; font-size:12.5px;">
                <strong style="color:#dc2626;">${index + 1}. Kaza Tarihi: ${formatDateTR(a.date)}</strong>
                <span style="color:#374151;"> — ${escapeHtml(a.description)}</span>
            </div>
        `).join("")
        : `<p style="font-size:12px; color:#6b7280;">Kayıtlı kaza bulunmamaktadır.</p>`;

    reportElement.innerHTML = `
        <div style="border-bottom: 3px solid #1e50a2; padding-bottom: 14px; margin-bottom: 20px; display:flex; justify-content:space-between; align-items:center;">
            <div>
                <h1 style="color:#1e50a2; font-size:24px; margin:0;">MOBİL GARAJ - ARAÇ RAPORU</h1>
                <p style="font-size:12px; color:#6b7280; margin-top:4px;">Oluşturan: ${escapeHtml(currentUser ? currentUser.fullName : "Kullanıcı")} • Rapor Tarihi: ${new Date().toLocaleDateString("tr-TR")}</p>
            </div>
            <div style="border:2px solid #111827; border-left:8px solid #1e50a2; padding:6px 14px; font-weight:700; font-size:16px;">
                ${escapeHtml(car.plate)}
            </div>
        </div>

        <h2 style="font-size:17px; color:#1e50a2; margin-bottom:10px;">1. Araç Kimlik & Teknik Bilgiler</h2>
        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:18px;">
            <tr>
                <td style="border:1px solid #d1d5db; padding:8px; background:#f8fafc;"><strong>Marka / Model</strong></td>
                <td style="border:1px solid #d1d5db; padding:8px;">${escapeHtml(car.brand)} ${escapeHtml(car.model)} (${car.year})</td>
                <td style="border:1px solid #d1d5db; padding:8px; background:#f8fafc;"><strong>Kasa Dönemi</strong></td>
                <td style="border:1px solid #d1d5db; padding:8px;">${escapeHtml(car.generation || "-")}</td>
            </tr>
            <tr>
                <td style="border:1px solid #d1d5db; padding:8px; background:#f8fafc;"><strong>Motor / Güç</strong></td>
                <td style="border:1px solid #d1d5db; padding:8px;">${escapeHtml(car.engine)} (${escapeHtml(car.specs.power || "-")})</td>
                <td style="border:1px solid #d1d5db; padding:8px; background:#f8fafc;"><strong>Yakıt / Şanzıman</strong></td>
                <td style="border:1px solid #d1d5db; padding:8px;">${escapeHtml(car.fuel)} / ${escapeHtml(car.transmission)}</td>
            </tr>
            <tr>
                <td style="border:1px solid #d1d5db; padding:8px; background:#f8fafc;"><strong>Güncel Kilometre</strong></td>
                <td style="border:1px solid #d1d5db; padding:8px;"><strong>${formatKm(car.currentKm)}</strong></td>
                <td style="border:1px solid #d1d5db; padding:8px; background:#f8fafc;"><strong>Muayene / Sigorta</strong></td>
                <td style="border:1px solid #d1d5db; padding:8px;">Muayene: ${docs.inspectionDate ? formatDateTR(docs.inspectionDate) : "Belirtilmedi"} | Sigorta: ${docs.insuranceDate ? formatDateTR(docs.insuranceDate) : "Belirtilmedi"}</td>
            </tr>
        </table>

        <h2 style="font-size:17px; color:#1e50a2; margin-bottom:10px;">2. Bakım & Servis Geçmişi</h2>
        ${maints.length > 0 ? `
        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:18px;">
            <thead>
                <tr style="background:#1e50a2; color:#ffffff;">
                    <th style="border:1px solid #1e50a2; padding:8px; text-align:left;">Bakım Türü</th>
                    <th style="border:1px solid #1e50a2; padding:8px; text-align:left;">Tarih</th>
                    <th style="border:1px solid #1e50a2; padding:8px; text-align:left;">Kilometre</th>
                    <th style="border:1px solid #1e50a2; padding:8px; text-align:left;">Not</th>
                </tr>
            </thead>
            <tbody>
                ${maints.map((m) => `
                    <tr>
                        <td style="border:1px solid #d1d5db; padding:8px;">${escapeHtml(m.type)}</td>
                        <td style="border:1px solid #d1d5db; padding:8px;">${formatDateTR(m.date)}</td>
                        <td style="border:1px solid #d1d5db; padding:8px;">${formatKm(m.km)}</td>
                        <td style="border:1px solid #d1d5db; padding:8px;">${escapeHtml(m.note || "-")}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>` : `<p style="font-size:12px; color:#6b7280; margin-bottom:18px;">Kayıtlı bakım bilgisi bulunmamaktadır.</p>`}

        <div style="page-break-inside: avoid; margin-bottom: 18px;">
            <h2 style="font-size:17px; color:#1e50a2; margin-bottom:10px;">3. Kaporta Ekspertiz Raporu (${exp.date ? formatDateTR(exp.date) : "Tarih Belirtilmedi"})</h2>
            <div style="display:flex; gap:24px; align-items:center; background:#ffffff; border:2px solid #1e50a2; padding:14px; border-radius:14px;">
                <div style="background:#ffffff; border:1.5px solid #1e50a2; border-radius:12px; padding:8px;">${buildExpertiseSVG(exp.parts || {}, false)}</div>
                <div style="font-size:12.5px;">
                    ${buildExpertiseSummaryHTML(exp.parts || {})}
                </div>
            </div>
        </div>

        <h2 style="font-size:17px; color:#1e50a2; margin-bottom:10px;">4. Kaza & Hasar Kayıtları (${accidents.length})</h2>
        ${accidentsHTML}
    `;

    wrapper.appendChild(reportElement);
    document.body.appendChild(wrapper);

    const fileName = `MobilGaraj_${car.plate.replace(/\s+/g, "_")}_Rapor.pdf`;

    try {
        // Rapor içindeki varsa diğer görsellerin yüklenmesini bekle
        const imgs = Array.from(reportElement.querySelectorAll("img"));
        await Promise.all(
            imgs.map((img) => {
                if (img.complete && img.naturalWidth > 0) {
                    return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
                }
                return new Promise((resolve) => {
                    img.onload = () => {
                        if (img.decode) {
                            img.decode().catch(() => {}).finally(resolve);
                        } else {
                            resolve();
                        }
                    };
                    img.onerror = () => resolve();
                });
            })
        );

        if (typeof html2pdf === "undefined") {
            throw new Error("PDF kütüphanesi yüklenemedi. Uygulamanın güncel APK sürümünü kurun.");
        }
        const pdfWorker = html2pdf().set({
            margin: 8,
            filename: fileName,
            image: { type: "jpeg", quality: 0.95 },
            html2canvas: { scale: 2, useCORS: true, allowTaint: true, scrollX: 0, scrollY: 0 },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
            pagebreak: { mode: ["avoid-all", "css", "legacy"] }
        }).from(reportElement);
        const isNativeAndroid = typeof window.Capacitor?.isNativePlatform === "function" && window.Capacitor.isNativePlatform();
        if (isNativeAndroid) {
            const plugin = getMobilePdfPlugin();
            if (!plugin || (typeof window.Capacitor?.isPluginAvailable === "function" && !window.Capacitor.isPluginAvailable("MobilGarajPdf"))) {
                throw new Error("PDF Android eklentisi kurulu değil. Güncel APK’yi yeniden oluşturup yükleyin.");
            }
            const blob = await pdfWorker.outputPdf("blob");
            const encoded = await pdfBlobToBase64(blob);
            const saved = await plugin.save({ fileName, data: encoded });
            // Only show success if the native storage operation actually completed.
            showSavedPdfActions(saved, plugin);
        } else {
            // Masaüstünde mevcut normal tarayıcı indirmesi korunur.
            await pdfWorker.save();
        }
    } catch (error) {
        console.error("Mobil Garaj PDF kayıt hatası:", error);
        alert("PDF kaydedilemedi: " + (error.message || "Bilinmeyen hata"));
    } finally {
        document.body.removeChild(wrapper);
        if (pdfBtn) {
            pdfBtn.disabled = false;
            pdfBtn.innerHTML = originalBtnHTML;
        }
    }
}

/* =========================================
   GROQ AI CANLI SOHBET ASİSTANI (TÜM SİSTEME HAKİM)
   ========================================= */
function toggleChat() {
    const chatWindow = document.getElementById("aiChatWindow");
    const chatInput = document.getElementById("aiChatInput");
    chatWindow.classList.toggle("open");
    if (chatWindow.classList.contains("open")) {
        setTimeout(() => chatInput.focus(), 250);
    }
}

function appendChatBubble(text, sender) {
    const chatBody = document.getElementById("aiChatBody");
    const row = document.createElement("div");

    if (sender === "user") {
        row.className = "chat-row user-row";
        row.innerHTML = `<div class="chat-bubble user-bubble"></div>`;
        row.querySelector(".chat-bubble").textContent = text;
    } else {
        row.className = "chat-row bot-row";
        row.innerHTML = `
            <div class="bot-avatar">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="11" width="18" height="10" rx="2"></rect>
                    <circle cx="12" cy="5" r="2"></circle>
                    <path d="M12 7v4"></path>
                    <line x1="8" y1="16" x2="8" y2="16"></line>
                    <line x1="16" y1="16" x2="16" y2="16"></line>
                </svg>
            </div>
            <div class="chat-bubble bot-bubble"></div>
        `;
        row.querySelector(".chat-bubble").textContent = text;
    }

    chatBody.appendChild(row);
    chatBody.scrollTop = chatBody.scrollHeight;
    return row;
}

// Garaj listesi gibi net cevapları AI'ye göndermeden doğrudan ekrana yaz.
// Bakım/kaza/evrak bilgileri yalnızca ilgili konu sorulduğunda gönderilir.
const garageAssistant = window.MobilGarajAssistant;

async function sendMessage(e) {
    e.preventDefault();
    const input = document.getElementById("aiChatInput");
    const question = input.value.trim().slice(0, 500);
    if (!question) return;
    appendChatBubble(question, "user");
    input.value = "";

    const previousHistory = chatHistory.slice(-6);
    const remember = (reply) => {
        chatHistory.push({ role: "user", content: question }, { role: "assistant", content: reply });
        chatHistory = chatHistory.slice(-8);
        appendChatBubble(reply, "bot");
    };

    if (garageAssistant.isHello(question)) {
        remember("Merhaba! Nasıl yardımcı olabilirim?");
        return;
    }
    // Kısa devam sorularını da önceki garaj konuşmasıyla ilişkilendir.
    const lastAssistant = [...previousHistory].reverse().find(m => m.role === "assistant")?.content || "";
    const inventoryFollowup = /^(araba|arac) ne\??$/.test(question.toLocaleLowerCase("tr-TR").trim()) &&
        /garajında \d+ araç var/i.test(lastAssistant);
    if (garageAssistant.isInventoryQuestion(question) || inventoryFollowup) {
        remember(garageAssistant.listCars(cars || [], question));
        return;
    }

    const web = garageAssistant.wantsWeb(question);
    const relatedToGarage = /garaj|arac|araba|benim|bende|bakım|bakim|muayene|kaza|ekspertiz|sigorta|kasko|plaka|km\b/i.test(question);
    const matching = garageAssistant.chooseCars(cars || [], question, activeCar, previousHistory);
    const personalQuestion = /aracım|arabam|garajım|benim arac|benim arab|bende|arabalarım/i.test(question);
    const referentialVehicleQuestion = /\b(bu|bunun|onu|onun|o|bu arac|bu araba)\b/i.test(question) &&
        /sat|fiyat|eder|piyasa|bakım|muayene|motor|hasar/i.test(question.toLocaleLowerCase("tr-TR"));
    if (referentialVehicleQuestion && matching.length !== 1) {
        remember("Hangi aracı kastediyorsun? Marka ve modelini yaz.");
        return;
    }
    // Birden fazla araç varsa belirsiz kişisel soruda tahmin yürütme.
    if (personalQuestion && (cars || []).length > 1 && matching.length !== 1 &&
        !/garajımdaki araçların|tüm araçlarımın/i.test(question)) {
        remember("Hangi aracını kastediyorsun? Marka ve modelini yaz.");
        return;
    }
    if (!web && relatedToGarage && !(cars || []).length && personalQuestion) {
        remember("Garajında henüz kayıtlı araç yok.");
        return;
    }

    const priceLookup = web && /fiyat|piyasa|ilan|emsal|değer|eder|kaç[a ]|satılı|satılıyor|satilir|satılır|ne kadar/i.test(question);
    const waiting = appendChatBubble(priceLookup ? "İlan bağlantısı hazırlanıyor..." : web ? "İnternette araştırıyorum..." : "Yanıt hazırlanıyor...", "bot");
    try {
        const payload = {
            question,
            history: previousHistory,
            // Fiyat için plaka, bakım, kullanıcı ve kaza geçmişi KESİNLİKLE dış aramaya gönderilmez.
            ...(web ? {
                publicVehicle: garageAssistant.publicVehicle(cars || [], question, activeCar, previousHistory)
            } : {
                garageContext: relatedToGarage ? garageAssistant.context(cars || [], question, activeCar, previousHistory) : ""
            })
        };
        const response = await apiFetch(`${API_BASE}/ai/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`);
        const reply = String(data.reply || "Şu anda yanıt alamadım.").trim();
        chatHistory.push({ role: "user", content: question }, { role: "assistant", content: reply });
        chatHistory = chatHistory.slice(-8);
        const bubble = waiting.querySelector(".chat-bubble");
        bubble.textContent = reply;
        // Arama hizmeti erişilemezse yalnızca sunucunun ürettiği güvenilir arama adresini göster.
        if (data.searchUrl && /^https:\/\/www\.google\.com\/search\?q=/.test(data.searchUrl)) {
            const link = document.createElement("a");
            link.href = data.searchUrl;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Güncel ilanları ara";
            link.style.cssText = "display:block;margin-top:8px;color:inherit;font-weight:600;text-decoration:underline";
            bubble.appendChild(link);
        }
    } catch (error) {
        waiting.querySelector(".chat-bubble").textContent = "Yanıt alınamadı: " + error.message;
    }
}

/* =========================================
   SAYFA BAŞLATMA
   ========================================= */
document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("garageView")) {
        if (!currentUser) {
            window.location.href = "login.html";
            return;
        }
        applyUserUI();
        initCarSelectors();
        loadUserCarsFromDB();
    }
});