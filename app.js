"use strict";

import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getFirestore,
    doc,
    runTransaction,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
    getAuth,
    signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyCEQwWmvfWtJB-K737mw5gVM6LUXeLSMVw",
    authDomain: "ruleta-familia.firebaseapp.com",
    projectId: "ruleta-familia",
    storageBucket: "ruleta-familia.firebasestorage.app",
    messagingSenderId: "32492230631",
    appId: "1:32492230631:web:181236ff7bbe57a0518f42",
    measurementId: "G-N8CT0T570L"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const documentoSorteo = doc(db, "sorteos", "fiesta-colores");

const colores = window.COLORES_RULETA;
if (!Array.isArray(colores) || colores.length !== 14) {
    throw new Error("No se cargaron correctamente los colores de la ruleta.");
}

let participantesActuales = [];
let coloresDisponiblesActuales = [...colores];
let participantesPendientes = null;
let girando = false;
let anguloActual = 0;
let usuarioAutenticado = false;
let modoLocal = false;

const STORAGE_KEY_LOCAL = "ruleta_familiar_local_participantes";

const wheel = document.getElementById("wheel");
const formulario = document.getElementById("participant-form");
const inputNombre = document.getElementById("participant-name");
const botonGirar = document.getElementById("spin-button");
const status = document.getElementById("status");
const result = document.getElementById("result");
const resultName = document.getElementById("result-name");
const resultColor = document.getElementById("result-color");
const nextButton = document.getElementById("next-button");
const participantsList = document.getElementById("participants-list");
const counter = document.getElementById("counter");
const progressBar = document.getElementById("progress-bar");

const elementos = [
    wheel, formulario, inputNombre, botonGirar, status,
    result, resultName, resultColor, nextButton,
    participantsList, counter, progressBar
];

if (elementos.some(elemento => !elemento)) {
    throw new Error("Faltan elementos HTML. Revisa index.html.");
}

function mostrarEstado(mensaje, tipo = "normal") {
    status.textContent = mensaje;
    status.className = "status";
    if (tipo === "error") status.classList.add("status-error");
    if (tipo === "success") status.classList.add("status-success");
    if (tipo === "loading") status.classList.add("status-loading");
}

function numeroAleatorio(maximo) {
    if (!Number.isInteger(maximo) || maximo <= 0) {
        throw new Error("No hay colores disponibles.");
    }
    const rango = 4294967296;
    const limite = Math.floor(rango / maximo) * maximo;
    const numero = new Uint32Array(1);
    do {
        crypto.getRandomValues(numero);
    } while (numero[0] >= limite);
    return numero[0] % maximo;
}

function obtenerColoresDisponibles(participantes) {
    const gajosUsados = new Set(participantes.map(p => p.segmentoId));
    return colores.filter(c => !gajosUsados.has(c.id));
}

function redibujarRuletaSinSalto(lista) {
    // Evita que al cambiar la cantidad de gajos el giro anterior desfase la flecha
    const prevTransition = wheel.style.transition;
    wheel.style.transition = "none";
    anguloActual = 0;
    wheel.style.transform = "rotate(0deg)";
    if (typeof dibujarRuleta === "function") {
        dibujarRuleta(lista);
    }
    void wheel.offsetWidth;
    wheel.style.transition = prevTransition;
}

function actualizarLista(participantes) {
    participantesActuales = participantes;
    coloresDisponiblesActuales = obtenerColoresDisponibles(participantes);
    redibujarRuletaSinSalto(coloresDisponiblesActuales);

    participantsList.innerHTML = "";

    const total = participantes.length;
    const porcentaje = (total / colores.length) * 100;

    counter.textContent = `${total} de ${colores.length}`;
    progressBar.style.width = `${porcentaje}%`;

    if (total === 0) {
        const mensaje = document.createElement("p");
        mensaje.className = "empty";
        mensaje.textContent = "Todavía no hay participantes.";
        participantsList.appendChild(mensaje);
    } else {
        participantes.forEach(persona => {
            const elemento = document.createElement("div");
            elemento.className = "participant";

            const nombre = document.createElement("span");
            nombre.className = "participant-name";
            nombre.textContent = persona.nombre;

            const etiqueta = document.createElement("span");
            etiqueta.className = "color-tag";
            etiqueta.textContent = persona.color;
            etiqueta.style.backgroundColor = persona.hex;
            etiqueta.style.color = persona.texto;

            elemento.appendChild(nombre);
            elemento.appendChild(etiqueta);
            participantsList.appendChild(elemento);
        });
    }

    botonGirar.disabled =
        !usuarioAutenticado ||
        girando ||
        coloresDisponiblesActuales.length === 0;
}

function leerLocal() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_LOCAL);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function guardarLocal(lista) {
    try {
        localStorage.setItem(STORAGE_KEY_LOCAL, JSON.stringify(lista));
    } catch {}
}

function asignarColorEnLista(participantes, nombre) {
    const nombreNormalizado = nombre.trim().toLocaleLowerCase("es");

    if (participantes.some(p => p.nombre.trim().toLocaleLowerCase("es") === nombreNormalizado)) {
        throw new Error("Ese nombre ya está registrado.");
    }

    const disponibles = obtenerColoresDisponibles(participantes);
    if (disponibles.length === 0) {
        throw new Error("Ya se asignaron todos los colores.");
    }

    const elegido = disponibles[numeroAleatorio(disponibles.length)];

    return {
        id: crypto.randomUUID(),
        segmentoId: elegido.id,
        nombre: nombre.trim(),
        color: elegido.nombre,
        hex: elegido.hex,
        texto: elegido.texto,
        fecha: Date.now()
    };
}

function escucharSorteo() {
    return onSnapshot(
        documentoSorteo,
        snapshot => {
            const participantes = snapshot.exists() && Array.isArray(snapshot.data().participantes)
                ? snapshot.data().participantes
                : [];

            if (girando) {
                participantesPendientes = participantes;
                return;
            }

            actualizarLista(participantes);

            if (coloresDisponiblesActuales.length === 0) {
                mostrarEstado("Todos los colores han sido asignados.", "success");
            }
        },
        error => {
            console.error("Error al escuchar Firestore:", error);
            mostrarEstado(`Error Firestore: ${error.code || error.message}`, "error");
        }
    );
}

async function guardarParticipante(nombre) {
    if (modoLocal) {
        const actuales = leerLocal();
        const persona = asignarColorEnLista(actuales, nombre);
        const nuevos = [...actuales, persona];
        guardarLocal(nuevos);
        participantesPendientes = nuevos;
        return persona;
    }

    const resultadoTransaccion = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(documentoSorteo);
        const participantes = snapshot.exists()
            ? (snapshot.data().participantes || [])
            : [];

        const persona = asignarColorEnLista(participantes, nombre);
        const nuevos = [...participantes, persona];

        transaction.set(documentoSorteo, { participantes: nuevos });
        return { persona, nuevos };
    });

    participantesPendientes = resultadoTransaccion.nuevos;
    return resultadoTransaccion.persona;
}

function girarAnimacion(indice, totalSegmentos) {
    return new Promise(resolve => {
        const anguloPorColor = 360 / totalSegmentos;
        const destino = (360 - (indice + 0.5) * anguloPorColor) % 360;
        const rotacionActual = anguloActual % 360;
        const ajuste = (destino - rotacionActual + 360) % 360;

        anguloActual += 360 * 6 + ajuste;
        wheel.style.transform = `rotate(${anguloActual}deg)`;

        setTimeout(resolve, 5400);
    });
}

function mostrarResultado(persona) {
    resultName.textContent = `Participante: ${persona.nombre}`;
    resultColor.textContent = persona.color;
    resultColor.style.backgroundColor = persona.hex;
    resultColor.style.color = persona.texto;
    result.classList.remove("hidden");
}

formulario.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (girando) return;

    if (!usuarioAutenticado) {
        mostrarEstado("Espera a que se conecte la aplicación.", "error");
        return;
    }

    const nombre = inputNombre.value.trim();
    if (!nombre) {
        mostrarEstado("Escribe tu nombre antes de girar.", "error");
        inputNombre.focus();
        return;
    }

    if (coloresDisponiblesActuales.length === 0) {
        mostrarEstado("Todos los colores ya fueron asignados.", "error");
        return;
    }

    girando = true;
    participantesPendientes = null;
    botonGirar.disabled = true;
    inputNombre.disabled = true;
    result.classList.add("hidden");

    mostrarEstado("Registrando participante...", "loading");

    try {
        // Guardamos la ruleta visible antes de la transacción para que la animación coincida con los gajos en pantalla
        const ruletaAntesDelGiro = [...coloresDisponiblesActuales];
        const persona = await guardarParticipante(nombre);
        const indice = ruletaAntesDelGiro.findIndex(color => color.id === persona.segmentoId);
        if (indice < 0) {
            throw new Error("No se encontró el segmento del color en la ruleta actual.");
        }

        mostrarEstado("¡La ruleta está girando!", "loading");
        await girarAnimacion(indice, ruletaAntesDelGiro.length);

        girando = false;
        if (participantesPendientes) {
            actualizarLista(participantesPendientes);
            participantesPendientes = null;
        }

        mostrarResultado(persona);
        mostrarEstado(
            modoLocal ? "¡Color asignado (modo local)!" : "¡Color asignado correctamente!",
            "success"
        );
    } catch (error) {
        console.error("Error durante el sorteo:", error);
        mostrarEstado(error.message || "No se pudo completar el sorteo.", "error");
    } finally {
        girando = false;
        if (participantesPendientes) {
            actualizarLista(participantesPendientes);
            participantesPendientes = null;
        }
        inputNombre.disabled = false;
        botonGirar.disabled =
            !usuarioAutenticado ||
            coloresDisponiblesActuales.length === 0;
    }
});

nextButton.addEventListener("click", () => {
    result.classList.add("hidden");
    inputNombre.value = "";
    inputNombre.disabled = false;
    inputNombre.focus();

    if (coloresDisponiblesActuales.length === 0) {
        mostrarEstado("El sorteo ya completó todos los colores.", "success");
        botonGirar.disabled = true;
    } else {
        mostrarEstado("Escribe el nombre del siguiente participante.");
        botonGirar.disabled = false;
    }
});

async function iniciarAplicacion() {
    botonGirar.disabled = true;
    mostrarEstado("Conectando con Firebase...", "loading");

    try {
        await signInAnonymously(auth);
        usuarioAutenticado = true;
        modoLocal = false;

        mostrarEstado("Puedes comenzar a girar.", "success");
        escucharSorteo();
        botonGirar.disabled = coloresDisponiblesActuales.length === 0;
    } catch (error) {
        console.error("Error de conexión con Firebase:", error);
        modoLocal = true;
        usuarioAutenticado = true;

        const locales = leerLocal();
        actualizarLista(locales);

        mostrarEstado(
            `Sin conexión a Firebase (${error.code || "error"}). Usando modo local.`,
            "error"
        );
    }
}

iniciarAplicacion();
