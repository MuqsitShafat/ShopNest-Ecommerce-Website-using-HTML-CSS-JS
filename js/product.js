/* ============================================================
   ShopNest — product.js (product detail pages)
   ============================================================ */
(function () {
  "use strict";
  const { Cart, money, toast, openCart, bump, BASE } = window.SN;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------- gallery ---------- */
  const main = $("#gallery-main");
  const thumbs = $$(".gallery-thumbs button");
  const dots = $$(".gallery-dots i");
  const slides = main ? $$("figure", main) : [];
  let current = 0;
  function goTo(i, smooth = true) {
    if (!main || !slides.length) return;
    const next = (i + slides.length) % slides.length;
    if (Math.abs(next - current) > 1) smooth = false; // jump straight to a colour photo instead of sliding past others
    current = next;
    main.scrollTo({ left: current * main.clientWidth, behavior: smooth ? "smooth" : "auto" });
    mark();
  }
  function mark() {
    thumbs.forEach((t, i) => t.classList.toggle("is-active", i === current));
    dots.forEach((d, i) => d.classList.toggle("is-active", i === current));
  }
  if (main) {
    let raf;
    main.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const i = Math.round(main.scrollLeft / main.clientWidth);
        if (i !== current) { current = i; mark(); }
      });
    }, { passive: true });
    thumbs.forEach((t) => t.addEventListener("click", () => goTo(+t.dataset.index)));
    $(".gallery-nav.prev")?.addEventListener("click", () => goTo(current - 1));
    $(".gallery-nav.next")?.addEventListener("click", () => goTo(current + 1));
    main.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") goTo(current + 1);
      if (e.key === "ArrowLeft") goTo(current - 1);
    });
  }

  /* ---------- form ---------- */
  const form = $("#pdp-form");
  if (!form) return;
  const product = JSON.parse(form.dataset.product);
  const qtyInput = form.querySelector('input[name="qty"]');
  const colorName = $("#color-name");
  const waBtn = $("#wa-order");
  let price = product.price;
  let basePrice = product.price, baseOld = +form.dataset.old || 0, colorOff = 0; // colorOff: e.g. "Any colour" Rs 50 off
  function showPrice() {
    price = basePrice - colorOff;
    const pct = baseOld > price ? Math.round((1 - price / baseOld) * 100) : 0;
    const box = $("#pdp-price .price");
    if (box) box.innerHTML = `<span class="price-now">${money(price)}</span>${baseOld > price ? `<s class="price-was">${money(baseOld)}</s><span class="price-save">Save ${money(baseOld - price)} (${pct}%)</span>` : ""}`;
    const sticky = $("#sticky-price");
    if (sticky) sticky.textContent = money(price);
  }
  let pack = null; // selected multi-pack, e.g. { id: "5", label: "Pack of 5", qty: 5, freeDelivery: true }
  window.SN.track && window.SN.track("ViewContent", { content_ids: [product.id], content_name: product.name, content_type: "product", value: price, currency: "PKR" });

  const partsBox = form.querySelector("[data-parts]");
  // Packs where the customer picks a colour for each piece (e.g. Pearl Tasbih Pack of 3)
  const packColors = $("#pack-colors");
  const swatches = () => [...form.querySelectorAll('input[name="color"]:not(:disabled)')];
  const packPicks = () => (packColors && !packColors.hidden ? [...packColors.querySelectorAll("select")] : []);
  function renderPackColors() {
    if (!packColors) return;
    const show = !!(pack && !pack.mixed && pack.qty > 1 && swatches().length > 1);
    const colorOpt = $("#color-opt");
    if (colorOpt) colorOpt.hidden = !!(pack && pack.mixed) || show;
    packColors.hidden = !show;
    if (!show) { packColors.innerHTML = ""; return; }
    const prev = packPicks().length ? [...packColors.querySelectorAll("select")].map((s) => s.value) : [];
    const current = form.querySelector('input[name="color"]:checked')?.value;
    const opts = swatches().map((r) => r.value);
    packColors.innerHTML = `<p class="pack-colors-title">Choose a colour for each ${pack.slot.toLowerCase()}:</p>` + Array.from({ length: pack.qty }, (_, i) =>
      `<label class="pack-color"><span>${pack.slot} ${i + 1}</span><select name="pack-color-${i + 1}">${opts.map((o) => `<option${o === (prev[i] || current) ? " selected" : ""}>${o}</option>`).join("")}</select></label>`).join("");
  }
  const swatchFor = (name) => swatches().find((r) => r.value === name);
  const selectedColor = () => {
    if (partsBox) {
      // e.g. "Vented Detangling Brush: Mint Green, Teardrop Detangling Brush: Pink, ..."
      return [...partsBox.querySelectorAll(".part-opt")].map((f) => `${f.dataset.partLabel}: ${f.querySelector("input:checked")?.value || ""}`).join(", ");
    }
    if (pack && pack.mixed) return pack.mixed; // packs ship in mixed colours
    const picks = packPicks();
    if (picks.length) return picks.map((s) => s.value).join(" + "); // a colour for each box, e.g. "Gold + Red"
    return form.querySelector('input[name="color"]:checked')?.value || null;
  };
  if (partsBox) partsBox.addEventListener("change", (e) => {
    const f = e.target.closest(".part-opt");
    if (!f) return;
    f.querySelector(".part-chosen").textContent = e.target.value;
    const idx = e.target.name.replace("part-", "");
    const prev = partsBox.querySelector(`[data-preview="${idx}"]`);
    if (prev && e.target.dataset.img) prev.src = e.target.dataset.img;
  });
  const qty = () => Math.max(1, Math.min(20, parseInt(qtyInput.value, 10) || 1));

  function updateWa() {
    if (!waBtn) return;
    const tpl = waBtn.dataset.template || "";
    const color = selectedColor();
    let text = tpl.replace(" ({colour})", (pack ? ` — ${pack.label}` : "") + (color ? ` (${color})` : ""));
    text = text.replace(/Price: Rs [\d,]+/, `Price: ${money(price)}${qty() > 1 ? " × " + qty() : ""}`);
    text = text.replace(/Link: .*/, "Link: " + location.href.split(/[?#]/)[0]);
    waBtn.href = `https://wa.me/${window.SN.RULES.wa}?text=${encodeURIComponent(text)}`;
  }

  form.addEventListener("change", (e) => {
    if (e.target.name === "color") {
      if (colorName) colorName.textContent = e.target.value;
      const off = +(e.target.dataset.priceOff || 0);
      if (off !== colorOff) { colorOff = off; showPrice(); }
      if (e.target.dataset.img !== undefined) goTo(+e.target.dataset.img);
    }
    if (e.target.name === "pack") {
      const r = e.target;
      pack = r.value ? { id: r.value, label: r.dataset.label, qty: +r.dataset.packQty, mixed: r.dataset.mixed || "", freeDelivery: r.hasAttribute("data-free-delivery") } : null;
      pack = pack && { ...pack, unit: r.dataset.unit || "pieces", slot: r.dataset.slot || "Piece" };
      renderPackColors(); // mixed pack: no colour choice · pick-each pack: one colour per piece
      if (pack && pack.mixed) goTo(0);
      basePrice = +r.dataset.price;
      baseOld = +r.dataset.old;
      showPrice();
      const note = $("#pack-note");
      if (note) { note.hidden = !pack; note.textContent = pack ? `${pack.qty} ${pack.unit} in ${pack.mixed ? "mixed colours" : packPicks().length ? "the colours you choose below" : "the colour you pick"}${pack.freeDelivery ? " · FREE delivery on your whole order" : ""}` : ""; }
    }
    if (e.target.name.startsWith("pack-color-")) {
      const sw = swatchFor(e.target.value);
      if (sw && sw.dataset.img !== undefined) goTo(+sw.dataset.img); // show the colour just picked
    }
    if (e.target.name === "loc") {
      price = +e.target.dataset.price;
      const now = $("#pdp-price .price-now");
      if (now) now.textContent = money(price);
      const sticky = $("#sticky-price");
      if (sticky) sticky.textContent = money(price);
    }
    updateWa();
  });
  form.addEventListener("click", (e) => {
    // tapping a swatch always shows its photo, even the one that is already selected
    if (e.target.name === "color" && e.target.dataset.img !== undefined) goTo(+e.target.dataset.img);
    const b = e.target.closest("[data-qty]");
    if (!b) return;
    qtyInput.value = Math.max(1, Math.min(20, qty() + +b.dataset.qty));
    updateWa();
  });
  qtyInput.addEventListener("change", () => { qtyInput.value = qty(); updateWa(); });

  function addToCart() {
    const color = selectedColor();
    const item = { ...product, price };
    if (pack) Object.assign(item, { id: `${product.id}-${pack.id}`, baseId: product.id, name: `${product.name} — ${pack.label}`, packOf: pack.qty, freeShip: !!pack.freeDelivery });
    if (color) item.color = color;
    const firstPick = packPicks()[0];
    const sw = firstPick ? swatchFor(firstPick.value) : form.querySelector('input[name="color"]:checked');
    if (sw && sw.dataset.cartImg && !(pack && pack.mixed)) item.img = sw.dataset.cartImg; // cart shows the chosen colour
    Cart.add(item, qty());
    bump();
  }

  let lastAction = "add";
  form.querySelectorAll('button[type="submit"]').forEach((b) => b.addEventListener("click", () => (lastAction = b.value)));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const action = e.submitter?.value || lastAction;
    addToCart();
    if (action === "buy") { location.href = BASE + "cart/"; return; }
    openCart();
  });
  $("#sticky-buy-btn")?.addEventListener("click", () => { addToCart(); location.href = BASE + "cart/"; });
  updateWa();

  /* ---------- sticky buy bar (mobile) ---------- */
  const sticky = $("#sticky-buy");
  const buyNow = $("#buy-now");
  if (sticky && buyNow && "IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => {
      const show = !en.isIntersecting && en.boundingClientRect.top < 0;
      sticky.classList.toggle("is-visible", show);
      sticky.setAttribute("aria-hidden", show ? "false" : "true");
    }).observe(buyNow);
  }

  /* ---------- delivery estimate (2–4 working days, Mon–Sat) ---------- */
  const eta = $("#delivery-eta");
  if (eta) {
    const addWorkingDays = (d, n) => {
      const r = new Date(d);
      while (n > 0) { r.setDate(r.getDate() + 1); if (r.getDay() !== 0) n--; }
      return r;
    };
    const fmt = (d) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const now = new Date();
    eta.textContent = `Get it between ${fmt(addWorkingDays(now, 2))} – ${fmt(addWorkingDays(now, 4))}`;
  }

  /* ---------- copy link ---------- */
  $("#copy-link")?.addEventListener("click", () => {
    const url = location.href.split("?")[0];
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(
      () => toast("Link copied"),
      () => toast("Couldn't copy — please copy from the address bar", "error")
    );
  });
})();
