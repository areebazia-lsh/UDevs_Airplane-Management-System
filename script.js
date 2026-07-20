/* =========================================================
   AeroDesk — shared front-end logic
   Sections: Clock / Sidebar toggle / Lunch & Meals /
             Baggage calculator / Book-a-ticket engine
========================================================= */

(function () {
  "use strict";

  /* ---------- UTC CLOCK ---------- */
  function tickClock() {
    var els = document.querySelectorAll("[data-clock]");
    if (!els.length) return;
    var now = new Date();
    var h = String(now.getUTCHours()).padStart(2, "0");
    var m = String(now.getUTCMinutes()).padStart(2, "0");
    var s = String(now.getUTCSeconds()).padStart(2, "0");
    var str = "UTC <strong>" + h + ":" + m + ":" + s + "</strong>";
    els.forEach(function (el) { el.innerHTML = str; });
  }
  setInterval(tickClock, 1000);
  tickClock();

  /* ---------- SIDEBAR TOGGLE (mobile) ---------- */
  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("sidebarBackdrop");
  var toggleBtn = document.querySelector(".sidebar-toggle");

  function openSidebar() {
    if (sidebar) sidebar.classList.add("sidebar-open");
    if (backdrop) backdrop.classList.add("show");
  }
  function closeSidebar() {
    if (sidebar) sidebar.classList.remove("sidebar-open");
    if (backdrop) backdrop.classList.remove("show");
  }
  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      if (sidebar && sidebar.classList.contains("sidebar-open")) {
        closeSidebar();
      } else {
        openSidebar();
      }
    });
  }
  if (backdrop) backdrop.addEventListener("click", closeSidebar);

  /* helper: money formatter (PKR) */
  function pkr(n) {
    return "Rs " + Math.round(n).toLocaleString("en-PK");
  }
  window.AeroDesk = window.AeroDesk || {};
  window.AeroDesk.pkr = pkr;

  /* =========================================================
     FEATURE 1 — LUNCH & MEALS (meals.html)
  ========================================================= */
  var mealGrid = document.getElementById("mealGrid");
  if (mealGrid) {
    var order = {}; // id -> qty

    function renderOrder() {
      var list = document.getElementById("orderList");
      var totalEl = document.getElementById("orderTotal");
      var countEl = document.getElementById("orderCount");
      if (!list) return;

      var rows = [];
      var total = 0;
      var count = 0;

      document.querySelectorAll(".meal-card").forEach(function (card) {
        var id = card.dataset.id;
        var qty = order[id] || 0;
        if (qty > 0) {
          var price = parseFloat(card.dataset.price);
          var name = card.dataset.name;
          total += price * qty;
          count += qty;
          rows.push(
            '<div class="order-row"><span>' + qty + '× ' + name +
            '</span><span class="mono">' + pkr(price * qty) + '</span></div>'
          );
        }
      });

      list.innerHTML = rows.length ? rows.join("") :
        '<div class="text-muted-soft small py-2">No lunch items selected yet.</div>';
      if (totalEl) totalEl.textContent = pkr(total);
      if (countEl) countEl.textContent = count;
    }

    mealGrid.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var card = btn.closest(".meal-card");
      var id = card.dataset.id;
      var qtyEl = card.querySelector(".qty-value");
      var qty = order[id] || 0;

      if (btn.dataset.action === "inc") qty += 1;
      if (btn.dataset.action === "dec") qty = Math.max(0, qty - 1);

      order[id] = qty;
      qtyEl.textContent = qty;
      renderOrder();
    });

    var confirmBtn = document.getElementById("confirmMealBtn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        var total = document.getElementById("orderTotal").textContent;
        var count = document.getElementById("orderCount").textContent;
        var msg = document.getElementById("mealConfirmMsg");
        if (Number(count) === 0) {
          msg.className = "alert alert-warning mt-3 mb-0";
          msg.textContent = "Select at least one lunch item before confirming.";
        } else {
          try {
            localStorage.setItem("aerodesk_lunch_order", JSON.stringify({ order: order, total: total, count: count }));
          } catch (err) { /* storage unavailable — ignore */ }
          msg.className = "alert alert-success mt-3 mb-0";
          msg.textContent = "Lunch selection confirmed — " + count + " item(s) totalling " + total + " added to your booking.";
        }
        msg.classList.remove("d-none");
      });
    }

    renderOrder();
  }

  /* =========================================================
     FEATURE 2 — BAGGAGE ALLOWANCE CALCULATOR (baggage.html)
  ========================================================= */
  var baggageForm = document.getElementById("baggageForm");
  if (baggageForm) {
    var baggageLimits = {
      economy: { cabin: 7, checkedMin: 15, checkedMax: 30, fee: 1500 },
      business: { cabin: 10, checkedMin: 25, checkedMax: 40, fee: 1200 },
      first: { cabin: 12, checkedMin: 30, checkedMax: 50, fee: 1000 }
    };

    baggageForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var cls = document.getElementById("baggageClass").value;
      var weight = parseFloat(document.getElementById("baggageWeight").value);
      var resultEl = document.getElementById("baggageResult");
      var limits = baggageLimits[cls];

      if (isNaN(weight) || weight <= 0) {
        resultEl.className = "alert alert-warning mt-3 mb-0";
        resultEl.textContent = "Please enter a valid checked-baggage weight in kg.";
        resultEl.classList.remove("d-none");
        return;
      }

      if (weight < limits.checkedMin) {
        resultEl.className = "alert alert-info mt-3 mb-0";
        resultEl.textContent = "Within allowance (" + weight + " kg). You're " +
          (limits.checkedMin - weight).toFixed(1) + " kg under the typical " + limits.checkedMin +
          " kg reference weight for " + cls + " — no excess charge.";
      } else if (weight <= limits.checkedMax) {
        resultEl.className = "alert alert-success mt-3 mb-0";
        resultEl.textContent = "Within the free allowance for " + cls + " (max " + limits.checkedMax +
          " kg). No excess baggage fee.";
      } else {
        var over = weight - limits.checkedMax;
        var charge = over * limits.fee;
        resultEl.className = "alert alert-danger mt-3 mb-0";
        resultEl.textContent = "Exceeds the " + limits.checkedMax + " kg max for " + cls + " by " +
          over.toFixed(1) + " kg. Excess baggage fee: " + pkr(charge) + " (" + pkr(limits.fee) + "/kg).";
      }
      resultEl.classList.remove("d-none");
    });
  }

  /* =========================================================
     FEATURE 3 — BOOK A TICKET FROM ANYWHERE (booking.html)
  ========================================================= */
  var bookingForm = document.getElementById("bookingForm");
  if (bookingForm) {
    var classFare = { economy: 1, business: 2.4, first: 3.8 };
    var mealPrice = { none: 0, standard: 850, veg: 750, halal: 900, vegan: 950 };

    var returnWrap = document.getElementById("returnDateWrap");
    var tripRadios = document.querySelectorAll('input[name="tripType"]');
    tripRadios.forEach(function (r) {
      r.addEventListener("change", function () {
        returnWrap.classList.toggle("d-none", this.value !== "round");
      });
    });

    function loadBookings() {
      try {
        return JSON.parse(localStorage.getItem("aerodesk_bookings") || "[]");
      } catch (err) { return []; }
    }
    function saveBookings(list) {
      try { localStorage.setItem("aerodesk_bookings", JSON.stringify(list)); } catch (err) {}
    }
    function renderBookings() {
      var tbody = document.getElementById("bookingsBody");
      if (!tbody) return;
      var list = loadBookings();
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted-soft py-4">No bookings yet this session.</td></tr>';
        return;
      }
      tbody.innerHTML = list.slice().reverse().map(function (b) {
        return "<tr>" +
          '<td class="flight-code">' + b.pnr + "</td>" +
          "<td>" + b.from + " → " + b.to + "</td>" +
          "<td>" + b.date + "</td>" +
          "<td>" + b.passengers + "</td>" +
          '<td class="text-capitalize">' + b.travelClass + "</td>" +
          '<td class="mono">' + b.fare + "</td>" +
          '<td><span class="status-pill status-ontime">Confirmed</span></td>' +
          "</tr>";
      }).join("");
    }

    function genPNR() {
      var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      var out = "";
      for (var i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
      return out;
    }

    bookingForm.addEventListener("submit", function (e) {
      e.preventDefault();

      var from = document.getElementById("fromCity").value.trim();
      var to = document.getElementById("toCity").value.trim();
      var date = document.getElementById("departDate").value;
      var passengers = parseInt(document.getElementById("passengerCount").value, 10) || 1;
      var travelClass = document.getElementById("travelClass").value;
      var meal = document.getElementById("mealPref").value;

      var summary = document.getElementById("bookingSummary");

      if (!from || !to || !date) {
        summary.className = "alert alert-warning mb-0";
        summary.textContent = "Please fill in origin, destination and departure date to search flights.";
        summary.classList.remove("d-none");
        return;
      }
      if (from.toLowerCase() === to.toLowerCase()) {
        summary.className = "alert alert-warning mb-0";
        summary.textContent = "Origin and destination can't be the same city.";
        summary.classList.remove("d-none");
        return;
      }

      // simple distance-agnostic fare model: base + class multiplier + meal, x passengers
      var baseFare = 18500;
      var farePerPax = Math.round(baseFare * classFare[travelClass] + mealPrice[meal]);
      var totalFare = farePerPax * passengers;
      var pnr = genPNR();

      var bookings = loadBookings();
      bookings.push({
        pnr: pnr,
        from: from,
        to: to,
        date: date,
        passengers: passengers,
        travelClass: travelClass,
        fare: pkr(totalFare)
      });
      saveBookings(bookings);
      renderBookings();

      summary.className = "alert alert-success mb-0";
      summary.innerHTML = "Booking confirmed — PNR <strong>" + pnr + "</strong>: " +
        passengers + " passenger(s) from <strong>" + from + "</strong> to <strong>" + to +
        "</strong> on " + date + " (" + travelClass + " class). Total fare: <strong>" + pkr(totalFare) + "</strong>" +
        (meal !== "none" ? " including lunch selection." : ".");
      summary.classList.remove("d-none");

      bookingForm.reset();
      returnWrap.classList.add("d-none");
    });

    renderBookings();
  }
})();