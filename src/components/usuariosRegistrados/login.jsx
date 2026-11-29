import altaUsuario from "./altaUsuario";
import misCompras from "./misCompras";

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}

function loginView(message = "") {
    return `
        <section class="account-card account-login" aria-labelledby="login-title">
            <p class="account-eyebrow">POKESTORE</p>
            <h1 id="login-title">Ingresar</h1>
            <p class="account-intro">Accedé para consultar tus compras y finalizar tu orden.</p>
            ${message ? `<p class="account-notice">${escapeHtml(message)}</p>` : ""}
            <form class="account-form login-form" novalidate>
                <label>Nombre de usuario
                    <input name="username" type="text" autocomplete="username" required>
                </label>
                <label>Contraseña
                    <input name="password" type="password" autocomplete="current-password" required>
                </label>
                <p class="account-feedback" aria-live="polite"></p>
                <button class="account-submit" type="submit">Ingresar</button>
            </form>
            <p class="account-switch">¿Todavía no tenés usuario? <a href="#registro">Crear una cuenta</a></p>
        </section>
    `;
}

function accountErrorDialog() {
    return `
        <dialog class="account-error-dialog" aria-labelledby="account-error-title">
            <p class="account-eyebrow">POKESTORE</p>
            <h2 id="account-error-title">Revisá los datos</h2>
            <p class="account-error-message"></p>
            <button type="button" data-account-action="close-error">Entendido</button>
        </dialog>
    `;
}

export default function usuariosRegistrados(containerSelector = "#account-root") {
    const root = document.querySelector(containerSelector);
    const catalog = document.querySelector("#inicio");
    const cart = document.querySelector("#cart-root");
    if (!root || !catalog || !cart) {
        throw new Error("No se encontraron los contenedores de cuenta, tienda y carrito.");
    }

    let currentUser = null;
    let currentRoute = "";

    function setCurrentUser(user) {
        currentUser = user;
        window.dispatchEvent(new CustomEvent("pokemon-session-changed", { detail: { user } }));
    }

    function renderForm(markup) {
        root.innerHTML = `${markup}${accountErrorDialog()}`;
    }

    function showAccountError(message) {
        const dialog = root.querySelector(".account-error-dialog");
        root.querySelector(".account-error-message").textContent = message;
        if (!dialog.open) dialog.showModal();
    }

    function render() {
        const route = window.location.hash;
        const isAccountRoute = ["#ingresar", "#registro", "#mis-compras"].includes(route);
        root.hidden = !isAccountRoute;
        catalog.hidden = isAccountRoute || route === "#carrito";
        cart.hidden = route !== "#carrito";
        if (!isAccountRoute || route === currentRoute) return;
        currentRoute = route;

        if (route === "#registro") {
            renderForm(altaUsuario());
        } else if (route === "#mis-compras") {
            if (!currentUser) {
                window.sessionStorage.setItem("pokemon-account-return", "mis-compras");
                renderForm(loginView("Iniciá sesión para ver el historial de compras."));
                return;
            }
            root.innerHTML = `<div class="account-loading" role="status">Cargando tus compras...</div>`;
            misCompras()
                .then((markup) => {
                    if (window.location.hash === "#mis-compras") root.innerHTML = markup;
                })
                .catch((error) => {
                    console.error(error);
                    if (window.location.hash === "#mis-compras") {
                        root.innerHTML = `<section class="account-card"><p class="account-feedback is-error">${escapeHtml(error.message)}</p><a href="#ingresar">Volver a ingresar</a></section>`;
                    }
                });
        } else {
            const checkoutPending = window.sessionStorage.getItem("pokemon-checkout-pending") === "true";
            renderForm(loginView(checkoutPending
                ? "Iniciá sesión para confirmar y registrar tu compra."
                : ""));
        }
    }

    root.addEventListener("submit", async (event) => {
        const form = event.target.closest(".account-form");
        if (!form) return;
        event.preventDefault();
        const invalidField = [...form.elements].find((field) => !field.checkValidity());
        if (invalidField) {
            showAccountError(invalidField.validationMessage || "Completá correctamente todos los campos.");
            invalidField.focus();
            return;
        }

        const isRegistration = form.classList.contains("register-form");
        if (
            isRegistration
            && form.elements.password.value !== form.elements.confirmPassword.value
        ) {
            showAccountError("Las contraseñas no coinciden. Verificá ambas e intentá nuevamente.");
            form.elements.confirmPassword.focus();
            return;
        }

        const submitButton = form.querySelector('[type="submit"]');
        submitButton.disabled = true;

        try {
            const formData = new FormData(form);
            const response = await fetch(isRegistration ? "/api/register" : "/api/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(Object.fromEntries(formData)),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "No se pudo completar el acceso.");

            setCurrentUser(result.user);
            const checkoutPending = window.sessionStorage.getItem("pokemon-checkout-pending") === "true";
            const returnRoute = window.sessionStorage.getItem("pokemon-account-return");
            window.sessionStorage.removeItem("pokemon-account-return");
            currentRoute = "";
            window.location.hash = checkoutPending
                ? "carrito"
                : isRegistration
                    ? "inicio"
                    : returnRoute || "inicio";
            if (isRegistration && !checkoutPending) {
                window.scrollTo({ top: 0, behavior: "smooth" });
            }
        } catch (error) {
            console.error(error);
            showAccountError(error.message || "No se pudo completar el acceso.");
        } finally {
            submitButton.disabled = false;
        }
    });

    root.addEventListener("click", (event) => {
        if (!event.target.closest('[data-account-action="close-error"]')) return;
        root.querySelector(".account-error-dialog").close();
    });

    window.addEventListener("hashchange", render);
    window.addEventListener("pokemon-login-required", () => {
        window.sessionStorage.setItem("pokemon-checkout-pending", "true");
        currentRoute = "";
        window.location.hash = "ingresar";
        render();
    });
    window.addEventListener("pokemon-session-changed", (event) => {
        currentUser = event.detail?.user ?? null;
        if (window.location.hash === "#mis-compras") {
            currentRoute = "";
            render();
        }
    });

    fetch("/api/session")
        .then(async (response) => {
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "No se pudo consultar la sesión.");
            setCurrentUser(result.user);
        })
        .catch((error) => {
            console.error(error);
            window.dispatchEvent(new CustomEvent("pokemon-account-error", {
                detail: { message: "No se pudo conectar con el servicio de cuentas." },
            }));
        })
        .finally(render);

    render();
}
