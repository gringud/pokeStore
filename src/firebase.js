import { initializeApp } from "firebase/app";
import {
    createUserWithEmailAndPassword,
    deleteUser,
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut,
} from "firebase/auth";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    getFirestore,
    orderBy,
    query,
    runTransaction,
    serverTimestamp,
    setDoc,
} from "firebase/firestore";
import pokemonPrices from "../json/valores_pokemon.json";

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const requiredConfigKeys = ["apiKey", "authDomain", "projectId", "appId"];
const firebaseConfigured = requiredConfigKeys.every((key) => firebaseConfig[key]);
const firebaseApp = firebaseConfigured ? initializeApp(firebaseConfig) : null;
const auth = firebaseApp ? getAuth(firebaseApp) : null;
const database = firebaseApp ? getFirestore(firebaseApp) : null;
const profilesBeingCreated = new Set();
const FREE_SHIPPING_THRESHOLD_CENTS = 10000;
const productsById = new Map(pokemonPrices.map(({ id, nombre, valor_dolares }) => [
    Number(id),
    { name: nombre, priceCents: Math.round(Number(valor_dolares) * 100) },
]));

function getFirebaseServices() {
    if (!auth || !database) {
        throw new Error("Falta configurar Firebase. Seguí los pasos de configuración del README.");
    }

    return { auth, database };
}

function usernameAsAuthEmail(username) {
    const normalizedUsername = username.trim().toLowerCase();
    const encodedUsername = [...normalizedUsername]
        .map((character) => character.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("");
    return `u${encodedUsername}@login.pokestore.example.com`;
}

function publicUser(uid, profile) {
    return {
        id: uid,
        username: profile.username,
        email: profile.email,
    };
}

function firebaseError(error) {
    const messages = {
        "auth/email-already-in-use": "Ese nombre de usuario ya está registrado.",
        "auth/invalid-credential": "Usuario o contraseña incorrectos.",
        "auth/invalid-email": "El nombre de usuario no es válido.",
        "auth/network-request-failed": "No se pudo conectar con Firebase. Revisá tu conexión.",
        "auth/operation-not-allowed": "Habilitá el proveedor Email/Password en Firebase Authentication.",
        "auth/weak-password": "La contraseña no cumple los requisitos de Firebase.",
        "firestore/permission-denied": "Firebase rechazó la operación. Verificá las reglas de Firestore.",
        "permission-denied": "Firebase rechazó la operación. Verificá las reglas de Firestore.",
    };
    return new Error(messages[error?.code] || error?.message || "No se pudo completar la operación en Firebase.");
}

export async function registerUser(data) {
    const { auth, database } = getFirebaseServices();
    let credential;
    try {
        credential = await createUserWithEmailAndPassword(
            auth,
            usernameAsAuthEmail(data.username),
            data.password,
        );
    } catch (error) {
        throw firebaseError(error);
    }

    profilesBeingCreated.add(credential.user.uid);
    const profile = {
        username: data.username.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone.trim(),
        address: data.address.trim(),
        birthDate: data.birthDate,
        createdAt: serverTimestamp(),
    };
    try {
        await setDoc(doc(database, "users", credential.user.uid), profile);
        return publicUser(credential.user.uid, profile);
    } catch (error) {
        try {
            await deleteUser(credential.user);
        } catch (cleanupError) {
            console.error("No se pudo eliminar una cuenta incompleta de Firebase:", cleanupError);
        }
        throw firebaseError(error);
    } finally {
        profilesBeingCreated.delete(credential.user.uid);
    }
}

export async function signInUser(username, password) {
    const { auth, database } = getFirebaseServices();
    try {
        const credential = await signInWithEmailAndPassword(
            auth,
            usernameAsAuthEmail(username),
            password,
        );
        const profileSnapshot = await getDoc(doc(database, "users", credential.user.uid));
        if (!profileSnapshot.exists()) {
            await signOut(auth);
            throw new Error("La cuenta no tiene un perfil de usuario en Firestore.");
        }
        return publicUser(credential.user.uid, profileSnapshot.data());
    } catch (error) {
        throw firebaseError(error);
    }
}

export function subscribeToSession(onUser, onError) {
    if (!auth || !database) {
        onUser(null);
        return () => {};
    }

    return onAuthStateChanged(auth, async (firebaseUser) => {
        if (!firebaseUser) {
            onUser(null);
            return;
        }

        try {
            const profileSnapshot = await getDoc(doc(database, "users", firebaseUser.uid));
            if (profileSnapshot.exists()) {
                onUser(publicUser(firebaseUser.uid, profileSnapshot.data()));
            } else if (!profilesBeingCreated.has(firebaseUser.uid)) {
                onError(new Error("No se encontró el perfil de usuario en Firestore."));
            }
        } catch (error) {
            onError(firebaseError(error));
        }
    }, (error) => onError(firebaseError(error)));
}

export async function signOutUser() {
    const { auth } = getFirebaseServices();
    try {
        await signOut(auth);
    } catch (error) {
        throw firebaseError(error);
    }
}

export async function getOrders() {
    const { auth, database } = getFirebaseServices();
    if (!auth.currentUser) throw new Error("Iniciá sesión para ver tus compras.");

    try {
        const ordersQuery = query(
            collection(database, "users", auth.currentUser.uid, "orders"),
            orderBy("createdAt", "desc"),
        );
        const snapshot = await getDocs(ordersQuery);
        return snapshot.docs.map((orderDocument) => {
            const order = orderDocument.data();
            return {
                ...order,
                createdAt: order.createdAt?.toDate().toISOString() ?? new Date().toISOString(),
            };
        });
    } catch (error) {
        throw firebaseError(error);
    }
}

export async function createOrder(cartItems) {
    const { auth, database } = getFirebaseServices();
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) throw new Error("Iniciá sesión para finalizar la compra.");
    if (!Array.isArray(cartItems) || cartItems.length === 0 || cartItems.length > 50) {
        throw new Error("El carrito no contiene artículos válidos.");
    }

    try {
        const profileSnapshot = await getDoc(doc(database, "users", firebaseUser.uid));
        if (!profileSnapshot.exists()) throw new Error("No se encontró el perfil de usuario.");
        const profile = profileSnapshot.data();
        const items = cartItems.map((item) => {
            const id = Number(item?.id);
            const quantity = Number(item?.quantity);
            const product = productsById.get(id);
            if (!Number.isInteger(id) || !product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
                throw new Error("Hay un producto o cantidad inválidos en el carrito.");
            }
            return {
                id,
                name: product.name,
                priceCents: product.priceCents,
                quantity,
                lineTotalCents: product.priceCents * quantity,
            };
        });
        const subtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
        const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
            ? 0
            : Math.round(subtotalCents * 0.1);
        const customer = {
            username: profile.username,
            email: profile.email,
            phone: profile.phone,
            address: profile.address,
        };
        const counterReference = doc(database, "counters", "orderSequence");
        const orderReference = doc(collection(database, "users", firebaseUser.uid, "orders"));
        const createdAt = new Date().toISOString();
        let number;

        await runTransaction(database, async (transaction) => {
            const counterSnapshot = await transaction.get(counterReference);
            number = (counterSnapshot.exists() ? Number(counterSnapshot.data().value) : 0) + 1;
            transaction.set(counterReference, { value: number });
            transaction.set(orderReference, {
                number,
                orderNumber: `#${String(number).padStart(6, "0")}`,
                createdAt: serverTimestamp(),
                customer,
                items,
                subtotalCents,
                shippingCents,
                totalCents: subtotalCents + shippingCents,
            });
        });

        return {
            number,
            orderNumber: `#${String(number).padStart(6, "0")}`,
            createdAt,
            customer,
            items,
            subtotalCents,
            shippingCents,
            totalCents: subtotalCents + shippingCents,
        };
    } catch (error) {
        throw firebaseError(error);
    }
}
