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
 */
(function () {
  "use strict";
  var SCHEMES = ["lake", "fjord", "dusk", "dune", "night"];
  var NAMES = { lake: "Lake", fjord: "Fjord", dusk: "Dusk", dune: "Dune", night: "Night" };
  var PATH = /(assets\/(?:land|shots)\/)(lake|fjord|dusk|dune|night)/g;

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
  }

  function init() {
    var chosen = null;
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
