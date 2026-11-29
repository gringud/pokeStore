import "../css/style.css";
import sectionCards from "./components/sectionCards";
import nav from "./components/nav";
import footer from "./components/footer";
import carritoCompras from "./components/carritoCompras";
import usuariosRegistrados from "./components/usuariosRegistrados/login";

const ubicacion = "index";
nav();
sectionCards(".grid-fluid", ubicacion);
carritoCompras();
usuariosRegistrados();
footer();