import {
    db,
    collection,
    addDoc,
    serverTimestamp
}
from "./firebase.js";


/* =========================
   CART
========================= */


let cart =
JSON.parse(
localStorage.getItem("cart")
) || [];


function saveCart() {

localStorage.setItem(
"cart",
JSON.stringify(cart)
);

}


/* ADD FOOD */

document
.querySelectorAll(".add-button")
.forEach(button => {

button.addEventListener(
"click",
() => {

const name =
button.dataset.name;

const price =
Number(button.dataset.price);


cart.push({
name: name,
price: price
});


saveCart();


alert(
name + " added to cart!"
);

});

});


/* =========================
   DISPLAY CART
========================= */


const cartContainer =
document.getElementById(
"cartContainer"
);


if (cartContainer) {

if (cart.length === 0) {

cartContainer.innerHTML = `

<div class="empty">

<h3>🛒 Your cart is empty</h3>

<a href="menu.html"
class="main-button">

Browse Menu

</a>

</div>

`;

}
else {

let total = 0;

let html = "";


cart.forEach(
(item, index) => {

total += item.price;


html += `

<div class="cart-item">

<div>

<h3>
${item.name}
</h3>

<p>
₹${item.price}
</p>

</div>

<button
class="remove-button"
onclick="removeItem(${index})">

Remove

</button>

</div>

`;

});


html += `

<div class="cart-total">

<h2>
Total: ₹${total}
</h2>

<a href="checkout.html"
class="main-button">

Proceed to Checkout →

</a>

</div>

`;


cartContainer.innerHTML =
html;

}

}


/* REMOVE */

window.removeItem =
function(index) {

cart.splice(index, 1);

saveCart();

location.reload();

};


/* =========================
   CHECKOUT
========================= */


const checkoutTotal =
document.getElementById(
"checkoutTotal"
);


if (checkoutTotal) {

let total = 0;


cart.forEach(item => {

total += item.price;

});


checkoutTotal.textContent =
total;


const checkoutItems =
document.getElementById(
"checkoutItems"
);


checkoutItems.innerHTML =
cart.map(item => `

<p>
${item.name}
&nbsp; ₹${item.price}
</p>

`).join("");

}


/* =========================
   PLACE ORDER
========================= */


const orderForm =
document.getElementById(
"orderForm"
);


if (orderForm) {


orderForm.addEventListener(
"submit",
async function(event) {

event.preventDefault();


if (cart.length === 0) {

alert("Your cart is empty.");

return;

}


const studentName =
document.getElementById(
"studentName"
).value;


const registerNumber =
document.getElementById(
"registerNumber"
).value;


const pickupTime =
document.getElementById(
"pickupTime"
).value;


const total =
cart.reduce(
(sum, item) =>
sum + item.price,
0
);


/* Generate order code */

const number =
Math.floor(
1000 +
Math.random() * 9000
);


const orderCode =
"SC-" + number;


/* Create order */

const order = {

code: orderCode,

studentName:
studentName,

registerNumber:
registerNumber,

pickupTime:
pickupTime,

items:
cart,

total:
total,

status:
"Confirmed",

createdAt:
serverTimestamp()

};


/* Save to Firebase */

try {

await addDoc(
collection(
db,
"orders"
),
order
);


/* Save for success page */

localStorage.setItem(
"lastOrder",
JSON.stringify({
...order,
createdAt: null
})
);


/* Clear cart */

localStorage.removeItem(
"cart"
);


/* Go to success */

window.location.href =
"success.html";

}
catch(error) {

console.error(error);

alert(
"Unable to place order. Please try again."
);

}

});

}
