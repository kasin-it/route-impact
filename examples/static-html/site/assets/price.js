// Shared by /checkout and /shop: fills in every <span data-price="cents">.
for (const el of document.querySelectorAll('[data-price]')) {
  el.textContent = '$' + (Number(el.dataset.price) / 100).toFixed(3);
}
