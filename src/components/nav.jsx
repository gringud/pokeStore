const d = document;
const typeAPI = "https://pokeapi.co/api/v2/type/";
export const CART_STORAGE_KEY = "pokemon-cart";

export function getCartItems() {
    const storedCart = localStorage.getItem(CART_STORAGE_KEY);
    if (!storedCart) return [];

    const cartItems = JSON.parse(storedCart);
    if (!Array.isArray(cartItems)) {
        throw new TypeError("El carrito guardado en localStorage no tiene un formato válido.");
    }

    // valido que no tenga datos corruptos o modificados en el localStorage
    cartItems.forEach((item) => {
        if (
            !item
            || !Number.isInteger(Number(item.id))
            || typeof item.name !== "string"
            || !item.name
            || !Number.isFinite(Number(item.price))
            || Number(item.price) < 0
            || (item.quantity !== undefined && (!Number.isInteger(item.quantity) || item.quantity < 1))
        ) {
            throw new TypeError("Un producto guardado en el carrito no tiene datos válidos.");
        }
    });

    return cartItems;
}

//valido la cantidad total de unidades que hay en el carrito
export function getCartItemCount() {
    return getCartItems().reduce((count, item) => count + (item.quantity ?? 1), 0);
}

//actualizo el contador del carrito
function updateCartBadge(count) {
    const countBadge = d.querySelector("#cart-count");
    const cartButton = d.querySelector(".cart-button");
    if (!countBadge || !cartButton) {
        throw new Error("No se encontró el contador del carrito.");
    }

    countBadge.textContent = String(count);
    countBadge.hidden = count === 0;
    cartButton.setAttribute("aria-label", `Carrito de compras, ${count} productos`);
}

//guardo el carrito en el navegador y actualizo el contador
export function saveCartItems(cartItems) {
    if (!Array.isArray(cartItems)) {
        throw new TypeError("Los productos del carrito deben estar en una lista.");
    }

    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    updateCartBadge(cartItems.reduce((count, item) => count + (item.quantity ?? 1), 0));
    window.dispatchEvent(new CustomEvent("pokemon-cart-updated"));
}

// creo el nav de la página y agrego los eventos de interacción
export default function nav(containerSelector = "#nav-root") {
    const container = d.querySelector(containerSelector);
    if (!container) {
        throw new Error(`No se encontró el contenedor de navegación: ${containerSelector}`);
    }

    //creo el contenido del nav
    container.innerHTML = `
        <header class="site-header">
            <a class="brand" href="#inicio" aria-label="PokeStore, inicio">
                <svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
                    <circle cx="24" cy="24" r="20" fill="#f23838" stroke="#141414" stroke-width="3"/>
                    <path d="M5 24h38a19 19 0 0 1-38 0" fill="#fff"/>
                    <path d="M4 24h40" stroke="#141414" stroke-width="4"/>
                    <circle cx="24" cy="24" r="7" fill="#fff" stroke="#141414" stroke-width="3"/>
                </svg>
                <span>PokeStore</span>
            </a>

            <button class="menu-toggle" type="button" aria-label="Abrir menú" aria-expanded="false">
                <span></span><span></span><span></span>
            </button>

            <nav class="site-navigation" aria-label="Navegación principal">
                <a class="nav-link active" href="#inicio">Inicio</a>
                <div class="nav-product-group">
                    <button class="nav-link products-toggle" type="button" aria-expanded="false" aria-controls="pokemon-types">
                        Tipos <span class="nav-caret" aria-hidden="true">▾</span>
                    </button>
                    <div class="type-dropdown" id="pokemon-types">
                        <button class="type-option" type="button" data-type-url="https://pokeapi.co/api/v2/pokemon/">Todos los Pokémon</button>
                        <p class="type-loading">Cargando tipos...</p>
                    </div>
                </div>
                <a class="nav-link" href="#contacto">Contacto</a>
            </nav>

            <form class="nav-search" role="search">
                <input type="search" placeholder="Buscar Pokémon por nombre o tipo..." aria-label="Buscar Pokémon por nombre o tipo">
                <button type="submit" aria-label="Buscar Pokémon">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="10.8" cy="10.8" r="6.8"></circle>
                        <path d="m16 16 5 5"></path>
                    </svg>
                </button>
            </form>

            <div class="nav-actions">
                <a class="login-button" href="#ingresar">Ingresar</a>
                <button class="logout-button" type="button" hidden>Cerrar sesión</button>
                <button class="cart-button" type="button" aria-label="Carrito de compras, 0 productos">
                    <svg viewBox="0 0 32 32" aria-hidden="true">
                        <path d="M2 5h4l3.2 15.1a2 2 0 0 0 2 1.6h13.5a2 2 0 0 0 1.9-1.4L30 10H8"/>
                        <path d="M12 12v7m5-7v7m5-7v7M11 25h.1M24 25h.1"/>
                    </svg>
                    <span class="cart-count" id="cart-count" hidden>0</span>
                </button>
            </div>
        </header>
    `;

    //creo el header y el nav, y agrego los eventos de interacción
    const header = container.querySelector(".site-header");
    
    //evito que el header se superponga al contenido cuando se hace scroll, ajustando el padding del contenedor principal
    const syncHeaderSpace = () => {
        container.style.height = `${Math.ceil(header.getBoundingClientRect().height)}px`;
    };

    //ejecuto la funcion para que calcule los pixeles del header y los agregue al contenedor principal, y luego creo un observer para que se ejecute cada vez que el header cambie de tamaño
    syncHeaderSpace();
    
    //asigno un observer para que se ejecute cada vez que el header cambie de tamaño
    const headerResizeObserver = new ResizeObserver(syncHeaderSpace);
    headerResizeObserver.observe(header);

    //lee el carrito del localStorage y actualiza el contador del carrito en el nav
    updateCartBadge(getCartItemCount());

    //creo las referencias a los elementos del nav y agrego los eventos de interacción
    const menuToggle = container.querySelector(".menu-toggle");
    const menu = container.querySelector(".site-navigation");
    const productsToggle = container.querySelector(".products-toggle");
    const typeDropdown = container.querySelector(".type-dropdown");
    const searchForm = container.querySelector(".nav-search");
    const searchInput = searchForm.querySelector("input");
    const homeLink = container.querySelector('.nav-link[href="#inicio"]');
    const cartButton = container.querySelector(".cart-button");
    const loginButton = container.querySelector(".login-button");
    const logoutButton = container.querySelector(".logout-button");

    //evento login para ingresar un nuevo usuario
    loginButton.addEventListener("click", (event) => {
        event.preventDefault();
        const destination = new URL(loginButton.href).hash || "#ingresar";
        if (window.location.hash !== destination) window.location.hash = destination;
        
        //evento para ir arriba de la pagina cuando se hace click en el boton de login
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    //controla el menu hamburguesa y el dropdown de tipos de pokemon, y cierra el menu si se hace click fuera del nav
    menuToggle.addEventListener("click", () => {
        const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
        menuToggle.setAttribute("aria-expanded", String(!isOpen));
        menuToggle.setAttribute("aria-label", isOpen ? "Abrir menú" : "Cerrar menú");
        menu.classList.toggle("is-open", !isOpen);
    });

    //cerrar el menu hamburguesa y el dropdown de tipos de pokemon si se hace click fuera del nav
    d.addEventListener("click", (event) => {
        if (menu.contains(event.target) || menuToggle.contains(event.target)) return;
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Abrir menú");
        menu.classList.remove("is-open");
        productsToggle.setAttribute("aria-expanded", "false");
        typeDropdown.classList.remove("is-open");
    });

    //cierra el menu hamburguesa y el dropdown de tipos de pokemon si se hace click en un enlace del nav
    menu.addEventListener("click", (event) => {
        const navigationOption = event.target.closest("a, .type-option");
        if (!navigationOption) return;
        if (!navigationOption.matches('a[href="#contacto"]')) searchInput.value = "";
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Abrir menú");
        menu.classList.remove("is-open");
        productsToggle.setAttribute("aria-expanded", "false");
        typeDropdown.classList.remove("is-open");
    });

    //boton inicio que restablece la pagina a su estado inicial y limpia el input de busqueda
    homeLink.addEventListener("click", (event) => {
        event.preventDefault();
        searchInput.value = "";
        if (window.location.hash !== "#inicio") {
            window.location.hash = "inicio";
        }
        window.dispatchEvent(new CustomEvent("pokemon-home"));
    });

    //boton carrito que abre la pagina del carrito de compras y limpia el input de busqueda
    cartButton.addEventListener("click", () => {
        searchInput.value = "";
        if (window.location.hash === "#carrito") {
            window.dispatchEvent(new CustomEvent("pokemon-cart-open"));
            return;
        }
        window.location.hash = "carrito";
    });

    //evento para actualizar el estado de la sesión del usuario cada vez que se inicia o cierra sesión, y actualizar el nav en consecuencia sin recargar la pagina
    window.addEventListener("pokemon-session-changed", (event) => {
        const user = event.detail?.user;
        loginButton.textContent = user ? user.username : "Ingresar";
        loginButton.href = user ? "#mis-compras" : "#ingresar";
        loginButton.setAttribute("aria-label", user ? `Mis compras de ${user.username}` : "Ingresar");
        logoutButton.hidden = !user;
        syncHeaderSpace();
    });

    //evento para cerrar la sesión del usuario y actualizar el nav en consecuencia sin recargar la pagina
    logoutButton.addEventListener("click", async () => {
        try {
            const response = await fetch("/api/logout", { method: "POST" });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "No se pudo cerrar la sesión.");
            window.sessionStorage.removeItem("pokemon-checkout-pending");
            window.dispatchEvent(new CustomEvent("pokemon-session-changed", { detail: { user: null } }));
            window.location.hash = "inicio";
        } catch (error) {
            console.error(error);
            window.dispatchEvent(new CustomEvent("pokemon-account-error", {
                detail: { message: error.message || "No se pudo cerrar la sesión." },
            }));
        }
    });

    //controla el menu hamburguesa y el dropdown de tipos de pokemon, y cierra el menu si se hace click fuera del nav
    productsToggle.addEventListener("click", () => {
        const isOpen = productsToggle.getAttribute("aria-expanded") === "true";
        productsToggle.setAttribute("aria-expanded", String(!isOpen));
        typeDropdown.classList.toggle("is-open", !isOpen);
    });

    //evento para seleccionar un tipo de pokemon y disparar un evento personalizado con la información del tipo seleccionado
    typeDropdown.addEventListener("click", (event) => {
        const option = event.target.closest(".type-option");
        
        //si no se hace click en un boton de tipo, corto la ejecucion de la funcion
        if (!option) return;

        //desplazamiento de la pantalla hacia arriba al hacer click
        window.scrollTo({ top: 0, behavior: "smooth" });
        window.dispatchEvent(new CustomEvent("pokemon-type-selected", {
            detail: {
                url: option.dataset.typeUrl,
                name: option.dataset.typeName || ""
            }
        }));
    });

    //ejecuto la funcion dispatchPokemonSearch y envio el contenido de la variable para la busqueda de pokemon
    searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        dispatchPokemonSearch(searchInput.value);
    });

    //limpio el input de busqueda y ejecuto la funcion dispatchPokemonSearch con un string vacio para que se muestren todos los pokemon
    searchInput.addEventListener("search", () => {
        if (!searchInput.value) dispatchPokemonSearch("");
    });

    //funcion para disparar un evento personalizado con la información de la busqueda de pokemon
    function dispatchPokemonSearch(value) {
        window.dispatchEvent(new CustomEvent("pokemon-search", {
            detail: { query: value }
        }));
    }

    //evento para actualizar el contador del carrito cada vez que se agrega o elimina un producto del carrito
    window.addEventListener("storage", (event) => {
        if (event.key === CART_STORAGE_KEY) {
            updateCartBadge(getCartItemCount());
        }
    });

    //cargo los tipos de pokemon en el dropdown del nav
    loadPokemonTypes(typeDropdown);
}

//funcion para cargar los tipos de pokemon desde la API y agregarlos al dropdown del nav
async function loadPokemonTypes(dropdown) {
    try {
        const response = await fetch(typeAPI);
        if (!response.ok) throw new Error(`No se pudieron cargar los tipos (${response.status}).`);

        const data = await response.json();

        //creo el innerHTML renderizado para que cada tipo de pokemon sea un boton en el dropdown del nav
        dropdown.innerHTML = `
            <button class="type-option" type="button" data-type-url="https://pokeapi.co/api/v2/pokemon/">Todos los Pokémon</button>
            ${data.results.map(({ name, url }) => `
                <button class="type-option" type="button" data-type-url="${url}" data-type-name="${name}">
                    ${name}
                </button>
            `).join("")}
        `;
    } catch (error) {
        console.error(error);
        dropdown.innerHTML = `<p class="type-error">No se pudieron cargar los tipos.</p>`;
    }
}

//funcion para agregar un producto al carrito, validando que los datos del producto sean correctos
export function incrementCart(product) {
    //valido que el producto tenga los datos correctos antes de agregarlo al carrito
    if (!product || !Number.isInteger(Number(product.id)) || !product.name) {
        throw new TypeError("Los datos del Pokémon para el carrito no son válidos.");
    }

    const price = Number(product.price);
    //valido que el precio del producto sea un numero y que sea mayor o igual a 0
    if (!Number.isFinite(price) || price < 0) {
        throw new TypeError("El precio del Pokémon para el carrito no es válido.");
    }

    //valido que los productos del carrito tengan los datos correctos antes de agregarlos al carrito
    const cartItemsById = new Map();
    getCartItems().forEach((item) => {
        const id = Number(item.id);
        const existing = cartItemsById.get(id);
        if (existing) {
            existing.quantity = (existing.quantity ?? 1) + (item.quantity ?? 1);
        } else {
            cartItemsById.set(id, { ...item, id, quantity: item.quantity ?? 1 });
        }
    });

    const cartItems = [...cartItemsById.values()];
    const existingItem = cartItems.find((item) => item.id === Number(product.id));
    //si el producto ya existe en el carrito, incremento la cantidad en 1, sino lo agrego al carrito con cantidad 1
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cartItems.push({
            id: Number(product.id),
            name: product.name,
            price,
            quantity: 1,
        });
    }
    //guardo el carrito en el localStorage y actualizo el contador del carrito en el nav
    saveCartItems(cartItems);
}
