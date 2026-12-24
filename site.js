/*
 * Mind OS, the landing page: the two controls. Without this script the page
 * is complete: every section in its own colour scheme, the task list as a
 * list, and neither control shown.
 *
 * - The colour schemes: a button puts every section into one scheme (its
 *   class, so its colours, and every picture in it: the landscape and the
 *   screenshots, whose paths name the scheme). "One scheme per section"
 *   gives each section its own again (its data-scheme). The pictures of
 *   another scheme load only once it is chosen.
 * - List | Matrix: which of the two Tasks windows shows.
 * - The bar at the top: clear over the hero at the very top; further down it
 *   takes the ground and scheme of the section under it. The Contents menu of
 *   narrower windows closes after a choice, on Escape and on a click elsewhere.
 * - EN | DE: the other language opens at the section you are reading (both
 *   pages have the same sections; scripts/languages.mjs checks that).
 */
(function () {
  "use strict";
  var SCHEMES = ["lake", "fjord", "dusk", "dune", "night", "basalt"];
  // The schemes' names as the app has them in the page's language (German: settings-words.de.ts).
  var NAMES = document.documentElement.lang === "de"
    ? { lake: "See", fjord: "Fjord", dusk: "Dämmerung", dune: "Düne", night: "Nacht", basalt: "Basalt" }
    : { lake: "Lake", fjord: "Fjord", dusk: "Dusk", dune: "Dune", night: "Night", basalt: "Basalt" };
  var PATH = /(assets\/(?:land|shots)\/)(lake|fjord|dusk|dune|night|basalt)/g;

  function inScheme(text, scheme) {
    return text.replace(PATH, function (_, prefix) { return prefix + scheme; });
  }

  function applyScheme(chosen) {
    var sections = document.querySelectorAll("[data-scheme]");
    for (var i = 0; i < sections.length; i++) {
      var section = sections[i];
      var scheme = chosen || section.getAttribute("data-scheme");
      for (var j = 0; j < SCHEMES.length; j++) section.classList.remove("s-" + SCHEMES[j]);
      section.classList.add("s-" + scheme);
      var pictures = section.querySelectorAll("img:not([data-fixed]), source:not([data-fixed])");
      for (var k = 0; k < pictures.length; k++) {
        var el = pictures[k];
        if (el.hasAttribute("srcset")) el.setAttribute("srcset", inScheme(el.getAttribute("srcset"), scheme));
        if (el.hasAttribute("src")) el.setAttribute("src", inScheme(el.getAttribute("src"), scheme));
      }
      var name = section.querySelector(".plate-name");
      if (name) name.textContent = NAMES[scheme];
    }
    var buttons = document.querySelectorAll(".sw");
    for (var b = 0; b < buttons.length; b++) buttons[b].setAttribute("aria-pressed", String(buttons[b].getAttribute("data-choose") === chosen));
    var reset = document.querySelector(".reset");
    if (reset) reset.setAttribute("aria-pressed", String(chosen === null));
    updateBar();
  }

  var bar = document.querySelector(".bar");
  var barQueued = false;

  /** The section under the bar's middle: its kind of ground and its scheme go onto the bar. */
  function updateBar() {
    barQueued = false;
    if (!bar) return;
    var middle = bar.offsetHeight / 2;
    var sections = document.querySelectorAll(".sec");
    var under = null;
    for (var i = 0; i < sections.length; i++) {
      var box = sections[i].getBoundingClientRect();
      if (box.top <= middle && box.bottom > middle) { under = sections[i]; break; }
    }
    var kind = !under || under.classList.contains("on-land") ? "land" : under.classList.contains("ground") ? "ground" : "paper";
    var scheme = (under && under.className.match(/\bs-(lake|fjord|dusk|dune|night|basalt)\b/)) || [null, "lake"];
    bar.className = "bar s-" + scheme[1] + " over-" + kind + (window.scrollY < 8 ? " at-top" : "");
  }

  function queueBar() {
    if (barQueued) return;
    barQueued = true;
    window.requestAnimationFrame(updateBar);
  }

  /** The id of the section you are reading: the last one whose top is above a third of the window. */
  function sectionHere() {
    var here = null;
    var sections = document.querySelectorAll("section[id]");
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top <= window.innerHeight / 3) here = sections[i].id;
    }
    return here;
  }

  function init() {
    var chosen = null;
    updateBar();
    window.addEventListener("scroll", queueBar, { passive: true });
    window.addEventListener("resize", queueBar);

    var jump = document.querySelector(".jump");
    if (jump) {
      jump.addEventListener("click", function (event) {
        if (event.target.closest("nav a")) jump.open = false;
      });
      document.addEventListener("click", function (event) {
        if (jump.open && !jump.contains(event.target)) jump.open = false;
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && jump.open) {
          jump.open = false;
          jump.querySelector("summary").focus();
        }
      });
    }

    var lang = document.querySelector(".lang");
    if (lang) {
      lang.addEventListener("click", function (event) {
        var link = event.target.closest("a[hreflang]");
        if (!link || link.getAttribute("aria-current") === "page") return;
        var here = sectionHere();
        if (here && here !== "top") {
          event.preventDefault();
          window.location.href = link.getAttribute("href").split("#")[0] + "#" + here;
        }
      });
    }

    var switcher = document.querySelector(".switcher");
    var resetLine = document.querySelector(".reset-line");
    if (switcher) {
      switcher.hidden = false;
      if (resetLine) resetLine.hidden = false;
      switcher.addEventListener("click", function (event) {
        var button = event.target.closest(".sw");
        if (!button) return;
        chosen = button.getAttribute("data-choose");
        applyScheme(chosen);
      });
      var reset = document.querySelector(".reset");
      if (reset) {
        reset.addEventListener("click", function () {
          chosen = null;
          applyScheme(null);
        });
      }
      applyScheme(null);
    }

    var seg = document.querySelector(".seg");
    var views = document.querySelector(".tv");
    if (seg && views) {
      seg.hidden = false;
      seg.addEventListener("click", function (event) {
        var button = event.target.closest("button[data-view]");
        if (!button) return;
        var matrix = button.getAttribute("data-view") === "matrix";
        views.classList.toggle("show-matrix", matrix);
        var all = seg.querySelectorAll("button[data-view]");
        for (var i = 0; i < all.length; i++) all[i].setAttribute("aria-pressed", String(all[i] === button));
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
