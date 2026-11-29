import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const scrypt = promisify(scryptCallback);
const databasePath = fileURLToPath(new URL("../json/usuariosRegistrados.json", import.meta.url));
const pricesPath = fileURLToPath(new URL("../json/valores_pokemon.json", import.meta.url));
const sessions = new Map();
const SESSION_COOKIE = "pokestore_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const FREE_SHIPPING_THRESHOLD_CENTS = 10000;
let pendingWrite = Promise.resolve();
let pricesByIdPromise;
let initializeDatabasePromise;

async function readDatabase() {
    let contents;
    try {
        contents = await readFile(databasePath, "utf8");
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
        if (!initializeDatabasePromise) {
            initializeDatabasePromise = saveDatabase({ users: [] })
                .then(() => ({ users: [] }))
                .finally(() => {
                    initializeDatabasePromise = null;
                });
        }
        return initializeDatabasePromise;
    }
    const database = JSON.parse(contents);
    if (!database || !Array.isArray(database.users)) {
        throw new TypeError("El archivo de usuarios no tiene un formato válido.");
    }
    return database;
}

async function saveDatabase(database) {
    const temporaryPath = `${databasePath}.${randomBytes(8).toString("hex")}.tmp`;
    try {
        await writeFile(temporaryPath, `${JSON.stringify(database, null, 2)}\n`, {
            encoding: "utf8",
            flag: "wx",
            mode: 0o600,
        });
        await rename(temporaryPath, databasePath);
    } catch (error) {
        await unlink(temporaryPath).catch(() => {});
        throw error;
    }
}

async function updateDatabase(update) {
    let result;
    const currentWrite = pendingWrite.then(async () => {
        const database = await readDatabase();
        result = await update(database);
        await saveDatabase(database);
    });
    pendingWrite = currentWrite.catch(() => {});
    await currentWrite;
    return result;
}

async function getPricesById() {
    if (!pricesByIdPromise) {
        pricesByIdPromise = readFile(pricesPath, "utf8")
            .then((contents) => {
                const prices = JSON.parse(contents);
                if (!Array.isArray(prices)) throw new TypeError("El archivo de precios no tiene un formato válido.");
                return new Map(prices.map(({ id, nombre, valor_dolares }) => [
                    Number(id),
                    { name: nombre, priceCents: Math.round(Number(valor_dolares) * 100) },
                ]));
            })
            .catch((error) => {
                pricesByIdPromise = null;
                throw error;
            });
    }
    return pricesByIdPromise;
}

function sendJson(response, status, value, headers = {}) {
    response.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        ...headers,
    });
    response.end(JSON.stringify(value));
}

function getCookies(request) {
    return Object.fromEntries((request.headers.cookie ?? "")
        .split(";")
        .map((cookie) => cookie.trim().split("="))
        .filter(([name, value]) => name && value)
        .map(([name, ...value]) => [name, decodeURIComponent(value.join("="))]));
}

function sessionCookie(value, request) {
    const secure = process.env.NODE_ENV === "production"
        && (Boolean(request.socket.encrypted) || request.headers["x-forwarded-proto"] === "https");
    return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MAX_AGE_SECONDS}${secure ? "; Secure" : ""}`;
}

function clearSessionCookie(request) {
    const secure = process.env.NODE_ENV === "production"
        && (Boolean(request.socket.encrypted) || request.headers["x-forwarded-proto"] === "https");
    return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? "; Secure" : ""}`;
}

function publicUser(user) {
    return {
        id: user.id,
        username: user.username,
        email: user.email,
    };
}

function getSessionUser(request, database) {
    const token = getCookies(request)[SESSION_COOKIE];
    const session = token && sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
        sessions.delete(token);
        return null;
    }
    return database.users.find((user) => user.id === session.userId) ?? null;
}

function validateOrigin(request) {
    const origin = request.headers.origin;
    if (!origin) return true;
    try {
        return new URL(origin).host === request.headers.host;
    } catch {
        return false;
    }
}

async function readRequestBody(request) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        size += chunk.length;
        if (size > 16_384) throw Object.assign(new Error("La solicitud es demasiado grande."), { status: 413 });
        chunks.push(chunk);
    }

    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw Object.assign(new Error("El cuerpo de la solicitud no es JSON válido."), { status: 400 });
    }
}

function validateUserData(body, includeProfile) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw Object.assign(new Error("Completá los datos del formulario."), { status: 400 });
    }

    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    if (!username || !password) {
        throw Object.assign(new Error("Ingresá tu usuario y contraseña."), { status: 400 });
    }

    if (includeProfile) {
        const email = String(body.email ?? "").trim().toLowerCase();
        const phone = String(body.phone ?? "").trim();
        const address = String(body.address ?? "").trim();
        const birthDate = String(body.birthDate ?? "");
        if (
            !/^[a-zA-Z0-9._-]{3,30}$/.test(username)
            || password.length < 1
            || password.length > 128
            || body.confirmPassword !== password
            || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            || phone.length < 6
            || address.length < 5
            || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)
            || Number.isNaN(Date.parse(`${birthDate}T00:00:00Z`))
            || birthDate > new Date().toISOString().slice(0, 10)
        ) {
            throw Object.assign(new Error("Revisá los datos. El usuario debe tener 3 a 30 caracteres, las contraseñas deben coincidir y todos los campos deben ser válidos."), { status: 400 });
        }
        return { username, password, email, phone, address, birthDate };
    }

    return { username, password };
}

function createSession(user, request, response) {
    const token = randomBytes(32).toString("base64url");
    sessions.set(token, {
        userId: user.id,
        expiresAt: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    });
    response.setHeader("Set-Cookie", sessionCookie(token, request));
    return publicUser(user);
}

async function passwordHash(password, salt) {
    return scrypt(password, salt, 64);
}

async function handleApiRequest(request, response) {
    const url = new URL(request.url, `http://${request.headers.host ?? "localhost"}`);
    const route = `${request.method} ${url.pathname}`;

    if (request.method !== "GET" && !validateOrigin(request)) {
        sendJson(response, 403, { error: "Origen de solicitud no permitido." });
        return;
    }

    try {
        if (route === "GET /api/session") {
            const database = await readDatabase();
            const user = getSessionUser(request, database);
            sendJson(response, 200, { user: user ? publicUser(user) : null });
            return;
        }

        if (route === "POST /api/register") {
            const data = validateUserData(await readRequestBody(request), true);
            const salt = randomBytes(16).toString("hex");
            const hash = Buffer.from(await passwordHash(data.password, salt)).toString("hex");
            const user = await updateDatabase((database) => {
                const duplicate = database.users.some((existing) =>
                    existing.username.toLowerCase() === data.username.toLowerCase()
                    || existing.email.toLowerCase() === data.email
                );
                if (duplicate) {
                    throw Object.assign(new Error("Ese nombre de usuario o correo ya está registrado."), { status: 409 });
                }

                const createdUser = {
                    id: randomBytes(16).toString("hex"),
                    username: data.username,
                    password: { algorithm: "scrypt", salt, hash },
                    email: data.email,
                    phone: data.phone,
                    address: data.address,
                    birthDate: data.birthDate,
                    orders: [],
                };
                database.users.push(createdUser);
                return createdUser;
            });
            sendJson(response, 201, { user: createSession(user, request, response) });
            return;
        }

        if (route === "POST /api/login") {
            const { username, password } = validateUserData(await readRequestBody(request), false);
            const database = await readDatabase();
            const user = database.users.find((existing) => existing.username.toLowerCase() === username.toLowerCase());
            if (!user || user.password?.algorithm !== "scrypt") {
                sendJson(response, 401, { error: "Usuario o contraseña incorrectos." });
                return;
            }

            const expected = Buffer.from(user.password.hash, "hex");
            const actual = Buffer.from(await passwordHash(password, user.password.salt));
            if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
                sendJson(response, 401, { error: "Usuario o contraseña incorrectos." });
                return;
            }
            sendJson(response, 200, { user: createSession(user, request, response) });
            return;
        }

        if (route === "POST /api/logout") {
            const token = getCookies(request)[SESSION_COOKIE];
            if (token) sessions.delete(token);
            sendJson(response, 200, { user: null }, { "Set-Cookie": clearSessionCookie(request) });
            return;
        }

        if (route === "GET /api/orders") {
            const database = await readDatabase();
            const user = getSessionUser(request, database);
            if (!user) {
                sendJson(response, 401, { error: "Iniciá sesión para ver tus compras." });
                return;
            }
            const orders = user.orders
                .map((order) => ({
                    ...order,
                    customer: order.customer ?? {
                        username: user.username,
                        email: user.email,
                        phone: user.phone,
                        address: user.address,
                    },
                }))
                .sort((orderA, orderB) => orderB.number - orderA.number);
            sendJson(response, 200, { orders });
            return;
        }

        if (route === "POST /api/checkout") {
            const token = getCookies(request)[SESSION_COOKIE];
            const session = token && sessions.get(token);
            if (!session || session.expiresAt <= Date.now()) {
                if (token) sessions.delete(token);
                sendJson(response, 401, { error: "Iniciá sesión para finalizar la compra." });
                return;
            }
            const userId = session.userId;
            const body = await readRequestBody(request);
            if (!Array.isArray(body?.items) || body.items.length === 0 || body.items.length > 50) {
                sendJson(response, 400, { error: "El carrito no contiene artículos válidos." });
                return;
            }

            const pricesById = await getPricesById();
            const requestedItems = body.items.map((item) => {
                const id = Number(item?.id);
                const quantity = Number(item?.quantity);
                const product = pricesById.get(id);
                if (!Number.isInteger(id) || !product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
                    throw Object.assign(new Error("Hay un producto o cantidad inválidos en el carrito."), { status: 400 });
                }
                return { id, name: product.name, priceCents: product.priceCents, quantity };
            });

            const subtotalCents = requestedItems.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
            const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : Math.round(subtotalCents * 0.1);
            const order = await updateDatabase((database) => {
                const user = database.users.find((existing) => existing.id === userId);
                if (!user) throw Object.assign(new Error("La sesión no pertenece a un usuario registrado."), { status: 401 });

                const highestOrderNumber = database.users
                    .flatMap((existing) => existing.orders)
                    .reduce((highest, existing) => Math.max(highest, Number(existing.number)), 0);
                if (highestOrderNumber >= 999999) {
                    throw Object.assign(new Error("No se pueden generar más números de compra."), { status: 409 });
                }

                const number = highestOrderNumber + 1;
                const savedOrder = {
                    number,
                    orderNumber: `#${String(number).padStart(6, "0")}`,
                    createdAt: new Date().toISOString(),
                    customer: {
                        username: user.username,
                        email: user.email,
                        phone: user.phone,
                        address: user.address,
                    },
                    items: requestedItems.map((item) => ({
                        ...item,
                        lineTotalCents: item.priceCents * item.quantity,
                    })),
                    subtotalCents,
                    shippingCents,
                    totalCents: subtotalCents + shippingCents,
                };
                user.orders.push(savedOrder);
                return savedOrder;
            });
            sendJson(response, 201, { order });
            return;
        }

        sendJson(response, 404, { error: "Ruta de API no encontrada." });
    } catch (error) {
        console.error("Error en API de usuarios y compras:", error);
        sendJson(response, error.status ?? 500, {
            error: error.status ? error.message : "No se pudo completar la solicitud.",
        });
    }
}

export function handleApi(request, response) {
    if (!new URL(request.url, "http://localhost").pathname.startsWith("/api/")) return false;
    void handleApiRequest(request, response);
    return true;
}
