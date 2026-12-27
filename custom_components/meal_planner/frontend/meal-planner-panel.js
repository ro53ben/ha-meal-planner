/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const N = globalThis, I = N.ShadowRoot && (N.ShadyCSS === void 0 || N.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, j = Symbol(), G = /* @__PURE__ */ new WeakMap();
let ot = class {
  constructor(t, s, i) {
    if (this._$cssResult$ = !0, i !== j) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = t, this.t = s;
  }
  get styleSheet() {
    let t = this.o;
    const s = this.t;
    if (I && t === void 0) {
      const i = s !== void 0 && s.length === 1;
      i && (t = G.get(s)), t === void 0 && ((this.o = t = new CSSStyleSheet()).replaceSync(this.cssText), i && G.set(s, t));
    }
    return t;
  }
  toString() {
    return this.cssText;
  }
};
const ht = (e) => new ot(typeof e == "string" ? e : e + "", void 0, j), pt = (e, ...t) => {
  const s = e.length === 1 ? e[0] : t.reduce((i, a, n) => i + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(a) + e[n + 1], e[0]);
  return new ot(s, e, j);
}, ut = (e, t) => {
  if (I) e.adoptedStyleSheets = t.map((s) => s instanceof CSSStyleSheet ? s : s.styleSheet);
  else for (const s of t) {
    const i = document.createElement("style"), a = N.litNonce;
    a !== void 0 && i.setAttribute("nonce", a), i.textContent = s.cssText, e.appendChild(i);
  }
}, K = I ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((t) => {
  let s = "";
  for (const i of t.cssRules) s += i.cssText;
  return ht(s);
})(e) : e;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: _t, defineProperty: mt, getOwnPropertyDescriptor: gt, getOwnPropertyNames: yt, getOwnPropertySymbols: bt, getPrototypeOf: ft } = Object, L = globalThis, Y = L.trustedTypes, $t = Y ? Y.emptyScript : "", vt = L.reactiveElementPolyfillSupport, T = (e, t) => e, H = { toAttribute(e, t) {
  switch (t) {
    case Boolean:
      e = e ? $t : null;
      break;
    case Object:
    case Array:
      e = e == null ? e : JSON.stringify(e);
  }
  return e;
}, fromAttribute(e, t) {
  let s = e;
  switch (t) {
    case Boolean:
      s = e !== null;
      break;
    case Number:
      s = e === null ? null : Number(e);
      break;
    case Object:
    case Array:
      try {
        s = JSON.parse(e);
      } catch {
        s = null;
      }
  }
  return s;
} }, B = (e, t) => !_t(e, t), J = { attribute: !0, type: String, converter: H, reflect: !1, useDefault: !1, hasChanged: B };
Symbol.metadata ??= Symbol("metadata"), L.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let k = class extends HTMLElement {
  static addInitializer(t) {
    this._$Ei(), (this.l ??= []).push(t);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(t, s = J) {
    if (s.state && (s.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(t) && ((s = Object.create(s)).wrapped = !0), this.elementProperties.set(t, s), !s.noAccessor) {
      const i = Symbol(), a = this.getPropertyDescriptor(t, i, s);
      a !== void 0 && mt(this.prototype, t, a);
    }
  }
  static getPropertyDescriptor(t, s, i) {
    const { get: a, set: n } = gt(this.prototype, t) ?? { get() {
      return this[s];
    }, set(o) {
      this[s] = o;
    } };
    return { get: a, set(o) {
      const d = a?.call(this);
      n?.call(this, o), this.requestUpdate(t, d, i);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(t) {
    return this.elementProperties.get(t) ?? J;
  }
  static _$Ei() {
    if (this.hasOwnProperty(T("elementProperties"))) return;
    const t = ft(this);
    t.finalize(), t.l !== void 0 && (this.l = [...t.l]), this.elementProperties = new Map(t.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(T("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(T("properties"))) {
      const s = this.properties, i = [...yt(s), ...bt(s)];
      for (const a of i) this.createProperty(a, s[a]);
    }
    const t = this[Symbol.metadata];
    if (t !== null) {
      const s = litPropertyMetadata.get(t);
      if (s !== void 0) for (const [i, a] of s) this.elementProperties.set(i, a);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [s, i] of this.elementProperties) {
      const a = this._$Eu(s, i);
      a !== void 0 && this._$Eh.set(a, s);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(t) {
    const s = [];
    if (Array.isArray(t)) {
      const i = new Set(t.flat(1 / 0).reverse());
      for (const a of i) s.unshift(K(a));
    } else t !== void 0 && s.push(K(t));
    return s;
  }
  static _$Eu(t, s) {
    const i = s.attribute;
    return i === !1 ? void 0 : typeof i == "string" ? i : typeof t == "string" ? t.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((t) => this.enableUpdating = t), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t) => t(this));
  }
  addController(t) {
    (this._$EO ??= /* @__PURE__ */ new Set()).add(t), this.renderRoot !== void 0 && this.isConnected && t.hostConnected?.();
  }
  removeController(t) {
    this._$EO?.delete(t);
  }
  _$E_() {
    const t = /* @__PURE__ */ new Map(), s = this.constructor.elementProperties;
    for (const i of s.keys()) this.hasOwnProperty(i) && (t.set(i, this[i]), delete this[i]);
    t.size > 0 && (this._$Ep = t);
  }
  createRenderRoot() {
    const t = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return ut(t, this.constructor.elementStyles), t;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((t) => t.hostConnected?.());
  }
  enableUpdating(t) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((t) => t.hostDisconnected?.());
  }
  attributeChangedCallback(t, s, i) {
    this._$AK(t, i);
  }
  _$ET(t, s) {
    const i = this.constructor.elementProperties.get(t), a = this.constructor._$Eu(t, i);
    if (a !== void 0 && i.reflect === !0) {
      const n = (i.converter?.toAttribute !== void 0 ? i.converter : H).toAttribute(s, i.type);
      this._$Em = t, n == null ? this.removeAttribute(a) : this.setAttribute(a, n), this._$Em = null;
    }
  }
  _$AK(t, s) {
    const i = this.constructor, a = i._$Eh.get(t);
    if (a !== void 0 && this._$Em !== a) {
      const n = i.getPropertyOptions(a), o = typeof n.converter == "function" ? { fromAttribute: n.converter } : n.converter?.fromAttribute !== void 0 ? n.converter : H;
      this._$Em = a;
      const d = o.fromAttribute(s, n.type);
      this[a] = d ?? this._$Ej?.get(a) ?? d, this._$Em = null;
    }
  }
  requestUpdate(t, s, i, a = !1, n) {
    if (t !== void 0) {
      const o = this.constructor;
      if (a === !1 && (n = this[t]), i ??= o.getPropertyOptions(t), !((i.hasChanged ?? B)(n, s) || i.useDefault && i.reflect && n === this._$Ej?.get(t) && !this.hasAttribute(o._$Eu(t, i)))) return;
      this.C(t, s, i);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(t, s, { useDefault: i, reflect: a, wrapped: n }, o) {
    i && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(t) && (this._$Ej.set(t, o ?? s ?? this[t]), n !== !0 || o !== void 0) || (this._$AL.has(t) || (this.hasUpdated || i || (s = void 0), this._$AL.set(t, s)), a === !0 && this._$Em !== t && (this._$Eq ??= /* @__PURE__ */ new Set()).add(t));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (s) {
      Promise.reject(s);
    }
    const t = this.scheduleUpdate();
    return t != null && await t, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
        for (const [a, n] of this._$Ep) this[a] = n;
        this._$Ep = void 0;
      }
      const i = this.constructor.elementProperties;
      if (i.size > 0) for (const [a, n] of i) {
        const { wrapped: o } = n, d = this[a];
        o !== !0 || this._$AL.has(a) || d === void 0 || this.C(a, void 0, n, d);
      }
    }
    let t = !1;
    const s = this._$AL;
    try {
      t = this.shouldUpdate(s), t ? (this.willUpdate(s), this._$EO?.forEach((i) => i.hostUpdate?.()), this.update(s)) : this._$EM();
    } catch (i) {
      throw t = !1, this._$EM(), i;
    }
    t && this._$AE(s);
  }
  willUpdate(t) {
  }
  _$AE(t) {
    this._$EO?.forEach((s) => s.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(t)), this.updated(t);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(t) {
    return !0;
  }
  update(t) {
    this._$Eq &&= this._$Eq.forEach((s) => this._$ET(s, this[s])), this._$EM();
  }
  updated(t) {
  }
  firstUpdated(t) {
  }
};
k.elementStyles = [], k.shadowRootOptions = { mode: "open" }, k[T("elementProperties")] = /* @__PURE__ */ new Map(), k[T("finalized")] = /* @__PURE__ */ new Map(), vt?.({ ReactiveElement: k }), (L.reactiveElementVersions ??= []).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const F = globalThis, X = (e) => e, R = F.trustedTypes, Q = R ? R.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, rt = "$lit$", $ = `lit$${Math.random().toFixed(9).slice(2)}$`, lt = "?" + $, wt = `<${lt}>`, x = document, E = () => x.createComment(""), P = (e) => e === null || typeof e != "object" && typeof e != "function", q = Array.isArray, xt = (e) => q(e) || typeof e?.[Symbol.iterator] == "function", z = `[ 	
\f\r]`, A = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, tt = /-->/g, et = />/g, v = RegExp(`>|${z}(?:([^\\s"'>=/]+)(${z}*=${z}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), st = /'/g, it = /"/g, ct = /^(?:script|style|textarea|title)$/i, kt = (e) => (t, ...s) => ({ _$litType$: e, strings: t, values: s }), l = kt(1), D = Symbol.for("lit-noChange"), h = Symbol.for("lit-nothing"), at = /* @__PURE__ */ new WeakMap(), w = x.createTreeWalker(x, 129);
function dt(e, t) {
  if (!q(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Q !== void 0 ? Q.createHTML(t) : t;
}
const Dt = (e, t) => {
  const s = e.length - 1, i = [];
  let a, n = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = A;
  for (let d = 0; d < s; d++) {
    const c = e[d];
    let m, y, r = -1, p = 0;
    for (; p < c.length && (o.lastIndex = p, y = o.exec(c), y !== null); ) p = o.lastIndex, o === A ? y[1] === "!--" ? o = tt : y[1] !== void 0 ? o = et : y[2] !== void 0 ? (ct.test(y[2]) && (a = RegExp("</" + y[2], "g")), o = v) : y[3] !== void 0 && (o = v) : o === v ? y[0] === ">" ? (o = a ?? A, r = -1) : y[1] === void 0 ? r = -2 : (r = o.lastIndex - y[2].length, m = y[1], o = y[3] === void 0 ? v : y[3] === '"' ? it : st) : o === it || o === st ? o = v : o === tt || o === et ? o = A : (o = v, a = void 0);
    const f = o === v && e[d + 1].startsWith("/>") ? " " : "";
    n += o === A ? c + wt : r >= 0 ? (i.push(m), c.slice(0, r) + rt + c.slice(r) + $ + f) : c + $ + (r === -2 ? d : f);
  }
  return [dt(e, n + (e[s] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), i];
};
class M {
  constructor({ strings: t, _$litType$: s }, i) {
    let a;
    this.parts = [];
    let n = 0, o = 0;
    const d = t.length - 1, c = this.parts, [m, y] = Dt(t, s);
    if (this.el = M.createElement(m, i), w.currentNode = this.el.content, s === 2 || s === 3) {
      const r = this.el.content.firstChild;
      r.replaceWith(...r.childNodes);
    }
    for (; (a = w.nextNode()) !== null && c.length < d; ) {
      if (a.nodeType === 1) {
        if (a.hasAttributes()) for (const r of a.getAttributeNames()) if (r.endsWith(rt)) {
          const p = y[o++], f = a.getAttribute(r).split($), b = /([.?@])?(.*)/.exec(p);
          c.push({ type: 1, index: n, name: b[2], strings: f, ctor: b[1] === "." ? At : b[1] === "?" ? Tt : b[1] === "@" ? Ct : W }), a.removeAttribute(r);
        } else r.startsWith($) && (c.push({ type: 6, index: n }), a.removeAttribute(r));
        if (ct.test(a.tagName)) {
          const r = a.textContent.split($), p = r.length - 1;
          if (p > 0) {
            a.textContent = R ? R.emptyScript : "";
            for (let f = 0; f < p; f++) a.append(r[f], E()), w.nextNode(), c.push({ type: 2, index: ++n });
            a.append(r[p], E());
          }
        }
      } else if (a.nodeType === 8) if (a.data === lt) c.push({ type: 2, index: n });
      else {
        let r = -1;
        for (; (r = a.data.indexOf($, r + 1)) !== -1; ) c.push({ type: 7, index: n }), r += $.length - 1;
      }
      n++;
    }
  }
  static createElement(t, s) {
    const i = x.createElement("template");
    return i.innerHTML = t, i;
  }
}
function S(e, t, s = e, i) {
  if (t === D) return t;
  let a = i !== void 0 ? s._$Co?.[i] : s._$Cl;
  const n = P(t) ? void 0 : t._$litDirective$;
  return a?.constructor !== n && (a?._$AO?.(!1), n === void 0 ? a = void 0 : (a = new n(e), a._$AT(e, s, i)), i !== void 0 ? (s._$Co ??= [])[i] = a : s._$Cl = a), a !== void 0 && (t = S(e, a._$AS(e, t.values), a, i)), t;
}
class St {
  constructor(t, s) {
    this._$AV = [], this._$AN = void 0, this._$AD = t, this._$AM = s;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(t) {
    const { el: { content: s }, parts: i } = this._$AD, a = (t?.creationScope ?? x).importNode(s, !0);
    w.currentNode = a;
    let n = w.nextNode(), o = 0, d = 0, c = i[0];
    for (; c !== void 0; ) {
      if (o === c.index) {
        let m;
        c.type === 2 ? m = new O(n, n.nextSibling, this, t) : c.type === 1 ? m = new c.ctor(n, c.name, c.strings, this, t) : c.type === 6 && (m = new Et(n, this, t)), this._$AV.push(m), c = i[++d];
      }
      o !== c?.index && (n = w.nextNode(), o++);
    }
    return w.currentNode = x, a;
  }
  p(t) {
    let s = 0;
    for (const i of this._$AV) i !== void 0 && (i.strings !== void 0 ? (i._$AI(t, i, s), s += i.strings.length - 2) : i._$AI(t[s])), s++;
  }
}
class O {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(t, s, i, a) {
    this.type = 2, this._$AH = h, this._$AN = void 0, this._$AA = t, this._$AB = s, this._$AM = i, this.options = a, this._$Cv = a?.isConnected ?? !0;
  }
  get parentNode() {
    let t = this._$AA.parentNode;
    const s = this._$AM;
    return s !== void 0 && t?.nodeType === 11 && (t = s.parentNode), t;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(t, s = this) {
    t = S(this, t, s), P(t) ? t === h || t == null || t === "" ? (this._$AH !== h && this._$AR(), this._$AH = h) : t !== this._$AH && t !== D && this._(t) : t._$litType$ !== void 0 ? this.$(t) : t.nodeType !== void 0 ? this.T(t) : xt(t) ? this.k(t) : this._(t);
  }
  O(t) {
    return this._$AA.parentNode.insertBefore(t, this._$AB);
  }
  T(t) {
    this._$AH !== t && (this._$AR(), this._$AH = this.O(t));
  }
  _(t) {
    this._$AH !== h && P(this._$AH) ? this._$AA.nextSibling.data = t : this.T(x.createTextNode(t)), this._$AH = t;
  }
  $(t) {
    const { values: s, _$litType$: i } = t, a = typeof i == "number" ? this._$AC(t) : (i.el === void 0 && (i.el = M.createElement(dt(i.h, i.h[0]), this.options)), i);
    if (this._$AH?._$AD === a) this._$AH.p(s);
    else {
      const n = new St(a, this), o = n.u(this.options);
      n.p(s), this.T(o), this._$AH = n;
    }
  }
  _$AC(t) {
    let s = at.get(t.strings);
    return s === void 0 && at.set(t.strings, s = new M(t)), s;
  }
  k(t) {
    q(this._$AH) || (this._$AH = [], this._$AR());
    const s = this._$AH;
    let i, a = 0;
    for (const n of t) a === s.length ? s.push(i = new O(this.O(E()), this.O(E()), this, this.options)) : i = s[a], i._$AI(n), a++;
    a < s.length && (this._$AR(i && i._$AB.nextSibling, a), s.length = a);
  }
  _$AR(t = this._$AA.nextSibling, s) {
    for (this._$AP?.(!1, !0, s); t !== this._$AB; ) {
      const i = X(t).nextSibling;
      X(t).remove(), t = i;
    }
  }
  setConnected(t) {
    this._$AM === void 0 && (this._$Cv = t, this._$AP?.(t));
  }
}
class W {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(t, s, i, a, n) {
    this.type = 1, this._$AH = h, this._$AN = void 0, this.element = t, this.name = s, this._$AM = a, this.options = n, i.length > 2 || i[0] !== "" || i[1] !== "" ? (this._$AH = Array(i.length - 1).fill(new String()), this.strings = i) : this._$AH = h;
  }
  _$AI(t, s = this, i, a) {
    const n = this.strings;
    let o = !1;
    if (n === void 0) t = S(this, t, s, 0), o = !P(t) || t !== this._$AH && t !== D, o && (this._$AH = t);
    else {
      const d = t;
      let c, m;
      for (t = n[0], c = 0; c < n.length - 1; c++) m = S(this, d[i + c], s, c), m === D && (m = this._$AH[c]), o ||= !P(m) || m !== this._$AH[c], m === h ? t = h : t !== h && (t += (m ?? "") + n[c + 1]), this._$AH[c] = m;
    }
    o && !a && this.j(t);
  }
  j(t) {
    t === h ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t ?? "");
  }
}
class At extends W {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(t) {
    this.element[this.name] = t === h ? void 0 : t;
  }
}
class Tt extends W {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(t) {
    this.element.toggleAttribute(this.name, !!t && t !== h);
  }
}
class Ct extends W {
  constructor(t, s, i, a, n) {
    super(t, s, i, a, n), this.type = 5;
  }
  _$AI(t, s = this) {
    if ((t = S(this, t, s, 0) ?? h) === D) return;
    const i = this._$AH, a = t === h && i !== h || t.capture !== i.capture || t.once !== i.once || t.passive !== i.passive, n = t !== h && (i === h || a);
    a && this.element.removeEventListener(this.name, this, i), n && this.element.addEventListener(this.name, this, t), this._$AH = t;
  }
  handleEvent(t) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, t) : this._$AH.handleEvent(t);
  }
}
class Et {
  constructor(t, s, i) {
    this.element = t, this.type = 6, this._$AN = void 0, this._$AM = s, this.options = i;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(t) {
    S(this, t);
  }
}
const Pt = F.litHtmlPolyfillSupport;
Pt?.(M, O), (F.litHtmlVersions ??= []).push("3.3.3");
const Mt = (e, t, s) => {
  const i = s?.renderBefore ?? t;
  let a = i._$litPart$;
  if (a === void 0) {
    const n = s?.renderBefore ?? null;
    i._$litPart$ = a = new O(t.insertBefore(E(), n), n, void 0, s ?? {});
  }
  return a._$AI(e), a;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const V = globalThis;
class C extends k {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const t = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= t.firstChild, t;
  }
  update(t) {
    const s = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t), this._$Do = Mt(s, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return D;
  }
}
C._$litElement$ = !0, C.finalized = !0, V.litElementHydrateSupport?.({ LitElement: C });
const Ot = V.litElementPolyfillSupport;
Ot?.({ LitElement: C });
(V.litElementVersions ??= []).push("4.2.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Nt = (e) => (t, s) => {
  s !== void 0 ? s.addInitializer(() => {
    customElements.define(e, t);
  }) : customElements.define(e, t);
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Ut = { attribute: !0, type: String, converter: H, reflect: !1, hasChanged: B }, Ht = (e = Ut, t, s) => {
  const { kind: i, metadata: a } = s;
  let n = globalThis.litPropertyMetadata.get(a);
  if (n === void 0 && globalThis.litPropertyMetadata.set(a, n = /* @__PURE__ */ new Map()), i === "setter" && ((e = Object.create(e)).wrapped = !0), n.set(s.name, e), i === "accessor") {
    const { name: o } = s;
    return { set(d) {
      const c = t.get.call(this);
      t.set.call(this, d), this.requestUpdate(o, c, e, !0, d);
    }, init(d) {
      return d !== void 0 && this.C(o, void 0, e, d), d;
    } };
  }
  if (i === "setter") {
    const { name: o } = s;
    return function(d) {
      const c = this[o];
      t.call(this, d), this.requestUpdate(o, c, e, !0, d);
    };
  }
  throw Error("Unsupported decorator location: " + i);
};
function Z(e) {
  return (t, s) => typeof s == "object" ? Ht(e, t, s) : ((i, a, n) => {
    const o = a.hasOwnProperty(n);
    return a.constructor.createProperty(n, i), o ? Object.getOwnPropertyDescriptor(a, n) : void 0;
  })(e, t, s);
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function g(e) {
  return Z({ ...e, state: !0, attribute: !1 });
}
const Rt = pt`
  :host {
    display: block;
    min-height: 100vh;
    background: var(--primary-background-color, #111);
    color: var(--primary-text-color, #fff);
    font-family: var(--paper-font-body1_-_font-family, Roboto, system-ui, sans-serif);
    box-sizing: border-box;
  }

  * {
    box-sizing: border-box;
  }

  /* Top app bar */
  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--app-header-background-color, var(--primary-color, #03a9f4));
    color: var(--app-header-text-color, #fff);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
  }

  .topbar-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    min-height: 56px;
  }

  .topbar-title {
    font-size: 1.2rem;
    font-weight: 500;
    flex: 1;
    margin: 0;
  }

  .icon-btn {
    background: transparent;
    border: none;
    color: inherit;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    opacity: 0.88;
    transition: background 0.15s, opacity 0.15s;
  }

  .icon-btn:hover,
  .icon-btn.active {
    background: rgba(255, 255, 255, 0.16);
    opacity: 1;
  }

  .tabs {
    display: flex;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }

  .tab {
    flex: 1;
    background: transparent;
    border: none;
    border-bottom: 3px solid transparent;
    color: inherit;
    opacity: 0.78;
    font-size: 0.9rem;
    font-weight: 500;
    padding: 10px 8px;
    cursor: pointer;
    transition: opacity 0.15s, border-color 0.15s;
  }

  .tab.active {
    opacity: 1;
    border-bottom-color: currentColor;
  }

  .container {
    max-width: 820px;
    margin: 0 auto;
    padding: 14px 12px 84px;
  }

  /* Action bars & buttons */
  .action-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.16));
    background: var(--card-background-color, #1e1e1e);
    color: var(--primary-text-color, #fff);
    border-radius: 10px;
    padding: 9px 13px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s, transform 0.08s;
  }

  .btn:active {
    transform: scale(0.98);
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--primary-color, #03a9f4);
    border-color: var(--primary-color, #03a9f4);
    color: #fff;
  }

  .btn-danger {
    color: var(--error-color, #ef5350);
    border-color: var(--error-color, #ef5350);
  }

  .btn-sm {
    padding: 5px 10px;
    font-size: 0.8rem;
    border-radius: 8px;
  }

  /* Cards */
  .card {
    background: var(--card-background-color, #1e1e1e);
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.1));
    border-radius: 14px;
    padding: 13px 14px;
    margin-bottom: 10px;
  }

  .day-card {
    cursor: pointer;
    transition: border-color 0.15s;
  }

  .day-card:hover {
    border-color: var(--primary-color, #03a9f4);
  }

  .day-card.today {
    border-color: var(--primary-color, #03a9f4);
    box-shadow: 0 0 0 1px var(--primary-color, #03a9f4);
  }

  .day-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }

  .day-label {
    font-size: 0.82rem;
    color: var(--secondary-text-color, #aaa);
    font-weight: 500;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .meal-title {
    font-size: 1.08rem;
    font-weight: 600;
    margin: 0 0 6px;
  }

  .meal-title.unplanned {
    color: var(--secondary-text-color, #999);
    font-style: italic;
    font-weight: 400;
  }

  .meal-sub {
    font-size: 0.8rem;
    color: var(--secondary-text-color, #aaa);
    margin-bottom: 6px;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(127, 127, 127, 0.16);
    color: var(--primary-text-color, #fff);
  }

  .chip-primary {
    background: var(--primary-color, #03a9f4);
    color: #fff;
  }

  .chip-ok {
    background: rgba(76, 175, 80, 0.22);
    color: var(--success-color, #66bb6a);
  }

  .chip-warn {
    background: rgba(255, 167, 38, 0.22);
    color: var(--warning-color, #ffa726);
  }

  .chip-muted {
    color: var(--secondary-text-color, #aaa);
  }

  /* Dishes list */
  .search-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
  }

  .input,
  .select {
    background: var(--card-background-color, #1e1e1e);
    color: var(--primary-text-color, #fff);
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.2));
    border-radius: 10px;
    padding: 9px 12px;
    font-size: 0.9rem;
    font-family: inherit;
  }

  .input:focus,
  .select:focus {
    outline: none;
    border-color: var(--primary-color, #03a9f4);
  }

  .dish-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .dish-info {
    flex: 1;
    min-width: 0;
  }

  .dish-row.resting {
    opacity: 0.58;
  }

  /* Toggle switch */
  .switch {
    position: relative;
    display: inline-block;
    width: 44px;
    height: 24px;
    flex-shrink: 0;
  }

  .switch input {
    opacity: 0;
    width: 0;
    height: 0;
  }

  .slider {
    position: absolute;
    inset: 0;
    cursor: pointer;
    background: rgba(127, 127, 127, 0.4);
    border-radius: 999px;
    transition: background 0.2s;
  }

  .slider::before {
    content: "";
    position: absolute;
    height: 18px;
    width: 18px;
    left: 3px;
    bottom: 3px;
    background: #fff;
    border-radius: 50%;
    transition: transform 0.2s;
  }

  .switch input:checked + .slider {
    background: var(--primary-color, #03a9f4);
  }

  .switch input:checked + .slider::before {
    transform: translateX(20px);
  }

  /* Modal / bottom sheet */
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    z-index: 50;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 12px;
  }

  @media (min-width: 640px) {
    .backdrop {
      align-items: center;
    }
  }

  .modal {
    background: var(--card-background-color, #1e1e1e);
    color: var(--primary-text-color, #fff);
    border-radius: 18px;
    width: 100%;
    max-width: 540px;
    max-height: 88vh;
    overflow-y: auto;
    padding: 18px 16px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .modal-title {
    font-size: 1.1rem;
    font-weight: 600;
    margin: 0;
  }

  .field {
    margin-bottom: 14px;
  }

  .field label {
    display: block;
    font-size: 0.82rem;
    color: var(--secondary-text-color, #aaa);
    margin-bottom: 6px;
    font-weight: 500;
  }

  .chip-picker {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .pick-chip {
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.2));
    background: transparent;
    color: var(--primary-text-color, #fff);
    border-radius: 999px;
    padding: 5px 11px;
    font-size: 0.8rem;
    cursor: pointer;
    text-transform: capitalize;
  }

  .pick-chip.selected {
    background: var(--primary-color, #03a9f4);
    border-color: var(--primary-color, #03a9f4);
    color: #fff;
  }

  .suggestion-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 10px;
    border-radius: 10px;
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.1));
    margin-bottom: 6px;
    cursor: pointer;
  }

  .suggestion-row:hover {
    border-color: var(--primary-color, #03a9f4);
  }

  .section-title {
    font-size: 0.95rem;
    font-weight: 600;
    margin: 16px 0 8px;
    color: var(--secondary-text-color, #bbb);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .rule-row {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 8px;
    align-items: center;
    margin-bottom: 8px;
  }

  @media (max-width: 500px) {
    .rule-row {
      grid-template-columns: 90px 1fr;
    }
  }

  .toast {
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: #2e7d32;
    color: #fff;
    padding: 10px 18px;
    border-radius: 999px;
    font-size: 0.875rem;
    font-weight: 500;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
    z-index: 100;
  }

  .empty {
    text-align: center;
    padding: 32px 16px;
    color: var(--secondary-text-color, #aaa);
  }
`, Lt = [
  "chicken",
  "beef",
  "pork",
  "sausages",
  "lamb",
  "duck",
  "fish",
  "veggie",
  "none"
], Wt = [
  "chips",
  "roast potatoes",
  "new potatoes",
  "potato slices",
  "mash",
  "croquettes",
  "pasta",
  "noodles",
  "rice",
  "pastry",
  "bread",
  "garlic bread",
  "none"
], zt = [
  "Soft Drink",
  "Beer",
  "White Wine",
  "Red Wine",
  "Any Wine",
  "Cocktails"
], It = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday"
], U = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function nt(e) {
  const t = [...new Set(e)].sort((s, i) => s - i);
  return t.length === 7 ? "Every day" : t.length === 0 ? "None" : t.length >= 3 && t[t.length - 1] - t[0] === t.length - 1 ? `${U[t[0]]}–${U[t[t.length - 1]]}` : t.map((s) => U[s]).join(", ");
}
var jt = Object.defineProperty, Bt = Object.getOwnPropertyDescriptor, _ = (e, t, s, i) => {
  for (var a = i > 1 ? void 0 : i ? Bt(t, s) : t, n = e.length - 1, o; n >= 0; n--)
    (o = e[n]) && (a = (i ? o(t, s, a) : o(a)) || a);
  return i && a && jt(t, s, a), a;
};
let u = class extends C {
  constructor() {
    super(...arguments), this.narrow = !1, this._snapshot = null, this._tab = "plan", this._loading = !0, this._busy = !1, this._toast = null, this._dishSearch = "", this._dishFilter = "all", this._editingDish = null, this._isNewDish = !1, this._selectedDate = null, this._suggestions = [], this._includeOtherSlots = !1, this._swapTargetDate = "", this._manualPickDishId = "", this._customMealText = "", this._actualCustomText = "", this._bumpToTomorrow = !0, this._takeawayAsUnplanned = !1, this._draftRules = [], this._draftTargets = {
      min_fish_per_week: 1,
      max_wildcards_per_week: 1,
      min_repeat_gap_days: 14,
      protein_repeat_gaps: { sausages: 7 }
    }, this._importCalendarEntity = "", this._importDays = 35, this._importSchedule = !1, this._unsub = null, this._toastTimer = null;
  }
  connectedCallback() {
    super.connectedCallback(), this._subscribe();
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._unsub && (this._unsub(), this._unsub = null), this._toastTimer && window.clearTimeout(this._toastTimer);
  }
  updated(e) {
    e.has("hass") && this.hass && !this._unsub && !this._snapshot && this._subscribe();
  }
  async _subscribe() {
    if (!(!this.hass?.connection || this._unsub)) {
      this._loading = !0;
      try {
        const e = await this.hass.callWS({
          type: "meal_planner/get_state"
        });
        this._applySnapshot(e), this._unsub = await this.hass.connection.subscribeMessage(
          (t) => this._applySnapshot(t),
          { type: "meal_planner/subscribe" }
        );
      } catch (e) {
        console.error("Failed to connect to meal_planner WebSocket:", e), this._showToast("Failed to load Meal Planner");
      } finally {
        this._loading = !1;
      }
    }
  }
  _applySnapshot(e) {
    if (this._snapshot = e, this._draftRules = e.day_rules.map((t) => ({ ...t })), this._draftTargets = {
      ...e.weekly_targets,
      protein_repeat_gaps: {
        sausages: 7,
        ...e.weekly_targets.protein_repeat_gaps ?? {}
      }
    }, !this._importCalendarEntity) {
      const t = this._availableCalendars(), s = t.find((i) => i.includes("menu") && i !== e.settings.calendar_entity);
      this._importCalendarEntity = s || t[0] || "";
    }
  }
  _showToast(e) {
    this._toast = e, this._toastTimer && window.clearTimeout(this._toastTimer), this._toastTimer = window.setTimeout(() => {
      this._toast = null;
    }, 3e3);
  }
  _availableCalendars() {
    return this.hass?.states ? Object.keys(this.hass.states).filter((e) => e.startsWith("calendar.")).sort() : [];
  }
  _dishMap() {
    const e = /* @__PURE__ */ new Map();
    for (const t of this._snapshot?.dishes ?? [])
      e.set(t.id, t);
    return e;
  }
  _addDays(e, t) {
    const [s, i, a] = e.split("-").map(Number);
    return new Date(Date.UTC(s, i - 1, a + t)).toISOString().slice(0, 10);
  }
  _formatDateHeading(e) {
    const [t, s, i] = e.split("-").map(Number), a = new Date(Date.UTC(t, s - 1, i)), n = a.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }), o = a.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC"
    });
    return { weekday: n, shortDate: o };
  }
  _entryDisplayTitle(e, t) {
    return e ? e.status === "skipped" ? e.actual_custom_text || null : e.actual_custom_text ? e.actual_custom_text : e.actual_dish_id ? t.get(e.actual_dish_id)?.name ?? null : e.planned_custom_text ? e.planned_custom_text : e.planned_dish_id ? t.get(e.planned_dish_id)?.name ?? null : null : null;
  }
  _entryDish(e, t) {
    if (!e || e.status === "skipped") return null;
    const s = e.actual_dish_id || (e.actual_custom_text ? null : e.planned_dish_id);
    return s ? t.get(s) ?? null : null;
  }
  // --- Actions ---
  async _generatePlan(e) {
    if (!(!this._snapshot || this._busy)) {
      this._busy = !0;
      try {
        const t = await this.hass.callWS({
          type: "meal_planner/generate_plan",
          start_date: this._snapshot.today,
          days: this._snapshot.horizon_days,
          overwrite_unlocked: e
        });
        this._showToast(
          t.modified_dates.length ? `Planned ${t.modified_dates.length} day(s)` : "All days already planned or locked"
        );
      } finally {
        this._busy = !1;
      }
    }
  }
  async _syncCalendar() {
    if (!this._busy) {
      this._busy = !0;
      try {
        const e = await this.hass.callWS({
          type: "meal_planner/sync_calendar"
        });
        this._showToast(
          `Synced: ${e.created} new, ${e.updated} updated, ${e.deleted} removed`
        );
      } finally {
        this._busy = !1;
      }
    }
  }
  async _openDayModal(e) {
    this._selectedDate = e, this._includeOtherSlots = !1, this._swapTargetDate = "", this._manualPickDishId = "";
    const t = this._snapshot?.entries[e];
    this._customMealText = t?.planned_custom_text ?? "", this._actualCustomText = t?.actual_custom_text ?? "", this._bumpToTomorrow = !0, this._takeawayAsUnplanned = !1, await this._loadSuggestions(e, !1);
  }
  async _loadSuggestions(e, t) {
    const s = await this.hass.callWS({
      type: "meal_planner/suggest_swaps",
      date: e,
      include_other_slots: t
    });
    this._suggestions = s.suggestions;
  }
  async _pickDishForSelectedDay(e) {
    this._selectedDate && (await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: this._selectedDate,
      dish_id: e,
      locked: !0
    }), this._selectedDate = null, this._showToast("Meal updated"));
  }
  async _setCustomMeal() {
    !this._selectedDate || !this._customMealText.trim() || (await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: this._selectedDate,
      custom_text: this._customMealText.trim(),
      locked: !0
    }), this._selectedDate = null, this._showToast("Custom meal saved"));
  }
  async _toggleLock(e, t) {
    await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: e,
      locked: !t
    }), this._showToast(t ? "Day unlocked" : "Day locked");
  }
  async _clearSelectedDay() {
    this._selectedDate && (await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: this._selectedDate,
      clear: !0
    }), this._selectedDate = null, this._showToast("Day cleared"));
  }
  async _swapSelectedWithOther() {
    !this._selectedDate || !this._swapTargetDate || (await this.hass.callWS({
      type: "meal_planner/swap_days",
      date_a: this._selectedDate,
      date_b: this._swapTargetDate
    }), this._selectedDate = null, this._showToast("Swapped days"));
  }
  async _markEaten(e) {
    await this.hass.callWS({
      type: "meal_planner/log_actual",
      date: e,
      status: "eaten"
    }), this._showToast("Marked as eaten");
  }
  async _undoEaten(e) {
    await this.hass.callWS({
      type: "meal_planner/log_actual",
      date: e,
      status: "planned",
      actual_dish_id: null,
      actual_custom_text: null
    }), this._showToast("Reset to planned");
  }
  async _logDifferentMeal() {
    !this._selectedDate || !this._actualCustomText.trim() || (await this.hass.callWS({
      type: "meal_planner/log_actual",
      date: this._selectedDate,
      status: "swapped",
      actual_custom_text: this._actualCustomText.trim(),
      bump_planned_to_next_day: this._bumpToTomorrow
    }), this._selectedDate = null, this._showToast(
      this._bumpToTomorrow ? "Logged & bumped planned meal to next available day" : "Actual meal logged"
    ));
  }
  // --- Dish CRUD ---
  async _pickTakeawayForSelectedDay(e) {
    this._selectedDate && (this._takeawayAsUnplanned ? (await this.hass.callWS({
      type: "meal_planner/log_actual",
      date: this._selectedDate,
      status: "swapped",
      actual_dish_id: e.id,
      bump_planned_to_next_day: this._bumpToTomorrow
    }), this._selectedDate = null, this._showToast(
      this._bumpToTomorrow ? `Logged ${e.name} & bumped planned meal to next available day` : `Logged ${e.name}`
    )) : (await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: this._selectedDate,
      dish_id: e.id,
      locked: !0
    }), this._selectedDate = null, this._showToast(`Planned ${e.name}`)));
  }
  _openNewDishModal() {
    this._isNewDish = !0, this._editingDish = {
      id: "",
      name: "",
      proteins: ["none"],
      starches: ["none"],
      drinks: [],
      category: this._dishFilter === "takeaway" ? "takeaway" : "home",
      allowed_days: [1, 2, 3, 4],
      allow_bank_holidays: !0,
      is_wildcard: !1,
      seasons: ["all"],
      active: !0,
      notes: ""
    };
  }
  _openEditDishModal(e) {
    this._isNewDish = !1, this._editingDish = {
      ...e,
      proteins: [...e.proteins],
      starches: [...e.starches],
      drinks: [...e.drinks ?? []],
      category: e.category === "takeaway" ? "takeaway" : "home",
      allowed_days: [...e.allowed_days],
      allow_bank_holidays: e.allow_bank_holidays ?? !0,
      seasons: [...e.seasons]
    };
  }
  _toggleDrink(e, t) {
    return e.includes(t) ? e.filter((s) => s !== t) : [...e, t];
  }
  _toggleAllowedDay(e, t) {
    const s = e.includes(t) ? e.filter((i) => i !== t) : [...e, t].sort((i, a) => i - a);
    return s.length ? s : [t];
  }
  _toggleChip(e, t, s = !0) {
    if (s && t === "none")
      return ["none"];
    const i = e.filter((n) => n !== "none"), a = i.includes(t) ? i.filter((n) => n !== t) : [...i, t];
    return a.length ? a : s ? ["none"] : [t];
  }
  async _saveEditingDish() {
    !this._editingDish || !this._editingDish.name.trim() || (await this.hass.callWS({
      type: "meal_planner/save_dish",
      dish_id: this._editingDish.id || null,
      name: this._editingDish.name.trim(),
      proteins: this._editingDish.proteins,
      starches: this._editingDish.starches,
      drinks: this._editingDish.drinks,
      category: this._editingDish.category,
      allowed_days: this._editingDish.allowed_days,
      allow_bank_holidays: this._editingDish.allow_bank_holidays,
      is_wildcard: this._editingDish.is_wildcard,
      seasons: this._editingDish.seasons,
      active: this._editingDish.active,
      notes: this._editingDish.notes
    }), this._editingDish = null, this._showToast("Dish saved"));
  }
  _cloneEditingDish() {
    this._editingDish && (this._isNewDish = !0, this._editingDish = {
      ...this._editingDish,
      id: "",
      name: `${this._editingDish.name} (Copy)`,
      proteins: [...this._editingDish.proteins],
      starches: [...this._editingDish.starches],
      drinks: [...this._editingDish.drinks ?? []],
      allowed_days: [...this._editingDish.allowed_days],
      seasons: [...this._editingDish.seasons]
    }, this._showToast("Cloned — rename and tap Save Dish"));
  }
  async _deleteEditingDish() {
    this._editingDish?.id && (await this.hass.callWS({
      type: "meal_planner/delete_dish",
      dish_id: this._editingDish.id
    }), this._editingDish = null, this._showToast("Dish deleted"));
  }
  async _toggleDishActive(e, t) {
    await this.hass.callWS({
      type: "meal_planner/toggle_dish",
      dish_id: e.id,
      active: t
    });
  }
  // --- Rules & Import ---
  async _saveRules() {
    await this.hass.callWS({
      type: "meal_planner/save_rules",
      day_rules: this._draftRules,
      weekly_targets: this._draftTargets
    }), this._showToast("Rules saved");
  }
  async _importFromCalendar() {
    if (!(!this._importCalendarEntity || this._busy)) {
      this._busy = !0;
      try {
        const e = await this.hass.callWS({
          type: "meal_planner/import_calendar",
          source_calendar_entity: this._importCalendarEntity,
          days: this._importDays,
          import_schedule: this._importSchedule
        });
        this._showToast(
          `Imported ${e.dishes_added} new dish(es) (${e.dishes_existing} already existed)`
        ), this._tab = "dishes";
      } finally {
        this._busy = !1;
      }
    }
  }
  // --- Rendering ---
  render() {
    return l`
      <div class="topbar">
        <div class="topbar-row">
          <ha-menu-button .hass=${this.hass} .narrow=${this.narrow}></ha-menu-button>
          <h1 class="topbar-title">Meal Planner</h1>
          <button
            class="icon-btn ${this._tab === "settings" ? "active" : ""}"
            title="Rules & Settings"
            aria-label="Rules & Settings"
            @click=${() => this._tab = this._tab === "settings" ? "plan" : "settings"}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <path d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z" />
            </svg>
          </button>
        </div>
        <div class="tabs">
          <button
            class="tab ${this._tab === "plan" ? "active" : ""}"
            @click=${() => this._tab = "plan"}
          >
            Plan
          </button>
          <button
            class="tab ${this._tab === "dishes" ? "active" : ""}"
            @click=${() => this._tab = "dishes"}
          >
            Dishes (${this._snapshot?.dishes.length ?? 0})
          </button>
          <button
            class="tab ${this._tab === "history" ? "active" : ""}"
            @click=${() => this._tab = "history"}
          >
            History
          </button>
        </div>
      </div>

      <div class="container">
        ${this._loading || !this._snapshot ? l`<div class="empty">Loading Meal Planner...</div>` : this._tab === "plan" ? this._renderPlanTab() : this._tab === "dishes" ? this._renderDishesTab() : this._tab === "history" ? this._renderHistoryTab() : this._renderSettingsTab()}
      </div>

      ${this._selectedDate ? this._renderDayModal() : h}
      ${this._editingDish ? this._renderDishModal() : h}
      ${this._toast ? l`<div class="toast">${this._toast}</div>` : h}
    `;
  }
  _renderPlanTab() {
    const e = this._snapshot, t = this._dishMap(), s = [];
    for (let i = 0; i < e.horizon_days; i++)
      s.push(this._addDays(e.today, i));
    return l`
      <div class="action-bar">
        <button
          class="btn btn-primary"
          ?disabled=${this._busy || e.dishes.length === 0}
          @click=${() => this._generatePlan(!1)}
        >
          Fill Blank Days
        </button>
        <button
          class="btn"
          ?disabled=${this._busy || e.dishes.length === 0}
          @click=${() => this._generatePlan(!0)}
        >
          Re-roll Unlocked
        </button>
        ${e.settings.calendar_entity ? l`
              <button
                class="btn"
                ?disabled=${this._busy}
                @click=${() => this._syncCalendar()}
              >
                Sync Calendar
              </button>
            ` : h}
      </div>

      ${e.dishes.length === 0 ? l`
            <div class="card empty">
              <p>Your dish library is empty.</p>
              <button
                class="btn btn-primary"
                @click=${() => this._tab = "settings"}
              >
                Import from Existing Calendar
              </button>
              <button
                class="btn"
                style="margin-left: 8px;"
                @click=${() => {
      this._tab = "dishes", this._openNewDishModal();
    }}
              >
                + Add Dish
              </button>
            </div>
          ` : h}

      ${s.map((i, a) => {
      const n = e.entries[i], o = this._entryDisplayTitle(n, t), d = this._entryDish(n, t), c = e.warnings[i] ?? [], { weekday: m, shortDate: y } = this._formatDateHeading(i), r = a === 0, p = e.holidays?.[i] ?? null, f = n && n.status === "swapped" && n.planned_dish_id && n.planned_dish_id !== n.actual_dish_id ? t.get(n.planned_dish_id)?.name : null;
      return l`
          <div
            class="card day-card ${r ? "today" : ""}"
            @click=${() => this._openDayModal(i)}
          >
            <div class="day-header">
              <div class="day-label">
                <span>${m}, ${y}</span>
                ${r ? l`<span class="chip chip-primary">Today</span>` : h}
                ${p ? l`<span class="chip chip-ok">Bank Hol: ${p}</span>` : h}
                ${n?.locked ? l`<span class="chip chip-muted">Locked</span>` : h}
              </div>
              <div class="chips">
                ${n?.status === "eaten" ? l`<span class="chip chip-ok">Eaten</span>` : n?.status === "swapped" ? l`<span class="chip chip-ok">Swapped</span>` : n?.status === "skipped" ? l`<span class="chip chip-muted">Skipped</span>` : h}
              </div>
            </div>

            <div class="meal-title ${o ? "" : "unplanned"}">
              ${o || "Tap to plan a meal"}
            </div>

            ${f ? l`<div class="meal-sub">Originally planned: ${f}</div>` : h}

            <div class="chips">
              ${d ? [
        ...d.category === "takeaway" ? [l`<span class="chip chip-primary">Takeaway / Out</span>`] : [],
        ...d.proteins.filter((b) => b !== "none").map((b) => l`<span class="chip">${b}</span>`),
        ...d.starches.filter((b) => b !== "none").map((b) => l`<span class="chip">${b}</span>`),
        ...(d.drinks ?? []).map(
          (b) => l`<span class="chip">${b}</span>`
        )
      ] : h}
              ${c.map((b) => l`<span class="chip chip-warn">⚠ ${b}</span>`)}
            </div>
          </div>
        `;
    })}
    `;
  }
  _renderDishesTab() {
    const e = this._snapshot, t = this._dishSearch.trim().toLowerCase(), s = e.dishes.filter((i) => !(this._dishFilter === "active" && (!i.active || i.category === "takeaway") || this._dishFilter === "resting" && (i.active || i.category === "takeaway") || this._dishFilter === "takeaway" && i.category !== "takeaway" || t && !`${i.name} ${i.category} ${i.proteins.join(" ")} ${i.starches.join(" ")} ${(i.drinks ?? []).join(" ")} ${nt(i.allowed_days)} ${i.is_wildcard ? "wildcard" : ""}`.toLowerCase().includes(t)));
    return l`
      <div class="search-row">
        <input
          class="input"
          style="flex: 1; min-width: 180px;"
          type="search"
          placeholder="Search dishes, meat, starch..."
          .value=${this._dishSearch}
          @input=${(i) => this._dishSearch = i.target.value}
        />
        <button class="btn btn-primary" @click=${() => this._openNewDishModal()}>
          + Add Dish
        </button>
      </div>

      <div class="action-bar">
        ${["all", "active", "resting", "takeaway"].map(
      (i) => l`
            <button
              class="btn btn-sm ${this._dishFilter === i ? "btn-primary" : ""}"
              @click=${() => this._dishFilter = i}
            >
              ${i === "all" ? "All" : i === "active" ? "Home Active" : i === "resting" ? "Non-rota" : "Takeaway / Out"}
            </button>
          `
    )}
      </div>

      ${s.length === 0 ? l`<div class="empty">No dishes match your filter.</div>` : s.map((i) => {
      const a = i.stats?.days_since, n = i.category === "takeaway";
      return l`
              <div class="card dish-row ${i.active ? "" : "resting"}">
                <div class="dish-info" style="cursor: pointer;" @click=${() => this._openEditDishModal(i)}>
                  <div class="meal-title" style="margin-bottom: 4px;">${i.name}</div>
                  <div class="chips">
                    ${n ? l`<span class="chip chip-primary">Takeaway / Out</span>` : h}
                    ${i.proteins.filter((o) => o !== "none").map((o) => l`<span class="chip">${o}</span>`)}
                    ${i.starches.filter((o) => o !== "none").map((o) => l`<span class="chip">${o}</span>`)}
                    ${(i.drinks ?? []).map(
        (o) => l`<span class="chip">${o}</span>`
      )}
                    ${n ? h : l`<span class="chip chip-muted">${nt(i.allowed_days)}</span>`}
                    ${!n && i.allow_bank_holidays ? l`<span class="chip chip-muted">Bank Hol</span>` : h}
                    ${i.is_wildcard ? l`<span class="chip chip-muted">Wildcard</span>` : h}
                    ${a != null ? l`<span class="chip chip-muted">${a}d ago</span>` : h}
                  </div>
                </div>
                <label
                  class="switch"
                  title=${i.active ? "Active in rotation" : "Non-rota (paused)"}
                  @click=${(o) => o.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    .checked=${i.active}
                    @change=${(o) => this._toggleDishActive(i, o.target.checked)}
                  />
                  <span class="slider"></span>
                </label>
              </div>
            `;
    })}
    `;
  }
  _renderHistoryTab() {
    const e = this._snapshot, t = this._dishMap(), s = [];
    for (let i = 0; i <= 30; i++) {
      const a = this._addDays(e.today, -i), n = e.entries[a];
      n && (i === 0 && n.status !== "eaten" && n.status !== "swapped" || s.push(a));
    }
    return l`
      <div class="section-title" style="margin-top: 2px;">Recent History (tap any day to edit or confirm)</div>
      ${s.length === 0 ? l`<div class="card empty">No past meals logged yet.</div>` : s.map((i) => {
      const a = e.entries[i], n = this._entryDisplayTitle(a, t) || "Skipped", { weekday: o, shortDate: d } = this._formatDateHeading(i), c = a.status === "eaten" || a.status === "swapped" ? "chip-ok" : a.status === "planned" ? "chip-warn" : "chip-muted", m = a.status === "planned" ? "unconfirmed" : a.status === "swapped" ? "swapped (eaten)" : a.status;
      return l`
              <div
                class="card day-card day-header"
                style="margin-bottom: 6px;"
                @click=${() => this._openDayModal(i)}
              >
                <span><strong>${o}, ${d}</strong> — ${n}</span>
                <span class="chip ${c}">${m}</span>
              </div>
            `;
    })}
    `;
  }
  _renderSettingsTab() {
    const e = this._snapshot, t = this._availableCalendars();
    return l`
      <div class="section-title" style="margin-top: 2px;">Day-of-Week Pinned Meals</div>
      <div class="card">
        ${this._draftRules.map((s, i) => l`
          <div class="rule-row">
            <strong>${It[s.weekday]}</strong>
            <select
              class="select"
              .value=${s.pinned_dish_id ?? ""}
              @change=${(a) => {
      const n = a.target.value || null, o = [...this._draftRules];
      o[i] = { ...s, pinned_dish_id: n }, this._draftRules = o;
    }}
            >
              <option value="">Rotate from allowed dishes</option>
              ${e.dishes.map(
      (a) => l`<option value=${a.id} ?selected=${s.pinned_dish_id === a.id}>
                    Pin: ${a.name}
                  </option>`
    )}
            </select>
          </div>
        `)}

        <div class="section-title" style="margin-top: 14px;">Weekly Balance Targets</div>
        <div class="rule-row">
          <span>Min Fish/wk</span>
          <input
            class="input"
            type="number"
            min="0"
            max="7"
            .value=${String(this._draftTargets.min_fish_per_week)}
            @input=${(s) => this._draftTargets = {
      ...this._draftTargets,
      min_fish_per_week: Number(s.target.value)
    }}
          />
        </div>
        <div class="rule-row">
          <span>Max Wildcards</span>
          <input
            class="input"
            type="number"
            min="0"
            max="7"
            .value=${String(this._draftTargets.max_wildcards_per_week)}
            @input=${(s) => this._draftTargets = {
      ...this._draftTargets,
      max_wildcards_per_week: Number(s.target.value)
    }}
          />
        </div>
        <div class="rule-row">
          <span>Repeat Gap (d)</span>
          <input
            class="input"
            type="number"
            min="1"
            max="60"
            .value=${String(this._draftTargets.min_repeat_gap_days)}
            @input=${(s) => this._draftTargets = {
      ...this._draftTargets,
      min_repeat_gap_days: Number(s.target.value)
    }}
          />
        </div>
        <div class="rule-row">
          <span>Sausages Gap (d)</span>
          <input
            class="input"
            type="number"
            min="0"
            max="60"
            .value=${String(this._draftTargets.protein_repeat_gaps?.sausages ?? 7)}
            @input=${(s) => this._draftTargets = {
      ...this._draftTargets,
      protein_repeat_gaps: {
        ...this._draftTargets.protein_repeat_gaps ?? {},
        sausages: Number(s.target.value)
      }
    }}
          />
        </div>

        <div style="margin-top: 12px;">
          <button class="btn btn-primary" @click=${() => this._saveRules()}>
            Save Rules
          </button>
        </div>
      </div>

      <div class="section-title">Calendar Sync</div>
      <div class="card">
        <div class="meal-sub">
          Target calendar:
          <strong>${e.settings.calendar_entity || "Not configured (set in HA Integration Options)"}</strong>
        </div>
        <div class="meal-sub">
          Bank holidays calendar:
          <strong>${e.settings.holiday_calendar_entity || "Not configured (set in HA Integration Options)"}</strong>
        </div>
        <div class="meal-sub">
          Event time: ${e.settings.event_start_time} – ${e.settings.event_end_time}
        </div>
        <div class="meal-sub">
          Last synced: ${e.settings.last_calendar_sync ? new Date(e.settings.last_calendar_sync).toLocaleString("en-GB") : "Never"}
        </div>
        ${e.settings.calendar_entity ? l`
              <button class="btn" ?disabled=${this._busy} @click=${() => this._syncCalendar()}>
                Sync Now
              </button>
            ` : h}
      </div>

      <details class="card" style="margin-top: 14px;">
        <summary style="cursor: pointer; font-weight: 500; color: var(--secondary-text-color, #aaa);">
          One-off Migration: Import Dishes from Calendar
        </summary>
        <div style="margin-top: 12px;">
          <div class="field">
            <label>Source Home Assistant Calendar</label>
            <select
              class="select"
              style="width: 100%;"
              .value=${this._importCalendarEntity}
              @change=${(s) => this._importCalendarEntity = s.target.value}
            >
              ${t.map(
      (s) => l`<option value=${s} ?selected=${s === this._importCalendarEntity}>${s}</option>`
    )}
            </select>
          </div>
          <div class="action-bar" style="align-items: center; margin-bottom: 10px;">
            <label style="font-size: 0.85rem; display: flex; align-items: center; gap: 6px;">
              <input
                type="checkbox"
                .checked=${this._importSchedule}
                @change=${(s) => this._importSchedule = s.target.checked}
              />
              Also import upcoming schedule dates
            </label>
          </div>
          <button
            class="btn btn-primary"
            ?disabled=${this._busy || !this._importCalendarEntity}
            @click=${() => this._importFromCalendar()}
          >
            Import Dishes (Next ${this._importDays} Days)
          </button>
        </div>
      </details>
    `;
  }
  _renderDayModal() {
    const e = this._selectedDate, t = this._snapshot, s = t.entries[e], i = this._dishMap(), { weekday: a, shortDate: n } = this._formatDateHeading(e), o = this._entryDisplayTitle(s, i) || "Unplanned", d = e > t.today, c = s?.status === "eaten", m = s?.status === "swapped", y = [];
    for (let r = 0; r < t.horizon_days; r++) {
      const p = this._addDays(t.today, r);
      p !== e && y.push(p);
    }
    return l`
      <div class="backdrop" @click=${() => this._selectedDate = null}>
        <div class="modal" @click=${(r) => r.stopPropagation()}>
          <div class="modal-header">
            <h2 class="modal-title">${a}, ${n}</h2>
            <button class="btn btn-sm" @click=${() => this._selectedDate = null}>Close</button>
          </div>

          <div class="meal-sub">Current: <strong>${o}</strong></div>

          <div class="action-bar">
            ${c || m ? l`
                  <button
                    class="btn btn-sm"
                    style="background: rgba(76, 175, 80, 0.22); border-color: var(--success-color, #66bb6a); color: var(--success-color, #66bb6a);"
                    @click=${() => this._undoEaten(e)}
                  >
                    ${m ? "Swapped ✓ (Undo)" : "Eaten ✓ (Undo)"}
                  </button>
                ` : d ? h : l`
                    <button class="btn btn-sm" @click=${() => this._markEaten(e)}>
                      Mark as Eaten
                    </button>
                  `}
            <button
              class="btn btn-sm"
              @click=${() => this._toggleLock(e, !!s?.locked)}
            >
              ${s?.locked ? "Unlock" : "Lock"}
            </button>
            <button class="btn btn-sm btn-danger" @click=${() => this._clearSelectedDay()}>
              Skip / Clear
            </button>
          </div>

          <div class="section-title">Pick Any Dish</div>
          <div class="search-row" style="margin-bottom: 12px;">
            <select
              class="select"
              style="flex: 1;"
              .value=${this._manualPickDishId}
              @change=${(r) => this._manualPickDishId = r.target.value}
            >
              <option value="">Choose any dish from your library...</option>
              ${t.dishes.map(
      (r) => l`<option value=${r.id}>
                    ${r.name}${r.active ? "" : " (Non-rota)"}${r.category === "takeaway" ? " [Takeaway]" : ""}
                  </option>`
    )}
            </select>
            <button
              class="btn btn-sm btn-primary"
              ?disabled=${!this._manualPickDishId}
              @click=${() => this._pickDishForSelectedDay(this._manualPickDishId)}
            >
              Set
            </button>
          </div>

          <div class="section-title">Smart Suggestions</div>
          <div class="action-bar" style="margin-bottom: 8px;">
            <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px;">
              <input
                type="checkbox"
                .checked=${this._includeOtherSlots}
                @change=${(r) => {
      this._includeOtherSlots = r.target.checked, this._loadSuggestions(e, this._includeOtherSlots);
    }}
              />
              Show dishes from all days
            </label>
          </div>

          <div style="max-height: 220px; overflow-y: auto; margin-bottom: 12px;">
            ${this._suggestions.length === 0 ? l`<div class="meal-sub">No active suggestions available.</div>` : this._suggestions.map(
      (r) => l`
                    <div
                      class="suggestion-row"
                      @click=${() => this._pickDishForSelectedDay(r.dish_id)}
                    >
                      <div>
                        <strong>${r.name}</strong>
                        <div class="chips" style="margin-top: 3px;">
                          ${r.warnings.length === 0 ? l`<span class="chip chip-ok">Fits rules</span>` : r.warnings.map((p) => l`<span class="chip chip-warn">⚠ ${p}</span>`)}
                          ${r.days_since_last !== null ? l`<span class="chip chip-muted">${r.days_since_last}d ago</span>` : l`<span class="chip chip-muted">New</span>`}
                        </div>
                      </div>
                      <span class="btn btn-sm">Pick</span>
                    </div>
                  `
    )}
          </div>

          <div class="section-title">Takeaway / Eating Out</div>
          ${(() => {
      const r = t.dishes.filter(
        (p) => p.category === "takeaway" && p.active
      );
      return r.length ? l`
              <div class="action-bar" style="margin-bottom: 8px; flex-direction: column; align-items: flex-start; gap: 4px;">
                <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px;">
                  <input
                    type="checkbox"
                    .checked=${this._takeawayAsUnplanned}
                    @change=${(p) => this._takeawayAsUnplanned = p.target.checked}
                  />
                  Unplanned substitution (log instead of replacing plan)
                </label>
                ${this._takeawayAsUnplanned ? l`
                      <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px; margin-left: 18px;">
                        <input
                          type="checkbox"
                          .checked=${this._bumpToTomorrow}
                          @change=${(p) => this._bumpToTomorrow = p.target.checked}
                        />
                        Bump planned meal (${o}) to next available day
                      </label>
                    ` : h}
              </div>
              <div class="chip-picker" style="margin-bottom: 12px;">
                ${r.map(
        (p) => l`
                    <button
                      class="pick-chip"
                      style="text-transform: none;"
                      @click=${() => this._pickTakeawayForSelectedDay(p)}
                    >
                      ${p.name}
                    </button>
                  `
      )}
              </div>
            ` : l`<div class="meal-sub">No takeaway / eating out options yet. Add them in the Dishes tab.</div>`;
    })()}

          <div class="section-title">Swap With Another Day</div>
          <div class="search-row">
            <select
              class="select"
              style="flex: 1;"
              .value=${this._swapTargetDate}
              @change=${(r) => this._swapTargetDate = r.target.value}
            >
              <option value="">Choose a day to swap with...</option>
              ${y.map((r) => {
      const p = this._formatDateHeading(r), f = this._entryDisplayTitle(t.entries[r], i) || "Unplanned";
      return l`<option value=${r}>${p.weekday} ${p.shortDate} — ${f}</option>`;
    })}
            </select>
            <button
              class="btn btn-sm btn-primary"
              ?disabled=${!this._swapTargetDate}
              @click=${() => this._swapSelectedWithOther()}
            >
              Swap
            </button>
          </div>

          ${d ? h : l`
                <div class="section-title">Ate Something Else?</div>
                <div class="search-row" style="margin-bottom: 6px;">
                  <input
                    class="input"
                    style="flex: 1;"
                    placeholder="e.g. Takeaway, Eating out..."
                    .value=${this._actualCustomText}
                    @input=${(r) => this._actualCustomText = r.target.value}
                  />
                  <button
                    class="btn btn-sm btn-primary"
                    ?disabled=${!this._actualCustomText.trim()}
                    @click=${() => this._logDifferentMeal()}
                  >
                    Log
                  </button>
                </div>
                <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px; margin-bottom: 12px;">
                  <input
                    type="checkbox"
                    .checked=${this._bumpToTomorrow}
                    @change=${(r) => this._bumpToTomorrow = r.target.checked}
                  />
                  Bump planned meal (${o}) to next available day
                </label>
              `}

          <div class="section-title">Or Set Custom Planned Meal</div>
          <div class="search-row">
            <input
              class="input"
              style="flex: 1;"
              placeholder="Custom meal title..."
              .value=${this._customMealText}
              @input=${(r) => this._customMealText = r.target.value}
            />
            <button
              class="btn btn-sm"
              ?disabled=${!this._customMealText.trim()}
              @click=${() => this._setCustomMeal()}
            >
              Set
            </button>
          </div>
        </div>
      </div>
    `;
  }
  _renderDishModal() {
    const e = this._editingDish;
    return l`
      <div class="backdrop" @click=${() => this._editingDish = null}>
        <div class="modal" @click=${(t) => t.stopPropagation()}>
          <div class="modal-header">
            <h2 class="modal-title">${this._isNewDish ? "Add Dish" : "Edit Dish"}</h2>
            <button class="btn btn-sm" @click=${() => this._editingDish = null}>Close</button>
          </div>

          <div class="field">
            <label>Dish Name</label>
            <input
              class="input"
              style="width: 100%;"
              placeholder="e.g. Steak & Chips"
              .value=${e.name}
              @input=${(t) => this._editingDish = { ...e, name: t.target.value }}
            />
          </div>

          <div class="field">
            <label>Category</label>
            <div class="chip-picker">
              <button
                class="pick-chip ${e.category !== "takeaway" ? "selected" : ""}"
                style="text-transform: none;"
                @click=${() => this._editingDish = { ...e, category: "home" }}
              >
                Home Cooked (in rotation)
              </button>
              <button
                class="pick-chip ${e.category === "takeaway" ? "selected" : ""}"
                style="text-transform: none;"
                @click=${() => this._editingDish = { ...e, category: "takeaway" }}
              >
                Takeaway / Eating Out (manual only)
              </button>
            </div>
          </div>

          <div class="field">
            <label>Protein / Meat (avoided back-to-back)</label>
            <div class="chip-picker">
              ${Lt.map(
      (t) => l`
                  <button
                    class="pick-chip ${e.proteins.includes(t) ? "selected" : ""}"
                    @click=${() => this._editingDish = {
        ...e,
        proteins: this._toggleChip(e.proteins, t, !0)
      }}
                  >
                    ${t}
                  </button>
                `
    )}
            </div>
          </div>

          <div class="field">
            <label>Starch / Carb (avoided back-to-back)</label>
            <div class="chip-picker">
              ${Wt.map(
      (t) => l`
                  <button
                    class="pick-chip ${e.starches.includes(t) ? "selected" : ""}"
                    @click=${() => this._editingDish = {
        ...e,
        starches: this._toggleChip(e.starches, t, !0)
      }}
                  >
                    ${t}
                  </button>
                `
    )}
            </div>
          </div>

          <div class="field">
            <label>Drink (multi-choice, optional)</label>
            <div class="chip-picker">
              ${zt.map(
      (t) => l`
                  <button
                    class="pick-chip ${(e.drinks ?? []).includes(t) ? "selected" : ""}"
                    style="text-transform: none;"
                    @click=${() => this._editingDish = {
        ...e,
        drinks: this._toggleDrink(e.drinks ?? [], t)
      }}
                  >
                    ${t}
                  </button>
                `
    )}
            </div>
          </div>

          ${e.category !== "takeaway" ? l`
                <div class="field">
                  <label>Allowed Days</label>
                  <div class="chip-picker" style="margin-bottom: 8px;">
                    ${U.map(
      (t, s) => l`
                        <button
                          class="pick-chip ${e.allowed_days.includes(s) ? "selected" : ""}"
                          @click=${() => this._editingDish = {
        ...e,
        allowed_days: this._toggleAllowedDay(e.allowed_days, s)
      }}
                        >
                          ${t}
                        </button>
                      `
    )}
                    <button
                      class="pick-chip ${e.allow_bank_holidays ? "selected" : ""}"
                      style="text-transform: none;"
                      @click=${() => this._editingDish = {
      ...e,
      allow_bank_holidays: !e.allow_bank_holidays
    }}
                    >
                      Bank Hol
                    </button>
                  </div>
                  <div class="action-bar" style="margin-bottom: 0;">
                    <button
                      class="btn btn-sm"
                      @click=${() => this._editingDish = { ...e, allowed_days: [1, 2, 3, 4] }}
                    >
                      Tue–Fri
                    </button>
                    <button
                      class="btn btn-sm"
                      @click=${() => this._editingDish = { ...e, allowed_days: [4, 5] }}
                    >
                      Fri–Sat
                    </button>
                    <button
                      class="btn btn-sm"
                      @click=${() => this._editingDish = { ...e, allowed_days: [6] }}
                    >
                      Sun
                    </button>
                    <button
                      class="btn btn-sm"
                      @click=${() => this._editingDish = { ...e, allowed_days: [0, 1, 2, 3, 4, 5, 6] }}
                    >
                      Every day
                    </button>
                  </div>
                </div>

                <div class="field">
                  <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color, #fff);">
                    <input
                      type="checkbox"
                      .checked=${e.is_wildcard}
                      @change=${(t) => this._editingDish = {
      ...e,
      is_wildcard: t.target.checked
    }}
                    />
                    Wildcard dish (e.g. Random / Cookbook — limited per week)
                  </label>
                </div>
              ` : h}

          <div class="field">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color, #fff);">
              <input
                type="checkbox"
                .checked=${e.active}
                @change=${(t) => this._editingDish = {
      ...e,
      active: t.target.checked
    }}
              />
              Active (untick for non-rota without deleting)
            </label>
          </div>

          <div class="field">
            <label>Notes (optional)</label>
            <input
              class="input"
              style="width: 100%;"
              placeholder="Optional prep note..."
              .value=${e.notes}
              @input=${(t) => this._editingDish = { ...e, notes: t.target.value }}
            />
          </div>

          <div class="action-bar" style="justify-content: space-between; margin-top: 16px;">
            <div style="display: flex; gap: 8px;">
              ${this._isNewDish ? h : l`
                    <button class="btn btn-danger" @click=${() => this._deleteEditingDish()}>
                      Delete
                    </button>
                    <button class="btn" @click=${() => this._cloneEditingDish()}>
                      Clone
                    </button>
                  `}
            </div>
            <button
              class="btn btn-primary"
              ?disabled=${!e.name.trim()}
              @click=${() => this._saveEditingDish()}
            >
              Save Dish
            </button>
          </div>
        </div>
      </div>
    `;
  }
};
u.styles = Rt;
_([
  Z({ attribute: !1 })
], u.prototype, "hass", 2);
_([
  Z({ type: Boolean })
], u.prototype, "narrow", 2);
_([
  g()
], u.prototype, "_snapshot", 2);
_([
  g()
], u.prototype, "_tab", 2);
_([
  g()
], u.prototype, "_loading", 2);
_([
  g()
], u.prototype, "_busy", 2);
_([
  g()
], u.prototype, "_toast", 2);
_([
  g()
], u.prototype, "_dishSearch", 2);
_([
  g()
], u.prototype, "_dishFilter", 2);
_([
  g()
], u.prototype, "_editingDish", 2);
_([
  g()
], u.prototype, "_isNewDish", 2);
_([
  g()
], u.prototype, "_selectedDate", 2);
_([
  g()
], u.prototype, "_suggestions", 2);
_([
  g()
], u.prototype, "_includeOtherSlots", 2);
_([
  g()
], u.prototype, "_swapTargetDate", 2);
_([
  g()
], u.prototype, "_manualPickDishId", 2);
_([
  g()
], u.prototype, "_customMealText", 2);
_([
  g()
], u.prototype, "_actualCustomText", 2);
_([
  g()
], u.prototype, "_bumpToTomorrow", 2);
_([
  g()
], u.prototype, "_takeawayAsUnplanned", 2);
_([
  g()
], u.prototype, "_draftRules", 2);
_([
  g()
], u.prototype, "_draftTargets", 2);
_([
  g()
], u.prototype, "_importCalendarEntity", 2);
_([
  g()
], u.prototype, "_importDays", 2);
_([
  g()
], u.prototype, "_importSchedule", 2);
u = _([
  Nt("meal-planner-panel")
], u);
export {
  u as MealPlannerPanel
};
