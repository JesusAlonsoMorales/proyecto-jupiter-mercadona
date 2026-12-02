# 🛒 Proyecto Júpiter — Mercadona frente a Carrefour, Dia y Consum

Benchmarking de **precio, surtido y marca propia** de Mercadona frente a tres
competidores, con un histórico de 2021-22 y datos propios scrapeados en 2026.
Proyecto final del **Máster en Data Analytics** (Escuela PontIA, 2026), hecho en
equipo de 4.

`Python (pandas, requests, BeautifulSoup)` · `Web scraping` · `Naive Bayes` · `Power BI` · `DAX` · `Power Query` · `TypeScript`

📄 **[Informe ejecutivo](docs/Informe_ejecutivo_Mercadona.pdf)** (5 páginas: diagnóstico y propuestas) ·
**[Memoria técnica](docs/Memoria_Proyecto_Jupiter.pdf)** (22 páginas: cada decisión y su justificación)

> Trabajo académico. No tiene relación con Mercadona, Carrefour, Dia ni Consum.

---

## El caso

Mercadona sospecha que su subida de precios le hace perder clientes y pide un
benchmarking de precio y variedad frente a la competencia, con 9 preguntas de
negocio. Lo planteamos como su equipo de análisis: cada análisis termina con un
«qué vemos» y un «qué significa para Mercadona».

## Resultados

**El precio no explica la fuga de clientes.** Mercadona es la cadena más barata
en 18 de las 20 comparaciones de categoría en las que están las cuatro cadenas, y
ha subido menos que la competencia desde 2021-22. Sus puntos débiles son la marca
blanca de Dia y Consum y un surtido más corto.

| Indicador | Mercadona | Dia | Consum | Carrefour |
|---|---:|---:|---:|---:|
| Índice de precios, sep. 2026 (Mercadona = 100) | 100 | 124 | 145 | 169 |
| Variación 2021-22 → 2026 (mediana por categoría) | +4 % | +12 % | — | +31 % |
| Peso de la marca propia en el surtido | 63 % | 39 % | 17 % | 28 % |
| Cesta familiar de ejemplo (compra típica) | 71,32 € | 87,44 € | 93,35 € | 104,57 € |

- **Surtido:** 4.336 productos en Mercadona frente a 8.932 en Consum, y un 23 %
  menos que en 2022.
- **Marca blanca:** comparando solo marcas propias, Dia y Consum ya son algo más
  baratas que Mercadona (índices 95 y 92).
- **Única categoría donde Mercadona es más cara:** cacao, café e infusiones
  (Consum un 17 % más barato).

El detalle de las 9 preguntas está en el
[informe ejecutivo](docs/Informe_ejecutivo_Mercadona.pdf) y en la
[memoria técnica](docs/Memoria_Proyecto_Jupiter.pdf).

## La app «Haz tu compra»

Un visual propio de Power BI escrito en TypeScript: llenas un carrito por
pasillos y ves cuánto cuesta la misma cesta en las cuatro cadenas, en tres modos
(compra típica, marca blanca o lo más barato). También calcula la «compra
repartida»: llevar cada producto a la cadena donde es más barato. En la cesta
familiar solo ahorra unos 3 €, y obliga a ir a cuatro tiendas.

![App «Haz tu compra»: la misma cesta en Mercadona, Dia, Consum y Carrefour](assets/app-haz-tu-compra.png)

El código fuente está en [`PowerBI/visual_cesta/codigo/`](PowerBI/visual_cesta/codigo/)
y el visual compilado es [`CestaJupiter.pbiviz`](PowerBI/visual_cesta/CestaJupiter.pbiviz).
Funciona sin conexión a internet.

## Cómo comparamos sin un código común de producto

No hay un EAN compartido entre cadenas, así que comparamos **por categoría**, no
producto a producto. Cada producto de Carrefour, Dia y Consum recibe una de las
26 categorías de la web de Mercadona mediante una cascada de pasos, del más
seguro al menos seguro:

1. Revisión manual previa (manda sobre todo lo demás).
2. Categoría que ya trae el producto.
3. Productos que Mercadona no vende (sartenes, papelería…), que quedan fuera.
4. **Clasificador Naive Bayes** sobre las palabras del nombre, entrenado con los
   productos de Mercadona; solo se acepta con una confianza de al menos 0,90.
5. Lo que tienen al lado en su tienda (≥ 80 % de la misma categoría).
6. El clasificador reentrenado con el vocabulario de la competencia (≥ 0,97).
7. Nombre y categoría de la tienda apuntan a lo mismo.
8. Lo que queda, revisión manual.

**Validación:** 96 % de acierto en Carrefour y 100 % en Dia y Consum, sobre una
muestra de 150 productos revisada a mano (objetivo fijado antes de medir: 90 %).

La comparación usa la **mediana del precio por kg, litro o unidad** de cada
categoría, con un mínimo de 30 productos por cadena. Mide lo que cuesta lo típico
de cada categoría, no el mismo artículo.

## Modelo de datos

Modelo en estrella con `fact_precios` en el centro (70.285 precios de 59.896
productos), más la tabla de la cesta y las compras simuladas de Eat&Go.

![Modelo de datos en Power BI](assets/modelo-datos.png)

**Medidas DAX:** se pueden consultar en el modelo de Power BI, dentro de la
carpeta [`PowerBI/`](PowerBI/). Abre `Analisis_mercadona_V24.pbix` y las verás en
el panel *Datos*, agrupadas en tablas de medidas. Reproducen las mismas cifras que
el notebook (índices 169, 145 y 124), con medidas de control que comprueban que
Power BI cuenta las mismas filas que Python.

## Estructura del repositorio

```
├── notebooks/
│   ├── Notebook_WebScraping.ipynb   # scraping de Mercadona (API) y Carrefour; Dia y Consum, descritos
│   ├── eda_limpieza.ipynb           # limpieza, categorización, EDA y respuesta a las 9 preguntas
│   └── cesta_compra.ipynb           # datos de la app «Haz tu compra»
├── config/                          # lo que se mantiene a mano: reglas, revisiones, correcciones de precio
├── data/final/                      # las tablas que carga Power BI
├── PowerBI/
│   ├── Analisis_mercadona_V24.pbix  # informe y modelo (medidas DAX)
│   └── visual_cesta/                # visual propio en TypeScript (código + .pbiviz)
├── docs/                            # memoria técnica e informe ejecutivo
└── assets/                          # capturas
```

**Orden de ejecución:** `Notebook_WebScraping.ipynb` → `eda_limpieza.ipynb` →
`cesta_compra.ipynb` → actualizar Power BI.

**Datos de origen no incluidos** (`data/raw/`): el histórico de 2021-22
(`raw_data.csv`, 1,3 GB y 8,2 M de filas) es material del máster y supera el
límite de tamaño de GitHub, y los ficheros brutos de los scrapeos no se publican.
El código de extracción de Dia y Consum tampoco se incluye: el notebook explica
cómo se obtuvieron esos datos. Los notebooks se pueden leer con sus resultados
guardados, y `data/final/` contiene las tablas finales que usa el informe.

## Mi parte

Lideré el **web scraping de Carrefour**, la **limpieza y la categorización**
(cascada de reglas y clasificador Naive Bayes, corrección de 7.248 precios y
unidades, validación con muestra revisada a mano), las **medidas DAX** y la
**app «Haz tu compra»** (notebook de la cesta y visual en TypeScript).

El scraper de Carrefour sigue el `robots.txt`, deja una pausa entre peticiones y
se detiene cuando la web pide la comprobación de Cloudflare: no la elude.

## Equipo

Marcos Guerrero · Álvaro Rubio · Adriana Morchón · Jesús Alonso Morales

## Limitaciones

- La mediana de categoría mezcla precio y surtido; no es un índice de inflación.
- Sin datos de ventas no se puede ponderar por lo que más se compra ni pasar a
  euros la inversión necesaria para igualar precios.
- Los ficheros no traen región: solo se sabe que los precios de Dia de 2026 son
  de Madrid (código postal 28001).
- Las ofertas no se separan: Consum guarda el precio rebajado cuando lo hay.

---

📂 Más proyectos en mi portfolio: [jesusalonsomorales.github.io](https://jesusalonsomorales.github.io/)
