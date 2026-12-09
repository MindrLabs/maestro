/* @ds-bundle: {"format":4,"namespace":"Glow","components":[{"name":"Button"},{"name":"MoreLink"},{"name":"Field"},{"name":"Checkbox"},{"name":"Tag"},{"name":"Notice"},{"name":"Feature"},{"name":"Card"},{"name":"Section"},{"name":"Band"},{"name":"Header"}]} */
(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var uid = 0;

  function nextId(prefix) { uid += 1; return "gl-" + prefix + "-" + uid; }
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(" "); }

  function append(el, kids) {
    if (kids == null) return;
    if (!Array.isArray(kids)) kids = [kids];
    kids.forEach(function (child) {
      if (child == null || child === false) return;
      el.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
  }

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (value == null || value === false) return;
      if (key === "className") el.className = value;
      else if (key === "text") el.textContent = value;
      else if (key.slice(0, 2) === "on" && typeof value === "function") el.addEventListener(key.slice(2).toLowerCase(), value);
      else el.setAttribute(key, value === true ? "" : String(value));
    });
    append(el, kids);
    return el;
  }

  function arrow() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "gl-arrow");
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M4 12L12 4M5.5 4H12v6.5");
    svg.appendChild(path);
    return svg;
  }

  /* The label slides up and an identical copy rises from below. */
  function roll(label) {
    return h("span", { className: "gl-roll" }, [
      h("span", { className: "gl-roll__a", text: label }),
      h("span", { className: "gl-roll__b", "aria-hidden": "true", text: label })
    ]);
  }

  function Button(p) {
    p = p || {};
    var isLink = Boolean(p.href);
    return h(isLink ? "a" : "button", {
      className: cx("gl-btn", "label", "gl-btn--" + (p.variant || "accent"), "gl-btn--" + (p.size || "md"), p.className),
      href: isLink ? p.href : null,
      type: isLink ? null : p.type || "button",
      disabled: !isLink && p.disabled,
      "aria-disabled": isLink && p.disabled ? "true" : null,
      onClick: p.onClick
    }, [roll(p.label || ""), p.arrow === false ? null : arrow()]);
  }

  function MoreLink(p) {
    p = p || {};
    return h("a", { className: cx("gl-more", "label", p.className), href: p.href || "#" }, [roll(p.label || "More"), arrow()]);
  }

  function Field(p) {
    p = p || {};
    var id = p.id || nextId("field");
    var message = p.error || p.hint;
    var messageId = message ? id + "-msg" : null;
    var input = h(p.multiline ? "textarea" : "input", {
      className: "gl-field__input body", id: id, name: p.name,
      type: p.multiline ? null : p.type || "text", rows: p.multiline ? p.rows || 4 : null,
      placeholder: p.placeholder, required: p.required, disabled: p.disabled, autocomplete: p.autocomplete,
      "aria-invalid": p.error ? "true" : null, "aria-describedby": messageId
    });
    if (p.value != null) input.value = p.value;
    if (p.onInput) input.addEventListener("input", p.onInput);
    return h("div", { className: cx("gl-field", p.error && "gl-field--error", p.className) }, [
      h("label", { className: "gl-field__label caption", "for": id }, [p.label || "", p.required ? h("span", { className: "gl-field__req", text: " 필수" }) : null]),
      input,
      messageId ? h("p", { className: "gl-field__msg small", id: messageId, text: message }) : null
    ]);
  }

  function Checkbox(p) {
    p = p || {};
    var id = p.id || nextId("check");
    return h("label", { className: cx("gl-check", "body", p.disabled && "gl-check--disabled", p.className), "for": id }, [
      h("input", { type: "checkbox", className: "gl-check__box", id: id, name: p.name, checked: p.checked, disabled: p.disabled, onChange: p.onChange }),
      h("span", { text: p.label || "" })
    ]);
  }

  function Tag(p) {
    p = p || {};
    return h("span", { className: cx("gl-tag", "small", p.tone === "accent" && "gl-tag--accent", p.tone === "outline" && "gl-tag--outline", p.className), text: p.label || "" });
  }

  var NOTICE_WORDS = { info: "안내", success: "완료", warning: "확인", danger: "오류" };

  function Notice(p) {
    p = p || {};
    var tone = NOTICE_WORDS[p.tone] ? p.tone : "info";
    return h("div", { className: cx("gl-notice", "gl-notice--" + tone, p.className), role: tone === "danger" ? "alert" : "status" }, [
      h("span", { className: "gl-notice__status caption" }, [h("span", { className: "gl-dot", "aria-hidden": "true" }), p.status || NOTICE_WORDS[tone]]),
      h("div", { className: "gl-notice__content" }, [
        p.title ? h("p", { className: "gl-notice__title body", text: p.title }) : null,
        p.body ? h("p", { className: "gl-notice__body small", text: p.body }) : null
      ])
    ]);
  }

  function Feature(p) {
    p = p || {};
    return h("article", { className: cx("gl-feature", p.className) }, [
      h("span", { className: "gl-feature__num numeral", text: p.number || "001" }),
      h("h3", { className: "gl-feature__title title", text: p.title || "" }),
      p.body ? h("p", { className: "gl-feature__body body", text: p.body }) : null
    ]);
  }

  function Card(p) {
    p = p || {};
    return h(p.href ? "a" : "article", { className: cx("gl-card", p.className), href: p.href || null }, [
      h("div", { className: "gl-card__media" }, p.image ? h("img", { src: p.image, alt: p.imageAlt || "" }) : h("span", { className: "gl-card__mark display", "aria-hidden": "true", text: p.mark || "" })),
      h("div", { className: "gl-card__meta" }, [
        p.tag ? Tag({ label: p.tag, tone: "outline" }) : null,
        p.meta ? h("span", { className: "small", text: p.meta }) : null
      ]),
      h("h3", { className: "gl-card__title title", text: p.title || "" }),
      p.body ? h("p", { className: "gl-card__body small", text: p.body }) : null
    ]);
  }

  function Section(p) {
    p = p || {};
    return h("section", { className: cx("gl-section", p.className) }, [
      h("header", { className: "gl-section__head" }, [
        h("h2", { className: "gl-section__title display", text: p.title || "" }),
        p.sub ? h("p", { className: "gl-section__sub caption" }, [h("span", { className: "gl-dot", "aria-hidden": "true" }), p.sub]) : null
      ]),
      p.body ? h("p", { className: "gl-section__body body", text: p.body }) : null,
      p.children ? h("div", { className: "gl-section__content" }, p.children) : null
    ]);
  }

  function Band(p) {
    p = p || {};
    return h("section", { className: cx("gl-band", p.className) }, h("div", { className: "gl-band__inner" }, [
      h("p", { className: "gl-band__copy display-xl", text: p.copy || "" }),
      p.body ? h("p", { className: "gl-band__body lead", text: p.body }) : null,
      p.action ? Button(Object.assign({ variant: "inverse" }, p.action)) : null
    ]));
  }

  function Header(p) {
    p = p || {};
    var links = (p.links || []).map(function (link) {
      return h("li", null, h("a", { className: cx("gl-header__link", "label", link.current && "is-current"), href: link.href || "#", "aria-current": link.current ? "page" : null }, roll(link.label || "")));
    });
    return h("header", { className: cx("gl-header", p.className) }, [
      h("a", { className: "gl-header__brand", href: p.brandHref || "#", text: p.brand || "Glow" }),
      h("nav", { "aria-label": p.navLabel || "주요 메뉴" }, h("ul", { className: "gl-header__nav" }, links)),
      p.action ? Button(Object.assign({ size: "sm" }, p.action)) : null
    ]);
  }

  window.Glow = Object.assign(window.Glow || {}, {
    Button: Button, MoreLink: MoreLink, Field: Field, Checkbox: Checkbox, Tag: Tag, Notice: Notice,
    Feature: Feature, Card: Card, Section: Section, Band: Band, Header: Header
  });
})();
