(function () {
  var form = document.getElementById("calculator-form");
  var inputs = {
    etfPreset: document.getElementById("etfPreset"),
    initial: document.getElementById("initial"),
    monthly: document.getElementById("monthly"),
    years: document.getElementById("years"),
    returnRate: document.getElementById("returnRate"),
    ter: document.getElementById("ter"),
    dynamicRate: document.getElementById("dynamicRate"),
    dividendYield: document.getElementById("dividendYield"),
    fundType: document.getElementById("fundType"),
    taxMode: document.getElementById("taxMode"),
    taxBasisRate: document.getElementById("taxBasisRate"),
    taxAllowance: document.getElementById("taxAllowance"),
    capitalGainsTax: document.getElementById("capitalGainsTax"),
    solidarityTax: document.getElementById("solidarityTax"),
    churchTax: document.getElementById("churchTax"),
    taxFinalSale: document.getElementById("taxFinalSale")
  };

  var output = {
    finalValue: document.getElementById("final-value"),
    deposits: document.getElementById("deposits-value"),
    gains: document.getElementById("gains-value"),
    lastRate: document.getElementById("last-rate-value"),
    dividends: document.getElementById("dividends-value"),
    advanceTaxBase: document.getElementById("advance-tax-base-value"),
    taxes: document.getElementById("taxes-value"),
    afterTax: document.getElementById("after-tax-value"),
    benchmarkName: document.getElementById("benchmark-name"),
    copy: document.getElementById("result-copy"),
    netRate: document.getElementById("net-rate-pill"),
    range: document.getElementById("range"),
    rangeOutput: document.getElementById("range-output"),
    table: document.getElementById("year-table"),
    tooltip: document.getElementById("chart-tooltip")
  };

  var canvas = document.getElementById("growth-chart");
  var ctx = canvas.getContext("2d");
  var guide = {
    open: document.getElementById("guide-open"),
    modal: document.getElementById("guide-modal"),
    close: document.getElementById("guide-close"),
    body: document.getElementById("guide-body"),
    back: document.getElementById("guide-back"),
    next: document.getElementById("guide-next"),
    progressText: document.getElementById("guide-progress-text"),
    progressBar: document.getElementById("guide-progress-bar")
  };
  var simulation = [];
  var visibleData = [];
  var hoverIndex = null;
  var guideStepIndex = 0;
  var guideAnswers = {};
  var activeSeries = {
    portfolio: true,
    deposits: true,
    gains: true,
    dividends: true,
    afterTax: true
  };

  var presets = {
    conservative: { returnRate: 5.0, ter: 0.2, dynamicRate: 0, label: "Konservativ" },
    balanced: { returnRate: 7.5, ter: 0.2, dynamicRate: 0, label: "Ausgewogen" },
    growth: { returnRate: 9.0, ter: 0.2, dynamicRate: 2, label: "Optimistisch" }
  };

  var etfPresets = {
    manual: { label: "Manuelle Annahme", returnRate: null, fundType: null },
    ftseAllWorldAcc: { label: "Vanguard FTSE All-World UCITS ETF USD Accumulating", returnRate: 7.0, fundType: "accumulating" },
    ftseAllWorldDist: { label: "Vanguard FTSE All-World UCITS ETF USD Distributing", returnRate: 7.0, fundType: "distributing" },
    msciWorldAcc: { label: "iShares Core MSCI World UCITS ETF USD (Acc)", returnRate: 7.5, fundType: "accumulating" },
    msciWorldDist: { label: "iShares Core MSCI World UCITS ETF USD (Dist)", returnRate: 7.5, fundType: "distributing" },
    sp500Acc: { label: "iShares Core S&P 500 UCITS ETF USD (Acc)", returnRate: 10.0, fundType: "accumulating" },
    sp500Dist: { label: "iShares Core S&P 500 UCITS ETF USD (Dist)", returnRate: 10.0, fundType: "distributing" },
    nasdaq100Acc: { label: "iShares NASDAQ 100 UCITS ETF USD (Acc)", returnRate: 12.0, fundType: "accumulating" },
    nasdaq100Dist: { label: "Invesco EQQQ NASDAQ-100 UCITS ETF Dist", returnRate: 12.0, fundType: "distributing" },
    msciAcwiAcc: { label: "iShares MSCI ACWI UCITS ETF USD (Acc)", returnRate: 7.2, fundType: "accumulating" },
    msciAcwiDist: { label: "SPDR MSCI ACWI UCITS ETF USD Distributing", returnRate: 7.2, fundType: "distributing" },
    emergingMarketsAcc: { label: "iShares Core MSCI EM IMI UCITS ETF USD (Acc)", returnRate: 6.5, fundType: "accumulating" },
    emergingMarketsDist: { label: "iShares MSCI EM UCITS ETF USD (Dist)", returnRate: 6.5, fundType: "distributing" },
    euroStoxx50Acc: { label: "iShares Core EURO STOXX 50 UCITS ETF EUR (Acc)", returnRate: 7.0, fundType: "accumulating" },
    euroStoxx50Dist: { label: "iShares Core EURO STOXX 50 UCITS ETF EUR (Dist)", returnRate: 7.0, fundType: "distributing" },
    worldSmallCapAcc: { label: "SPDR MSCI World Small Cap UCITS ETF Acc", returnRate: 8.0, fundType: "accumulating" },
    semiconductorsAcc: { label: "VanEck Semiconductor UCITS ETF", returnRate: 11.0, fundType: "accumulating" },
    aiBigDataAcc: { label: "Xtrackers Artificial Intelligence & Big Data UCITS ETF 1C", returnRate: 10.0, fundType: "accumulating" },
    cleanEnergyAcc: { label: "iShares Global Clean Energy UCITS ETF USD (Acc)", returnRate: 5.0, fundType: "accumulating" }
  };

  var seriesMeta = {
    portfolio: { label: "Depot", color: "#f2f4f8", key: "portfolio" },
    deposits: { label: "Einzahlungen", color: "#58a6ff", key: "deposits" },
    gains: { label: "Rendite", color: "#f7c873", key: "gains" },
    dividends: { label: "Ausschüttungen", color: "#ff7782", key: "dividends" },
    afterTax: { label: "Nach Steuern", color: "#9bdb7a", key: "afterTaxWealth" }
  };

  var currency = new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0
  });

  var percent = new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2
  });

  function numberValue(input, fallback) {
    var value = Number(String(input.value).replace(",", "."));
    return Number.isFinite(value) ? value : (fallback || 0);
  }

  function readState() {
    return {
      etfPreset: inputs.etfPreset.value,
      initial: Math.max(0, numberValue(inputs.initial, 0)),
      monthly: Math.max(0, numberValue(inputs.monthly, 0)),
      years: Math.min(60, Math.max(1, Math.round(numberValue(inputs.years, 1)))),
      returnRate: numberValue(inputs.returnRate, 7.5),
      ter: Math.max(0, numberValue(inputs.ter, 0.2)),
      dynamicRate: Math.max(0, numberValue(inputs.dynamicRate, 0)),
      dividendYield: Math.max(0, numberValue(inputs.dividendYield, 1.56)),
      fundType: inputs.fundType.value,
      taxEnabled: inputs.taxMode.value === "on",
      taxBasisRate: Math.max(0, numberValue(inputs.taxBasisRate, 3.2)),
      partialExemption: 30,
      taxAllowance: Math.max(0, numberValue(inputs.taxAllowance, 1000)),
      capitalGainsTax: Math.max(0, numberValue(inputs.capitalGainsTax, 25)),
      solidarityTax: Math.max(0, numberValue(inputs.solidarityTax, 5.5)),
      churchTax: Math.max(0, numberValue(inputs.churchTax, 0)),
      taxFinalSale: inputs.taxFinalSale.value === "yes"
    };
  }

  function selectedEtfPreset() {
    return etfPresets[inputs.etfPreset.value] || etfPresets.manual;
  }

  function applyEtfPreset() {
    var preset = selectedEtfPreset();

    if (preset.returnRate !== null) {
      inputs.returnRate.value = preset.returnRate;
      setActiveChip(null);
    }

    if (preset.fundType) {
      inputs.fundType.value = preset.fundType;
    }

    recalculate();
  }

  function setActiveChip(name) {
    var chips = document.querySelectorAll(".chip");
    var i;

    for (i = 0; i < chips.length; i += 1) {
      chips[i].classList.toggle("active", chips[i].getAttribute("data-preset") === name);
    }
  }

  function guideDefaults() {
    return {
      etfPreset: inputs.etfPreset.value,
      returnRate: inputs.returnRate.value,
      ter: inputs.ter.value,
      fundType: inputs.fundType.value,
      dividendYield: inputs.dividendYield.value,
      initial: inputs.initial.value,
      monthly: inputs.monthly.value,
      years: inputs.years.value,
      dynamicRate: inputs.dynamicRate.value,
      taxMode: inputs.taxMode.value,
      taxAllowance: inputs.taxAllowance.value,
      churchTax: inputs.churchTax.value,
      taxFinalSale: inputs.taxFinalSale.value
    };
  }

  function guideStepDefinitions() {
    return [{
      key: "etfPreset",
      title: "Welchen ETF möchtest du simulieren?",
      copy: "Die Auswahl setzt automatisch Renditeannahme und Ertragsverwendung.",
      type: "select",
      options: selectOptions(inputs.etfPreset)
    }, {
      key: "returnRate",
      title: "Welche Rendite erwartest du?",
      copy: "Jährliche Rendite vor ETF-Kosten.",
      type: "number",
      unit: "%",
      min: -25,
      max: 40,
      step: 0.1,
      when: function () { return guideAnswers.etfPreset === "manual"; }
    }, {
      key: "fundType",
      title: "Welche Ertragsverwendung möchtest du?",
      copy: "Thesaurierend lässt Erträge im ETF, ausschüttend sammelt Ausschüttungen als Cash.",
      type: "choice",
      options: [
        { value: "accumulating", label: "Thesaurierend" },
        { value: "distributing", label: "Ausschüttend" }
      ],
      when: function () { return guideAnswers.etfPreset === "manual"; }
    }, {
      key: "ter",
      title: "Welche ETF-Kosten möchtest du ansetzen?",
      copy: "Die TER wird von der erwarteten Rendite abgezogen.",
      type: "number",
      unit: "%",
      min: 0,
      max: 3,
      step: 0.01
    }, {
      key: "dividendYield",
      title: "Welche Ausschüttungsrendite erwartest du?",
      copy: "Dieser Wert wird nur bei ausschüttenden ETFs genutzt.",
      type: "number",
      unit: "%",
      min: 0,
      max: 10,
      step: 0.05,
      when: function () { return guideAnswerFundType() === "distributing"; }
    }, {
      key: "initial",
      title: "Wie viel Startkapital hast du?",
      copy: "Betrag, der direkt zu Beginn investiert wird.",
      type: "number",
      unit: "EUR",
      min: 0,
      step: 100
    }, {
      key: "monthly",
      title: "Wie viel möchtest du monatlich investieren?",
      copy: "Regelmäßige Sparrate am Monatsende.",
      type: "number",
      unit: "EUR",
      min: 0,
      step: 25
    }, {
      key: "years",
      title: "Wie lange möchtest du investieren?",
      copy: "Anlagezeitraum in Jahren.",
      type: "number",
      unit: "Jahre",
      min: 1,
      max: 60,
      step: 1
    }, {
      key: "dynamicRate",
      title: "Soll die Sparrate jährlich steigen?",
      copy: "0 bedeutet: Die monatliche Sparrate bleibt gleich.",
      type: "number",
      unit: "%",
      min: 0,
      max: 20,
      step: 0.25
    }, {
      key: "taxMode",
      title: "Sollen Steuern einberechnet werden?",
      copy: "Der Rechner nutzt dabei eine vereinfachte Steuerrechnung.",
      type: "choice",
      options: [
        { value: "on", label: "Ja, Steuern einberechnen" },
        { value: "off", label: "Nein, ohne Steuern rechnen" }
      ]
    }, {
      key: "taxAllowance",
      title: "Welchen Sparer-Pauschbetrag möchtest du nutzen?",
      copy: "Standard für Einzelpersonen: 1.000 EUR pro Jahr.",
      type: "number",
      unit: "EUR",
      min: 0,
      step: 50,
      when: function () { return guideAnswers.taxMode !== "off"; }
    }, {
      key: "churchTax",
      title: "Wie hoch ist deine Kirchensteuer?",
      copy: "Wenn keine Kirchensteuer anfällt, bleibt der Wert bei 0.",
      type: "number",
      unit: "%",
      min: 0,
      max: 12,
      step: 1,
      when: function () { return guideAnswers.taxMode !== "off"; }
    }, {
      key: "taxFinalSale",
      title: "Soll ein Verkauf am Ende besteuert werden?",
      copy: "Dann zeigt Nach Steuern den geschätzten Betrag nach finalem Verkauf.",
      type: "choice",
      options: [
        { value: "yes", label: "Ja, Endverkauf besteuern" },
        { value: "no", label: "Nein, Depot bleibt investiert" }
      ],
      when: function () { return guideAnswers.taxMode !== "off"; }
    }, {
      key: "summary",
      title: "Angaben übernehmen?",
      copy: "Die Werte werden in den Rechner eingesetzt.",
      type: "summary"
    }].filter(function (step) {
      return !step.when || step.when();
    });
  }

  function selectOptions(select) {
    var options = [];
    var i;

    for (i = 0; i < select.options.length; i += 1) {
      options.push({ value: select.options[i].value, label: select.options[i].textContent });
    }

    return options;
  }

  function optionLabel(options, value) {
    var i;

    for (i = 0; i < options.length; i += 1) {
      if (options[i].value === value) return options[i].label;
    }

    return value;
  }

  function guideAnswerFundType() {
    var preset = etfPresets[guideAnswers.etfPreset] || etfPresets.manual;
    return preset.fundType || guideAnswers.fundType || "accumulating";
  }

  function openGuide() {
    guideAnswers = guideDefaults();
    guideStepIndex = 0;
    guide.modal.classList.add("open");
    guide.modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("guide-open");
    renderGuideStep();
  }

  function closeGuide() {
    guide.modal.classList.remove("open");
    guide.modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("guide-open");
    guide.open.focus();
  }

  function renderGuideStep() {
    var steps = guideStepDefinitions();
    var step = steps[guideStepIndex];
    var progress = ((guideStepIndex + 1) / steps.length) * 100;

    guide.progressText.textContent = "Schritt " + (guideStepIndex + 1) + " von " + steps.length;
    guide.progressBar.style.width = progress + "%";
    guide.back.disabled = guideStepIndex === 0;
    guide.next.textContent = step.type === "summary" ? "Übernehmen" : "Weiter";
    guide.body.innerHTML = "<div class=\"guide-question\"><h3>" + step.title + "</h3><p>" + step.copy + "</p>" + guideControl(step) + "</div>";

    var control = document.getElementById("guide-input");
    if (control) control.focus();
  }

  function guideControl(step) {
    if (step.type === "select") return guideSelect(step);
    if (step.type === "number") return guideNumber(step);
    if (step.type === "choice") return guideChoice(step);
    return guideSummary();
  }

  function guideSelect(step) {
    var html = "<label class=\"guide-field\"><span>Auswahl</span><span class=\"select-shell\"><select id=\"guide-input\">";
    var i;

    for (i = 0; i < step.options.length; i += 1) {
      html += "<option value=\"" + step.options[i].value + "\"" + (guideAnswers[step.key] === step.options[i].value ? " selected" : "") + ">" + step.options[i].label + "</option>";
    }

    return html + "</select></span></label>";
  }

  function guideNumber(step) {
    var value = guideAnswers[step.key] || "";
    var max = typeof step.max === "number" ? " max=\"" + step.max + "\"" : "";
    return "<label class=\"guide-field\"><span>Wert</span><span class=\"input-shell\"><input id=\"guide-input\" type=\"number\" min=\"" + step.min + "\"" + max + " step=\"" + step.step + "\" value=\"" + value + "\" inputmode=\"decimal\"><span class=\"unit\">" + step.unit + "</span></span></label>";
  }

  function guideChoice(step) {
    var html = "<div class=\"guide-options\">";
    var i;

    for (i = 0; i < step.options.length; i += 1) {
      html += "<label class=\"guide-option\"><input type=\"radio\" name=\"guide-choice\" value=\"" + step.options[i].value + "\"" + (guideAnswers[step.key] === step.options[i].value ? " checked" : "") + "><span>" + step.options[i].label + "</span></label>";
    }

    return html + "</div>";
  }

  function guideSummary() {
    var etfOptions = selectOptions(inputs.etfPreset);
    var guidePreset = etfPresets[guideAnswers.etfPreset] || etfPresets.manual;
    var summaryReturnRate = guidePreset.returnRate !== null ? guidePreset.returnRate : numberFromAnswer("returnRate", 7.5);
    var summaryFundType = guideAnswerFundType();
    var rows = [
      ["ETF", optionLabel(etfOptions, guideAnswers.etfPreset)],
      ["Erwartete Rendite", percent.format(summaryReturnRate) + "%"],
      ["ETF-Kosten / TER", percent.format(numberFromAnswer("ter", 0.2)) + "%"],
      ["Ertragsverwendung", summaryFundType === "distributing" ? "Ausschüttend" : "Thesaurierend"],
      ["Startkapital", currency.format(numberFromAnswer("initial", 0))],
      ["Monatliche Sparrate", currency.format(numberFromAnswer("monthly", 0))],
      ["Anlagezeitraum", numberFromAnswer("years", 1) + " Jahre"],
      ["Sparraten-Dynamik", percent.format(numberFromAnswer("dynamicRate", 0)) + "%"],
      ["Steuern", guideAnswers.taxMode === "off" ? "Nicht einberechnen" : "Einberechnen"]
    ];
    var html = "<div class=\"guide-summary\">";
    var i;

    if (guideAnswers.taxMode !== "off") {
      rows.push(["Sparer-Pauschbetrag", currency.format(numberFromAnswer("taxAllowance", 1000))]);
      rows.push(["Kirchensteuer", percent.format(numberFromAnswer("churchTax", 0)) + "%"]);
      rows.push(["Endverkauf", guideAnswers.taxFinalSale === "no" ? "Nicht besteuern" : "Besteuern"]);
    }

    if (summaryFundType === "distributing") {
      rows.splice(4, 0, ["Ausschüttungsrendite", percent.format(numberFromAnswer("dividendYield", 1.56)) + "%"]);
    }

    for (i = 0; i < rows.length; i += 1) {
      html += "<div class=\"guide-summary-row\"><span>" + rows[i][0] + "</span><strong>" + rows[i][1] + "</strong></div>";
    }

    return html + "</div>";
  }

  function numberFromAnswer(key, fallback) {
    var value = Number(String(guideAnswers[key]).replace(",", "."));
    return Number.isFinite(value) ? value : fallback;
  }

  function saveGuideAnswer() {
    var steps = guideStepDefinitions();
    var step = steps[guideStepIndex];
    var control;

    if (step.type === "summary") return;

    if (step.type === "choice") {
      control = guide.body.querySelector("input[name=\"guide-choice\"]:checked");
      if (control) guideAnswers[step.key] = control.value;
      return;
    }

    control = document.getElementById("guide-input");
    if (control) guideAnswers[step.key] = control.value;
  }

  function nextGuideStep() {
    var steps;

    saveGuideAnswer();
    steps = guideStepDefinitions();

    if (guideStepIndex >= steps.length - 1) {
      applyGuideAnswers();
      closeGuide();
      document.querySelector(".calculator-panel").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    guideStepIndex += 1;
    renderGuideStep();
  }

  function previousGuideStep() {
    saveGuideAnswer();
    if (guideStepIndex > 0) guideStepIndex -= 1;
    renderGuideStep();
  }

  function applyGuideAnswers() {
    var preset;

    inputs.etfPreset.value = guideAnswers.etfPreset || "manual";
    preset = selectedEtfPreset();
    if (preset.returnRate !== null) inputs.returnRate.value = preset.returnRate;
    else inputs.returnRate.value = numberFromAnswer("returnRate", 7.5);
    if (preset.fundType) inputs.fundType.value = preset.fundType;
    else inputs.fundType.value = guideAnswers.fundType || "accumulating";
    inputs.ter.value = numberFromAnswer("ter", 0.2);
    inputs.dividendYield.value = numberFromAnswer("dividendYield", 1.56);

    inputs.initial.value = numberFromAnswer("initial", 0);
    inputs.monthly.value = numberFromAnswer("monthly", 0);
    inputs.years.value = numberFromAnswer("years", 1);
    inputs.dynamicRate.value = numberFromAnswer("dynamicRate", 0);
    inputs.taxMode.value = guideAnswers.taxMode || "on";

    if (inputs.taxMode.value === "on") {
      inputs.taxAllowance.value = numberFromAnswer("taxAllowance", 1000);
      inputs.churchTax.value = numberFromAnswer("churchTax", 0);
      inputs.taxFinalSale.value = guideAnswers.taxFinalSale || "yes";
    }

    setActiveChip(null);
    recalculate();
  }

  function taxRate(state) {
    if (!state.taxEnabled) return 0;
    return (state.capitalGainsTax / 100) * (1 + state.solidarityTax / 100 + state.churchTax / 100);
  }

  function taxablePart(state, grossIncome) {
    return Math.max(0, grossIncome) * (1 - state.partialExemption / 100);
  }

  function taxForIncome(state, grossIncome, allowance) {
    var taxableIncome = Math.max(0, taxablePart(state, grossIncome) - allowance);
    return taxableIncome * taxRate(state);
  }

  function finalSaleTax(state, portfolio, deposits, advancePayments) {
    var grossGain;

    if (!state.taxEnabled || !state.taxFinalSale) return 0;
    grossGain = Math.max(0, portfolio - deposits - advancePayments);
    return taxForIncome(state, grossGain, state.taxAllowance);
  }

  function simulate(state) {
    var months = state.years * 12;
    var netAnnual = state.returnRate - state.ter;
    var dividendAnnual = state.fundType === "distributing" ? Math.min(state.dividendYield, Math.max(0, netAnnual)) : 0;
    var priceAnnual = netAnnual - dividendAnnual;
    var netMonthly = Math.pow(1 + netAnnual / 100, 1 / 12) - 1;
    var priceMonthly = Math.pow(1 + priceAnnual / 100, 1 / 12) - 1;
    var dividendMonthly = Math.pow(1 + dividendAnnual / 100, 1 / 12) - 1;
    var dynamicMonthly = Math.pow(1 + state.dynamicRate / 100, 1 / 12) - 1;
    var portfolio = state.initial;
    var deposits = state.initial;
    var dividends = 0;
    var taxesPaid = 0;
    var advancePayments = 0;
    var yearStartPortfolio = portfolio;
    var annualDividends = 0;
    var annualDeposits = 0;
    var monthlyRate = state.monthly;
    var rows = [{
      month: 0,
      year: 0,
      portfolio: portfolio,
      deposits: deposits,
      gains: 0,
      dividends: dividends,
      advancePayment: 0,
      advancePayments: 0,
      annualTax: 0,
      taxesPaid: 0,
      finalSaleTax: finalSaleTax(state, portfolio, deposits, 0),
      afterTaxWealth: portfolio + dividends - finalSaleTax(state, portfolio, deposits, 0),
      totalWealth: portfolio + dividends,
      monthlyRate: monthlyRate
    }];

    for (var month = 1; month <= months; month += 1) {
      var monthlyDividend = 0;
      var annualTax = 0;
      var advancePayment = 0;

      if (state.fundType === "distributing") {
        monthlyDividend = portfolio * dividendMonthly;
        dividends += monthlyDividend;
        annualDividends += monthlyDividend;
        portfolio *= 1 + priceMonthly;
      } else {
        portfolio *= 1 + netMonthly;
      }

      portfolio += monthlyRate;
      deposits += monthlyRate;
      annualDeposits += monthlyRate;

      if (month % 12 === 0) {
        var annualReturn = Math.max(0, portfolio + annualDividends - yearStartPortfolio - annualDeposits);
        var baseReturn = yearStartPortfolio * (state.taxBasisRate / 100) * 0.7;
        advancePayment = state.taxEnabled && state.fundType === "accumulating"
          ? Math.min(Math.max(0, baseReturn - annualDividends), annualReturn)
          : 0;
        annualTax = taxForIncome(state, annualDividends + advancePayment, state.taxAllowance);
        taxesPaid += annualTax;
        advancePayments += advancePayment;
        yearStartPortfolio = portfolio;
        annualDividends = 0;
        annualDeposits = 0;
      }

      var saleTax = finalSaleTax(state, portfolio, deposits, advancePayments);

      rows.push({
        month: month,
        year: month / 12,
        portfolio: portfolio,
        deposits: deposits,
        gains: portfolio + dividends - deposits,
        dividends: dividends,
        advancePayment: advancePayment,
        advancePayments: advancePayments,
        annualTax: annualTax,
        taxesPaid: taxesPaid,
        finalSaleTax: saleTax,
        afterTaxWealth: portfolio + dividends - taxesPaid - saleTax,
        totalWealth: portfolio + dividends,
        monthlyRate: monthlyRate
      });

      monthlyRate *= 1 + dynamicMonthly;
    }

    return rows;
  }

  function resizeCanvas() {
    var rect = canvas.getBoundingClientRect();
    var ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(720, Math.round(rect.width * ratio));
    canvas.height = Math.max(340, Math.round(rect.height * ratio));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function chartGeometry(width, height) {
    var mobile = width < 620;
    return {
      left: mobile ? 54 : 76,
      right: mobile ? 18 : 30,
      top: 28,
      bottom: mobile ? 58 : 48,
      width: width,
      height: height
    };
  }

  function niceCeil(value) {
    if (value <= 0) return 1000;
    var power = Math.pow(10, Math.floor(Math.log10(value)));
    var fraction = value / power;
    var nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
    return nice * power;
  }

  function niceFloor(value) {
    if (value >= 0) return 0;
    return -niceCeil(Math.abs(value));
  }

  function pointFor(row, key, bounds, minValue, maxValue, maxYear) {
    var plotWidth = bounds.width - bounds.left - bounds.right;
    var plotHeight = bounds.height - bounds.top - bounds.bottom;
    var valueRange = maxValue - minValue || 1;
    var x = bounds.left + (row.year / maxYear) * plotWidth;
    var y = bounds.top + plotHeight - ((row[key] - minValue) / valueRange) * plotHeight;
    return { x: x, y: y };
  }

  function activeNames() {
    var names = [];
    for (var name in activeSeries) {
      if (Object.prototype.hasOwnProperty.call(activeSeries, name) && activeSeries[name]) {
        names.push(name);
      }
    }
    return names;
  }

  function drawChart() {
    var rect = canvas.getBoundingClientRect();
    var width = rect.width;
    var height = rect.height;
    var names = activeNames();
    var bounds;
    var plotWidth;
    var plotHeight;
    var maxYear;
    var minRaw = 0;
    var maxRaw = 1000;
    var maxValue;
    var minValue;
    var valueRange;
    var i;
    var n;

    ctx.clearRect(0, 0, width, height);
    if (!visibleData.length || !names.length) return;

    bounds = chartGeometry(width, height);
    plotWidth = width - bounds.left - bounds.right;
    plotHeight = height - bounds.top - bounds.bottom;
    maxYear = Math.max(1, visibleData[visibleData.length - 1].year);

    for (i = 0; i < visibleData.length; i += 1) {
      for (n = 0; n < names.length; n += 1) {
        var value = visibleData[i][seriesMeta[names[n]].key];
        minRaw = Math.min(minRaw, value);
        maxRaw = Math.max(maxRaw, value);
      }
    }

    maxValue = niceCeil(maxRaw);
    minValue = niceFloor(minRaw);
    valueRange = maxValue - minValue || 1;

    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillStyle = "#7f8da1";
    ctx.font = "12px Inter, system-ui, sans-serif";

    for (i = 0; i <= 5; i += 1) {
      var gridValue = minValue + (valueRange / 5) * i;
      var y = bounds.top + plotHeight - ((gridValue - minValue) / valueRange) * plotHeight;
      ctx.beginPath();
      ctx.moveTo(bounds.left, y);
      ctx.lineTo(width - bounds.right, y);
      ctx.stroke();
      ctx.fillText(compactMoney(gridValue), 10, y + 4);
    }

    var xSteps = Math.min(7, Math.max(2, Math.floor(maxYear)));
    for (i = 0; i <= xSteps; i += 1) {
      var year = (maxYear / xSteps) * i;
      var x = bounds.left + (year / maxYear) * plotWidth;
      ctx.beginPath();
      ctx.moveTo(x, bounds.top);
      ctx.lineTo(x, bounds.top + plotHeight);
      ctx.stroke();
      ctx.fillText(Math.round(year) + "J", x - 10, height - 18);
    }

    for (n = 0; n < names.length; n += 1) {
      var meta = seriesMeta[names[n]];
      ctx.beginPath();
      for (i = 0; i < visibleData.length; i += 1) {
        var point = pointFor(visibleData[i], meta.key, bounds, minValue, maxValue, maxYear);
        if (i === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = names[n] === "portfolio" ? 3 : 2;
      ctx.stroke();
    }

    if (hoverIndex !== null && visibleData[hoverIndex]) {
      var row = visibleData[hoverIndex];
      var guide = pointFor(row, "portfolio", bounds, minValue, maxValue, maxYear);
      ctx.strokeStyle = "rgba(237, 244, 255, 0.38)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(guide.x, bounds.top);
      ctx.lineTo(guide.x, bounds.top + plotHeight);
      ctx.stroke();

      for (n = 0; n < names.length; n += 1) {
        var dotMeta = seriesMeta[names[n]];
        var dot = pointFor(row, dotMeta.key, bounds, minValue, maxValue, maxYear);
        ctx.fillStyle = dotMeta.color;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#0b111b";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function compactMoney(value) {
    var sign = value < 0 ? "-" : "";
    var absolute = Math.abs(value);
    if (absolute >= 1000000) return sign + percent.format(absolute / 1000000) + " Mio.";
    if (absolute >= 1000) return sign + Math.round(absolute / 1000) + " Tsd.";
    return String(Math.round(value));
  }

  function updateTooltip(event) {
    if (!visibleData.length) return;
    var rect = canvas.getBoundingClientRect();
    var bounds = chartGeometry(rect.width, rect.height);
    var x = event.clientX - rect.left;
    var plotWidth = rect.width - bounds.left - bounds.right;
    var maxYear = Math.max(1, visibleData[visibleData.length - 1].year);
    var year = Math.min(maxYear, Math.max(0, ((x - bounds.left) / plotWidth) * maxYear));
    var bestIndex = 0;
    var i;

    for (i = 1; i < visibleData.length; i += 1) {
      if (Math.abs(visibleData[i].year - year) < Math.abs(visibleData[bestIndex].year - year)) {
        bestIndex = i;
      }
    }

    hoverIndex = bestIndex;
    renderTooltipContent(visibleData[hoverIndex]);
    output.tooltip.classList.add("visible");
    var tooltipHalfWidth = output.tooltip.offsetWidth / 2;
    var tooltipHeight = output.tooltip.offsetHeight;
    output.tooltip.style.left = Math.min(rect.width - tooltipHalfWidth - 12, Math.max(tooltipHalfWidth + 12, x)) + "px";
    output.tooltip.style.top = Math.max(tooltipHeight + 18, event.clientY - rect.top) + "px";
    drawChart();
  }

  function renderTooltipContent(row) {
    var names = activeNames();
    var html = "<b>Jahr " + (Math.round(row.year * 10) / 10) + "</b>";
    var i;

    for (i = 0; i < names.length; i += 1) {
      var meta = seriesMeta[names[i]];
      html += "<span class=\"tooltip-line\" style=\"color: " + meta.color + "\">" + meta.label + " <strong>" + currency.format(row[meta.key]) + "</strong></span>";
    }

    output.tooltip.innerHTML = html;
  }

  function hideTooltip() {
    hoverIndex = null;
    output.tooltip.classList.remove("visible");
    drawChart();
  }

  function updateTable(data) {
    var yearly = [];
    var html = "";
    var i;

    for (i = 0; i < data.length; i += 1) {
      if (data[i].month % 12 === 0) yearly.push(data[i]);
    }

    for (i = 0; i < yearly.length; i += 1) {
      var row = yearly[i];
      html += "<tr>" +
        "<td>" + (row.year === 0 ? "Start" : Math.round(row.year)) + "</td>" +
        "<td>" + currency.format(row.portfolio) + "</td>" +
        "<td>" + currency.format(row.deposits) + "</td>" +
        "<td>" + currency.format(row.dividends) + "</td>" +
        "<td>" + currency.format(row.gains) + "</td>" +
        "<td>" + currency.format(row.advancePayment) + "</td>" +
        "<td>" + currency.format(row.taxesPaid + row.finalSaleTax) + "</td>" +
        "<td>" + currency.format(row.afterTaxWealth) + "</td>" +
        "</tr>";
    }

    output.table.innerHTML = html;
  }

  function clearSavedQuery() {
    if (!location.search) return;

    try {
      history.replaceState(null, "", location.pathname);
    } catch (error) {
      return;
    }
  }

  function recalculate() {
    var state = readState();
    var rangeYears;
    var finalRow;
    var netRate;
    var etfPreset = selectedEtfPreset();

    inputs.years.value = state.years;
    simulation = simulate(state);
    output.range.max = state.years;
    output.range.value = Math.min(Number(output.range.value) || state.years, state.years);
    if (Number(output.range.value) < 1) output.range.value = state.years;

    rangeYears = Number(output.range.value);
    visibleData = [];
    for (var i = 0; i < simulation.length; i += 1) {
      if (simulation[i].year <= rangeYears) visibleData.push(simulation[i]);
    }

    finalRow = simulation[simulation.length - 1];
    netRate = state.returnRate - state.ter;

    output.finalValue.textContent = currency.format(finalRow.totalWealth);
    output.deposits.textContent = currency.format(finalRow.deposits);
    output.gains.textContent = currency.format(finalRow.gains);
    output.lastRate.textContent = currency.format(finalRow.monthlyRate);
    output.dividends.textContent = currency.format(finalRow.dividends);
    output.advanceTaxBase.textContent = currency.format(finalRow.advancePayments);
    output.taxes.textContent = currency.format(finalRow.taxesPaid + finalRow.finalSaleTax);
    output.afterTax.textContent = currency.format(finalRow.afterTaxWealth);
    if (output.benchmarkName) {
      output.benchmarkName.textContent = etfPreset.label + " - " + (state.fundType === "distributing" ? "ausschüttend" : "thesaurierend");
    }
    output.netRate.textContent = "Netto " + percent.format(netRate) + "% p.a.";
    output.rangeOutput.textContent = rangeYears + " " + (rangeYears === 1 ? "Jahr" : "Jahre");
    output.copy.innerHTML =
      "Auf Basis von <strong>" + etfPreset.label + " (" + (state.fundType === "distributing" ? "ausschüttend" : "thesaurierend") + ")</strong> ergibt sich bei <strong>" +
      percent.format(netRate) + "% Netto-Rendite p.a.</strong> nach <strong>" +
      state.years + " Jahren</strong> ein erwartetes Gesamtvermögen von <strong>" +
      currency.format(finalRow.totalWealth) + "</strong>. Depotwert: <strong>" +
      currency.format(finalRow.portfolio) + "</strong>, Ausschüttungen: <strong>" +
      currency.format(finalRow.dividends) + "</strong>, Einzahlungen: <strong>" +
      currency.format(finalRow.deposits) + "</strong>, Rendite: <strong>" +
      currency.format(finalRow.gains) + "</strong>. " +
      (state.taxEnabled
        ? "Nach pauschaler Steuerrechnung bleiben <strong>" + currency.format(finalRow.afterTaxWealth) + "</strong>."
        : "Steuern sind in dieser Rechnung ausgeschaltet.");

    updateTable(simulation);
    resizeCanvas();
    drawChart();
  }

  function setPreset(name) {
    var preset = presets[name];

    if (!preset) return;
    inputs.returnRate.value = preset.returnRate;
    inputs.ter.value = preset.ter;
    inputs.dynamicRate.value = preset.dynamicRate;
    inputs.etfPreset.value = "manual";
    setActiveChip(name);

    recalculate();
  }

  function setupEvents() {
    var chips = document.querySelectorAll(".chip");
    var toggles = document.querySelectorAll(".toggle");
    var guideClosers = document.querySelectorAll("[data-guide-close]");
    var i;

    guide.open.addEventListener("click", openGuide);
    guide.close.addEventListener("click", closeGuide);
    guide.back.addEventListener("click", previousGuideStep);
    guide.next.addEventListener("click", nextGuideStep);
    guide.body.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        nextGuideStep();
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && guide.modal.classList.contains("open")) closeGuide();
    });

    for (i = 0; i < guideClosers.length; i += 1) {
      guideClosers[i].addEventListener("click", closeGuide);
    }

    inputs.etfPreset.addEventListener("change", applyEtfPreset);

    inputs.returnRate.addEventListener("input", function () {
      inputs.etfPreset.value = "manual";
      setActiveChip(null);
    });

    inputs.fundType.addEventListener("change", function () {
      if (inputs.etfPreset.value !== "manual") {
        inputs.etfPreset.value = "manual";
      }
    });

    form.addEventListener("input", function () {
      recalculate();
    });
    form.addEventListener("change", recalculate);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      recalculate();
    });

    for (i = 0; i < chips.length; i += 1) {
      chips[i].addEventListener("click", function () {
        setPreset(this.getAttribute("data-preset"));
      });
    }

    for (i = 0; i < toggles.length; i += 1) {
      toggles[i].addEventListener("click", function () {
        var name = this.getAttribute("data-series");
        var names = activeNames();
        if (activeSeries[name] && names.length > 1) activeSeries[name] = false;
        else activeSeries[name] = true;
        this.classList.toggle("active", activeSeries[name]);
        if (hoverIndex !== null && visibleData[hoverIndex]) renderTooltipContent(visibleData[hoverIndex]);
        drawChart();
      });
    }

    output.range.addEventListener("input", function () {
      visibleData = [];
      for (var i = 0; i < simulation.length; i += 1) {
        if (simulation[i].year <= Number(output.range.value)) visibleData.push(simulation[i]);
      }
      output.rangeOutput.textContent = output.range.value + " " + (Number(output.range.value) === 1 ? "Jahr" : "Jahre");
      drawChart();
    });

    canvas.addEventListener("mousemove", updateTooltip);
    canvas.addEventListener("mouseleave", hideTooltip);
    window.addEventListener("resize", function () {
      resizeCanvas();
      drawChart();
    });

  }

  form.reset();
  clearSavedQuery();
  setupEvents();
  recalculate();
}());
