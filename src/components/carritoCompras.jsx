import pokemonPrices from "../../json/valores_pokemon.json";
import { CART_STORAGE_KEY, getCartItems, saveCartItems } from "./nav";

const d = document;
// Umbral de envío gratis en centavos (US$ 100.00)
const FREE_SHIPPING_THRESHOLD_CENTS = 10000;
// Mapeo de precios por ID de Pokémon para acceso rápido
const pricesById = new Map(pokemonPrices.map(({ id, valor_dolares }) => [id, valor_dolares]));

// Función para escapar caracteres HTML y prevenir inyecciones
function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}

// Función para formatear centavos a dólares con formato local
function formatDollars(cents) {
    return (cents / 100).toLocaleString("es-AR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    });
}

// Función para obtener los productos del carrito, combinando cantidades de productos duplicados
function getCartProducts() {
    // Mapeo para combinar productos por ID y sumar cantidades
    const productsById = new Map();

    // Itero sobre los elementos del carrito y los agrego al mapeo, combinando cantidades si el producto ya existe
    getCartItems().forEach((item) => {
        const id = Number(item.id);
        const quantity = item.quantity ?? 1;
        const existing = productsById.get(id);

        if (existing) {
            existing.quantity += quantity;
        } else {
            productsById.set(id, {
                id,
                name: item.name,
                price: Number(item.price ?? pricesById.get(id) ?? 0),
                quantity,
            });
        }
    });

    // Retorno un array de productos ordenado por ID
    return [...productsById.values()].sort((productA, productB) => productA.id - productB.id);
}

// Función principal para renderizar y manejar la lógica del carrito de compras
export default function carritoCompras(containerSelector = "#cart-root") {
    const container = d.querySelector(containerSelector);
    const catalog = d.querySelector("#inicio");
    if (!container || !catalog) {
        throw new Error("No se encontraron los contenedores del catálogo y del carrito.");
    }

    container.innerHTML = `
        <section class="cart-page" aria-labelledby="cart-title">
            <header class="cart-page-header">
                <div>
                    <p class="cart-eyebrow">POKESTORE</p>
                    <h1 id="cart-title">Tu carrito</h1>
                    <p class="cart-page-subtitle">Revisá tus Pokémon antes de finalizar la compra.</p>
                </div>
                <button class="cart-clear-button" type="button" data-cart-action="clear">
                    Vaciar carrito
                </button>
            </header>

            <div class="cart-layout">
                <section class="cart-items-panel" aria-label="Pokémon en el carrito">
                    <div class="cart-items-heading">
                        <h2>Orden de compra</h2>
                        <span class="cart-items-count"></span>
                    </div>
                    <div class="cart-items"></div>
                </section>

                <aside class="cart-summary" aria-labelledby="cart-summary-title">
                    <h2 id="cart-summary-title">Resumen de compra</h2>
                    <div class="cart-summary-lines"></div>
                    <div class="cart-cost-lines"></div>
                    <div class="cart-shipping-progress">
                        <div class="cart-shipping-copy"></div>
                        <progress class="cart-progress" max="100" value="0" aria-label="Progreso para obtener envío gratis"></progress>
                    </div>
                    <button class="cart-checkout-button" type="button" data-cart-action="checkout">
                        Finalizar compra
                    </button>
                    <p class="cart-payment-note">El pago todavía no está conectado.</p>
                </aside>
            </div>
        </section>

        <dialog class="cart-dialog" aria-labelledby="cart-dialog-title">
            <form method="dialog">
                <p class="cart-dialog-eyebrow">POKESTORE</p>
                <h2 id="cart-dialog-title">Confirmar acción</h2>
                <p class="cart-dialog-message"></p>
                <div class="cart-dialog-actions">
                    <button class="cart-dialog-cancel" type="submit" value="cancel">Cancelar</button>
                    <button class="cart-dialog-confirm" type="button">Confirmar</button>
                </div>
            </form>
        </dialog>
    `;

    // Referencias a elementos del DOM para cuadro de el diálogo
    const dialog = container.querySelector(".cart-dialog");
    const dialogConfirm = dialog.querySelector(".cart-dialog-confirm");
    const dialogCancel = dialog.querySelector(".cart-dialog-cancel");
    let confirmationAction = null;
    let authenticatedUser = null;

    // Función para mostrar un cuadro de diálogo de confirmación
    function showDialog({ title, message, confirmLabel, onConfirm = null }) {
        dialog.querySelector("#cart-dialog-title").textContent = title;
        dialog.querySelector(".cart-dialog-message").textContent = message;
        dialogConfirm.textContent = confirmLabel;
        dialogCancel.hidden = onConfirm === null;
        confirmationAction = onConfirm;
        dialog.showModal();
    }

    // Listener para el botón de confirmación del diálogo
    dialogConfirm.addEventListener("click", () => {
        const action = confirmationAction;
        confirmationAction = null;
        dialog.close();
        if (action) action();
    });

    // Listener para el cierre del diálogo, reseteando la acción de confirmación
    dialog.addEventListener("close", () => {
        confirmationAction = null;
    });

    // Función para guardar los productos del carrito en el almacenamiento local
    function persistProducts(products) {
        saveCartItems(products.map(({ id, name, price, quantity }) => ({
            id,
            name,
            price,
            quantity,
        })));
    }

    // Función para renderizar el estado actual del carrito de compras
    function render() {
        const products = getCartProducts();
        const count = products.reduce((sum, product) => sum + product.quantity, 0);
        // Calculo el subtotal, envío y total en centavos
        const subtotalCents = products.reduce(
            (sum, product) => sum + Math.round(product.price * 100) * product.quantity,
            0,
        );
        const freeShipping = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS;
        const shippingCents = freeShipping ? 0 : Math.round(subtotalCents * 0.1);
        const totalCents = subtotalCents + shippingCents;
        // Calculo el valor del progreso para alcanzar el envío gratis, limitado a 99% si no se alcanza
        const progressValue = freeShipping
            ? 100
            : Math.min(99, (subtotalCents / FREE_SHIPPING_THRESHOLD_CENTS) * 100);

        // Actualizo el contador de productos en el carrito y el resumen de compra
        container.querySelector(".cart-items-count").textContent =
            `${count} producto${count === 1 ? "" : "s"}`;
        // Renderizo las líneas del resumen de compra y el estado del carrito
        container.querySelector(".cart-summary-lines").innerHTML = products.length
            ? products.map((product) => `
                <div class="cart-summary-line">
                    <span>${escapeHtml(`${product.name.charAt(0).toUpperCase()}${product.name.slice(1)}`)}${product.quantity > 1 ? ` × ${product.quantity}` : ""}</span>
                    <strong>US$ ${formatDollars(Math.round(product.price * 100) * product.quantity)}</strong>
                </div>
            `).join("")
            : `<p class="cart-summary-empty">Todavía no agregaste Pokémon.</p>`;
        // Renderizo las líneas de costos del carrito, incluyendo subtotal, envío y total
        container.querySelector(".cart-cost-lines").innerHTML = `
            <div class="cart-cost-line">
                <span>Subtotal</span>
                <span>US$ ${formatDollars(subtotalCents)}</span>
            </div>
            <div class="cart-cost-line">
                <span>Envío ${freeShipping ? "(gratis)" : "(10%)"}</span>
                <span>${freeShipping ? "Gratis" : `US$ ${formatDollars(shippingCents)}`}</span>
            </div>
            <div class="cart-total-line">
                <strong>Total</strong>
                <strong>US$ ${formatDollars(totalCents)}</strong>
            </div>
        `;

        // Actualizo el mensaje de progreso para alcanzar el envío gratis y el valor del progreso
        const shippingCopy = container.querySelector(".cart-shipping-copy");
        // Si se alcanzó el envío gratis, muestro un mensaje de éxito, sino muestro cuánto falta para alcanzarlo
        if (freeShipping) {
            shippingCopy.innerHTML = `<strong class="cart-free-shipping-message">Alcanza el envío Gratis</strong>`;
        } else {
            const amountToGoCents = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents);
            shippingCopy.innerHTML = `
                <span>Te faltan <strong>US$ ${formatDollars(amountToGoCents)}</strong> para alcanzar el envío gratis.</span>
                <span class="cart-shipping-percentage">${Math.floor(progressValue)}%</span>
            `;
        }

        const progress = container.querySelector(".cart-progress");
        progress.value = progressValue;
        // Agrego o quito la clase "is-free-shipping" según si se alcanzó el envío gratis
        progress.classList.toggle("is-free-shipping", freeShipping);
        // Actualizo el atributo aria-valuetext para accesibilidad, indicando si se alcanzó el envío gratis o el porcentaje actual
        progress.setAttribute("aria-valuetext", freeShipping ? "Envío gratis alcanzado" : `${Math.floor(progressValue)}%`);

        const itemsContainer = container.querySelector(".cart-items");
        // Renderizo los productos del carrito o un estado vacío si no hay productos
        itemsContainer.innerHTML = products.length
            ? products.map((product) => `
                <article class="cart-item" data-product-id="${product.id}">
                    <img
                        class="cart-item-image"
                        src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${product.id}.png"
                        alt="${escapeHtml(product.name)}"
                        loading="lazy"
                    >
                    <div class="cart-item-details">
                        <span class="cart-item-number">#${product.id}</span>
                        <h3>${escapeHtml(product.name)}</h3>
                        <span class="cart-item-unit-price">US$ ${formatDollars(Math.round(product.price * 100))} c/u</span>
                        <div class="cart-quantity-control" aria-label="Cantidad de ${escapeHtml(product.name)}">
                            <button type="button" data-cart-action="decrease" data-product-id="${product.id}" aria-label="Quitar una unidad de ${escapeHtml(product.name)}">−</button>
                            <output aria-live="polite">${product.quantity}</output>
                            <button type="button" data-cart-action="increase" data-product-id="${product.id}" aria-label="Agregar una unidad de ${escapeHtml(product.name)}">+</button>
                        </div>
                    </div>
                    <div class="cart-item-actions">
                        <strong>US$ ${formatDollars(Math.round(product.price * 100) * product.quantity)}</strong>
                        <button class="cart-remove-button" type="button" data-cart-action="remove" data-product-id="${product.id}">
                            Eliminar
                        </button>
                    </div>
                </article>
            `).join("")
            : `
                <div class="cart-empty-state">
                    <span class="cart-empty-icon" aria-hidden="true">🛒</span>
                    <h3>Tu carrito está vacío</h3>
                    <p>Agregá tus Pokémon favoritos y los vas a encontrar acá.</p>
                    <a class="cart-continue-button" href="#inicio">Volver a la tienda</a>
                </div>
            `;

        container.querySelector('[data-cart-action="clear"]').disabled = products.length === 0;
        container.querySelector('[data-cart-action="checkout"]').disabled = products.length === 0;
    }

    // Función para actualizar la cantidad de un producto en el carrito, manejando la eliminación si la cantidad llega a cero
    function updateProductQuantity(id, amount) {
        const products = getCartProducts();
        // Busco el producto por ID en el carrito
        const product = products.find((item) => item.id === id);
        // Si no se encuentra el producto, no hago nada
        if (!product) return;

        // Si la cantidad es negativa y el producto tiene solo una unidad, muestro un diálogo de confirmación para eliminarlo
        if (amount < 0 && product.quantity === 1) {
            showDialog({
                title: "Eliminar Pokémon",
                message: "¿Seguro eliminar Pokémon del carrito?",
                confirmLabel: "Sí, eliminar",
                onConfirm: () => {
                    persistProducts(products.filter((item) => item.id !== id));
                },
            });
            return;
        }

        // Actualizo la cantidad del producto y persisto los cambios en el almacenamiento local
        product.quantity += amount;

        // Si la cantidad es menor a 1, elimino el producto del carrito
        persistProducts(products);
    }

    container.addEventListener("click", (event) => {
        const actionButton = event.target.closest("[data-cart-action]");
        // Si no se encuentra un botón de acción o está deshabilitado, no hago nada
        if (!actionButton || actionButton.disabled) return;
        // Obtengo la acción y el ID del producto desde los atributos data del botón
        const action = actionButton.dataset.cartAction;
        // Convierto el ID del producto a número para evitar problemas de tipo
        const productId = Number(actionButton.dataset.productId);
        
        // Manejo las diferentes acciones del carrito según el valor de "action"
        if (action === "increase") {
            updateProductQuantity(productId, 1);
        } else if (action === "decrease") {
            updateProductQuantity(productId, -1);
        } else if (action === "remove") {
            const product = getCartProducts().find((item) => item.id === productId);
            // Si no se encuentra el producto, no hago nada
            if (!product) return;
            
            // Muestro un diálogo de confirmación antes de eliminar el producto del carrito
            showDialog({
                title: "Eliminar Pokémon",
                message: `¿Seguro eliminar ${product.name} del carrito?`,
                confirmLabel: "Sí, eliminar",
                onConfirm: () => {
                    persistProducts(getCartProducts().filter((item) => item.id !== productId));
                },
            });
        } else if (action === "clear") {
            // Muestro un diálogo de confirmación antes de vaciar todo el carrito
            showDialog({
                title: "Vaciar carrito",
                message: "¿Seguro que querés eliminar todos los Pokémon del carrito?",
                confirmLabel: "Vaciar carrito",
                onConfirm: () => persistProducts([]),
            });
        } else if (action === "checkout") {
            // Inicio el proceso de checkout, verificando si el usuario está autenticado
            beginCheckout();
        }
    });

    // Función para abrir el cuadro de confirmación de checkout, mostrando el resumen de la compra y manejando la confirmación
    function openCheckoutConfirmation() {
        const products = getCartProducts();
        // Si no hay productos en el carrito o el usuario no está autenticado, no hago nada
        if (!products.length || !authenticatedUser) return;

        // Calculo el subtotal y el costo de envío en centavos
        const subtotalCents = products.reduce(
            (sum, product) => sum + Math.round(product.price * 100) * product.quantity,
            0,
        );
        // Calculo el costo de envío: 0 si se alcanza el umbral de envío gratis, sino 10% del subtotal
        const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : Math.round(subtotalCents * 0.1);
        // Muestro un diálogo de confirmación de compra, indicando el total a pagar y guardando la compra en el historial si se confirma
        window.sessionStorage.removeItem("pokemon-checkout-pending");
        // Muestro un diálogo de confirmación de compra, indicando el total a pagar y guardando la compra en el historial si se confirma
        showDialog({
            title: "Confirmar compra",
            message: `¿Confirmás la compra por US$ ${formatDollars(subtotalCents + shippingCents)}? Se guardará en tu historial de compras.`,
            confirmLabel: "Confirmar compra",
            // Función asíncrona para manejar la confirmación de la compra, enviando los datos al servidor y mostrando un mensaje de éxito o error
            onConfirm: async () => {
                try {
                    const response = await fetch("/api/checkout", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            items: products.map(({ id, quantity }) => ({ id, quantity })),
                        }),
                    });
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.error || "No se pudo registrar la compra.");
                    saveCartItems([]);
                    showDialog({
                        title: "Compra registrada",
                        message: `Tu orden ${result.order.orderNumber} quedó guardada en Mis compras.`,
                        confirmLabel: "Entendido",
                    });
                } catch (error) {
                    console.error(error);
                    showDialog({
                        title: "No se pudo registrar",
                        message: error.message || "Ocurrió un error al guardar la compra.",
                        confirmLabel: "Entendido",
                    });
                }
            },
        });
    }

    // Función para iniciar el proceso de checkout, verificando si el usuario está autenticado y mostrando un mensaje de login si no lo está
    function beginCheckout() {
        if (!authenticatedUser) {
            // Si el usuario no está autenticado, guardo un indicador en sessionStorage y disparo un evento para mostrar el login
            window.sessionStorage.setItem("pokemon-checkout-pending", "true");
            // Disparo un evento personalizado para indicar que se requiere login antes de continuar con el checkout
            window.dispatchEvent(new CustomEvent("pokemon-login-required"));
            return;
        }
        // Si el usuario está autenticado, abro el cuadro de confirmación de checkout
        openCheckoutConfirmation();
    }

    // Función para sincronizar la ruta actual con el estado del carrito, mostrando u ocultando el catálogo y el carrito según la ruta
    function syncRoute() {
        const isCartRoute = window.location.hash === "#carrito";
        // Si el usuario está en la ruta del carrito, muestro el carrito y oculto el catálogo, sino hago lo contrario
        const isAccountRoute = ["#ingresar", "#registro", "#mis-compras"].includes(window.location.hash);
        // Oculto el catálogo si estoy en la ruta del carrito o en la ruta de cuenta, y muestro el carrito solo si estoy en la ruta del carrito
        catalog.hidden = isCartRoute || isAccountRoute;
        //  Oculto el contenedor del carrito si no estoy en la ruta del carrito
        container.hidden = !isCartRoute;
        // Actualizo la visibilidad del feedback de búsqueda según si estoy en la ruta del carrito
        const searchFeedback = d.querySelector("#search-feedback");
        //  Si estoy en la ruta del carrito, oculto el feedback de búsqueda, sino lo muestro
        if (searchFeedback) searchFeedback.hidden = isCartRoute;
        // Si estoy en la ruta del carrito, hago scroll al inicio de la página y renderizo el carrito, además si hay un checkout pendiente y el usuario está autenticado, abro el cuadro de confirmación de checkout
        if (isCartRoute) {
            window.scrollTo({ top: 0, behavior: "smooth" });
            render();
            // Si hay un checkout pendiente y el usuario está autenticado, abro el cuadro de confirmación de checkout
            if (window.sessionStorage.getItem("pokemon-checkout-pending") === "true" && authenticatedUser) {
                openCheckoutConfirmation();
            }
        }
    }

    // Agrego listeners para sincronizar la ruta y manejar eventos relacionados con el carrito y la sesión del usuario
    window.addEventListener("hashchange", syncRoute);
    // Agrego listeners para actualizar el carrito cuando se agregan o eliminan productos, o cuando cambia la sesión del usuario
    window.addEventListener("pokemon-cart-open", render);
    // Agrego un listener para actualizar el carrito cuando se actualiza el carrito desde otro lugar de la aplicación
    window.addEventListener("pokemon-cart-updated", render);
    // Agrego un listener para actualizar el carrito cuando cambia la sesión del usuario, y si hay un checkout pendiente y el usuario está autenticado, abro el cuadro de confirmación de checkout
    window.addEventListener("pokemon-session-changed", (event) => {
        authenticatedUser = event.detail?.user ?? null;
        if (
            window.location.hash === "#carrito"
            && window.sessionStorage.getItem("pokemon-checkout-pending") === "true"
            && authenticatedUser
        ) {
            openCheckoutConfirmation();
        }
    });
    ["pokemon-home", "pokemon-type-selected", "pokemon-search"].forEach((eventName) => {
        window.addEventListener(eventName, () => {
            if (window.location.hash === "#carrito") {
                window.location.hash = "inicio";
            }
        });
    });

    // Agrego un listener para actualizar el carrito cuando cambia el almacenamiento local, útil si se abre otra pestaña y se modifica el carrito
    window.addEventListener("storage", (event) => {
        if (event.key === CART_STORAGE_KEY) render();
    });

    // Llamo a la función para sincronizar la ruta al cargar el componente, asegurándome de que el carrito se muestre correctamente según la ruta actual
    syncRoute();
}