# HidroPIT

[Simulador de lluvia y acumulación](https://ingeogeek.github.io/HidroPIT/) sobre el terreno del Pit A. Aplicación estática independiente del [visor original](https://ingeogeek.github.io/Modelo-PIT/). El cálculo se ejecuta en el navegador.

## Uso

1. Selecciona la superficie inicial o uno de los seis meses de explotación.
2. Elige un acumulado, una duración y una distribución. Ajusta las pérdidas y la rugosidad si tienes datos de campo.
3. Pulsa **Simular lluvia**. La primera imagen muestra el final de la lluvia. Reproduce desde el inicio o elige un minuto para incluir los 30 minutos posteriores.
4. Pulsa sobre el mapa para consultar profundidad, volumen por celda, cota y coordenadas. Arrastra para rotar. Usa Mayús y arrastre para desplazar o cambia a planta. La vista de área completa abarca toda la malla. En móviles usa los botones de zoom.
5. Descarga el balance en CSV o el ráster de profundidad del minuto seleccionado en ASCII Grid. Asigna EPSG:3116 al ráster. No confundas profundidad (m) con cota de la lámina (m s. n. m.).

## Datos y límites

- El reporte diario convencional del IDEAM en DHIME, estación LANDAZURI 23125130, aporta 7.988 registros preliminares entre 2000-01-01 y 2025-12-28. Se excluyeron 1.506 fechas ausentes, sin imputar. Entre 4.265 días con al menos 1 mm, P50 = 10 mm, P90 = 40 mm, P95 = 50,6 mm y P99 = 80 mm por interpolación lineal. Máximo observado de la serie disponible de 129 mm el 2002-05-15. No se publica la serie.
- Las duraciones y patrones son hipótesis sobre el total del día. Para eventos de diseño se necesitan registros subdiarios o curvas IDF, análisis de representatividad, calibración y revisión hidráulica. No se asignan retornos ni se pronostica inundación.
- La ortofoto del vuelo del 24 de noviembre de 2026 sirve de fondo. La malla de 190 × 220 se muestrea en el centro de cada celda de 2 m sobre terreno_medio y pit_meses de Modelo-PIT, con 41.446 celdas válidas y dominio de 165.784 m². El origen de la esquina inferior izquierda es E 1031740, N 1207441. Se considera excavada la celda con descenso superior a 0,10 m respecto al mes 0.
- Se detectó una cota repetida de 206 m en el 27,8 % de la malla válida del mes 6 y el 36,1 % del terreno inicial. La aparente retención en grandes plataformas requiere contrastarse con un MDT de suelo desnudo, las pendientes y el drenaje de campo. El recorte no representa necesariamente la cuenca aportante completa.

## Método

Agua inicialmente nula, precipitación espacialmente uniforme con integral exacta del hietograma, infiltración constante limitada por el agua disponible (6 mm/h exterior y 1 mm/h en el corte como hipótesis). Por cada cara se estima un intercambio según la pendiente de la lámina, con velocidad h^(2/3) × sqrt(|ΔH|/2) / n, n = 0,045 por defecto. El espesor transferido se limita a la disponibilidad y a media diferencia de nivel. Se alterna el orden de cuatro grupos de caras, sin inercia ni resolución de momento. Los bordes externos se vacían, los huecos internos no admiten flujo. Sin bombeo, aportes externos ni agua subterránea. No se representan drenajes o barreras que no estén en el relieve.

El balance comprueba entrada menos infiltración, salida y almacenamiento. Las zonas agrupan celdas contiguas por cara con profundidad ≥ 5 cm y se nombran por la ubicación del máximo de cada una. Pueden cruzar el límite de la excavación. El volumen dentro del pit se calcula independientemente con la máscara y todas las profundidades. Se colorean valores a partir de 1 cm.

### Sensibilidad numérica

En el mes 6 con 50,6 mm triangulares en 60 min, el volumen de agua dentro del pit 30 min después de la lluvia cambia de 2.174 m³ a 2.473 m³ al reducir el paso de 2 a 1 s. La diferencia ronda el 14 %. Con paso de 5 s da 1.751 m³. No se ha demostrado convergencia. El balance conservativo no sustituye la validación. No utilizar para dimensionar sistemas de bombeo o tomar decisiones operativas.

[ArcGIS Pro](https://pro.arcgis.com/es/pro-app/3.6/help/mapping/simulation/create-a-flood-simulation-scenario.htm) es una referencia para el flujo de trabajo. Este simulador simplificado es independiente de su motor.

## Reproducción

Sirve esta carpeta por HTTP con Python 3 mediante `python -m http.server 8000` y abre http://localhost:8000. Las dependencias de visualización están incluidas. Three.js se distribuye bajo la licencia adjunta.

Ejecuta `node pruebas.cjs` para controles de balance, sequedad, sensibilidad y máscaras. Para generar la malla y comprobar los estadísticos con los archivos originales, usa `python preparar.py ruta/a/data reporte.zip` con Python, NumPy y pandas. La ortofoto es orto_medio.jpg renombrada como orto.jpg. No incluyas el reporte de la estación en el directorio publicado.