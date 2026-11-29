import pokemonPrices from "../../json/valores_pokemon.json";
import { incrementCart } from "./nav";

const d = document;
const $main = d.querySelector("main");
const $links = d.querySelector(".links");
const pokeAPI = "https://pokeapi.co/api/v2/pokemon/";
const pricesById = new Map(pokemonPrices.map(({ id, valor_dolares }) => [id, valor_dolares]));
const TYPE_PAGE_SIZE = 20;
const typePokemonCache = new Map();
const POKEMON_INDEX_API = `${pokeAPI}?limit=2000`;
const TYPE_INDEX_API = "https://pokeapi.co/api/v2/type/";
let pokemonIndex;
let typeIndex;
let searchResults = [];
let currentSearchTerm = "";

function renderPokemonCard(Pokemon) {
    let image = Pokemon.sprites.other?.dream_world?.front_default
        || Pokemon.sprites.other?.["official-artwork"]?.front_default
        || Pokemon.sprites.front_default;
    let types = Pokemon.types.map(({ type }) => `
        <span class="type-badge type-${type.name}"><span>${type.name}</span></span>
    `).join("");
    let price = pricesById.get(Pokemon.id);
    let formattedPrice = price === undefined
        ? "No disponible"
        : Number(price).toLocaleString("es-AR", { maximumFractionDigits: 2 });

    return `
        <article class="card">
            <span class="pokemon-number">#${Pokemon.id}</span>
            <img src="${image}" alt="${Pokemon.name}">
            <div class="pokemon-types">${types}</div>
            <h2>${Pokemon.name}</h2>
            <p class="pokemon-price">Valor US$ ${formattedPrice}</p>
            <button class="add-to-cart" type="button"
                data-pokemon-id="${Pokemon.id}"
                data-pokemon-name="${Pokemon.name}"
                data-pokemon-price="${price ?? 0}">
                Agregar Carrito
            </button>
        </article>
    `;
}

export default function sectionCards(selector, ubicacion) {
    function updateLoadingProgress(progress) {
        const loader = $main.querySelector(".loader");
        if (!loader) return;

        const percentage = Math.min(100, Math.max(0, Math.round(progress)));
        loader.style.setProperty("--progress", `${percentage}%`);
        loader.setAttribute("aria-valuenow", percentage);
        loader.querySelector(".loader-progress").textContent = `${percentage}%`;
    }

    async function loadPokemons(url, typeOffset = null) {
        try {
            $main.classList.add("is-loading");
            $main.innerHTML = `
                <div class="loader" role="progressbar" aria-label="Cargando Pokémon"
                    aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--progress: 0%">
                    <span class="loader-progress">0%</span>
                </div>
            `;
            $links.innerHTML = "";
            let results;
            let previous;
            let next;

            if (typeOffset !== null) {
                let pokemonList = typePokemonCache.get(url);
                if (!pokemonList) {
                    const response = await fetch(url);
                    if (!response.ok) throw { status: response.status, statusText: response.statusText };
                    const typeData = await response.json();
                    pokemonList = typeData.pokemon.map(({ pokemon }) => pokemon);
                    typePokemonCache.set(url, pokemonList);
                }

                results = pokemonList.slice(typeOffset, typeOffset + TYPE_PAGE_SIZE);
                previous = typeOffset > 0
                    ? `${url}|${Math.max(0, typeOffset - TYPE_PAGE_SIZE)}`
                    : null;
                next = typeOffset + TYPE_PAGE_SIZE < pokemonList.length
                    ? `${url}|${typeOffset + TYPE_PAGE_SIZE}`
                    : null;
            } else {
                const response = await fetch(url);
                if (!response.ok) throw { status: response.status, statusText: response.statusText };
                const data = await response.json();
                results = data.results;
                previous = data.previous;
                next = data.next;
            }

            let $template = "";
            updateLoadingProgress(5);
            for(let i = 0; i < results.length; i++) {
                try {
                    let resPokemon = await fetch(results[i].url),
                        Pokemon = await resPokemon.json();

                    if (!resPokemon.ok) throw { status: resPokemon.status, statusText: resPokemon.statusText };

                    $template += renderPokemonCard(Pokemon);
                } catch (err) {
                    console.log(err);
                    let message = err.statusText || "Ocurrió un error";
                    $template += `
                        <article class="card">
                            <p>Error ${err.status}: ${message}</p>
                        </article>
                    `;
                }
                updateLoadingProgress(5 + ((i + 1) / results.length) * 95);
            }

            $main.innerHTML = $template;
            $main.classList.remove("is-loading");
            const prevLink = previous ? `<a href="${typeOffset === null ? previous : "#"}" ${typeOffset === null ? "" : `data-type-page="${previous}"`} class="prev" aria-label="Página anterior"><span aria-hidden="true">←</span> Anterior</a>` : "";
            const nextLink = next ? `<a href="${typeOffset === null ? next : "#"}" ${typeOffset === null ? "" : `data-type-page="${next}"`} class="next" aria-label="Página siguiente">Siguiente <span aria-hidden="true">→</span></a>` : "";
            $links.innerHTML = prevLink + nextLink;
        } catch (error) {
            console.error(error);
            $main.classList.remove("is-loading");
            $links.innerHTML = "";
            let message = error.statusText || "Ocurrió un error";
            $main.innerHTML = `<p>Error ${error.status}: ${message}</p>`;
        }
    }

    $links.addEventListener("click", (event) => {
        const link = event.target.closest("a");
        if (!link) return;

        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        if (link.dataset.searchPage !== undefined) {
            $main.classList.add("is-loading");
            $main.innerHTML = `
                <div class="loader" role="progressbar" aria-label="Cargando resultados"
                    aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--progress: 0%">
                    <span class="loader-progress">0%</span>
                </div>
            `;
            renderSearchPage(Number(link.dataset.searchPage));
        } else if (link.dataset.typePage) {
            const separatorIndex = link.dataset.typePage.lastIndexOf("|");
            const typeUrl = link.dataset.typePage.slice(0, separatorIndex);
            const offset = Number(link.dataset.typePage.slice(separatorIndex + 1));
            loadPokemons(typeUrl, offset);
        } else {
            loadPokemons(link.href);
        }
    });

    window.addEventListener("pokemon-type-selected", (event) => {
        const { url } = event.detail;
        d.querySelector("#search-feedback").textContent = "";
        if (url === pokeAPI) {
            loadPokemons(pokeAPI);
        } else {
            loadPokemons(url, 0);
        }
    });

    window.addEventListener("pokemon-home", () => {
        currentSearchTerm = "";
        searchResults = [];
        d.querySelector("#search-feedback").textContent = "";
        loadPokemons(pokeAPI);
    });

    window.addEventListener("pokemon-search", (event) => {
        const query = event.detail.query.trim().toLowerCase();
        const feedback = d.querySelector("#search-feedback");

        if (!query) {
            feedback.textContent = "";
            currentSearchTerm = "";
            searchResults = [];
            loadPokemons(pokeAPI);
            return;
        }

        if (query.length < 3) {
            feedback.textContent = "Escribí al menos 3 letras para buscar.";
            return;
        }

        currentSearchTerm = query;
        feedback.textContent = "Buscando Pokémon...";
        searchPokemons(query);
    });

    $main.addEventListener("click", (event) => {
        const button = event.target.closest(".add-to-cart");
        if (!button) return;

        incrementCart({
            id: button.dataset.pokemonId,
            name: button.dataset.pokemonName,
            price: button.dataset.pokemonPrice,
        });
    });

    loadPokemons(pokeAPI);

    async function searchPokemons(query) {
        try {
            $links.innerHTML = "";
            $main.classList.add("is-loading");
            $main.innerHTML = `
                <div class="loader" role="progressbar" aria-label="Buscando Pokémon"
                    aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--progress: 0%">
                    <span class="loader-progress">0%</span>
                </div>
            `;

            if (!pokemonIndex) {
                const response = await fetch(POKEMON_INDEX_API);
                if (!response.ok) throw new Error(`No se pudo cargar el índice Pokémon (${response.status}).`);
                pokemonIndex = (await response.json()).results;
            }
            updateLoadingProgress(10);

            if (!typeIndex) {
                const response = await fetch(TYPE_INDEX_API);
                if (!response.ok) throw new Error(`No se pudo cargar el índice de tipos (${response.status}).`);
                typeIndex = (await response.json()).results;
            }

            const matchingNames = pokemonIndex.filter(({ name }) => name.includes(query));
            const matchingTypes = typeIndex.filter(({ name }) => name.includes(query));
            const typePokemon = await Promise.all(matchingTypes.map(async ({ url }) => {
                const response = await fetch(url);
                if (!response.ok) throw new Error(`No se pudo buscar el tipo (${response.status}).`);
                const typeData = await response.json();
                return typeData.pokemon.map(({ pokemon }) => pokemon);
            }));

            const uniqueResults = new Map();
            [...matchingNames, ...typePokemon.flat()].forEach((pokemon) => {
                uniqueResults.set(pokemon.url, pokemon);
            });
            searchResults = [...uniqueResults.values()].sort((pokemonA, pokemonB) => {
                const idA = Number(pokemonA.url.match(/\/pokemon\/(\d+)\/?$/)?.[1]);
                const idB = Number(pokemonB.url.match(/\/pokemon\/(\d+)\/?$/)?.[1]);
                return idA - idB;
            });
            currentSearchTerm = query;

            if (searchResults.length === 0) {
                $main.innerHTML = "<p class='empty-results'>No se encontraron Pokémon con ese nombre o tipo.</p>";
                $main.classList.remove("is-loading");
                d.querySelector("#search-feedback").textContent = "";
                return;
            }

            await renderSearchPage(0);
        } catch (error) {
            console.error(error);
            $main.classList.remove("is-loading");
            $links.innerHTML = "";
            d.querySelector("#search-feedback").textContent = "No se pudo completar la búsqueda.";
            $main.innerHTML = "<p class='empty-results'>Ocurrió un error al buscar Pokémon. Intentá nuevamente.</p>";
        }
    }

    async function renderSearchPage(offset) {
        try {
            const pageResults = searchResults.slice(offset, offset + TYPE_PAGE_SIZE);
            let template = "";

            for (let index = 0; index < pageResults.length; index++) {
                const response = await fetch(pageResults[index].url);
                if (!response.ok) throw new Error(`No se pudo cargar ${pageResults[index].name} (${response.status}).`);
                template += renderPokemonCard(await response.json());
                updateLoadingProgress(5 + ((index + 1) / pageResults.length) * 95);
            }

            $main.innerHTML = template;
            $main.classList.remove("is-loading");
            d.querySelector("#search-feedback").textContent =
                `${searchResults.length} resultado${searchResults.length === 1 ? "" : "s"} para "${currentSearchTerm}".`;

            const previousLink = offset > 0
                ? `<a href="#" data-search-page="${Math.max(0, offset - TYPE_PAGE_SIZE)}" aria-label="Página anterior">← Anterior</a>`
                : "";
            const nextLink = offset + TYPE_PAGE_SIZE < searchResults.length
                ? `<a href="#" data-search-page="${offset + TYPE_PAGE_SIZE}" aria-label="Página siguiente">Siguiente →</a>`
                : "";
            $links.innerHTML = previousLink + nextLink;
        } catch (error) {
            console.error(error);
            $main.classList.remove("is-loading");
            $main.innerHTML = "<p class='empty-results'>No se pudieron cargar los resultados.</p>";
            d.querySelector("#search-feedback").textContent = "";
        }
    }
}