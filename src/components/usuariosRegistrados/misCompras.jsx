function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}

function formatDollars(cents) {
    return (Number(cents) / 100).toLocaleString("es-AR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    });
}

export default async function misCompras() {
    const response = await fetch("/api/orders");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "No se pudieron cargar tus compras.");

    return `
        <section class="account-card account-orders" aria-labelledby="orders-title">
            <p class="account-eyebrow">POKESTORE</p>
            <h1 id="orders-title">Mis compras</h1>
            <p class="account-intro">Consultá el detalle de tus órdenes anteriores.</p>
            ${result.orders.length
                ? `<div class="order-list">${result.orders.map((order) => `
                    <details class="order-entry">
                        <summary>
                            <span><strong>${escapeHtml(order.orderNumber)}</strong><small>${new Date(order.createdAt).toLocaleDateString("es-AR")}</small></span>
                            <strong>US$ ${formatDollars(order.totalCents)}</strong>
                        </summary>
                        <div class="order-details">
                            <div class="order-customer-details">
                                <strong>Datos de envío</strong>
                                <span>Destinatario: ${escapeHtml(order.customer?.username ?? "No disponible")}</span>
                                <span>Dirección: ${escapeHtml(order.customer?.address ?? "No disponible")}</span>
                                <span>Teléfono: ${escapeHtml(order.customer?.phone ?? "No disponible")}</span>
                                <span>Correo: ${escapeHtml(order.customer?.email ?? "No disponible")}</span>
                            </div>
                            ${order.items.map((item) => `
                                <div class="order-item">
                                    <span>#${item.id} ${escapeHtml(item.name)} × ${item.quantity}</span>
                                    <strong>US$ ${formatDollars(item.lineTotalCents)}</strong>
                                </div>
                            `).join("")}
                            <div class="order-item"><span>Subtotal</span><strong>US$ ${formatDollars(order.subtotalCents)}</strong></div>
                            <div class="order-item"><span>Envío</span><strong>${order.shippingCents === 0 ? "Gratis" : `US$ ${formatDollars(order.shippingCents)}`}</strong></div>
                            <div class="order-item order-total"><span>Total</span><strong>US$ ${formatDollars(order.totalCents)}</strong></div>
                        </div>
                    </details>
                `).join("")}</div>`
                : `<div class="account-empty"><h2>Todavía no tenés compras</h2><p>Cuando finalices una compra, vas a poder consultar acá su número y detalle.</p><a class="account-submit" href="#inicio">Ir a la tienda</a></div>`
            }
        </section>
    `;
}
