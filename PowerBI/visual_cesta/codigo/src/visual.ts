"use strict";

import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import DataView = powerbi.DataView;

type Modo = "tipica" | "blanca" | "barata";

interface TipoCesta {
    nombre: string;
    pasillo: string;
    unidad: string;
    precios: Record<Modo, number[]>;
}

interface Estado {
    modo: Modo;
    pasillo: string;
    // 0-3: ticket de esa cadena; REPARTIDA: cada producto en la cadena más barata
    ticket: number;
    cantidades: Record<string, number>;
}

// Mismo orden y colores que en el resto del informe
const SUPERS = [
    { id: "M1", nombre: "Mercadona", color: "#00843D" },
    { id: "M2", nombre: "Carrefour", color: "#005DD0" },
    { id: "M3", nombre: "Dia", color: "#EC5A5F" },
    { id: "M4", nombre: "Consum", color: "#F39200" }
];

const PASILLOS = ["Fruta y verdura", "Carne y charcutería", "Lácteos y huevos", "Despensa", "Bebidas"];

const MODOS: { id: Modo; etiqueta: string; ayuda: string; ticket: string; nota: string }[] = [
    { id: "tipica", etiqueta: "Compra típica", ayuda: "Precio mediano de cada tipo, todas las marcas",
      ticket: "COMPRA TÍPICA", nota: "PRECIO MEDIANO DE CADA TIPO, TODAS LAS MARCAS" },
    { id: "blanca", etiqueta: "Marca blanca", ayuda: "Marca propia de cada cadena cuando la tiene",
      ticket: "MARCA BLANCA", nota: "MARCA PROPIA SI TIENE AL MENOS 3 PRODUCTOS; SI NO, TODAS LAS MARCAS" },
    { id: "barata", etiqueta: "Lo más barato", ayuda: "El producto más barato de cada tipo",
      ticket: "LO MÁS BARATO", nota: "EL PRODUCTO MÁS BARATO DE CADA TIPO" }
];

// Cuánto suma o resta cada pulsación de + y -, en la unidad del tipo
const PASO: Record<string, number> = {
    "Patatas": 1, "Tomates": 0.5, "Manzanas": 0.5,
    "Pechuga de pollo": 0.5, "Salchichas": 0.2, "Jamón cocido": 0.1, "Jamón serrano": 0.1, "Chorizo": 0.1,
    "Leche entera": 1, "Leche semidesnatada": 1, "Huevos": 6, "Yogur natural": 0.5, "Mantequilla": 0.25,
    "Queso rallado": 0.1, "Nata para cocinar": 0.2,
    "Pan de molde": 0.5, "Arroz": 1, "Pasta seca": 0.5, "Garbanzos cocidos": 0.4, "Aceite de oliva virgen extra": 1,
    "Tomate frito": 0.4, "Mayonesa": 0.5, "Atún claro en aceite": 0.1, "Café molido": 0.25, "Cacao soluble": 0.5,
    "Agua mineral": 1.5, "Zumo de naranja": 1, "Refresco de cola": 1, "Cerveza": 2
};

// La misma cesta familiar que en el notebook cesta_compra.ipynb
const CESTA_FAMILIA: Record<string, number> = {
    "Patatas": 2, "Tomates": 1, "Manzanas": 1,
    "Pechuga de pollo": 1, "Salchichas": 0.4, "Jamón cocido": 0.2, "Jamón serrano": 0.1, "Chorizo": 0.2,
    "Leche entera": 6, "Huevos": 12, "Yogur natural": 0.5, "Mantequilla": 0.25, "Queso rallado": 0.2, "Nata para cocinar": 0.2,
    "Pan de molde": 0.5, "Arroz": 1, "Pasta seca": 1, "Garbanzos cocidos": 0.8, "Aceite de oliva virgen extra": 1,
    "Tomate frito": 0.4, "Mayonesa": 0.5, "Atún claro en aceite": 0.2, "Café molido": 0.25, "Cacao soluble": 0.5,
    "Agua mineral": 6, "Zumo de naranja": 1, "Refresco de cola": 2
};

const CESTA_ESTUDIANTE: Record<string, number> = {
    "Tomates": 0.5, "Manzanas": 1, "Pechuga de pollo": 0.5, "Salchichas": 0.4, "Jamón cocido": 0.2,
    "Leche entera": 2, "Huevos": 6, "Queso rallado": 0.2,
    "Pan de molde": 0.5, "Arroz": 1, "Pasta seca": 1, "Garbanzos cocidos": 0.4, "Tomate frito": 0.4,
    "Atún claro en aceite": 0.2, "Café molido": 0.25,
    "Agua mineral": 3, "Refresco de cola": 2, "Cerveza": 2
};

const REPARTIDA = -1;

type Comparacion = "baja" | "igual" | "sube";

const ANCHO = 1280;
const ALTO = 720;

function crear<K extends keyof HTMLElementTagNameMap>(
    etiqueta: K, clase?: string, texto?: string, hijos: (HTMLElement | SVGElement)[] = []
): HTMLElementTagNameMap[K] {
    const el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined) el.textContent = texto;
    hijos.forEach((h) => el.appendChild(h));
    return el;
}

function boton(clase: string, texto: string, accion: () => void, etiquetaAccesible?: string): HTMLButtonElement {
    const b = crear("button", clase, texto);
    b.type = "button";
    if (etiquetaAccesible) b.setAttribute("aria-label", etiquetaAccesible);
    b.addEventListener("click", accion);
    return b;
}

function euros(x: number, decimales = 2): string {
    return x.toLocaleString("es-ES", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
}

function cantidadTexto(x: number, unidad: string): string {
    if (unidad === "ud") return x + (x === 1 ? " huevo" : " huevos");
    const centimos = Math.round(x * 100);
    const decimales = centimos % 100 === 0 ? 0 : (centimos % 10 === 0 ? 1 : 2);
    return euros(x, decimales) + " " + unidad;
}

function indiceSuper(valor: unknown): number {
    const texto = String(valor ?? "").trim().toUpperCase();
    return SUPERS.findIndex((s) => s.id === texto || s.nombre.toUpperCase() === texto);
}

// Cadena más barata para un tipo; en caso de empate gana Mercadona (índice 0), que es la referencia
function masBarata(t: TipoCesta, modo: Modo): number {
    const p = t.precios[modo];
    let mejor = 0;
    for (let i = 1; i < p.length; i++) if (p[i] < p[mejor]) mejor = i;
    return mejor;
}

function comparar(precio: number, referencia: number): Comparacion {
    if (precio < referencia - 0.0005) return "baja";
    if (precio > referencia + 0.0005) return "sube";
    return "igual";
}

// Flechas dibujadas en SVG para no depender de que la fuente del ticket tenga esos símbolos
function flecha(tipo: Comparacion, explicacion?: string): SVGSVGElement {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "flecha");
    svg.setAttribute("width", "11");
    svg.setAttribute("height", "11");
    svg.setAttribute("viewBox", "0 0 12 12");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    const trazos = {
        sube: ["M6 10.5V1.5", "M2.5 5L6 1.5L9.5 5"],
        baja: ["M6 1.5V10.5", "M2.5 7L6 10.5L9.5 7"],
        igual: ["M2 4.5H10", "M2 7.5H10"]
    }[tipo];
    trazos.forEach((d) => {
        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", d);
        svg.appendChild(path);
    });
    if (explicacion) {
        const titulo = document.createElementNS(ns, "title");
        titulo.textContent = explicacion;
        svg.appendChild(titulo);
    } else {
        svg.setAttribute("aria-hidden", "true");
    }
    return svg;
}

function cortarCestaA(cesta: Record<string, number>, tipos: TipoCesta[]): Record<string, number> {
    const q: Record<string, number> = {};
    tipos.forEach((t) => { q[t.nombre] = cesta[t.nombre] ?? 0; });
    return q;
}

export class Visual implements IVisual {
    private contenedor: HTMLElement;
    private lienzo: HTMLElement;
    private tipos: TipoCesta[] = [];
    private aviso = "";
    private estado: Estado = { modo: "tipica", pasillo: "Todos", ticket: 0, cantidades: {} };
    private cestaCargada = false;

    constructor(options: VisualConstructorOptions) {
        this.contenedor = options.element;
        this.contenedor.classList.add("cesta-raiz");
        this.lienzo = crear("div", "cesta-lienzo");
        this.contenedor.appendChild(this.lienzo);
    }

    public update(options: VisualUpdateOptions): void {
        this.leerDatos(options.dataViews && options.dataViews[0]);
        if (!this.cestaCargada && this.tipos.length) {
            this.estado.cantidades = cortarCestaA(CESTA_FAMILIA, this.tipos);
            this.cestaCargada = true;
        }
        const escala = Math.min(options.viewport.width / ANCHO, options.viewport.height / ALTO);
        this.lienzo.style.transform = `scale(${escala})`;
        this.lienzo.style.left = `${Math.max(0, (options.viewport.width - ANCHO * escala) / 2)}px`;
        this.lienzo.style.top = `${Math.max(0, (options.viewport.height - ALTO * escala) / 2)}px`;
        this.pintar();
    }

    private leerDatos(dataView: DataView | undefined): void {
        this.tipos = [];
        this.aviso = "";
        const tabla = dataView && dataView.table;
        if (!tabla || !tabla.rows || !tabla.rows.length) {
            this.aviso = "Arrastra los campos de cesta_precios al visual: tipo, pasillo, unidad, id_supermercado y los tres precios.";
            return;
        }
        const col: Record<string, number> = {};
        tabla.columns.forEach((c, i) => {
            Object.keys(c.roles || {}).forEach((rol) => { col[rol] = i; });
        });
        const faltan = ["tipo", "pasillo", "unidad", "supermercado", "precioTipica", "precioMarcaBlanca", "precioMinimo"]
            .filter((r) => col[r] === undefined);
        if (faltan.length) {
            this.aviso = "Faltan campos por asignar: " + faltan.join(", ") + ".";
            return;
        }
        const porTipo = new Map<string, TipoCesta>();
        tabla.rows.forEach((fila) => {
            const s = indiceSuper(fila[col.supermercado]);
            if (s < 0) return;
            const nombre = String(fila[col.tipo]);
            let t = porTipo.get(nombre);
            if (!t) {
                t = { nombre, pasillo: String(fila[col.pasillo]), unidad: String(fila[col.unidad]),
                      precios: { tipica: [NaN, NaN, NaN, NaN], blanca: [NaN, NaN, NaN, NaN], barata: [NaN, NaN, NaN, NaN] } };
                porTipo.set(nombre, t);
            }
            t.precios.tipica[s] = Number(fila[col.precioTipica]);
            t.precios.blanca[s] = Number(fila[col.precioMarcaBlanca]);
            t.precios.barata[s] = Number(fila[col.precioMinimo]);
        });
        // Solo los tipos con precio en las cuatro cadenas, para que la cesta compare lo mismo
        const orden = Object.keys(PASO);
        this.tipos = [...porTipo.values()]
            .filter((t) => (["tipica", "blanca", "barata"] as Modo[]).every((m) => t.precios[m].every((p) => isFinite(p) && p > 0)))
            .sort((a, b) => {
                const pa = PASILLOS.indexOf(a.pasillo), pb = PASILLOS.indexOf(b.pasillo);
                if (pa !== pb) return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
                const oa = orden.indexOf(a.nombre), ob = orden.indexOf(b.nombre);
                return (oa < 0 ? 999 : oa) - (ob < 0 ? 999 : ob) || a.nombre.localeCompare(b.nombre, "es");
            });
        if (!this.tipos.length) {
            this.aviso = "No hay ningún tipo con precio en los cuatro supermercados. Revisa que «Supermercado» sea id_supermercado (M1-M4) o el nombre de la cadena.";
        }
    }

    private cambiar(parcial: Partial<Estado>): void {
        this.estado = { ...this.estado, ...parcial };
        this.pintar();
    }

    private cambiarCantidad(tipo: string, delta: number): void {
        const actual = this.estado.cantidades[tipo] || 0;
        const nueva = Math.max(0, Math.round((actual + delta) * 100) / 100);
        this.cambiar({ cantidades: { ...this.estado.cantidades, [tipo]: nueva } });
    }

    private totales(): number[] {
        const { modo, cantidades } = this.estado;
        return SUPERS.map((_, i) => this.tipos.reduce((suma, t) => suma + (cantidades[t.nombre] || 0) * t.precios[modo][i], 0));
    }

    private enCesta(): TipoCesta[] {
        return this.tipos.filter((t) => (this.estado.cantidades[t.nombre] || 0) > 0);
    }

    private reparto(): { total: number; tiendas: number[] } {
        const { modo, cantidades } = this.estado;
        let total = 0;
        const tiendas = new Set<number>();
        this.enCesta().forEach((t) => {
            const i = masBarata(t, modo);
            total += cantidades[t.nombre] * t.precios[modo][i];
            tiendas.add(i);
        });
        return { total, tiendas: [...tiendas].sort() };
    }

    private pintar(): void {
        const scrollProductos = this.lienzo.querySelector(".productos") as HTMLElement | null;
        const scrollTicket = this.lienzo.querySelector(".ticket-lineas") as HTMLElement | null;
        const posProductos = scrollProductos ? scrollProductos.scrollTop : 0;
        const posTicket = scrollTicket ? scrollTicket.scrollTop : 0;

        this.lienzo.replaceChildren();
        if (this.aviso) {
            this.lienzo.appendChild(crear("div", "aviso", this.aviso));
            return;
        }
        this.lienzo.appendChild(this.cabecera());
        const cuerpo = crear("div", "cuerpo", undefined, [this.pasillos(), this.centro(), this.ticket()]);
        this.lienzo.appendChild(cuerpo);

        const nuevoProductos = this.lienzo.querySelector(".productos") as HTMLElement | null;
        const nuevoTicket = this.lienzo.querySelector(".ticket-lineas") as HTMLElement | null;
        if (nuevoProductos) nuevoProductos.scrollTop = posProductos;
        if (nuevoTicket) nuevoTicket.scrollTop = posTicket;
    }

    private cabecera(): HTMLElement {
        const titulo = crear("div", "titulo", undefined, [
            crear("h1", "", "Haz tu compra"),
            crear("div", "subtitulo", "La misma cesta en los cuatro supermercados · precios de septiembre de 2026")
        ]);
        const grupo = crear("div", "segmentos");
        grupo.setAttribute("role", "group");
        grupo.setAttribute("aria-label", "Forma de comprar");
        MODOS.forEach((m) => {
            const b = boton("segmento" + (m.id === this.estado.modo ? " activo" : ""), m.etiqueta, () => this.cambiar({ modo: m.id }));
            b.setAttribute("aria-pressed", String(m.id === this.estado.modo));
            grupo.appendChild(b);
        });
        const selector = crear("div", "selector", undefined, [crear("span", "selector-etiqueta", "¿Cómo compras?"), grupo]);
        return crear("header", "cabecera", undefined, [crear("div", "marca", undefined, [this.icono(), titulo]), selector]);
    }

    private icono(): HTMLElement {
        const caja = crear("div", "icono");
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("width", "22");
        svg.setAttribute("height", "22");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "#FFFFFF");
        svg.setAttribute("stroke-width", "2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");
        [["circle", { cx: "9", cy: "20", r: "1.4" }], ["circle", { cx: "18", cy: "20", r: "1.4" }],
         ["path", { d: "M2.5 3.5h3l2.6 11.2a1.6 1.6 0 0 0 1.6 1.2h8.1a1.6 1.6 0 0 0 1.6-1.2L21 7.5H6.4" }]]
            .forEach(([tag, attrs]) => {
                const e = document.createElementNS(ns, tag as string);
                Object.entries(attrs as Record<string, string>).forEach(([k, v]) => e.setAttribute(k, v));
                svg.appendChild(e);
            });
        caja.appendChild(svg);
        return caja;
    }

    private pasillos(): HTMLElement {
        const nav = crear("nav", "pasillos");
        nav.setAttribute("aria-label", "Pasillos");
        nav.appendChild(crear("div", "etiqueta-seccion", "Pasillos"));
        const presentes = ["Todos", ...PASILLOS.filter((p) => this.tipos.some((t) => t.pasillo === p)),
                           ...[...new Set(this.tipos.map((t) => t.pasillo))].filter((p) => !PASILLOS.includes(p))];
        presentes.forEach((p) => {
            const n = p === "Todos" ? this.tipos.length : this.tipos.filter((t) => t.pasillo === p).length;
            const b = boton("pasillo" + (p === this.estado.pasillo ? " activo" : ""), "", () => this.cambiar({ pasillo: p }));
            b.setAttribute("aria-pressed", String(p === this.estado.pasillo));
            b.appendChild(crear("span", "", p));
            b.appendChild(crear("span", "contador", String(n)));
            nav.appendChild(b);
        });
        nav.appendChild(crear("div", "etiqueta-seccion separada", "Cestas rápidas"));
        nav.appendChild(boton("rapida", "Familia, semana", () => this.cambiar({ cantidades: cortarCestaA(CESTA_FAMILIA, this.tipos) })));
        nav.appendChild(boton("rapida", "Estudiante", () => this.cambiar({ cantidades: cortarCestaA(CESTA_ESTUDIANTE, this.tipos) })));
        nav.appendChild(boton("rapida vaciar", "Vaciar carrito", () => this.cambiar({ cantidades: cortarCestaA({}, this.tipos) })));
        return nav;
    }

    private centro(): HTMLElement {
        const { modo, pasillo, cantidades } = this.estado;
        const modoActual = MODOS.find((m) => m.id === modo)!;
        const cab = crear("div", "centro-cab", undefined, [
            crear("h2", "", pasillo === "Todos" ? "Todos los productos" : pasillo),
            crear("span", "ayuda", modoActual.ayuda)
        ]);
        const rejilla = crear("div", "productos");
        this.tipos.filter((t) => pasillo === "Todos" || t.pasillo === pasillo).forEach((t) => {
            const qty = cantidades[t.nombre] || 0;
            const minimo = Math.min(...t.precios[modo]);
            const unidad = t.unidad === "ud" ? "€/ud" : "€/" + t.unidad;
            const paso = PASO[t.nombre] ?? 1;
            const controles = crear("div", "controles", undefined, [
                boton("menos", "−", () => this.cambiarCantidad(t.nombre, -paso), "Quitar " + t.nombre),
                crear("div", "cantidad", cantidadTexto(qty, t.unidad)),
                boton("mas", "+", () => this.cambiarCantidad(t.nombre, paso), "Añadir " + t.nombre)
            ]);
            const tarjeta = crear("div", "tarjeta" + (qty > 0 ? " en-cesta" : ""), undefined, [
                crear("div", "tarjeta-texto", undefined, [
                    crear("div", "tarjeta-nombre", t.nombre),
                    crear("div", "tarjeta-desde", "desde " + euros(minimo) + " " + unidad)
                ]),
                controles
            ]);
            rejilla.appendChild(tarjeta);
        });
        return crear("main", "centro", undefined, [cab, rejilla, this.comparativa()]);
    }

    private comparativa(): HTMLElement {
        const totales = this.totales();
        const hayCesta = this.tipos.some((t) => (this.estado.cantidades[t.nombre] || 0) > 0);
        const orden = SUPERS.map((s, i) => ({ s, i, total: totales[i] })).sort((a, b) => a.total - b.total);
        const maximo = Math.max(...totales, 0.01);
        const media = (totales[1] + totales[2] + totales[3]) / 3;

        let titular = "Añade productos para comparar";
        let ahorro = "";
        if (hayCesta && orden[0].i === 0) {
            titular = "Mercadona es la más barata para esta cesta";
            ahorro = euros(media - totales[0]) + " € menos que la media de las otras tres";
        } else if (hayCesta) {
            titular = orden[0].s.nombre + " es la más barata para esta cesta";
            ahorro = euros(totales[0] - orden[0].total) + " € menos que en Mercadona";
        }
        const tarjetas = crear("div", "comparativa-tarjetas");
        orden.forEach((o, pos) => {
            const dif = o.total - totales[0];
            const pct = totales[0] > 0 ? Math.round((o.total / totales[0] - 1) * 100) : 0;
            const barra = crear("div", "barra-relleno");
            barra.style.width = `${Math.max(2, (o.total / maximo) * 100)}%`;
            barra.style.background = o.s.color;
            const tarjeta = crear("div", "super", undefined, [
                crear("div", "super-cab", undefined, [
                    crear("span", "super-nombre", o.s.nombre),
                    crear("span", "super-puesto", `${pos + 1}º`)
                ]),
                crear("div", "super-total", euros(o.total) + " €"),
                crear("div", "barra", undefined, [barra]),
                crear("div", "super-dif", o.i === 0 ? "Referencia"
                    : `${dif >= 0 ? "+" : "−"}${euros(Math.abs(dif))} € (${pct >= 0 ? "+" : "−"}${Math.abs(pct)} %)`)
            ]);
            tarjeta.style.borderTopColor = o.s.color;
            // La etiqueta va colgada del borde para no competir con el nombre de la cadena
            if (hayCesta && pos === 0) {
                const etiqueta = crear("span", "super-etiqueta", "MÁS BARATA");
                etiqueta.style.background = o.s.color;
                tarjeta.appendChild(etiqueta);
            }
            tarjetas.appendChild(tarjeta);
        });
        const seccion = crear("section", "comparativa", undefined, [
            crear("div", "comparativa-cab", undefined, [crear("h2", "", titular), crear("span", "ahorro", ahorro)]),
            tarjetas
        ]);
        if (hayCesta) seccion.appendChild(this.franjaReparto(totales[0]));
        seccion.setAttribute("aria-label", "Comparativa entre supermercados");
        return seccion;
    }

    private franjaReparto(totalMercadona: number): HTMLElement {
        const r = this.reparto();
        const ahorro = totalMercadona - r.total;
        const pct = totalMercadona > 0 ? (ahorro / totalMercadona) * 100 : 0;
        const nombres = r.tiendas.map((i) => SUPERS[i].nombre);
        const lista = nombres.length > 1 ? nombres.slice(0, -1).join(", ") + " y " + nombres[nombres.length - 1] : nombres[0];

        const texto = crear("div", "reparto-texto");
        if (ahorro < 0.005) {
            texto.appendChild(crear("strong", "", "Repartir la compra no ahorra nada: "));
            texto.appendChild(document.createTextNode("todo lo de esta cesta ya está al mejor precio en Mercadona."));
        } else {
            texto.appendChild(crear("strong", "", `Comprando cada producto donde es más barato: ${euros(r.total)} €. `));
            texto.appendChild(document.createTextNode(
                `Solo ${euros(ahorro)} € menos que en Mercadona (${euros(pct, 1)} %), pero hay que ir a ${r.tiendas.length} tiendas: ${lista}.`));
        }
        const activo = this.estado.ticket === REPARTIDA;
        const b = boton("reparto-boton" + (activo ? " activo" : ""), activo ? "Viendo en el ticket" : "Ver en el ticket",
            () => this.cambiar({ ticket: REPARTIDA }));
        b.setAttribute("aria-pressed", String(activo));
        return crear("div", "reparto", undefined, [texto, b]);
    }

    private ticket(): HTMLElement {
        const { modo, ticket, cantidades } = this.estado;
        const modoActual = MODOS.find((m) => m.id === modo)!;
        const totales = this.totales();
        const repartida = ticket === REPARTIDA;

        const chips = crear("div", "chips");
        chips.setAttribute("role", "group");
        chips.setAttribute("aria-label", "Ver el ticket con los precios de");
        SUPERS.forEach((s, i) => {
            const b = boton("chip" + (i === ticket ? " activo" : ""), s.nombre, () => this.cambiar({ ticket: i }));
            b.setAttribute("aria-pressed", String(i === ticket));
            if (i === ticket) b.style.borderColor = s.color;
            chips.appendChild(b);
        });
        const chipReparto = boton("chip chip-ancho" + (repartida ? " activo" : ""), "Repartida: cada producto donde es más barato",
            () => this.cambiar({ ticket: REPARTIDA }));
        chipReparto.setAttribute("aria-pressed", String(repartida));
        chips.appendChild(chipReparto);

        const lineas = crear("div", "ticket-lineas");
        const enCesta = this.enCesta();
        enCesta.forEach((t) => {
            const donde = repartida ? masBarata(t, modo) : ticket;
            const precio = t.precios[modo][donde];
            const ref = t.precios[modo][0];
            const qty = cantidades[t.nombre];
            const unidad = t.unidad === "ud" ? "€/ud" : "€/" + t.unidad;
            const nombre = t.nombre.toUpperCase();

            const fila = crear("div", "linea-fila");
            const izquierda = crear("span", "linea-nombre");
            if (!repartida) {
                // En Mercadona se compara con la más barata de las otras tres; en las demás, con Mercadona
                const otras = t.precios[modo].filter((_, i) => i !== 0);
                const tipo = ticket === 0 ? comparar(precio, Math.min(...otras)) : comparar(precio, ref);
                const explicacion = ticket === 0
                    ? { baja: "Mercadona es la más barata", igual: "Mismo precio que la más barata del resto", sube: "Otra cadena lo tiene más barato" }[tipo]
                    : { baja: "Más barato que en Mercadona", igual: "Mismo precio que en Mercadona", sube: "Más caro que en Mercadona" }[tipo];
                izquierda.appendChild(flecha(tipo, explicacion));
            }
            izquierda.appendChild(document.createTextNode(nombre.length > 22 ? nombre.slice(0, 21) + "." : nombre));
            fila.appendChild(izquierda);
            fila.appendChild(crear("span", "linea-importe", euros(qty * precio)));

            const detalle = crear("div", "linea-detalle", (repartida ? "  " : "    ") + cantidadTexto(qty, t.unidad) + " x " + euros(precio) + " " + unidad);
            if (repartida) {
                const tienda = crear("span", "linea-tienda", "  " + SUPERS[donde].nombre.toUpperCase());
                tienda.style.color = SUPERS[donde].color;
                detalle.appendChild(tienda);
            }
            lineas.appendChild(crear("div", "linea", undefined, [fila, detalle]));
        });
        if (!enCesta.length) lineas.appendChild(crear("div", "vacio", "CARRITO VACÍO"));

        const r = this.reparto();
        const total = repartida ? r.total : totales[ticket];
        const difM = total - totales[0];
        const cabecera = repartida
            ? [crear("div", "", "COMPRA REPARTIDA ENTRE CADENAS")]
            : [crear("div", "", "PRECIOS DE " + SUPERS[ticket].nombre.toUpperCase())];

        const resumen: HTMLElement[] = repartida
            ? [crear("div", "fila", undefined, [crear("span", "", "TIENDAS QUE VISITAR"), crear("span", "", String(r.tiendas.length))])]
            : [];

        const papel = crear("div", "papel", undefined, [
            crear("div", "papel-cab", undefined, [
                crear("div", "papel-titulo", "TU CESTA"),
                ...cabecera,
                crear("div", "", modoActual.ticket + " · SEPT 2026")
            ]),
            crear("div", "raya"),
            crear("div", "fila negrita", undefined, [crear("span", "", "DESCRIPCIÓN"), crear("span", "", "IMPORTE")]),
            crear("div", "raya"),
            lineas,
            crear("div", "raya"),
            crear("div", "fila", undefined, [crear("span", "", "ARTÍCULOS"), crear("span", "", String(enCesta.length))]),
            ...resumen,
            crear("div", "fila total", undefined, [crear("span", "", "TOTAL"), crear("span", "", euros(total) + " €")]),
            crear("div", "fila gris", undefined, [crear("span", "", "FRENTE A MERCADONA"),
                crear("span", "", ticket === 0 ? "—" : `${difM >= 0 ? "+" : "−"}${euros(Math.abs(difM))} €`)]),
            crear("div", "raya"),
            crear("div", "nota", modoActual.nota)
        ]);
        const aside = crear("aside", "ticket", undefined, [chips, crear("div", "papel-marco", undefined, [papel, crear("div", "dientes")])]);
        aside.setAttribute("aria-label", "Ticket de compra");
        return aside;
    }

    public destroy(): void {
        this.lienzo.replaceChildren();
    }
}
