import { auth, db, ADMIN_EMAILS } from "./firebase.js";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, addDoc, setDoc, query, orderBy, onSnapshot, doc, updateDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rupee = n => "₹" + n;
const getCart = () => { try { return JSON.parse(localStorage.getItem("cart")) || []; } catch { return []; } };
const saveCart = c => { localStorage.setItem("cart", JSON.stringify(c)); updateBadge(); };

function toast(msg, bad) {
  const t = document.createElement("div");
  t.className = "toast" + (bad ? " bad" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/* ---------- Auth state + nav ---------- */
const authReady = new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); res(u); }); });

function updateBadge() {
  const n = getCart().reduce((s, i) => s + i.qty, 0);
  document.querySelectorAll('a[href="cart.html"]').forEach(a => {
    if (a.closest(".nav-links")) a.textContent = "Cart 🛒" + (n ? ` (${n})` : "");
  });
}

onAuthStateChanged(auth, user => {
  const host = document.querySelector(".nav-links") || document.querySelector("nav");
  let link = $("#authLink");
  if (!link) { link = document.createElement("a"); link.id = "authLink"; host.appendChild(link); }
  link.onclick = null;
  if (user) {
    link.href = "#";
    link.textContent = "Logout";
    link.onclick = async e => { e.preventDefault(); await signOut(auth); location.href = "index.html"; };
    if (ADMIN_EMAILS.includes(user.email) && !$("#adminLink") && document.querySelector(".nav-links")) {
      const a = document.createElement("a"); a.id = "adminLink"; a.href = "admin.html"; a.textContent = "Admin";
      host.insertBefore(a, link);
    }
  } else {
    link.href = "login.html";
    link.textContent = "Login";
  }
});
updateBadge();

/* ---------- Menu ---------- */
document.querySelectorAll(".add-button").forEach(btn => {
  btn.addEventListener("click", () => {
    const name = btn.dataset.name, price = Number(btn.dataset.price);
    const cart = getCart();
    const found = cart.find(i => i.name === name);
    found ? found.qty++ : cart.push({ name, price, qty: 1 });
    saveCart(cart);
    toast(`${name} added to cart`);
  });
});

/* ---------- Cart ---------- */
function renderCart() {
  const box = $("#cartContainer");
  if (!box) return;
  const cart = getCart();
  box.innerHTML = "";
  if (!cart.length) return;
  cart.forEach((it, i) => {
    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML = `<div><strong>${esc(it.name)}</strong><br><small>${rupee(it.price)} each</small></div>
      <div class="qty"><button data-a="dec" data-i="${i}" aria-label="Decrease">−</button><span>${it.qty}</span><button data-a="inc" data-i="${i}" aria-label="Increase">+</button></div>
      <strong>${rupee(it.price * it.qty)}</strong>
      <button class="remove" data-a="rm" data-i="${i}">Remove</button>`;
    box.appendChild(row);
  });
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const t = document.createElement("div");
  t.className = "cart-total";
  t.innerHTML = `<h3>Total: ${rupee(total)}</h3><a href="checkout.html">Proceed to checkout</a>`;
  box.appendChild(t);
}
$("#cartContainer")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  const cart = getCart(), i = Number(b.dataset.i);
  if (b.dataset.a === "inc") cart[i].qty++;
  if (b.dataset.a === "dec") cart[i].qty = Math.max(1, cart[i].qty - 1);
  if (b.dataset.a === "rm") cart.splice(i, 1);
  saveCart(cart);
  renderCart();
});
renderCart();

/* ---------- Checkout ---------- */
const form = $("#orderForm");
if (form) {
  const cart = getCart();
  if (!cart.length) location.replace("cart.html");
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  $("#checkoutItems").innerHTML = cart.map(i => `<div><span>${i.qty} × ${esc(i.name)}</span><span>${rupee(i.price * i.qty)}</span></div>`).join("");
  $("#checkoutTotal").textContent = total;

  authReady.then(user => {
    if (!user) return location.replace("login.html?next=checkout.html");
    if (user.displayName) $("#studentName").value = user.displayName;
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return location.replace("login.html?next=checkout.html");
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; btn.textContent = "Placing order…";
    const code = "T" + Math.floor(1000 + Math.random() * 9000);
    try {
      await addDoc(collection(db, "orders"), {
        uid: user.uid, email: user.email,
        studentName: $("#studentName").value.trim(),
        registerNumber: $("#registerNumber").value.trim(),
        pickupTime: $("#pickupTime").value,
        items: cart, total, status: "Pending", code,
        createdAt: serverTimestamp()
      });
      saveCart([]);
      location.href = "success.html?code=" + code;
    } catch (err) {
      console.error(err);
      toast("Could not place order. Check your connection and try again.", true);
      btn.disabled = false; btn.textContent = "Place pre-order";
    }
  });
}

/* ---------- Success ---------- */
const sc = $("#successCode");
if (sc) {
  const code = new URLSearchParams(location.search).get("code") || "";
  sc.textContent = /^[A-Z0-9-]{3,12}$/.test(code) ? "#" + code : "—";
}

/* ---------- Login / Register ---------- */
const loginForm = $("#loginForm");
if (loginForm) {
  const regForm = $("#registerForm");
  const next = (() => { const n = new URLSearchParams(location.search).get("next") || ""; return /^[a-z]+\.html$/.test(n) ? n : "menu.html"; })();
  const msg = $("#authMsg");
  const say = (t, ok) => { msg.textContent = t; msg.className = "auth-msg" + (ok ? " ok" : ""); };
  const errText = c => ({
    "auth/invalid-credential": "Wrong email or password.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "This email is already registered. Try logging in.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "No internet connection.",
    "auth/invalid-api-key": "Firebase config is wrong. Paste your real keys in firebase.js.",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "Firebase config is wrong. Paste your real keys in firebase.js.",
    "auth/operation-not-allowed": "Email/Password sign-in is not enabled in Firebase Authentication.",
    "auth/unauthorized-domain": "Add this website's domain under Firebase Authentication > Settings > Authorized domains.",
    "auth/configuration-not-found": "Authentication is not set up. In Firebase, open Authentication and click Get started.",
    "auth/user-disabled": "This account is disabled."
  }[c] || ("Something went wrong (" + (c || "unknown error") + "). Please try again."));

  document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("active", x === b));
    loginForm.hidden = b.dataset.tab !== "login";
    regForm.hidden = b.dataset.tab !== "register";
    say("");
  }));

  loginForm.addEventListener("submit", async e => {
    e.preventDefault();
    try {
      const cred = await signInWithEmailAndPassword(auth, $("#loginEmail").value.trim(), $("#loginPassword").value);
      setDoc(doc(db, "users", cred.user.uid), { email: cred.user.email, lastLogin: serverTimestamp() }, { merge: true }).catch(() => {});
      location.href = next;
    } catch (err) { console.error(err); say(errText(err.code)); }
  });
  regForm.addEventListener("submit", async e => {
    e.preventDefault();
    try {
      const cred = await createUserWithEmailAndPassword(auth, $("#regEmail").value.trim(), $("#regPassword").value);
      await updateProfile(cred.user, { displayName: $("#regName").value.trim() });
      await setDoc(doc(db, "users", cred.user.uid), {
        name: $("#regName").value.trim(),
        email: cred.user.email,
        role: "student",
        createdAt: serverTimestamp()
      });
      location.href = next;
    } catch (err) { console.error(err); say(errText(err.code)); }
  });
  $("#resetBtn").addEventListener("click", async () => {
    const email = $("#loginEmail").value.trim();
    if (!email) return say("Enter your email above first.");
    try { await sendPasswordResetEmail(auth, email); say("Password reset email sent.", true); }
    catch (err) { say(errText(err.code)); }
  });
}

/* ---------- Admin ---------- */
const list = $("#ordersList");
if (list) {
  const flow = ["Pending", "Preparing", "Ready", "Collected"];
  authReady.then(user => {
    if (!user) return location.replace("login.html?next=admin.html");
    if (!ADMIN_EMAILS.includes(user.email)) { list.innerHTML = '<p class="empty">Admin access only.</p>'; return; }
    onSnapshot(query(collection(db, "orders"), orderBy("createdAt", "desc")), snap => {
      const orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      $("#statPending").textContent = orders.filter(o => o.status === "Pending").length;
      $("#statTotal").textContent = orders.length;
      list.innerHTML = orders.length ? orders.map(o => `
        <article class="order-card">
          <header><strong>#${esc(o.code)}</strong><span class="badge ${esc(o.status)}">${esc(o.status)}</span></header>
          <p>${esc(o.studentName)} · ${esc(o.registerNumber)} · pickup ${esc(o.pickupTime)}</p>
          <p>${(o.items || []).map(i => `${i.qty} × ${esc(i.name)}`).join(", ")} — <strong>${rupee(o.total)}</strong></p>
          <div class="actions">${flow.map(s => `<button data-id="${o.id}" data-s="${s}" ${s === o.status ? "disabled" : ""}>${s}</button>`).join("")}</div>
        </article>`).join("") : '<p class="empty">No orders yet.</p>';
    }, err => { console.error(err); list.innerHTML = '<p class="empty">Could not load orders. Check Firestore rules.</p>'; });
  });
  list.addEventListener("click", async e => {
    const b = e.target.closest("button[data-id]");
    if (b) try { await updateDoc(doc(db, "orders", b.dataset.id), { status: b.dataset.s }); } catch { toast("Update failed", true); }
  });
}
