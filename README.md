# PokeStore

## Desarrollo local

```sh
npm install
npm run dev
```

Copiá `.env.example` como `.env.local` y completá los valores de la aplicación web de Firebase. `.env.local` no se publica en Git.

## Configuración de Firebase

1. Creá un proyecto en Firebase y agregá una aplicación web.
2. En **Authentication → Sign-in method**, habilitá **Email/Password**.
3. En **Authentication → Settings → Authorized domains**, agregá `gringud.github.io`.
4. En **Firestore Database**, creá una base de datos. En la pestaña **Rules**, reemplazá las reglas por el contenido de `firestore.rules` y publicalas.
5. Copiá la configuración de la aplicación web a `.env.local`, usando los nombres de `.env.example`.
6. En GitHub, abrí **Settings → Secrets and variables → Actions** y agregá estos repository secrets con los valores de Firebase:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
7. El workflow de Pages compilará y publicará el sitio cuando los secrets estén configurados.

El formulario conserva el ingreso por nombre de usuario. Para Firebase Authentication se genera un correo interno derivado del nombre; el correo real del formulario se guarda como dato de perfil en Firestore y no se usa para ingresar ni para recuperar contraseñas.

La configuración web de Firebase queda incluida en el JavaScript publicado y no es una contraseña; la protección de los datos depende de las reglas de Firestore.

Los usuarios y compras que existían en el JSON local no se importan automáticamente; hay que volver a crear las cuentas en Firebase.

## Alcance de la demo

Los perfiles y las compras se guardan en Firestore. Cada orden usa un identificador único generado por Firestore y el historial se ordena por fecha, sin depender de un contador global. Las reglas permiten que cada usuario lea sus propios datos y compras. El cliente calcula el precio usando `json/valores_pokemon.json`; para una tienda real, la validación del precio y el registro de órdenes deben realizarse en un backend de confianza.
