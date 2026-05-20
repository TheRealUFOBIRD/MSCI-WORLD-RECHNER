(function () {
  var form = document.getElementById("calculator-form");
  var inputs = {
    initial: document.getElementById("initial"),
    monthly: document.getElementById("monthly"),
    years: document.getElementById("years"),
    returnRate: document.getElementById("returnRate"),
    ter: document.getElementById("ter"),
    dynamicRate: document.getElementById("dynamicRate"),
    dividendYield: document.getElementById("dividendYield"),
    fundType: document.getElementById("fundType")
  };

  var output = {
    finalValue: document.getElementById("final-value"),
    deposits: document.getElementById("deposits-value"),
    gains: document.getElementById("gains-value"),
    lastRate: document.getElementById("last-rate-value"),
    dividends: document.getElementById("dividends-value"),
    source: document.getElementById("source-value"),
    benchmarkName: document.getElementById("benchmark-name"),
    copy: document.getElementById("result-copy"),
    netRate: document.getElementById("net-rate-pill"),
    range: document.getElementById("range"),
    rangeOutput: document.getElementById("range-output"),
    table: document.getElementById("year-table"),
    tooltip: document.getElementById("chart-tooltip"),
    status: document.getElementById("data-status"),
    fetchLive: document.getElementById("fetch-live")
  };

  var canvas = document.getElementById("growth-chart");
  var ctx = canvas.getContext("2d");
  var simulation = [];
  var visibleData = [];
  var hoverIndex = null;
  var sourceLabel = "Standard";
  var activeSeries = {
    portfolio: true,
    deposits: true,
    gains: true,
    dividends: true
  };

  var presets = {
    conservative: { returnRate: 5.0, ter: 0.2, dynamicRate: 0, label: "Konservativ" },
    balanced: { returnRate: 7.5, ter: 0.2, dynamicRate: 0, label: "MSCI World Basis" },
    growth: { returnRate: 9.0, ter: 0.2, dynamicRate: 2, label: "Optimistisch" }
  };

  var seriesMeta = {
    portfolio: { label: "Depot", color: "#58a6ff", key: "portfolio" },
    deposits: { label: "Einzahlungen", color: "#45d6c5", key: "deposits" },
    gains: { label: "Ertraege", color: "#f7c873", key: "gains" },
    dividends: { label: "Ausschuettungen", color: "#ff7782", key: "dividends" }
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

  function setStatus(message, type) {
    output.status.className = "data-status" + (type ? " " + type : "");
    output.status.textContent = message;
  }

  function numberValue(input, fallback) {
    var value = Number(String(input.value).replace(",", "."));
    return Number.isFinite(value) ? value : (fallback || 0);
  }

  function readState() {
    return {
      initial: Math.max(0, numberValue(inputs.initial, 0)),
      monthly: Math.max(0, numberValue(inputs.monthly, 0)),
      years: Math.min(60, Math.max(1, Math.round(numberValue(inputs.years, 1)))),
      returnRate: numberValue(inputs.returnRate, 7.5),
      ter: Math.max(0, numberValue(inputs.ter, 0.2)),
      dynamicRate: Math.max(0, numberValue(inputs.dynamicRate, 0)),
      dividendYield: Math.max(0, numberValue(inputs.dividendYield, 1.56)),
      fundType: inputs.fundType.value
    };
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
    var monthlyRate = state.monthly;
    var rows = [{
      month: 0,
      year: 0,
      portfolio: portfolio,
      deposits: deposits,
      gains: 0,
      dividends: dividends,
      totalWealth: portfolio + dividends,
      monthlyRate: monthlyRate
    }];

    for (var month = 1; month <= months; month += 1) {
      if (state.fundType === "distributing") {
        dividends += portfolio * dividendMonthly;
        portfolio *= 1 + priceMonthly;
      } else {
        portfolio *= 1 + netMonthly;
      }

      portfolio += monthlyRate;
      deposits += monthlyRate;

      rows.push({
        month: month,
        year: month / 12,
        portfolio: portfolio,
        deposits: deposits,
        gains: portfolio + dividends - deposits,
        dividends: dividends,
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
    var row = visibleData[hoverIndex];
    output.tooltip.innerHTML =
      "<b>Jahr " + (Math.round(row.year * 10) / 10) + "</b>" +
      "<span class=\"tooltip-line\">Depot <strong>" + currency.format(row.portfolio) + "</strong></span>" +
      "<span class=\"tooltip-line\">Einzahlungen <strong>" + currency.format(row.deposits) + "</strong></span>" +
      "<span class=\"tooltip-line\">Ausschuettungen <strong>" + currency.format(row.dividends) + "</strong></span>" +
      "<span class=\"tooltip-line\">Ertraege <strong>" + currency.format(row.gains) + "</strong></span>";
    output.tooltip.style.left = Math.min(rect.width - 96, Math.max(96, x)) + "px";
    output.tooltip.style.top = (event.clientY - rect.top) + "px";
    output.tooltip.classList.add("visible");
    drawChart();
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
        "</tr>";
    }

    output.table.innerHTML = html;
  }

  function updateUrl(state) {
    var params = new URLSearchParams({
      start: state.initial,
      rate: state.monthly,
      years: state.years,
      return: state.returnRate,
      ter: state.ter,
      dynamic: state.dynamicRate,
      dividend: state.dividendYield,
      type: state.fundType
    });

    try {
      history.replaceState(null, "", location.pathname + "?" + params.toString());
    } catch (error) {
      return;
    }
  }

  function applyParams() {
    var params = new URLSearchParams(location.search);
    var map = {
      start: inputs.initial,
      rate: inputs.monthly,
      years: inputs.years,
      return: inputs.returnRate,
      ter: inputs.ter,
      dynamic: inputs.dynamicRate,
      dividend: inputs.dividendYield,
      type: inputs.fundType
    };
    var key;

    for (key in map) {
      if (Object.prototype.hasOwnProperty.call(map, key) && params.has(key)) {
        map[key].value = params.get(key);
      }
    }
  }

  function recalculate() {
    var state = readState();
    var rangeYears;
    var finalRow;
    var netRate;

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
    output.source.textContent = sourceLabel;
    output.benchmarkName.textContent = state.fundType === "distributing"
      ? "iShares MSCI World UCITS ETF (IWRD, ausschuettend)"
      : "iShares Core MSCI World UCITS ETF (EUNL.DE, thesaurierend)";
    output.netRate.textContent = "MSCI World " + percent.format(netRate) + "% p.a.";
    output.rangeOutput.textContent = rangeYears + " " + (rangeYears === 1 ? "Jahr" : "Jahre");
    output.copy.innerHTML =
      "Auf Basis von <strong>" + (state.fundType === "distributing" ? "MSCI World / IWRD ausschuettend" : "MSCI World / EUNL.DE thesaurierend") + "</strong> ergibt sich bei <strong>" +
      percent.format(netRate) + "% Netto-Rendite p.a.</strong> nach <strong>" +
      state.years + " Jahren</strong> ein erwartetes Gesamtvermoegen von <strong>" +
      currency.format(finalRow.totalWealth) + "</strong>. Depotwert: <strong>" +
      currency.format(finalRow.portfolio) + "</strong>, Ausschuettungen: <strong>" +
      currency.format(finalRow.dividends) + "</strong>, Einzahlungen: <strong>" +
      currency.format(finalRow.deposits) + "</strong>, Ertraege: <strong>" +
      currency.format(finalRow.gains) + "</strong>.";

    updateTable(simulation);
    updateUrl(state);
    resizeCanvas();
    drawChart();
  }

  function setPreset(name) {
    var preset = presets[name];
    var chips = document.querySelectorAll(".chip");
    var i;

    if (!preset) return;
    inputs.returnRate.value = preset.returnRate;
    inputs.ter.value = preset.ter;
    inputs.dynamicRate.value = preset.dynamicRate;
    sourceLabel = preset.label;

    for (i = 0; i < chips.length; i += 1) {
      chips[i].classList.toggle("active", chips[i].getAttribute("data-preset") === name);
    }

    setStatus("Renditeannahme: " + preset.label + " mit " + percent.format(preset.returnRate) + "% p.a. vor TER.", "");
    recalculate();
  }

  function parseYahooChart(data) {
    var result = data && data.chart && data.chart.result && data.chart.result[0];
    var timestamps = result && result.timestamp;
    var adj = result && result.indicators && result.indicators.adjclose &&
      result.indicators.adjclose[0] && result.indicators.adjclose[0].adjclose;
    var close = result && result.indicators && result.indicators.quote &&
      result.indicators.quote[0] && result.indicators.quote[0].close;
    var prices = adj || close || [];
    var rows = [];
    var i;

    if (!timestamps || !prices) throw new Error("Keine Yahoo-Kursdaten gefunden.");

    for (i = 0; i < timestamps.length; i += 1) {
      if (Number.isFinite(prices[i]) && prices[i] > 0) {
        rows.push({ time: timestamps[i] * 1000, close: prices[i] });
      }
    }

    return rows;
  }

  function parseStooqCsv(text) {
    var lines = text.trim().split(/\r?\n/);
    var rows = [];
    var i;

    for (i = 1; i < lines.length; i += 1) {
      var parts = lines[i].split(",");
      var date = parts[0];
      var close = Number(parts[4]);
      if (date && Number.isFinite(close) && close > 0) {
        rows.push({ time: new Date(date + "T00:00:00").getTime(), close: close });
      }
    }

    return rows;
  }

  function applyHistoricalRows(rows, sourceName) {
    if (!rows || rows.length < 24) throw new Error("Zu wenige historische Daten.");

    var last = rows[rows.length - 1];
    var targetStart = last.time - (20 * 365.25 * 24 * 60 * 60 * 1000);
    var first = rows[0];
    var i;

    for (i = 0; i < rows.length; i += 1) {
      if (rows[i].time >= targetStart) {
        first = rows[i];
        break;
      }
    }

    var years = (last.time - first.time) / (365.25 * 24 * 60 * 60 * 1000);
    var cagr = (Math.pow(last.close / first.close, 1 / years) - 1) * 100;
    var yearsRounded = Math.round(years * 10) / 10;

    inputs.returnRate.value = Math.round(cagr * 100) / 100;
    sourceLabel = sourceName + " " + yearsRounded + "J";
    setStatus(
      "Live berechnet: " + percent.format(cagr) + "% p.a. aus " + yearsRounded +
      " Jahren Kursdaten. Hinweis: EUNL.DE hat je nach Quelle eventuell keine vollen 20 Jahre Historie.",
      "success"
    );
    output.fetchLive.disabled = false;
    recalculate();
  }

  function fetchLiveReturn() {
    if (!window.fetch) {
      setStatus("Dieser Browser unterstuetzt keinen Live-Abruf. Bitte Rendite manuell eintragen.", "error");
      return;
    }

    var now = Math.floor(Date.now() / 1000);
    var start = now - Math.floor(20 * 365.25 * 24 * 60 * 60);
    var state = readState();
    var yahooSymbol = state.fundType === "distributing" ? "IWRD.L" : "EUNL.DE";
    var stooqSymbol = state.fundType === "distributing" ? "iwrd.uk" : "eunl.de";
    var yahooUrl = "https://query1.finance.yahoo.com/v8/finance/chart/" + yahooSymbol + "?period1=" +
      start + "&period2=" + now + "&interval=1mo&events=history&includeAdjustedClose=true";
    var stooqUrl = "https://stooq.com/q/d/l/?s=" + stooqSymbol + "&i=m";

    output.fetchLive.disabled = true;
    setStatus("Live-Daten werden abgerufen ...", "");

    fetch(yahooUrl)
      .then(function (response) {
        if (!response.ok) throw new Error("Yahoo nicht erreichbar.");
        return response.json();
      })
      .then(function (data) {
        applyHistoricalRows(parseYahooChart(data), "Live " + yahooSymbol);
      })
      .catch(function () {
        return fetch(stooqUrl)
          .then(function (response) {
            if (!response.ok) throw new Error("Stooq nicht erreichbar.");
            return response.text();
          })
          .then(function (text) {
            applyHistoricalRows(parseStooqCsv(text), "Live " + stooqSymbol.toUpperCase());
          });
      })
      .catch(function () {
        setStatus(
          "Live-Abruf blockiert oder nicht erreichbar. Das ist bei lokalen HTML-Dateien normal, weil viele Finanzseiten CORS/API-Zugriffe begrenzen. Du kannst die MSCI-World-Rendite oben manuell eintragen.",
          "error"
        );
        output.fetchLive.disabled = false;
      });
  }

  function setupEvents() {
    var chips = document.querySelectorAll(".chip");
    var toggles = document.querySelectorAll(".toggle");
    var i;

    form.addEventListener("input", function () {
      sourceLabel = "Manuell";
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

    output.fetchLive.addEventListener("click", fetchLiveReturn);

    document.getElementById("copy-link").addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(location.href);
      } else {
        prompt("Permalink kopieren", location.href);
      }
    });
  }

  applyParams();
  setupEvents();
  recalculate();
}());
