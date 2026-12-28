(function () {
  "use strict";

  var DB_KEY = "taxidab_entries_v1";
  var PREFS_KEY = "taxidab_prefs_v1";
  var HISTORY_PAGE_SIZE = 15;
  var NIGHT_CUTOFF_HOUR = 8;

  var DEFAULT_SURCHARGE = {
    enabled: true,
    start: "21:00",
    end: "05:00",
    ratio: 1.5
  };

  var STATUS_META = {
    work: { emoji: "\uD83D\uDE95", label: "Travail", cls: "st-work" },
    rest: { emoji: "\uD83C\uDF19", label: "Repos", cls: "st-rest" },
    breakdown: { emoji: "\uD83D\uDD27", label: "Panne", cls: "st-breakdown" }
  };

  var prefs = loadPrefs();
  var entries = loadEntries();
  var currentStatus = "work";
  var selectedDate = defaultNightDateKey();
  var editingId = null;
  var editingMeta = null;
  var viewMonth = currentMonthKey();
  var showAllHistory = false;
  var pendingDup = null;
  var confirmId = null;
  var confirmCard = null;
  var confirmTimer = null;
  var toastTimer = null;
  var clockTimer = null;
  var rideTimeCustom = false;

  var els = {
    headerDate: $("#headerDate"),
    headerTariffBtn: $("#headerTariffBtn"),
    headerTariffLabel: $("#headerTariffLabel"),
    headerClock: $("#headerClock"),
    editBanner: $("#editBanner"),
    editBannerText: $("#editBannerText"),
    btnCancelEdit: $("#btnCancelEdit"),
    statusSelector: $("#statusSelector"),
    tariffCard: $("#tariffCard"),
    tariffDot: $("#tariffDot"),
    tariffTitle: $("#tariffTitle"),
    tariffSub: $("#tariffSub"),
    btnOpenSurcharge: $("#btnOpenSurcharge"),
    btnToggleCalc: $("#btnToggleCalc"),
    rideCalcPanel: $("#rideCalcPanel"),
    inRideBase: $("#inRideBase"),
    inRideTime: $("#inRideTime"),
    btnRideNow: $("#btnRideNow"),
    pillRideDay: $("#pillRideDay"),
    pillRideNight: $("#pillRideNight"),
    valRideDay: $("#valRideDay"),
    lblRideNight: $("#lblRideNight"),
    valRideNight: $("#valRideNight"),
    rideActiveNote: $("#rideActiveNote"),
    btnAddRide: $("#btnAddRide"),
    nightHint: $("#nightHint"),
    btnDateYesterday: $("#btnDateYesterday"),
    btnDateToday: $("#btnDateToday"),
    inDate: $("#inDate"),
    statusHint: $("#statusHint"),
    fieldRecette: $("#fieldRecette"),
    recetteEffectiveNote: $("#recetteEffectiveNote"),
    wrapApplySurcharge: $("#wrapApplySurcharge"),
    chkApplySurcharge: $("#chkApplySurcharge"),
    lblApplySurcharge: $("#lblApplySurcharge"),
    fieldFuel: $("#fieldFuel"),
    fieldPersonal: $("#fieldPersonal"),
    labelPersonal: $("#labelPersonal"),
    inRecette: $("#inRecette"),
    inFuel: $("#inFuel"),
    inPersonal: $("#inPersonal"),
    resultsRow: $("#resultsRow"),
    cardNetPatron: $("#cardNetPatron"),
    cardNetChauffeur: $("#cardNetChauffeur"),
    valNetPatron: $("#valNetPatron"),
    valNetChauffeur: $("#valNetChauffeur"),
    btnSave: $("#btnSave"),
    bottomNav: $("#bottomNav"),
    toast: $("#toast"),
    btnPrevMonth: $("#btnPrevMonth"),
    btnNextMonth: $("#btnNextMonth"),
    monthTitle: $("#monthTitle"),
    monthNet: $("#monthNet"),
    badgeActive: $("#badgeActive"),
    monthMeta: $("#monthMeta"),
    monthNetPatron: $("#monthNetPatron"),
    monthPatron: $("#monthPatron"),
    monthFuel: $("#monthFuel"),
    monthRecette: $("#monthRecette"),
    allTimeMeta: $("#allTimeMeta"),
    barWork: $("#barWork"),
    barRest: $("#barRest"),
    barBreakdown: $("#barBreakdown"),
    cntWork: $("#cntWork"),
    cntRest: $("#cntRest"),
    cntBreakdown: $("#cntBreakdown"),
    historyCount: $("#historyCount"),
    historyList: $("#historyList"),
    btnHistoryMore: $("#btnHistoryMore"),
    historyEmpty: $("#historyEmpty"),
    btnShare: $("#btnShare"),
    btnExport: $("#btnExport"),
    btnImport: $("#btnImport"),
    inImport: $("#inImport"),
    avgDaily: $("#avgDaily"),
    avgSource: $("#avgSource"),
    forecastDaysInfo: $("#forecastDaysInfo"),
    cntRestDays: $("#cntRestDays"),
    cntBreakdownDays: $("#cntBreakdownDays"),
    forecastCard: $("#forecastCard"),
    forecastLabel: $("#forecastLabel"),
    forecastValue: $("#forecastValue"),
    forecastMeta: $("#forecastMeta"),
    forecastNotice: $("#forecastNotice"),
    dupModal: $("#dupModal"),
    dupModalText: $("#dupModalText"),
    btnDupEdit: $("#btnDupEdit"),
    btnDupAdd: $("#btnDupAdd"),
    btnDupCancel: $("#btnDupCancel"),
    surchargeModal: $("#surchargeModal"),
    chkSurchargeEnabled: $("#chkSurchargeEnabled"),
    surchargeFields: $("#surchargeFields"),
    inSurchargeStart: $("#inSurchargeStart"),
    inSurchargeEnd: $("#inSurchargeEnd"),
    surchargeRatioWrap: $("#surchargeRatioWrap"),
    inSurchargeRatio: $("#inSurchargeRatio"),
    ratioPreview: $("#ratioPreview"),
    surchargeExample: $("#surchargeExample"),
    btnSaveSurcharge: $("#btnSaveSurcharge"),
    btnCloseSurcharge: $("#btnCloseSurcharge")
  };

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function roundMoney(n) {
    return Math.round(n * 100) / 100;
  }

  function parseTimeToMinutes(str) {
    if (typeof str !== "string") return null;
    var m = /^(\d{2}):(\d{2})$/.exec(str.trim());
    if (!m) return null;
    var hh = Number(m[1]);
    var mm = Number(m[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return hh * 60 + mm;
  }

  function minutesToTimeStr(mins) {
    var m = ((mins % 1440) + 1440) % 1440;
    return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  }

  function currentMinutes() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  function currentTimeStr() {
    return minutesToTimeStr(currentMinutes());
  }

  function isMinuteInWindow(min, startMin, endMin) {
    if (startMin === null || endMin === null || startMin === endMin) return false;
    if (startMin > endMin) {
      return min >= startMin || min < endMin;
    }
    return min >= startMin && min < endMin;
  }

  function sanitizeSurcharge(raw, fallback) {
    var fb = fallback || DEFAULT_SURCHARGE;
    if (!raw || typeof raw !== "object") {
      return { enabled: fb.enabled, start: fb.start, end: fb.end, ratio: fb.ratio };
    }
    var enabled = typeof raw.enabled === "boolean" ? raw.enabled : fb.enabled;
    var start = parseTimeToMinutes(raw.start) !== null ? raw.start : fb.start;
    var end = parseTimeToMinutes(raw.end) !== null ? raw.end : fb.end;
    var ratioNum = typeof raw.ratio === "number" ? raw.ratio : Number(String(raw.ratio).replace(",", "."));
    var ratio = isFinite(ratioNum) && ratioNum >= 1 && ratioNum <= 5 ? roundMoney(ratioNum) : fb.ratio;
    return { enabled: enabled, start: start, end: end, ratio: ratio };
  }

  function isSurchargeActiveAt(min) {
    var sc = prefs.surcharge;
    if (!sc || !sc.enabled || sc.ratio <= 1) return false;
    return isMinuteInWindow(min, parseTimeToMinutes(sc.start), parseTimeToMinutes(sc.end));
  }

  function nightCutoffMinutes() {
    var sc = prefs.surcharge;
    if (sc && sc.enabled) {
      var s = parseTimeToMinutes(sc.start);
      var e = parseTimeToMinutes(sc.end);
      if (s !== null && e !== null && s > e) {
        return Math.max(e, NIGHT_CUTOFF_HOUR * 60);
      }
    }
    return NIGHT_CUTOFF_HOUR * 60;
  }

  function formatDuration(mins) {
    var total = Math.max(0, Math.round(mins));
    var h = Math.floor(total / 60);
    var m = total % 60;
    if (h === 0) return m + " min";
    if (m === 0) return h + " h";
    return h + " h " + pad(m) + " min";
  }

  function formatRatio(r) {
    return r.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatRatioShort(r) {
    return r.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function formatPct(r) {
    var pct = Math.round((r - 1) * 1000) / 10;
    return pct.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  }

  function renderTariffStatus() {
    var sc = prefs.surcharge;
    var nowMin = currentMinutes();
    var nowStr = minutesToTimeStr(nowMin);
    var startMin = parseTimeToMinutes(sc.start);
    var endMin = parseTimeToMinutes(sc.end);
    var validWindow = startMin !== null && endMin !== null && startMin !== endMin;
    var active = sc.enabled && validWindow && sc.ratio > 1 && isMinuteInWindow(nowMin, startMin, endMin);

    els.headerClock.textContent = nowStr;
    els.headerTariffBtn.classList.toggle("is-day", sc.enabled && !active);
    els.headerTariffBtn.classList.toggle("is-off", !sc.enabled || !validWindow || sc.ratio <= 1);
    els.tariffCard.classList.toggle("is-day", sc.enabled && !active);
    els.tariffCard.classList.toggle("is-off", !sc.enabled || !validWindow || sc.ratio <= 1);

    if (!sc.enabled || sc.ratio <= 1) {
      els.headerTariffLabel.textContent = "JOUR";
      els.tariffTitle.textContent = "Majoration d\u00E9sactiv\u00E9e";
      els.tariffSub.textContent = "Tarif unique \u00B7 " + nowStr;
    } else if (!validWindow) {
      els.headerTariffLabel.textContent = "TARIF";
      els.tariffTitle.textContent = "Plage horaire invalide";
      els.tariffSub.textContent = "D\u00E9but et fin identiques \u2014 touchez R\u00E9gler";
    } else if (active) {
      var leftEnd = (endMin - nowMin + 1440) % 1440 || 1440;
      els.headerTariffLabel.textContent = "\uD83C\uDF19 \u00D7" + formatRatioShort(sc.ratio);
      els.tariffTitle.textContent = "Majoration active (+" + formatPct(sc.ratio) + "%)";
      els.tariffSub.textContent =
        sc.start + " \u2192 " + sc.end + " \u00B7 \u00D7" + formatRatioShort(sc.ratio) +
        " \u00B7 fin dans " + formatDuration(leftEnd);
    } else {
      var leftStart = (startMin - nowMin + 1440) % 1440 || 1440;
      els.headerTariffLabel.textContent = "\u2600\uFE0F JOUR";
      els.tariffTitle.textContent = "Tarif jour normal";
      els.tariffSub.textContent =
        "Majoration \u00E0 " + sc.start + " (dans " + formatDuration(leftStart) +
        ") \u00B7 \u00D7" + formatRatioShort(sc.ratio);
    }

    if (!rideTimeCustom) {
      els.inRideTime.value = nowStr;
    }
    renderRideCalc();
  }

  function renderRideCalc() {
    var sc = prefs.surcharge;
    var baseRes = parseStrictNum(els.inRideBase.value);
    var base = baseRes.ok ? baseRes.value : 0;
    var timeStr = els.inRideTime.value || currentTimeStr();
    var checkMin = parseTimeToMinutes(timeStr);
    if (checkMin === null) checkMin = currentMinutes();
    var nightActive = isSurchargeActiveAt(checkMin);
    var ratio = sc.enabled && sc.ratio > 1 ? sc.ratio : 1;
    var nightPrice = roundMoney(base * ratio);

    els.lblRideNight.textContent =
      "\uD83C\uDF19 Nuit (+" + formatPct(ratio) + "%)";
    els.valRideDay.textContent = fmt(base);
    els.valRideNight.textContent = fmt(nightPrice);

    els.pillRideDay.classList.toggle("is-active", !nightActive);
    els.pillRideNight.classList.toggle("is-active", nightActive);

    if (!sc.enabled || sc.ratio <= 1) {
      els.rideActiveNote.textContent = "\u00C0 " + timeStr + " : majoration d\u00E9sactiv\u00E9e.";
    } else if (nightActive) {
      els.rideActiveNote.textContent =
        "\u00C0 " + timeStr + " : tarif major\u00E9 (\u00D7" + formatRatioShort(ratio) + ") applicable.";
    } else {
      els.rideActiveNote.textContent = "\u00C0 " + timeStr + " : tarif jour applicable.";
    }
  }

  function addCalculatedRideToRecette() {
    var baseRes = parseStrictNum(els.inRideBase.value);
    if (!baseRes.ok || baseRes.value <= 0) {
      toast("\u26A0 Entrez d'abord le prix de base de la course", "warn");
      els.inRideBase.focus();
      return;
    }
    var base = baseRes.value;
    var timeStr = els.inRideTime.value || currentTimeStr();
    var checkMin = parseTimeToMinutes(timeStr);
    if (checkMin === null) checkMin = currentMinutes();
    var nightActive = isSurchargeActiveAt(checkMin);
    var ratio = prefs.surcharge.enabled && prefs.surcharge.ratio > 1 ? prefs.surcharge.ratio : 1;
    var useApplyToggle = isApplySurchargeActive();
    var addAmount = useApplyToggle
      ? base
      : (nightActive ? roundMoney(base * ratio) : base);

    if (currentStatus !== "work") {
      currentStatus = "work";
      syncStatusUI();
    }

    var currentRes = parseStrictNum(els.inRecette.value);
    var currentVal = currentRes.ok ? currentRes.value : 0;
    var nextVal = roundMoney(currentVal + addAmount);
    els.inRecette.value = fmtInputNum(nextVal);
    els.inRideBase.value = "";
    refreshLive();
    renderRideCalc();

    var label = useApplyToggle
      ? "base jour"
      : (nightActive ? "tarif nuit \u00D7" + formatRatioShort(ratio) : "tarif jour");
    toast("+" + fmt(addAmount) + " (" + label + ") ajout\u00E9 \u00E0 la recette");
  }

  function syncSurchargeModalUI() {
    var enabled = els.chkSurchargeEnabled.checked;
    els.surchargeFields.classList.toggle("is-disabled", !enabled);
    els.surchargeRatioWrap.classList.toggle("is-disabled", !enabled);

    var ratioRes = parseStrictNum(els.inSurchargeRatio.value);
    var ratioValid = ratioRes.ok && ratioRes.value >= 1 && ratioRes.value <= 5;
    if (ratioValid) {
      var r = roundMoney(ratioRes.value);
      els.ratioPreview.textContent = "\u00D7" + formatRatio(r) + " (+" + formatPct(r) + "%)";
      els.surchargeExample.textContent = "";
      var prefix = document.createTextNode("Exemple : une course de ");
      var b1 = document.createElement("strong");
      b1.textContent = "10 DT";
      var mid = document.createTextNode(" co\u00FBte ");
      var b2 = document.createElement("strong");
      b2.textContent = fmt(roundMoney(10 * r));
      var endTxt = document.createTextNode(
        enabled ? " de " + (els.inSurchargeStart.value || "21:00") + " \u00E0 " + (els.inSurchargeEnd.value || "05:00") + "." : " (majoration d\u00E9sactiv\u00E9e)."
      );
      els.surchargeExample.appendChild(prefix);
      els.surchargeExample.appendChild(b1);
      els.surchargeExample.appendChild(mid);
      els.surchargeExample.appendChild(b2);
      els.surchargeExample.appendChild(endTxt);
    } else {
      els.ratioPreview.textContent = "Invalide (1 \u00E0 5)";
      els.surchargeExample.textContent = "Entrez un ratio compris entre 1 et 5 (ex : 1,5 pour +50%).";
    }

    $$(".preset-btn", els.surchargeModal).forEach(function (btn) {
      var pr = Number(btn.dataset.ratio);
      btn.classList.toggle("active", ratioValid && Math.abs(ratioRes.value - pr) < 0.001);
    });
  }

  function openSurchargeModal() {
    var sc = prefs.surcharge;
    els.chkSurchargeEnabled.checked = sc.enabled;
    els.inSurchargeStart.value = sc.start;
    els.inSurchargeEnd.value = sc.end;
    els.inSurchargeRatio.value = String(sc.ratio).replace(".", ",");
    syncSurchargeModalUI();
    els.surchargeModal.classList.remove("hidden");
  }

  function closeSurchargeModal() {
    els.surchargeModal.classList.add("hidden");
  }

  function saveSurchargeSettings() {
    var enabled = els.chkSurchargeEnabled.checked;
    var start = els.inSurchargeStart.value;
    var end = els.inSurchargeEnd.value;
    var ratioRes = parseStrictNum(els.inSurchargeRatio.value);

    if (enabled) {
      if (parseTimeToMinutes(start) === null || parseTimeToMinutes(end) === null) {
        toast("\u26A0 Heures invalides", "warn");
        return;
      }
      if (start === end) {
        toast("\u26A0 L'heure de d\u00E9but et de fin doivent \u00EAtre diff\u00E9rentes", "warn");
        return;
      }
    }
    if (!ratioRes.ok || ratioRes.value < 1 || ratioRes.value > 5) {
      toast("\u26A0 Le ratio doit \u00EAtre entre 1 et 5 (ex : 1,5)", "warn");
      els.inSurchargeRatio.focus();
      return;
    }

    var prev = Object.assign({}, prefs.surcharge);
    prefs.surcharge = {
      enabled: enabled,
      start: parseTimeToMinutes(start) !== null ? start : prev.start,
      end: parseTimeToMinutes(end) !== null ? end : prev.end,
      ratio: roundMoney(ratioRes.value)
    };
    if (!persistPrefs()) {
      prefs.surcharge = prev;
      return;
    }

    closeSurchargeModal();
    renderTariffStatus();
    if (isFormPristine()) {
      selectedDate = defaultNightDateKey();
    }
    syncDateUI();
    syncStatusUI();
    refreshLive();
    toast(
      enabled
        ? "\u2713 Majoration : " + prefs.surcharge.start + " \u2192 " + prefs.surcharge.end + " (\u00D7" + formatRatioShort(prefs.surcharge.ratio) + ")"
        : "\u2713 Majoration d\u00E9sactiv\u00E9e"
    );
  }

  function loadEntries() {
    var data = loadJson(DB_KEY, []);
    if (!Array.isArray(data)) return [];
    return data.filter(function (e) {
      return e && typeof e === "object" && isValidDateKey(e.date);
    }).map(function (raw) {
      return normalizeEntry(raw, false);
    });
  }

  function fingerprintEntry(date, status, recette, fuel, personal) {
    return "imp_" + date + "_" + status + "_" + recette.toFixed(2) + "_" + fuel.toFixed(2) + "_" + personal.toFixed(2);
  }

  function normalizeEntry(raw, deterministicId) {
    var status = STATUS_META[raw.status] ? raw.status : "work";
    var recette = status === "work" ? toSafeNum(raw.recette) : 0;
    var fuel = status === "work" ? toSafeNum(raw.fuel) : 0;
    var personal = toSafeNum(raw.personal);
    var r = compute(recette, fuel, personal);
    var id = raw.id
      ? String(raw.id)
      : (deterministicId ? fingerprintEntry(raw.date, status, recette, fuel, personal) : makeId());
    var loggedTime = parseTimeToMinutes(raw.loggedTime) !== null ? raw.loggedTime : null;
    var tariffMode = raw.tariffMode === "night" || raw.tariffMode === "day" ? raw.tariffMode : null;
    var ratioNum = Number(raw.tariffRatio);
    var tariffRatio = isFinite(ratioNum) && ratioNum >= 1 && ratioNum <= 5 ? roundMoney(ratioNum) : null;
    var surchargeApplied = status === "work" && Boolean(raw.surchargeApplied);
    var baseRecette = surchargeApplied ? toSafeNum(raw.baseRecette) : 0;
    return {
      id: id,
      date: raw.date,
      label: fmtDisplayDate(raw.date),
      status: status,
      recette: recette,
      fuel: fuel,
      personal: personal,
      partChauffeur: r.partChauffeur,
      partPatron: r.partPatron,
      netPatron: r.netPatron,
      netChauffeur: r.netChauffeur,
      loggedTime: loggedTime,
      tariffMode: tariffMode,
      tariffRatio: tariffRatio,
      baseRecette: baseRecette,
      surchargeApplied: surchargeApplied
    };
  }

  function parsePrefDays(value, fallback) {
    if (value === null || value === undefined || value === "") return fallback;
    var n = Number(value);
    if (!isFinite(n) || Math.floor(n) !== n) return fallback;
    return Math.max(0, Math.min(31, n));
  }

  function loadPrefs() {
    var data = loadJson(PREFS_KEY, null);
    if (!data || typeof data !== "object") {
      return {
        restDays: 6,
        breakdownDays: 2,
        surcharge: Object.assign({}, DEFAULT_SURCHARGE)
      };
    }
    return {
      restDays: parsePrefDays(data.restDays, 6),
      breakdownDays: parsePrefDays(data.breakdownDays, 2),
      surcharge: sanitizeSurcharge(data.surcharge, DEFAULT_SURCHARGE)
    };
  }

  function persist() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(entries));
      return true;
    } catch (e) {
      toast("\u26A0 Impossible de sauvegarder (stockage plein ou bloqu\u00E9)", "warn");
      return false;
    }
  }

  function persistPrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      return true;
    } catch (e) {
      toast("\u26A0 R\u00E9glage non sauvegard\u00E9", "warn");
      return false;
    }
  }

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function dateToKey(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function isValidDateKey(key) {
    if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
    var parts = key.split("-");
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    var d = Number(parts[2]);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    var dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function todayKey() {
    return dateToKey(new Date());
  }

  function yesterdayKey() {
    var d = new Date();
    d.setDate(d.getDate() - 1);
    return dateToKey(d);
  }

  function defaultNightDateKey() {
    var d = new Date();
    var mins = d.getHours() * 60 + d.getMinutes();
    if (mins < nightCutoffMinutes()) {
      d.setDate(d.getDate() - 1);
    }
    return dateToKey(d);
  }

  function currentMonthKey() {
    return todayKey().slice(0, 7);
  }

  function maxAllowedMonthKey() {
    var maxMk = currentMonthKey();
    entries.forEach(function (e) {
      var mk = String(e.date).slice(0, 7);
      if (mk > maxMk) maxMk = mk;
    });
    return maxMk;
  }

  function shiftMonthKey(mk, delta) {
    var parts = mk.split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1 + delta, 1);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1);
  }

  function fmtMonthTitle(mk) {
    var parts = mk.split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    var text = d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function nextMonthInfo() {
    var now = new Date();
    var firstNext = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    var days = new Date(firstNext.getFullYear(), firstNext.getMonth() + 1, 0).getDate();
    var name = firstNext.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    return {
      days: days,
      label: name.charAt(0).toUpperCase() + name.slice(1)
    };
  }

  function fmtDisplayDate(key) {
    var parts = key.split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  }

  function fmtInputNum(n) {
    if (!n || Math.abs(n) < 0.005) return "";
    return String(Math.round(n * 100) / 100).replace(".", ",");
  }

  function toSafeNum(val) {
    var n = typeof val === "number" ? val : parseNum(val);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function parseStrictNum(raw) {
    if (raw === null || raw === undefined) return { ok: true, value: 0 };
    var clean = String(raw).trim().replace(/\s+/g, "").replace(",", ".");
    if (!clean) return { ok: true, value: 0 };
    if (!/^\d+(\.\d*)?$/.test(clean) && !/^\.\d+$/.test(clean)) {
      return { ok: false, value: 0 };
    }
    var n = parseFloat(clean);
    if (!isFinite(n) || n < 0) return { ok: false, value: 0 };
    return { ok: true, value: n };
  }

  function parseNum(raw) {
    var res = parseStrictNum(raw);
    return res.ok ? res.value : 0;
  }

  function fmt(n) {
    var val = Math.abs(n) < 0.005 ? 0 : n;
    return val.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " DT";
  }

  function sum(list, key) {
    return list.reduce(function (acc, e) {
      return acc + (e[key] || 0);
    }, 0);
  }

  function compute(recette, fuel, personal) {
    var partChauffeur = recette / 3;
    var partPatron = (recette / 3) * 2;
    return {
      partChauffeur: partChauffeur,
      partPatron: partPatron,
      netPatron: partPatron - fuel,
      netChauffeur: partChauffeur - personal
    };
  }

  function sortEntries() {
    entries.sort(function (a, b) {
      if (a.date === b.date) {
        return String(b.id).localeCompare(String(a.id));
      }
      return String(b.date).localeCompare(String(a.date));
    });
  }

  function toast(message, tone) {
    els.toast.textContent = message;
    els.toast.dataset.tone = tone || "ok";
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove("show");
    }, 2600);
  }

  function setValue(el, text) {
    if (el.textContent === text) return;
    el.textContent = text;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }

  function syncDateUI() {
    var tk = todayKey();
    var yk = yesterdayKey();
    var cutoffMin = nightCutoffMinutes();
    var nowMin = currentMinutes();
    els.inDate.max = tk;
    els.inDate.value = selectedDate;
    els.btnDateYesterday.classList.toggle("active", selectedDate === yk);
    els.btnDateToday.classList.toggle("active", selectedDate === tk);
    var isNightDefault = !editingId && nowMin < cutoffMin && selectedDate === yk;
    els.nightHint.textContent = "Avant " + minutesToTimeStr(cutoffMin) + " : nuit d'hier";
    els.nightHint.classList.toggle("hidden", !isNightDefault);
  }

  function syncStatusUI() {
    $$(".seg-btn", els.statusSelector).forEach(function (b) {
      var active = b.dataset.status === currentStatus;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    els.statusSelector.dataset.status = currentStatus;

    var isWork = currentStatus === "work";
    els.fieldRecette.classList.toggle("hidden", !isWork);
    els.fieldFuel.classList.toggle("hidden", !isWork);
    els.resultsRow.classList.toggle("hidden", !isWork);
    els.statusHint.classList.toggle("hidden", isWork);
    els.statusHint.classList.remove("rest", "breakdown");

    var sc = prefs.surcharge;
    var showApplyToggle = isWork && sc.enabled && sc.ratio > 1 && sc.start !== sc.end;
    els.wrapApplySurcharge.classList.toggle("hidden", !showApplyToggle);
    if (!showApplyToggle && els.chkApplySurcharge.checked) {
      els.chkApplySurcharge.checked = false;
    }
    if (showApplyToggle) {
      els.lblApplySurcharge.textContent =
        "Saisie en tarif jour \u2192 appliquer la majoration (\u00D7" +
        formatRatioShort(sc.ratio) + " / +" + formatPct(sc.ratio) + "%)";
    }

    if (currentStatus === "rest") {
      els.statusHint.classList.add("rest");
      els.statusHint.textContent = "Journ\u00E9e de repos \u2014 aucune recette ni carburant \u00E0 saisir.";
      els.labelPersonal.textContent = "D\u00E9penses Personnelles (optionnel)";
    } else if (currentStatus === "breakdown") {
      els.statusHint.classList.add("breakdown");
      els.statusHint.textContent = "Journ\u00E9e de panne \u2014 aucune recette ni carburant \u00E0 saisir.";
      els.labelPersonal.textContent = "D\u00E9penses Personnelles (optionnel)";
    } else {
      els.labelPersonal.textContent = "Mes D\u00E9penses Personnelles";
    }

    if (editingId) {
      els.btnSave.textContent = "\u2713  METTRE \u00C0 JOUR LA JOURN\u00C9E";
    } else if (currentStatus === "rest") {
      els.btnSave.textContent = "\u2713  ENREGISTRER LE REPOS";
    } else if (currentStatus === "breakdown") {
      els.btnSave.textContent = "\u2713  ENREGISTRER LA PANNE";
    } else {
      els.btnSave.textContent = "\u2713  ENREGISTRER LA JOURN\u00C9E";
    }
  }

  function isApplySurchargeActive() {
    var sc = prefs.surcharge;
    return currentStatus === "work" && sc.enabled && sc.ratio > 1 && sc.start !== sc.end && els.chkApplySurcharge.checked;
  }

  function refreshLive() {
    var rawRecette = currentStatus === "work" ? parseNum(els.inRecette.value) : 0;
    var apply = isApplySurchargeActive();
    var effectiveRecette = apply ? roundMoney(rawRecette * prefs.surcharge.ratio) : rawRecette;
    var fuel = currentStatus === "work" ? parseNum(els.inFuel.value) : 0;
    var personal = parseNum(els.inPersonal.value);
    var r = compute(effectiveRecette, fuel, personal);
    if (apply && rawRecette > 0) {
      els.recetteEffectiveNote.textContent =
        "Major\u00E9e : " + fmt(effectiveRecette);
    } else {
      els.recetteEffectiveNote.textContent = "";
    }
    setValue(els.valNetPatron, fmt(r.netPatron));
    setValue(els.valNetChauffeur, fmt(r.netChauffeur));
    els.cardNetPatron.classList.toggle("neg", r.netPatron < -0.004);
    els.cardNetChauffeur.classList.toggle("neg", r.netChauffeur < -0.004);
  }

  function resetForm(keepDate) {
    editingId = null;
    editingMeta = null;
    currentStatus = "work";
    els.editBanner.classList.add("hidden");
    els.inRecette.value = "";
    els.inFuel.value = "";
    els.inPersonal.value = "";
    els.chkApplySurcharge.checked = false;
    if (!keepDate) {
      selectedDate = defaultNightDateKey();
    }
    syncDateUI();
    syncStatusUI();
    refreshLive();
  }

  function startEdit(entry) {
    editingId = entry.id;
    editingMeta = {
      loggedTime: entry.loggedTime || null,
      tariffMode: entry.tariffMode || null,
      tariffRatio: entry.tariffRatio || null,
      baseRecette: entry.baseRecette || 0,
      origRecette: entry.recette || 0,
      surchargeApplied: Boolean(entry.surchargeApplied)
    };
    currentStatus = STATUS_META[entry.status] ? entry.status : "work";
    selectedDate = entry.date;
    els.inRecette.value = entry.status === "work" ? fmtInputNum(entry.recette) : "";
    els.inFuel.value = entry.status === "work" ? fmtInputNum(entry.fuel) : "";
    els.inPersonal.value = fmtInputNum(entry.personal);
    // Keep unchecked when editing so final recette is never double-multiplied
    els.chkApplySurcharge.checked = false;
    els.editBannerText.textContent = "Modification : " + fmtDisplayDate(entry.date);
    els.editBanner.classList.remove("hidden");
    syncDateUI();
    syncStatusUI();
    refreshLive();
    showScreen("screen-fast");
    if (currentStatus === "work") {
      els.inRecette.focus();
    }
  }

  function buildPayload(id, rawRecette, fuel, personal) {
    var apply = isApplySurchargeActive();
    var sc = prefs.surcharge;
    var recette = apply ? roundMoney(rawRecette * sc.ratio) : rawRecette;
    var r = compute(recette, fuel, personal);
    var nowStr = currentTimeStr();
    var nowActive = isSurchargeActiveAt(currentMinutes());

    var loggedTime = editingMeta && editingMeta.loggedTime ? editingMeta.loggedTime : nowStr;
    var tariffMode = apply
      ? "night"
      : (editingMeta && editingMeta.tariffMode ? editingMeta.tariffMode : (sc.enabled && nowActive ? "night" : "day"));
    var tariffRatio = apply
      ? sc.ratio
      : (editingMeta && editingMeta.tariffRatio ? editingMeta.tariffRatio : (sc.enabled && nowActive ? sc.ratio : 1));
    var keepOldSurcharge = Boolean(
      editingMeta &&
      currentStatus === "work" &&
      editingMeta.surchargeApplied &&
      Math.abs(rawRecette - editingMeta.origRecette) < 0.005
    );
    var surchargeApplied = apply ? true : keepOldSurcharge;
    var baseRecette = apply ? rawRecette : (keepOldSurcharge ? editingMeta.baseRecette : 0);

    return {
      id: id || makeId(),
      date: selectedDate,
      label: fmtDisplayDate(selectedDate),
      status: currentStatus,
      recette: recette,
      fuel: fuel,
      personal: personal,
      partChauffeur: r.partChauffeur,
      partPatron: r.partPatron,
      netPatron: r.netPatron,
      netChauffeur: r.netChauffeur,
      loggedTime: loggedTime,
      tariffMode: tariffMode,
      tariffRatio: tariffRatio,
      baseRecette: surchargeApplied ? baseRecette : 0,
      surchargeApplied: surchargeApplied
    };
  }

  function commitSave(allowDuplicate) {
    var recetteRes = currentStatus === "work" ? parseStrictNum(els.inRecette.value) : { ok: true, value: 0 };
    if (!recetteRes.ok) {
      toast("\u26A0 Montant de recette invalide", "warn");
      els.inRecette.focus();
      return;
    }
    if (currentStatus === "work" && recetteRes.value <= 0) {
      toast("\u26A0 Entrez d'abord votre recette totale", "warn");
      els.inRecette.focus();
      return;
    }

    var fuelRes = currentStatus === "work" ? parseStrictNum(els.inFuel.value) : { ok: true, value: 0 };
    if (!fuelRes.ok) {
      toast("\u26A0 Montant carburant invalide", "warn");
      els.inFuel.focus();
      return;
    }

    var personalRes = parseStrictNum(els.inPersonal.value);
    if (!personalRes.ok) {
      toast("\u26A0 Montant d\u00E9penses perso invalide", "warn");
      els.inPersonal.focus();
      return;
    }

    if (!isValidDateKey(selectedDate)) {
      toast("\u26A0 Date invalide", "warn");
      selectedDate = defaultNightDateKey();
      syncDateUI();
      return;
    }

    if (selectedDate > todayKey()) {
      toast("\u26A0 Impossible d'enregistrer une date future", "warn");
      selectedDate = todayKey();
      syncDateUI();
      return;
    }

    if (!allowDuplicate) {
      var existing = entries.find(function (e) {
        return e.date === selectedDate && e.id !== editingId;
      });
      if (existing) {
        openDupModal(existing, Boolean(editingId));
        return;
      }
    }

    var meta = STATUS_META[currentStatus];
    var wasEditing = Boolean(editingId);
    var savedStatus = currentStatus;
    var savedDate = selectedDate;
    var prevEntries = entries.slice();
    var payload = buildPayload(editingId, recetteRes.value, fuelRes.value, personalRes.value);

    if (editingId) {
      var idx = entries.findIndex(function (e) {
        return e.id === editingId;
      });
      if (idx !== -1) {
        entries[idx] = payload;
      } else {
        entries.push(payload);
      }
    } else {
      entries.push(payload);
    }

    sortEntries();
    if (!persist()) {
      entries = prevEntries;
      return;
    }

    viewMonth = savedDate.slice(0, 7);
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    els.btnSave.classList.add("saved");
    setTimeout(function () {
      els.btnSave.classList.remove("saved");
    }, 700);

    toast(
      wasEditing
        ? "\u2713 Journ\u00E9e mise \u00E0 jour"
        : "\u2713 Journ\u00E9e " + (savedStatus === "work" ? "de travail" : meta.label.toLowerCase()) + " enregistr\u00E9e"
    );

    resetForm(false);
    renderDashboard();
    renderCopilot();
  }

  function handleSave() {
    commitSave(false);
  }

  function openDupModal(existing, isMovingEdit) {
    pendingDup = { entry: existing, isMovingEdit: Boolean(isMovingEdit) };
    var meta = STATUS_META[existing.status] || STATUS_META.work;
    var desc = meta.emoji + " " + meta.label + " le " + fmtDisplayDate(existing.date);
    if (existing.status === "work") {
      desc += " (Recette : " + fmt(existing.recette) + ", Mon net : " + fmt(existing.netChauffeur) + ")";
    }
    els.dupModalText.textContent =
      "Une entr\u00E9e existe d\u00E9j\u00E0 : " + desc + ". Que voulez-vous faire ?";
    els.btnDupEdit.classList.toggle("hidden", Boolean(isMovingEdit));
    els.btnDupAdd.textContent = isMovingEdit
      ? "Conserver les deux \u00E0 cette date"
      : "Ajouter en plus (2\u1D49 shift)";
    els.dupModal.classList.remove("hidden");
    if (isMovingEdit) {
      els.btnDupAdd.focus();
    } else {
      els.btnDupEdit.focus();
    }
  }

  function closeDupModal() {
    pendingDup = null;
    els.dupModal.classList.add("hidden");
  }

  var SCREEN_INDEX = { "screen-fast": 0, "screen-dash": 1, "screen-copilot": 2 };

  function showScreen(id) {
    $$(".screen").forEach(function (s) {
      var on = s.id === id;
      s.classList.toggle("active", on);
      s.setAttribute("aria-hidden", on ? "false" : "true");
    });
    $$(".nav-btn").forEach(function (b) {
      var on = b.dataset.screen === id;
      b.classList.toggle("active", on);
      if (on) {
        b.setAttribute("aria-current", "page");
      } else {
        b.removeAttribute("aria-current");
      }
    });
    els.bottomNav.dataset.active = String(SCREEN_INDEX[id] || 0);
    if (id === "screen-dash") renderDashboard();
    if (id === "screen-copilot") renderCopilot();
  }

  function entriesOfMonth(mk) {
    return entries.filter(function (e) {
      return String(e.date).indexOf(mk) === 0;
    });
  }

  function uniqueDayCount(list, statusFilter) {
    var seen = {};
    var count = 0;
    list.forEach(function (e) {
      if (statusFilter && e.status !== statusFilter) return;
      if (!seen[e.date]) {
        seen[e.date] = true;
        count++;
      }
    });
    return count;
  }

  function uniqueDayStatusCounts(list) {
    var byDate = {};
    var priority = { rest: 1, breakdown: 2, work: 3 };
    list.forEach(function (e) {
      var prev = byDate[e.date];
      if (!prev || (priority[e.status] || 0) > (priority[prev] || 0)) {
        byDate[e.date] = e.status;
      }
    });
    var counts = { work: 0, rest: 0, breakdown: 0, total: 0 };
    Object.keys(byDate).forEach(function (d) {
      var st = byDate[d];
      if (counts[st] !== undefined) counts[st]++;
      counts.total++;
    });
    return counts;
  }

  function renderDashboard() {
    els.monthTitle.textContent = fmtMonthTitle(viewMonth);
    els.btnNextMonth.disabled = viewMonth >= maxAllowedMonthKey();

    var month = entriesOfMonth(viewMonth);
    var net = sum(month, "netChauffeur");
    var netPatron = sum(month, "netPatron");
    var patron = sum(month, "partPatron");
    var fuel = sum(month, "fuel");
    var personal = sum(month, "personal");
    var recette = sum(month, "recette");
    var counts = uniqueDayStatusCounts(month);

    setValue(els.monthNet, fmt(net));
    els.monthNet.classList.toggle("neg-text", net < -0.004);

    var active = counts.work > 0;
    els.badgeActive.classList.toggle("on", active);
    els.badgeActive.textContent = active ? "\u2191 ACTIF" : "INACTIF";
    if (month.length === 0) {
      els.monthMeta.textContent = "Aucune journ\u00E9e ce mois";
    } else {
      var parts = [
        counts.total + " jour" + (counts.total > 1 ? "s" : "") +
        " (" + counts.work + " de travail)"
      ];
      if (month.length > counts.total) {
        parts.push(month.length + " entr\u00E9es");
      }
      if (personal > 0) {
        parts.push("D\u00E9p. perso : " + fmt(personal));
      }
      els.monthMeta.textContent = parts.join(" \u2022 ");
    }

    setValue(els.monthNetPatron, fmt(netPatron));
    els.monthNetPatron.classList.toggle("neg-text", netPatron < -0.004);
    setValue(els.monthPatron, fmt(patron));
    setValue(els.monthFuel, fmt(fuel));
    setValue(els.monthRecette, fmt(recette));

    var total = Math.max(1, counts.total);
    els.barWork.style.width = ((counts.work / total) * 100).toFixed(1) + "%";
    els.barRest.style.width = ((counts.rest / total) * 100).toFixed(1) + "%";
    els.barBreakdown.style.width = ((counts.breakdown / total) * 100).toFixed(1) + "%";
    els.cntWork.textContent = counts.work + " j";
    els.cntRest.textContent = counts.rest + " j";
    els.cntBreakdown.textContent = counts.breakdown + " j";

    var allDays = uniqueDayCount(entries);
    els.allTimeMeta.textContent = allDays > 0 ? "Total : " + allDays + " j" : "";

    renderHistory(month);
  }

  function addGridRow(grid, label, value, cls) {
    var s = document.createElement("span");
    s.textContent = label;
    var b = document.createElement("b");
    b.textContent = value;
    if (cls) b.className = cls;
    grid.appendChild(s);
    grid.appendChild(b);
  }

  function clearConfirmState() {
    clearTimeout(confirmTimer);
    if (confirmCard) {
      confirmCard.classList.remove("confirm");
      var oldBtn = confirmCard.querySelector(".entry-del");
      if (oldBtn) oldBtn.textContent = "\uD83D\uDDD1\uFE0F";
    }
    confirmId = null;
    confirmCard = null;
  }

  function renderHistory(month) {
    clearConfirmState();
    els.historyList.innerHTML = "";

    els.historyCount.textContent = month.length > 0 ? month.length + " entr\u00E9e" + (month.length > 1 ? "s" : "") : "";

    if (month.length === 0) {
      els.historyEmpty.style.display = "";
      els.btnHistoryMore.classList.add("hidden");
      return;
    }
    els.historyEmpty.style.display = "none";

    var visible = showAllHistory ? month : month.slice(0, HISTORY_PAGE_SIZE);
    var hasMore = month.length > visible.length;
    els.btnHistoryMore.classList.toggle("hidden", !hasMore);
    if (hasMore) {
      els.btnHistoryMore.textContent = "Voir tout (" + month.length + " entr\u00E9es)";
    }

    visible.forEach(function (entry, i) {
      var meta = STATUS_META[entry.status] || STATUS_META.work;
      var card = document.createElement("div");
      card.className = "entry";
      card.dataset.id = entry.id;
      card.style.animationDelay = Math.min(i * 35, 320) + "ms";

      var top = document.createElement("div");
      top.className = "entry-top";

      var dateBox = document.createElement("div");
      dateBox.className = "entry-date";
      var strong = document.createElement("strong");
      strong.textContent = fmtDisplayDate(entry.date);
      var statusBadge = document.createElement("span");
      statusBadge.className = "entry-status " + meta.cls;
      statusBadge.textContent = meta.emoji + " " + meta.label;
      dateBox.appendChild(strong);
      dateBox.appendChild(statusBadge);
      if (entry.tariffMode === "night" || entry.tariffMode === "day") {
        var tfBadge = document.createElement("span");
        tfBadge.className = "entry-tariff " + (entry.tariffMode === "night" ? "tf-night" : "tf-day");
        var timePart = entry.loggedTime ? entry.loggedTime + " \u00B7 " : "";
        tfBadge.textContent =
          entry.tariffMode === "night"
            ? timePart + "\uD83C\uDF19 \u00D7" + formatRatioShort(entry.tariffRatio || 1.5)
            : timePart + "\u2600\uFE0F Jour";
        dateBox.appendChild(tfBadge);
      } else if (entry.loggedTime) {
        var tmBadge = document.createElement("span");
        tmBadge.className = "entry-tariff tf-day";
        tmBadge.textContent = entry.loggedTime;
        dateBox.appendChild(tmBadge);
      }

      var actions = document.createElement("div");
      actions.className = "entry-actions";
      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "entry-btn entry-edit";
      editBtn.setAttribute("aria-label", "Modifier la journ\u00E9e");
      editBtn.textContent = "\u270F\uFE0F";
      editBtn.addEventListener("click", function () {
        startEdit(entry);
      });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "entry-btn entry-del";
      delBtn.setAttribute("aria-label", "Supprimer la journ\u00E9e");
      delBtn.textContent = "\uD83D\uDDD1\uFE0F";
      delBtn.addEventListener("click", function () {
        handleDelete(entry.id, card);
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      top.appendChild(dateBox);
      top.appendChild(actions);

      var grid = document.createElement("div");
      grid.className = "entry-grid";

      if (entry.status === "work") {
        addGridRow(grid, "Recette", fmt(entry.recette || 0));
        if (entry.surchargeApplied && entry.baseRecette > 0) {
          addGridRow(
            grid,
            "Base jour",
            fmt(entry.baseRecette) + " \u00D7 " + formatRatioShort(entry.tariffRatio || 1)
          );
        }
        addGridRow(grid, "Part patron (2/3)", fmt(entry.partPatron || 0));
        addGridRow(grid, "Carburant", fmt(entry.fuel || 0));
        addGridRow(
          grid,
          "Net patron",
          fmt(entry.netPatron || 0),
          (entry.netPatron || 0) < -0.004 ? "neg-text" : "cell-patron"
        );
        if ((entry.personal || 0) > 0) {
          addGridRow(grid, "D\u00E9penses perso", "\u2212" + fmt(entry.personal));
        }
        addGridRow(
          grid,
          "Mon net",
          fmt(entry.netChauffeur || 0),
          (entry.netChauffeur || 0) < -0.004 ? "neg-text" : "cell-net"
        );
      } else {
        if ((entry.personal || 0) > 0) {
          addGridRow(grid, "D\u00E9penses perso", "\u2212" + fmt(entry.personal));
          addGridRow(grid, "Mon net", fmt(entry.netChauffeur || 0), "neg-text");
        } else {
          addGridRow(grid, "Bilan", "Aucune recette");
        }
      }

      card.appendChild(top);
      card.appendChild(grid);
      els.historyList.appendChild(card);
    });
  }

  function handleDelete(id, card) {
    if (confirmId === id) {
      clearConfirmState();
      ejectEntry(id, card);
      return;
    }
    clearConfirmState();
    confirmId = id;
    confirmCard = card;
    card.classList.add("confirm");
    card.querySelector(".entry-del").textContent = "\u2713 Supprimer";
    confirmTimer = setTimeout(function () {
      clearConfirmState();
    }, 4000);
  }

  function ejectEntry(id, card) {
    card.style.pointerEvents = "none";
    var h = card.offsetHeight;
    card.style.height = h + "px";
    card.classList.add("eject");
    card.style.height = "0px";
    card.style.marginBottom = "0px";
    card.style.padding = "0px";
    card.style.borderWidth = "0px";
    setTimeout(function () {
      var prevEntries = entries.slice();
      entries = entries.filter(function (e) {
        return e.id !== id;
      });
      if (!persist()) {
        entries = prevEntries;
        renderDashboard();
        return;
      }
      if (editingId === id) {
        resetForm(false);
      }
      renderDashboard();
      renderCopilot();
      toast("\uD83D\uDDD1\uFE0F Journ\u00E9e supprim\u00E9e", "warn");
    }, 360);
  }

  function dailyWorkTotals() {
    var byDate = {};
    entries.forEach(function (e) {
      if (e.status !== "work") return;
      byDate[e.date] = (byDate[e.date] || 0) + (e.netChauffeur || 0);
    });
    return Object.keys(byDate)
      .sort(function (a, b) {
        return b.localeCompare(a);
      })
      .map(function (date) {
        return { date: date, netChauffeur: byDate[date] };
      });
  }

  function renderCopilot() {
    var workDays = dailyWorkTotals();
    var recent = workDays.slice(0, 30);
    var avg = recent.length > 0 ? sum(recent, "netChauffeur") / recent.length : 0;

    setValue(els.avgDaily, fmt(avg));
    els.avgDaily.classList.toggle("neg-text", avg < -0.004);
    els.avgSource.textContent =
      recent.length === 0
        ? "Aucune journ\u00E9e de travail enregistr\u00E9e"
        : recent.length === 1
          ? "Bas\u00E9 sur 1 journ\u00E9e de travail"
          : "Bas\u00E9 sur les " + recent.length + " derni\u00E8res journ\u00E9es de travail";

    var nm = nextMonthInfo();
    if (prefs.restDays + prefs.breakdownDays > nm.days) {
      prefs.breakdownDays = Math.max(0, nm.days - prefs.restDays);
      if (prefs.restDays > nm.days) prefs.restDays = nm.days;
      persistPrefs();
    }

    els.forecastDaysInfo.textContent = nm.label + " (" + nm.days + " j)";
    els.cntRestDays.textContent = String(prefs.restDays);
    els.cntBreakdownDays.textContent = String(prefs.breakdownDays);

    if (workDays.length < 3) {
      els.forecastCard.classList.add("hidden");
      els.forecastNotice.classList.remove("hidden");
      return;
    }

    els.forecastCard.classList.remove("hidden");
    els.forecastNotice.classList.add("hidden");
    var workDaysForecast = Math.max(0, nm.days - prefs.restDays - prefs.breakdownDays);
    var projected = workDaysForecast * avg;
    els.forecastLabel.textContent = "REVENU PR\u00C9VU \u2014 " + nm.label.toUpperCase();
    setValue(els.forecastValue, fmt(projected));
    els.forecastValue.classList.toggle("neg-text", projected < -0.004);
    els.forecastMeta.textContent =
      "\u2248 " + workDaysForecast + " jours de travail \u00D7 " + fmt(avg);
  }

  function adjustCounter(key, dir) {
    var nm = nextMonthInfo();
    var otherKey = key === "restDays" ? "breakdownDays" : "restDays";
    var maxAllowed = Math.max(0, nm.days - (prefs[otherKey] || 0));
    var next = Math.min(maxAllowed, Math.max(0, (prefs[key] || 0) + dir));
    if (next === prefs[key] && dir > 0) {
      toast("Maximum atteint (" + nm.days + " j en " + nm.label + ")", "warn");
      return;
    }
    var prevVal = prefs[key];
    prefs[key] = next;
    if (!persistPrefs()) {
      prefs[key] = prevVal;
      return;
    }
    renderCopilot();
  }

  function exportJson() {
    var payload = {
      app: "TaxiDab",
      version: 4,
      exportedAt: new Date().toISOString(),
      prefs: prefs,
      entries: entries
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "taxidab-sauvegarde-" + todayKey() + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    toast("\u2713 Sauvegarde JSON t\u00E9l\u00E9charg\u00E9e");
  }

  function importJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.entries) ? parsed.entries : null);
        if (!list) {
          toast("\u26A0 Fichier invalide", "warn");
          return;
        }
        var prevEntries = entries.slice();
        var prevPrefs = {
          restDays: prefs.restDays,
          breakdownDays: prefs.breakdownDays,
          surcharge: Object.assign({}, prefs.surcharge)
        };
        var existingById = {};
        entries.forEach(function (e) {
          existingById[e.id] = true;
        });
        var added = 0;
        list.forEach(function (raw) {
          if (!raw || typeof raw !== "object" || !isValidDateKey(raw.date)) {
            return;
          }
          var norm = normalizeEntry(raw, true);
          if (!existingById[norm.id]) {
            entries.push(norm);
            existingById[norm.id] = true;
            added++;
          }
        });
        sortEntries();
        if (!persist()) {
          entries = prevEntries;
          return;
        }
        if (parsed && parsed.prefs && typeof parsed.prefs === "object") {
          var nextRest = parsePrefDays(parsed.prefs.restDays, prefs.restDays);
          var nextBrk = parsePrefDays(parsed.prefs.breakdownDays, prefs.breakdownDays);
          var nm = nextMonthInfo();
          if (nextRest + nextBrk > nm.days) {
            nextBrk = Math.max(0, nm.days - nextRest);
            if (nextRest > nm.days) nextRest = nm.days;
          }
          prefs.restDays = nextRest;
          prefs.breakdownDays = nextBrk;
          if (parsed.prefs.surcharge && typeof parsed.prefs.surcharge === "object") {
            prefs.surcharge = sanitizeSurcharge(parsed.prefs.surcharge, prefs.surcharge);
          }
          if (!persistPrefs()) {
            prefs = prevPrefs;
          }
        }
        renderTariffStatus();
        syncDateUI();
        syncStatusUI();
        refreshLive();
        renderDashboard();
        renderCopilot();
        toast("\u2713 Import termin\u00E9 : " + added + " ajout\u00E9e" + (added > 1 ? "s" : ""));
      } catch (e) {
        toast("\u26A0 Impossible de lire ce fichier JSON", "warn");
      } finally {
        els.inImport.value = "";
      }
    };
    reader.readAsText(file);
  }

  function shareMonthSummary() {
    var month = entriesOfMonth(viewMonth);
    if (month.length === 0) {
      toast("\u26A0 Aucune journ\u00E9e \u00E0 partager ce mois", "warn");
      return;
    }
    var title = fmtMonthTitle(viewMonth);
    var counts = uniqueDayStatusCounts(month);
    var personalTotal = sum(month, "personal");
    var lines = [
      "\uD83D\uDE95 TaxiDab \u2014 Bilan " + title,
      "\u2022 Travail : " + counts.work + " j | Repos : " + counts.rest + " j | Panne : " + counts.breakdown + " j",
      "\u2022 Recette totale : " + fmt(sum(month, "recette")),
      "\u2022 Part patron (2/3) : " + fmt(sum(month, "partPatron")),
      "\u2022 Carburant : " + fmt(sum(month, "fuel")),
      "\u2022 Net patron : " + fmt(sum(month, "netPatron"))
    ];
    if (personalTotal > 0) {
      lines.push("\u2022 D\u00E9penses perso : " + fmt(personalTotal));
    }
    lines.push("\u2022 Mon net : " + fmt(sum(month, "netChauffeur")));
    if (month.length > counts.total) {
      lines.push("(" + month.length + " entr\u00E9es sur " + counts.total + " jours)");
    }
    var text = lines.join("\n");

    if (navigator.share) {
      navigator.share({ title: "TaxiDab \u2014 " + title, text: text }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
      });
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
  }

  function refreshHeaderDate() {
    var d = new Date();
    var week = d.toLocaleDateString("fr-FR", { weekday: "long" });
    var rest = d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    els.headerDate.textContent = week.charAt(0).toUpperCase() + week.slice(1) + " " + rest;
  }

  function isFormPristine() {
    return !editingId && !els.inRecette.value && !els.inFuel.value && !els.inPersonal.value && !els.chkApplySurcharge.checked;
  }

  function bindEvents() {
    [els.inRecette, els.inFuel, els.inPersonal].forEach(function (input, idx, list) {
      input.addEventListener("input", refreshLive);
      input.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        if (idx < list.length - 1 && !list[idx + 1].closest(".field").classList.contains("hidden")) {
          list[idx + 1].focus();
        } else {
          handleSave();
        }
      });
    });

    els.chkApplySurcharge.addEventListener("change", function () {
      refreshLive();
    });

    els.headerTariffBtn.addEventListener("click", openSurchargeModal);
    els.btnOpenSurcharge.addEventListener("click", openSurchargeModal);
    els.btnCloseSurcharge.addEventListener("click", closeSurchargeModal);
    els.surchargeModal.addEventListener("click", function (e) {
      if (e.target === els.surchargeModal) closeSurchargeModal();
    });
    els.chkSurchargeEnabled.addEventListener("change", syncSurchargeModalUI);
    els.inSurchargeStart.addEventListener("input", syncSurchargeModalUI);
    els.inSurchargeEnd.addEventListener("input", syncSurchargeModalUI);
    els.inSurchargeRatio.addEventListener("input", syncSurchargeModalUI);
    $$(".preset-btn", els.surchargeModal).forEach(function (btn) {
      btn.addEventListener("click", function () {
        els.inSurchargeRatio.value = String(btn.dataset.ratio).replace(".", ",");
        syncSurchargeModalUI();
      });
    });
    els.btnSaveSurcharge.addEventListener("click", saveSurchargeSettings);

    els.btnToggleCalc.addEventListener("click", function () {
      var open = els.rideCalcPanel.classList.contains("hidden");
      els.rideCalcPanel.classList.toggle("hidden", !open);
      els.btnToggleCalc.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        if (!rideTimeCustom) {
          els.inRideTime.value = currentTimeStr();
        }
        renderRideCalc();
        els.inRideBase.focus();
      }
    });

    els.inRideBase.addEventListener("input", renderRideCalc);
    els.inRideBase.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        addCalculatedRideToRecette();
      }
    });
    els.inRideTime.addEventListener("input", function () {
      rideTimeCustom = Boolean(els.inRideTime.value);
      renderRideCalc();
    });
    els.btnRideNow.addEventListener("click", function () {
      rideTimeCustom = false;
      els.inRideTime.value = currentTimeStr();
      renderRideCalc();
    });
    els.btnAddRide.addEventListener("click", addCalculatedRideToRecette);

    els.btnDateYesterday.addEventListener("click", function () {
      selectedDate = yesterdayKey();
      syncDateUI();
    });

    els.btnDateToday.addEventListener("click", function () {
      selectedDate = todayKey();
      syncDateUI();
    });

    els.inDate.addEventListener("change", function () {
      if (!els.inDate.value) return;
      if (!isValidDateKey(els.inDate.value)) {
        syncDateUI();
        return;
      }
      if (els.inDate.value > todayKey()) {
        toast("\u26A0 Impossible de choisir une date future", "warn");
        selectedDate = todayKey();
      } else {
        selectedDate = els.inDate.value;
      }
      syncDateUI();
    });

    els.btnCancelEdit.addEventListener("click", function () {
      resetForm(false);
      toast("Modification annul\u00E9e");
    });

    els.btnSave.addEventListener("click", handleSave);

    $$(".seg-btn", els.statusSelector).forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (currentStatus === btn.dataset.status) return;
        currentStatus = btn.dataset.status;
        syncStatusUI();
        refreshLive();
        var meta = STATUS_META[currentStatus];
        toast(meta.emoji + " Mode " + meta.label);
      });
    });

    $$(".nav-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        showScreen(btn.dataset.screen);
      });
    });

    els.btnPrevMonth.addEventListener("click", function () {
      viewMonth = shiftMonthKey(viewMonth, -1);
      showAllHistory = false;
      renderDashboard();
    });

    els.btnNextMonth.addEventListener("click", function () {
      var next = shiftMonthKey(viewMonth, 1);
      if (next <= maxAllowedMonthKey()) {
        viewMonth = next;
        showAllHistory = false;
        renderDashboard();
      }
    });

    els.btnHistoryMore.addEventListener("click", function () {
      showAllHistory = true;
      renderHistory(entriesOfMonth(viewMonth));
    });

    els.btnShare.addEventListener("click", shareMonthSummary);
    els.btnExport.addEventListener("click", exportJson);
    els.btnImport.addEventListener("click", function () {
      els.inImport.click();
    });
    els.inImport.addEventListener("change", function () {
      importJson(els.inImport.files && els.inImport.files[0]);
    });

    $$(".counter-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        adjustCounter(btn.dataset.key, parseInt(btn.dataset.dir, 10));
      });
    });

    els.btnDupEdit.addEventListener("click", function () {
      var target = pendingDup && pendingDup.entry;
      closeDupModal();
      if (target) startEdit(target);
    });

    els.btnDupAdd.addEventListener("click", function () {
      closeDupModal();
      commitSave(true);
    });

    els.btnDupCancel.addEventListener("click", closeDupModal);
    els.dupModal.addEventListener("click", function (e) {
      if (e.target === els.dupModal) closeDupModal();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!els.surchargeModal.classList.contains("hidden")) {
        closeSurchargeModal();
      } else if (!els.dupModal.classList.contains("hidden")) {
        closeDupModal();
      }
    });

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible") return;
      refreshHeaderDate();
      renderTariffStatus();
      if (isFormPristine()) {
        selectedDate = defaultNightDateKey();
      }
      syncDateUI();
      renderDashboard();
      renderCopilot();
    });
  }

  function startClock() {
    if (clockTimer) clearInterval(clockTimer);
    renderTariffStatus();
    clockTimer = setInterval(function () {
      renderTariffStatus();
      if (isFormPristine()) {
        var nextNight = defaultNightDateKey();
        if (nextNight !== selectedDate) {
          selectedDate = nextNight;
          syncDateUI();
        }
      }
    }, 10000);
  }

  function init() {
    sortEntries();
    refreshHeaderDate();
    els.inRideTime.value = currentTimeStr();

    syncDateUI();
    syncStatusUI();
    bindEvents();
    startClock();
    refreshLive();
    renderDashboard();
    renderCopilot();

    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(function () {});
    }

    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      var hadController = Boolean(navigator.serviceWorker.controller);
      var reloadingForSw = false;
      navigator.serviceWorker.register("service-worker.js").then(function (reg) {
        if (reg && reg.update) {
          document.addEventListener("visibilitychange", function () {
            if (document.visibilityState === "visible") {
              reg.update().catch(function () {});
            }
          });
        }
      }).catch(function () {});
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (hadController && !reloadingForSw) {
          reloadingForSw = true;
          location.reload();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
