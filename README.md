# Simulador universal de subestaciones

**Creado por Santiago Alfonso Tinoco Pachón** · Escuela Colombiana de Ingeniería Julio Garavito · Diseño de subestaciones de alta tensión.

Herramienta didáctica que corre en el navegador (sin instalar nada):

- **10 configuraciones**: barra sencilla, barra sencilla seccionada, barra principal + transferencia, doble barra, doble barra + transferencia, doble barra con by-pass, interruptor y medio, doble barra con doble interruptor, anillo y malla (anillo cruzado con uniones transversales).
- **Sala de control (IED)** para cualquier configuración: tableros por bahía (PP1/PP2, 86, BCU con selector local/remoto), 87B cuando hay barras, arquitectura IEC 61850, secuencia de eventos y oscilografía al simular fallas. Se entra también con clic en la casa de control del patio 3D.
- Número de **líneas (1–12), transformadores (0–8) y reservas (0–4)** variable; tensiones de 66, 115, 138 y 230 kV.
- **Unifilar operable** con enclavamientos, simulación de fallas y falla de interruptor (50BF), maniobras de mantenimiento.
- **Patio 3D** paramétrico (Three.js) generado con las distancias calculadas, con zona protegida y malla de tierra.
- **Comparación** de configuraciones: equipos, confiabilidad, área y costo relativo.
- **Coordinación de aislamiento** (IEC 60071) con pararrayos ABB y Siemens y aisladores Siemens, Hubbell, Meister y GIG (datos de catálogo citados).
- **Distancias** RETIE 2013, **apantallamiento** IEEE 998 (esfera rodante en 3D) y **malla de tierra** IEEE 80 completa (Sverak, Schwarz, división de corriente).
- Ejemplo resuelto: **S/E Termales 115 kV** con resultados de ETAP.

## Archivos
| Archivo | Contenido |
|---|---|
| `index.html` | Página de presentación |
| `simulador.html` | El simulador |
| `app.js` | Interfaz del simulador |
| `topologia.js` | Configuraciones, grafo eléctrico, unifilar, fallas y confiabilidad |
| `patio3d.js` | Patio 3D y esfera rodante |
| `calculos.js` | Motores de cálculo (aislamiento, distancias, malla, barraje, apantallamiento) |
| `catalogos.js` | Catálogos de fabricantes con sus fuentes |
| `img/` | Logo y capturas |

Se publica tal cual en GitHub Pages (ver `GUIA-SUBIR-A-GITHUB.md`). El patio 3D carga Three.js r128 desde cdnjs, así que necesita internet.

Herramienta didáctica: no reemplaza un diseño de detalle ni los datos de placa del fabricante.
