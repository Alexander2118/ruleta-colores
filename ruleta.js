"use strict";

window.COLORES_RULETA = [
    { id: 0,  nombre: "Amarillo", hex: "#FFD600", texto: "#222222" },
    { id: 1,  nombre: "Rojo",     hex: "#E53935", texto: "#FFFFFF" },
    { id: 2,  nombre: "Verde",    hex: "#2E7D32", texto: "#FFFFFF" },
    { id: 3,  nombre: "Azul",     hex: "#1565C0", texto: "#FFFFFF" },
    { id: 4,  nombre: "Naranja",  hex: "#FB8C00", texto: "#222222" },
    { id: 5,  nombre: "Morado",   hex: "#6A1B9A", texto: "#FFFFFF" },
    { id: 6,  nombre: "Rosado",   hex: "#F48FB1", texto: "#222222" },
    { id: 7,  nombre: "Marrón",   hex: "#6D4C41", texto: "#FFFFFF" },
    { id: 8,  nombre: "Negro",    hex: "#212121", texto: "#FFFFFF" },
    { id: 9,  nombre: "Blanco",   hex: "#FFFFFF", texto: "#222222" },
    { id: 10, nombre: "Gris",     hex: "#9E9E9E", texto: "#222222" },
    { id: 11, nombre: "Celeste",  hex: "#4FC3F7", texto: "#222222" },
    { id: 13, nombre: "Dorado",   hex: "#D4AF37", texto: "#222222" },
    { id: 14, nombre: "Guinda",   hex: "#6D1B2B", texto: "#FFFFFF" }
];

function dibujarRuleta(listaColores = window.COLORES_RULETA) {
    const wheel = document.getElementById("wheel");
    if (!wheel) return;

    const colores = Array.isArray(listaColores) ? listaColores : [];
    const cantidad = colores.length;

    wheel.querySelectorAll(".wheel-label").forEach(etiqueta => etiqueta.remove());

    if (cantidad === 0) {
        wheel.style.background = "#2b2b2b";
        return;
    }

    const angulo = 360 / cantidad;
    const segmentos = colores.map((color, indice) => {
        const inicio = indice * angulo;
        const fin = (indice + 1) * angulo;
        return `${color.hex} ${inicio}deg ${fin}deg`;
    });

    wheel.style.background = `conic-gradient(${segmentos.join(", ")})`;

    colores.forEach((color, indice) => {
        const etiqueta = document.createElement("div");
        etiqueta.className = "wheel-label";
        etiqueta.textContent = color.nombre;
        etiqueta.style.color = color.texto;

        const anguloCentro = (indice + 0.5) * angulo;
        const radianes = (anguloCentro - 90) * Math.PI / 180;
        const radio = 35;

        const posicionX = 50 + radio * Math.cos(radianes);
        const posicionY = 50 + radio * Math.sin(radianes);

        etiqueta.style.left = `${posicionX}%`;
        etiqueta.style.top = `${posicionY}%`;
        etiqueta.style.transform = `translate(-50%, -50%) rotate(${anguloCentro + 90}deg)`;

        wheel.appendChild(etiqueta);
    });
}

dibujarRuleta();
