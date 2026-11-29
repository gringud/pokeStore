# PokeStore

## Desarrollo

```sh
npm install
npm run dev
```

La aplicación de desarrollo incluye una API local para cuentas y compras. Los registros se guardan en `json/usuariosRegistrados.json` (se inicializa con la estructura de `json/usuariosRegistrados.example.json` si no existe); las contraseñas se almacenan con hash scrypt, no como texto plano. El archivo de usuarios está bloqueado para acceso estático desde el navegador y excluido de Git para no publicar datos personales.

## Producción local

```sh
npm run build
npm start
```

El servidor Node sirve los archivos compilados y la API desde el mismo origen. Para un despliegue, ejecutar el servidor detrás de HTTPS y configurar `NODE_ENV=production`; definir `PORT` y `HOST` según el entorno.

El archivo JSON contiene datos personales y debe mantenerse en almacenamiento privado con permisos restringidos y copias de seguridad protegidas. La sesión de acceso se mantiene en memoria del servidor y se cierra al reiniciarlo.
