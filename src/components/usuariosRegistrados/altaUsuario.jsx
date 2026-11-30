export default function altaUsuario() {
    return `
        <section class="account-card account-register" aria-labelledby="register-title">
            <p class="account-eyebrow">POKESTORE</p>
            <h1 id="register-title">Crear cuenta</h1>
            <p class="account-intro">Registrate para guardar tus compras y consultarlas cuando quieras.</p>
            <form class="account-form register-form" novalidate>
                <label>Nombre de usuario
                    <input name="username" type="text" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._\\-]+" autocomplete="username" required>
                    <small>Usá de 3 a 30 letras, números, puntos, guiones o guiones bajos.</small>
                </label>
                <label>Contraseña
                    <input name="password" type="password" minlength="6" maxlength="128" autocomplete="new-password" required>
                    <small>Usá al menos 6 caracteres.</small>
                </label>
                <label>Confirmar contraseña
                    <input name="confirmPassword" type="password" maxlength="128" autocomplete="new-password" required>
                </label>
                <label>Correo electrónico
                    <input name="email" type="email" autocomplete="email" required>
                </label>
                <label>Teléfono
                    <input name="phone" type="tel" minlength="6" autocomplete="tel" required>
                </label>
                <label>Dirección
                    <input name="address" type="text" minlength="5" autocomplete="street-address" required>
                </label>
                <label>Fecha de nacimiento
                    <input name="birthDate" type="date" autocomplete="bday" required>
                </label>
                <p class="account-feedback" aria-live="polite"></p>
                <button class="account-submit" type="submit">Crear usuario</button>
            </form>
            <p class="account-switch">¿Ya tenés cuenta? <a href="#ingresar">Ingresá</a></p>
        </section>
    `;
}
