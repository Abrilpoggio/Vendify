'use strict';
/* ===== Iconos vectoriales ilustrados (estilo Vendify: duotono limpio, 100% nítidos en Windows/Mac/Web) ===== */
const sv = (body, cls = 'vi') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

/* Iconos de interfaz (barra superior, botones, acciones) */
const UI_ICON = {
  cart: sv('<circle cx="9" cy="20" r="1.6"/><circle cx="17" cy="20" r="1.6"/><path d="M3 4h2.4l2.2 10.6a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L20.5 7H6.2"/>'),
  box: sv('<path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3z"/><path d="M4 7.3 12 12l8-4.7M12 12v9.2M8 5l8 4.6"/>'),
  chart: sv('<path d="M4 20h16"/><rect x="6" y="11" width="3" height="6" rx="1"/><rect x="11" y="6" width="3" height="11" rx="1"/><rect x="16" y="9" width="3" height="8" rx="1"/>'),
  receipt: sv('<path d="M6 3h12a1 1 0 0 1 1 1v16l-2.5-1.8L14 20l-2-1.8L10 20l-2.5-1.8L5 20V4a1 1 0 0 1 1-1z"/><path d="M9 8h6M9 12h6M9 15.5h3.5"/>'),
  archive: sv('<rect x="3" y="4" width="18" height="4" rx="1.2"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'),
  settings: sv('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z"/>'),
  theme: sv('<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>'),
  sun: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>'),
  search: sv('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/>'),
  scan: sv('<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M7 9v6M10 8v8M13.5 9v6M17 8v8"/>'),
  trash: sv('<path d="M4 7h16M9.5 7V4.8c0-.5.4-.8.9-.8h3.2c.5 0 .9.3.9.8V7M6.5 7l.9 12a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5l.9-12"/><path d="M10 11v5.5M14 11v5.5"/>'),
  edit: sv('<path d="M12 20h8"/><path d="M16.2 4.2a2 2 0 0 1 2.8 2.8L8 18l-4 1 1-4z"/>'),
  cash: sv('<rect x="2.5" y="6" width="19" height="12" rx="2.2"/><circle cx="12" cy="12" r="2.7"/><path d="M6 9.5h.01M18 14.5h.01"/>'),
  qr: sv('<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h3v3h-3zM17 17h3.5v3.5H17zM20.5 14v.01M14 20.5h.01"/>'),
  card: sv('<rect x="2.5" y="5.5" width="19" height="13" rx="2.2"/><path d="M2.5 10h19M6.5 15h4"/>'),
  trophy: sv('<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2 2 0 0 0 0 4H7M17 6h2.5a2 2 0 0 1 0 4H17M12 14v4M8.5 20h7"/>'),
  spark: sv('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M6.3 6.3l2.1 2.1M15.6 15.6l2.1 2.1M17.7 6.3l-2.1 2.1M8.4 15.6l-2.1 2.1"/><circle cx="12" cy="12" r="3"/>'),
  download: sv('<path d="M12 4v11m0 0-4-4m4 4 4-4"/><path d="M4 18.5v.5a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-.5"/>'),
  bolt: sv('<path d="M13 2.5 5.5 13h5.8L10.5 21.5 18.5 11h-5.8z"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  chat: sv('<path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.3L3 20.5l1.8-5.3A8.4 8.4 0 1 1 21 11.5z"/>'),
  phone: sv('<rect x="5" y="2.5" width="11" height="19" rx="2.4"/><path d="M9 5.5h3M10.5 18.5h.01"/><path d="M18.8 8.5a4.5 4.5 0 0 1 0 7M21.4 6.2a8 8 0 0 1 0 11.6"/>'),
};

/* Ilustraciones de productos (estilo sticker duotono a juego con el logo Vendify; trazos en azul marino #13254E) */
const pi = body => `<svg class="pi" viewBox="0 0 40 40" fill="none" aria-hidden="true">${body}</svg>`;

const PROD_ICON = {
  // Caramelo envuelto (naranja + celeste + trazos azul marino)
  candy: pi(`
    <path d="M6.5 15.5 13 20l-6.5 4.5c.8-3 .8-6 0-9zM33.5 15.5 27 20l6.5 4.5c-.8-3-.8-6 0-9z" fill="#8DB4F0" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <rect x="11.5" y="12.5" width="17" height="15" rx="7.5" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2"/>
    <path d="M16.8 14.5c2.1 3.3 2.1 7.7 0 11M22.2 14.5c2.1 3.3 2.1 7.7 0 11" stroke="#FFF" stroke-width="2" stroke-linecap="round" opacity=".92"/>
  `),
  // Pan / Baguette dorada con cortes diagonales
  bread: pi(`
    <path d="M9.5 28.5c-2.6-2.6-2.2-7.3 1.4-11l7.6-7.6c3.7-3.6 8.4-4 11-1.4 2.6 2.6 2.2 7.3-1.4 11l-7.6 7.6c-3.7 3.6-8.4 4-11 1.4z" fill="#FFB057" stroke="#13254E" stroke-width="2.2"/>
    <path d="M17.5 13.5c1.8.4 3.2 1.8 3.6 3.6M13.5 17.5c1.8.4 3.2 1.8 3.6 3.6M21.5 9.5c1.8.4 3.2 1.8 3.6 3.6" stroke="#13254E" stroke-width="2.1" stroke-linecap="round"/>
  `),
  // Bolsa de compras con manija
  bag: pi(`
    <path d="M9.5 14.5h21l-1.8 18a2.5 2.5 0 0 1-2.5 2.2H13.8a2.5 2.5 0 0 1-2.5-2.2z" fill="#8DB4F0" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M15 14.5V10.8a5 5 0 0 1 10 0v3.7" stroke="#FD7C1A" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="15.2" cy="19" r="1.4" fill="#13254E"/><circle cx="24.8" cy="19" r="1.4" fill="#13254E"/>
    <path d="M16.5 24.5a4.5 4.5 0 0 0 7 0" stroke="#13254E" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Cubo de hielo cristalino isométrico + destello
  ice: pi(`
    <path d="M20 7 31.5 13.5v13L20 33 8.5 26.5v-13z" fill="#BCE0FF" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M8.8 13.7 20 20l11.2-6.3M20 20v12.8" stroke="#13254E" stroke-width="2" stroke-linejoin="round"/>
    <path d="M14.5 12 19.5 9.2" stroke="#FFF" stroke-width="2.3" stroke-linecap="round"/>
    <path d="M33.5 7v4M31.5 9h4" stroke="#FD7C1A" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Carga virtual: smartphone con rayo naranja
  topup: pi(`
    <rect x="11.5" y="5.5" width="17" height="29" rx="3.5" fill="#EAF2FF" stroke="#13254E" stroke-width="2.2"/>
    <path d="M17.5 8.8h5" stroke="#13254E" stroke-width="2" stroke-linecap="round"/>
    <path d="M21.2 13 15.8 20.5h4.3L18.8 27l5.4-7.5h-4.3z" fill="#FD7C1A" stroke="#13254E" stroke-width="1.8" stroke-linejoin="round"/>
  `),
  // Monto libre / etiqueta de precio con signo +
  tag: pi(`
    <path d="M8 20.8V10.5A2.5 2.5 0 0 1 10.5 8h10.3a2.5 2.5 0 0 1 1.8.7l9.2 9.2a2.5 2.5 0 0 1 0 3.6l-8.3 8.3a2.5 2.5 0 0 1-3.6 0l-9.2-9.2a2.5 2.5 0 0 1-.7-1.8z" fill="#FFE0C2" stroke="#13254E" stroke-width="2.2"/>
    <circle cx="14" cy="14" r="2.1" fill="#FD7C1A"/>
    <path d="M21 17v7M17.5 20.5h7" stroke="#13254E" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Gaseosa / bebida con sorbete
  soda: pi(`
    <path d="M13 14h14l-1.6 18.5a2.2 2.2 0 0 1-2.2 2H16.8a2.2 2.2 0 0 1-2.2-2z" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M11.5 14h17" stroke="#13254E" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M21 14l2.2-7.5h3.8" stroke="#8DB4F0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M14.2 21.5h11.6" stroke="#FFF" stroke-width="2.4" stroke-linecap="round"/>
  `),
  // Agua mineral
  water: pi(`
    <path d="M20 6.5S29.5 18 29.5 24.5a9.5 9.5 0 0 1-19 0C10.5 18 20 6.5 20 6.5z" fill="#8DB4F0" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M15.2 24.5a4.8 4.8 0 0 0 4.8 4.8" stroke="#FFF" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Cerveza
  beer: pi(`
    <path d="M10.5 14.5h14v17a2.5 2.5 0 0 1-2.5 2.5h-9a2.5 2.5 0 0 1-2.5-2.5z" fill="#FFB057" stroke="#13254E" stroke-width="2.2"/>
    <path d="M24.5 17.5h3.5a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3h-3.5" stroke="#8DB4F0" stroke-width="2.4"/>
    <path d="M10 14.5a3.5 3.5 0 0 1 2.8-5.5 4 4 0 0 1 7.4-.5 3.5 3.5 0 0 1 4.8 3.2c0 1.1-.5 2.1-1.3 2.8z" fill="#FFF" stroke="#13254E" stroke-width="2.1" stroke-linejoin="round"/>
  `),
  // Jugo en cajita
  juice: pi(`
    <rect x="11.5" y="13" width="17" height="21" rx="2.5" fill="#FFB057" stroke="#13254E" stroke-width="2.2"/>
    <path d="M14 13l3-4.5h6L26 13" fill="#EAF2FF" stroke="#13254E" stroke-width="2.1" stroke-linejoin="round"/>
    <path d="M21.5 8.5l2-3.5h3" stroke="#FD7C1A" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="20" cy="23.5" r="4" fill="#FD7C1A" stroke="#13254E" stroke-width="1.9"/>
  `),
  // Alfajor / Chocolate (triple capa con relleno dulce de leche)
  choco: pi(`
    <ellipse cx="20" cy="14.5" rx="11.5" ry="4.5" fill="#B86B35" stroke="#13254E" stroke-width="2.2"/>
    <path d="M8.5 14.5v5c0 2.5 5.1 4.5 11.5 4.5s11.5-2 11.5-4.5v-5" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2"/>
    <path d="M8.5 19.5v5c0 2.5 5.1 4.5 11.5 4.5s11.5-2 11.5-4.5v-5" fill="#8C4A20" stroke="#13254E" stroke-width="2.2"/>
  `),
  // Galletitas
  cookie: pi(`
    <circle cx="20" cy="20" r="12" fill="#F2B46D" stroke="#13254E" stroke-width="2.2"/>
    <circle cx="15.5" cy="16" r="1.7" fill="#13254E"/><circle cx="23.5" cy="15" r="1.5" fill="#13254E"/>
    <circle cx="21" cy="21" r="1.8" fill="#13254E"/><circle cx="15" cy="23.5" r="1.4" fill="#13254E"/>
    <circle cx="25" cy="24" r="1.5" fill="#13254E"/>
  `),
  // Snacks / papas
  snack: pi(`
    <path d="M11 13h18l-2 20a2 2 0 0 1-2 1.8H15a2 2 0 0 1-2-1.8z" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M10 13c1.5-3 4-4.5 6.5-3.5 1.8-2.4 5.2-2.4 7 0 2.5-1 5 .5 6.5 3.5z" fill="#FFE082" stroke="#13254E" stroke-width="2.1" stroke-linejoin="round"/>
    <circle cx="20" cy="23" r="4" fill="#FFF" stroke="#13254E" stroke-width="1.9"/>
  `),
  // Cigarrillos
  cigar: pi(`
    <rect x="7" y="18" width="21" height="6.5" rx="1.5" fill="#FFF" stroke="#13254E" stroke-width="2.2"/>
    <rect x="7" y="18" width="7.5" height="6.5" rx="1.2" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2"/>
    <path d="M31 15c1.5-2 0-3.5 1.2-5.5M34.5 16c1.5-2 0-3.5 1.2-5.5" stroke="#8DB4F0" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Encendedor / llama
  flame: pi(`
    <path d="M20 7c4.5 5 7.5 9.2 7.5 14a7.5 7.5 0 0 1-15 0c0-3.3 1.8-6.4 3.8-9 .4 2.2 1.8 3.2 1.8 3.2S17.5 11 20 7z" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M20 18.5c1.8 2 2.8 3.6 2.8 5.3a2.8 2.8 0 0 1-5.6 0c0-1.7 1-3.3 2.8-5.3z" fill="#FFE082"/>
  `),
  // Pilas
  battery: pi(`
    <rect x="12.5" y="10.5" width="15" height="23" rx="2.5" fill="#8DB4F0" stroke="#13254E" stroke-width="2.2"/>
    <path d="M16.5 10.5V8a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2.5" fill="#FD7C1A" stroke="#13254E" stroke-width="2.1"/>
    <path d="M20 17v7M16.5 20.5h7" stroke="#13254E" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Cuidado personal / higiene / aerosol / farmacia de kiosco
  care: pi(`
    <rect x="12.5" y="13.5" width="15" height="20.5" rx="4" fill="#8DB4F0" stroke="#13254E" stroke-width="2.2"/>
    <path d="M16.5 13.5v-3a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v3" fill="#EAF2FF" stroke="#13254E" stroke-width="2.1"/>
    <path d="M20 9V6.5M17.5 6.5h5.5" stroke="#13254E" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M20 20.2v6.6M16.7 23.5h6.6" stroke="#FFF" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M29 8.5h3M28.5 11.5l2.5 1" stroke="#FD7C1A" stroke-width="2.1" stroke-linecap="round"/>
  `),
  // Almacén (harina, fideos, arroz, yerba, aceite, conservas)
  pantry: pi(`
    <path d="M11 12.5h18l1.6 19a2.5 2.5 0 0 1-2.5 2.7H11.9a2.5 2.5 0 0 1-2.5-2.7z" fill="#FFE0C2" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M12.5 12.5 14.5 7h11l2 5.5" fill="#FD7C1A" stroke="#13254E" stroke-width="2.1" stroke-linejoin="round"/>
    <rect x="14.5" y="18.5" width="11" height="8" rx="2" fill="#FFF" stroke="#13254E" stroke-width="1.9"/>
    <path d="M17.5 22.5h5" stroke="#FD7C1A" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Lácteos y Fiambres (leche, yogur, queso)
  dairy: pi(`
    <path d="M13 14.5h14v17.5a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2z" fill="#EAF2FF" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M13 14.5 16.5 9h7L27 14.5" fill="#8DB4F0" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M16.5 9V6.5h7V9" fill="#FFF" stroke="#13254E" stroke-width="2.1"/>
    <path d="M13 21.5h14" stroke="#8DB4F0" stroke-width="3"/>
  `),
  // Limpieza (lavandina, detergente, esponja, papel)
  clean: pi(`
    <path d="M14 15.5h12l2 16a2.3 2.3 0 0 1-2.3 2.5H14.3A2.3 2.3 0 0 1 12 31.5z" fill="#BCE0FF" stroke="#13254E" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M17 15.5V11h6v4.5M14.5 11h11l2-3.5h-9" stroke="#13254E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M29.5 12v4M27.5 14h4M32.5 18v3M31 19.5h3" stroke="#FD7C1A" stroke-width="2" stroke-linecap="round"/>
  `),
  // Verdulería (frutas, verduras, huevos)
  produce: pi(`
    <path d="M20 13c-5.5 0-9.5 4.2-9.5 9.8 0 6 4.2 10.7 9.5 10.7s9.5-4.7 9.5-10.7C29.5 17.2 25.5 13 20 13z" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2"/>
    <path d="M20 13c0-3.2 1.8-5.5 4.5-6.5" stroke="#13254E" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M19.5 11.5c-2.8-3-6-3-7.5-1.5 1.5 2.5 4.5 3 7.5 1.5z" fill="#4ADE80" stroke="#13254E" stroke-width="2" stroke-linejoin="round"/>
  `),
  // Librería (cuaderno, lápiz)
  stationery: pi(`
    <rect x="10.5" y="7.5" width="19" height="25" rx="3" fill="#8DB4F0" stroke="#13254E" stroke-width="2.2"/>
    <path d="M15 7.5v25M19 14.5h6.5M19 19.5h6.5M19 24.5h4.5" stroke="#FFF" stroke-width="2.2" stroke-linecap="round"/>
  `),
  // Mascotas (huella)
  pet: pi(`
    <path d="M13 26.5c0-3.5 3.2-6 7-6s7 2.5 7 6c0 2.5-2 4.5-4.5 4.5-1.2 0-1.8-.4-2.5-.4s-1.3.4-2.5.4c-2.5 0-4.5-2-4.5-4.5z" fill="#FD7C1A" stroke="#13254E" stroke-width="2.2"/>
    <circle cx="11.5" cy="17.5" r="2.7" fill="#8DB4F0" stroke="#13254E" stroke-width="2"/>
    <circle cx="17" cy="13.5" r="2.7" fill="#8DB4F0" stroke="#13254E" stroke-width="2"/>
    <circle cx="23" cy="13.5" r="2.7" fill="#8DB4F0" stroke="#13254E" stroke-width="2"/>
    <circle cx="28.5" cy="17.5" r="2.7" fill="#8DB4F0" stroke="#13254E" stroke-width="2"/>
  `),
  // Varios / producto general
  item: pi(`
    <rect x="9.5" y="9.5" width="21" height="21" rx="5.5" fill="#EAF2FF" stroke="#13254E" stroke-width="2.2"/>
    <path d="M20 14v12M14 20h12" stroke="#FD7C1A" stroke-width="2.5" stroke-linecap="round"/>
  `),
};

const PROD_RULES = [
  [/alfajor|chocolate|milka|bon o bon|oblea/, 'choco'],
  [/caramel|chicle|chupet|golos|turr|pastill/, 'candy'],
  [/\bpan\b|panad|medialun|factur|criollo|prepizza/, 'bread'],
  [/bolsa/, 'bag'],
  [/hielo|congel|helad/, 'ice'],
  [/carga|sube|virtual|servicio/, 'topup'],
  [/galletit|oreo|pepitos|criollit|express|rumba/, 'cookie'],
  [/agua/, 'water'],
  [/cerveza|quilmes|brahma|patagonia|vino|fernet/, 'beer'],
  [/jugo|cepita|baggio/, 'juice'],
  [/coca|sprite|fanta|pepsi|gaseos|powerade|bebida|energiz/, 'soda'],
  [/papas|lays|doritos|palitos|mani|snack|chisitos/, 'snack'],
  [/cigarr|marlboro|lucky|philip|tabaco/, 'cigar'],
  [/encendedor|fosfor/, 'flame'],
  [/pila|bateri/, 'battery'],
  [/lacteo|leche|yogur|queso|mantec|crema|fiambre|jamon|salame/, 'dairy'],
  [/limpiez|lavandin|detergent|esponj|papel hig|rollo|suaviz|desinfect|jabon liq|trapo/, 'clean'],
  [/verdul|fruta|verdura|manzana|banana|tomate|papa\b|cebolla|huevo/, 'produce'],
  [/librer|cuadern|lapicer|lapiz|carpeta|hoja|fotocop/, 'stationery'],
  [/mascot|perro|gato|alimento bal|piedrit/, 'pet'],
  [/almacen|harina|fideo|arroz|aceite|azucar|yerba|cafe|\bte\b|sal\b|salsa|pure|atun|conserv|polenta|lentej|mayones/, 'pantry'],
  [/cuidado|higiene|desodor|jabon|dent|shampoo|repelent|off\b|pañuel|toallit|preserv|ibuprof|curit/, 'care'],
  [/varios/, 'tag'],
];

const QUICK_CATS = [
  ['Sueltos', '', 'Automático'],
  ['Panadería', 'bread', 'Panadería'],
  ['Golosinas', 'candy', 'Golosinas'],
  ['Galletitas', 'cookie', 'Galletitas'],
  ['Snacks', 'snack', 'Snacks'],
  ['Bebidas', 'soda', 'Bebidas'],
  ['Almacén', 'pantry', 'Almacén'],
  ['Lácteos y Fiambres', 'dairy', 'Lácteos'],
  ['Congelados', 'ice', 'Congelados'],
  ['Verdulería', 'produce', 'Verdulería'],
  ['Limpieza', 'clean', 'Limpieza'],
  ['Cuidado Personal', 'care', 'Cuidado Pers.'],
  ['Librería', 'stationery', 'Librería'],
  ['Mascotas', 'pet', 'Mascotas'],
  ['Servicios', 'topup', 'Servicios'],
  ['Cigarrillos', 'cigar', 'Cigarrillos'],
  ['Varios', 'tag', 'Varios'],
];

function prodIcon(p) {
  if (p && p.icon && PROD_ICON[p.icon]) return PROD_ICON[p.icon];
  const t = norm(((p && p.name) || '') + ' ' + ((p && p.category) || ''));
  const hit = PROD_RULES.find(r => r[0].test(t));
  return PROD_ICON[hit ? hit[1] : 'item'];
}

function renderQuickCatPicker() {
  return `<label class="f">Seleccione categoría <span style="font-weight:500;color:var(--muted)">(opcional)</span></label>
    <input type="hidden" name="category" value="Sueltos">
    <input type="hidden" name="icon" value="">
    <div class="ic-grid" role="radiogroup" aria-label="Seleccione categoría">
      ${QUICK_CATS.map(([cat, ic, lbl], idx) => `<button type="button" class="ic-opt ${idx === 0 ? 'active' : ''}" data-qcat="${cat}" data-qic="${ic}" title="${cat}">
        ${ic ? `<span class="ic-svg">${PROD_ICON[ic]}</span>` : `<span class="ic-auto">${UI_ICON.spark}</span>`}
        <small>${lbl}</small>
      </button>`).join('')}
    </div>`;
}

function bindQuickCatPicker(root) {
  const catInp = root.querySelector('[name=category]');
  const icInp = root.querySelector('[name=icon]');
  const btns = [...root.querySelectorAll('[data-qcat]')];
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    if (catInp) catInp.value = b.dataset.qcat || 'Sueltos';
    if (icInp) icInp.value = b.dataset.qic || '';
  }));
}
