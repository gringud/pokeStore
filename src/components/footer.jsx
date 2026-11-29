import footerLogo from "../../images/img/logoPokemon-footer.png";

const d = document;

// Función para renderizar el pie de página en el contenedor especificado
export default function footer(containerSelector = "#contacto") {
    const container = d.querySelector(containerSelector);
    if (!container) {
        throw new Error(`No se encontró el contenedor del pie de página: ${containerSelector}`);
    }

    // Contenido del pie de página
    container.innerHTML = `
        <div class="footer-main">
            <div class="footer-content">
                <section class="footer-brand" aria-label="Acerca de PokeStore">
                    <a class="footer-logo" href="#inicio" aria-label="PokeStore, inicio">
                        <img src="${footerLogo}" alt="PokeStore" />
                    </a>
                    <p>Ofrecemos los mejores productos con la más alta calidad para acompañarte en tu día a día.</p>
                    <div class="footer-socials" aria-label="Redes sociales">
                        <a href="#facebook" aria-label="Facebook">Fb</a>
                        <a href="#instagram" aria-label="Instagram">Ig</a>
                        <a href="#twitter" aria-label="Twitter">Tw</a>
                    </div>
                </section>

                <nav class="footer-column" aria-label="Enlaces rápidos">
                    <h2>Enlaces Rápidos</h2>
                    <a href="#inicio">Inicio</a>
                    <a href="#products">Productos</a>
                    <a href="#about">Sobre Nosotros</a>
                    <a href="#faq">Preguntas Frecuentes</a>
                </nav>

                <section class="footer-column">
                    <h2>Contacto</h2>
                    <p><span aria-hidden="true">📍</span> Saavedra, Ciudad Autónoma de Buenos Aires</p>
                    <a href="tel:+541112345678"><span aria-hidden="true">📞</span> +54 11 1234-5678</a>
                    <a href="mailto:contacto@contacto.com.ar"><span aria-hidden="true">✉️</span> contacto@contacto.com.ar</a>
                </section>

                <section class="footer-column footer-newsletter">
                    <h2>Newsletter</h2>
                    <p>Suscribite para recibir nuestras últimas novedades y ofertas especiales.</p>
                    <form class="newsletter-form">
                        <label class="visually-hidden" for="newsletter-email">Tu correo electrónico</label>
                        <input id="newsletter-email" name="email" type="email" placeholder="Tu correo electrónico" required>
                        <button type="submit">Enviar</button>
                    </form>
                    <p class="newsletter-feedback" aria-live="polite"></p>
                </section>
            </div>
        </div>

        <div class="footer-bottom">
            <p>© ${new Date().getFullYear()} PokeStore. Todos los derechos reservados.</p>
            <div>
                <a href="#terms">Términos y Condiciones</a>
                <a href="#privacy">Política de Privacidad</a>
            </div>
        </div>
    `;

    // Agrego un listener al formulario de newsletter para manejar el envío
    container.querySelector(".newsletter-form").addEventListener("submit", (event) => {
        event.preventDefault();
        container.querySelector(".newsletter-feedback").textContent =
            "La suscripción al newsletter todavía no está conectada.";
    });
}