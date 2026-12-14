# HidroPIT

[Simulador de lluvia y acumulación](https://ingeogeek.github.io/HidroPIT/) sobre el terreno del Pit A. Aplicación estática independiente del [visor original](https://ingeogeek.github.io/Modelo-PIT/). El cálculo se ejecuta en el navegador.

## Uso

1. Al abrir se muestra el vuelo completo y comienza la lluvia, salvo si el navegador pide movimiento reducido. Selecciona la superficie inicial o uno de los seis meses de explotación.
2. Elige un acumulado, una duración y una distribución. Ajusta las pérdidas y la rugosidad si tienes datos de campo.
3. Pulsa **Aplicar y reproducir** para iniciar el escenario elegido. La reproducción normal dura unos 90 segundos y tiene cuatro velocidades. Selecciona **Recorrido guiado** para reiniciar con acercamientos automáticos. Los botones de etapa y la barra de tiempo permiten saltar directamente a un momento o esperar a que termine su cálculo.
4. Pulsa sobre el mapa para consultar profundidad, volumen por celda, cota y coordenadas. Arrastra para rotar. Usa Mayús y arrastre para desplazar o cambia a planta. **Área completa** e **Ir al pit** desplazan la cámara sin modificar los volúmenes. En **Capas** puedes activar la lluvia, las flechas de escorrentía, las profundidades y la ortofoto. El icono de cuatro esquinas oculta los laterales. En móviles usa los botones de zoom.
5. Descarga el balance en CSV o el ráster de profundidad del minuto seleccionado en ASCII Grid. Asigna EPSG:3116 al ráster. No confundas profundidad (m) con cota de la lámina (m s. n. m.).

## Datos y límites

- El reporte diario convencional del IDEAM en DHIME, estación LANDAZURI 23125130, aporta 7.988 registros preliminares entre 2000-01-01 y 2025-12-28. Se excluyeron 1.506 fechas ausentes, sin imputar. Entre 4.265 días con al menos 1 mm, P50 = 10 mm, P90 = 40 mm, P95 = 50,6 mm y P99 = 80 mm por interpolación lineal. Máximo observado de la serie disponible de 129 mm el 2002-05-15. No se publica la serie.
- Las duraciones y patrones son hipótesis sobre el total del día. Para eventos de diseño se necesitan registros subdiarios o curvas IDF, análisis de representatividad, calibración y revisión hidráulica. No se asignan retornos ni se pronostica inundación.
- La ortofoto del vuelo del 24 de noviembre de 2026 sirve de fondo. En **Vuelo completo**, la malla de 558 × 529 usa 185.702 celdas válidas de 3 m (167,13 ha), medidas en los nodos de terreno_regional y con el recorte sustituido por los valores de pit_meses. La esquina inferior izquierda de la retícula queda en E 1031228,5 y N 1206488,5. En **Detalle del pit**, la malla de 190 × 220 se muestrea en el centro de cada celda de 2 m sobre terreno_medio y pit_meses de Modelo-PIT, con 41.446 celdas válidas y dominio de 165.784 m². El origen de la esquina inferior izquierda es E 1031740, N 1207441. Se considera excavada la celda con descenso superior a 0,10 m respecto al mes 0.
- Se detectó una cota repetida de 206 m en el 5,6 % del vuelo del mes 6. En el detalle se repite en el 27,8 % de la malla válida del mes 6 y el 36,1 % del terreno inicial. La aparente retención en grandes plataformas requiere contrastarse con un MDT de suelo desnudo, las pendientes y el drenaje de campo. El recorte no representa necesariamente la cuenca aportante completa.

## Método

Agua inicialmente nula, precipitación espacialmente uniforme con integral exacta del hietograma, infiltración constante limitada por el agua disponible (6 mm/h exterior y 1 mm/h en el corte como hipótesis). Por cada cara se estima un intercambio según la pendiente de la lámina, con velocidad h^(2/3) × sqrt(|ΔH|/2) / n, n = 0,045 por defecto. El espesor transferido se limita a la disponibilidad y a media diferencia de nivel. Se alterna el orden de cuatro grupos de caras, sin inercia ni resolución de momento. Los bordes externos se vacían, los huecos internos no admiten flujo en detalle y el vuelo mantiene salida libre en los límites de los datos válidos. Sin bombeo, aportes externos ni agua subterránea. No se representan drenajes o barreras que no estén en el relieve.

El balance comprueba entrada menos infiltración, salida y almacenamiento. Las zonas agrupan celdas contiguas por cara con profundidad ≥ 5 cm y se nombran por la ubicación del máximo de cada una. Pueden cruzar el límite de la excavación. El volumen dentro del pit se calcula independientemente con la máscara y todas las profundidades. Se colorean valores a partir de 1 cm.

Las gotas son ilustrativas. Para dibujar las flechas se acumulan las transferencias netas de cada cara en el intervalo entre dos resultados. Se suman las componentes por eje y se muestrean los flujos dominantes en bloques y luego por zonas de la pantalla. La orientación responde al modelo y la velocidad gráfica es ilustrativa. Los números localizan las zonas según su volumen en el instante seleccionado.

### Filtro visual de flechas

En **Capas → Flechas de flujo**, Principales e Intermedias usan mayoría direccional. Cada candidato resume una celda de flujo dominante en un bloque de 3 × 3 celdas del vuelo o 2 × 2 del detalle. Se cuenta el apoyo en una ventana de 3 × 3 bloques (27 m o 12 m de lado, respectivamente). Se conserva la dirección original si al menos cinco bloques, incluido el central, comparten el tipo de superficie (dentro o fuera del corte) y difieren como máximo 45° respecto al central. Se usa producto escalar para manejar correctamente direcciones próximas a 0° y 360°. Se ignoran valores por debajo del umbral gráfico de 0,001 m en la suma de magnitudes de las dos componentes integradas por intervalo.

El filtro se aplica antes de proyectar las flechas. Después se deja un representante por tesela de pantalla y se priorizan los de mayor magnitud con separación mínima. **Detalle** omite mayoría y separación adicional, pero conserva el muestreo por tesela. El número visible depende del zoom, la hora y el tamaño de la pantalla. Los tres niveles operan sobre los mismos resultados y no cambian el balance ni las profundidades. Las confluencias y los surcos angostos pueden desaparecer de la selección.

### Estabilidad de las direcciones

Ejecuta `node contraste.cjs` para las pruebas de pendientes de signo opuesto y la comparación con pasos de 1 s y 2 s. En el escenario inicial del vuelo completo, al minuto 60 y antes de aplicar mayoría, 17.732 bloques superaron el umbral gráfico con ambos pasos. En 17.502 la diferencia entre direcciones representativas fue de 45° o menos. El representante puede cambiar de celda dentro de un mismo bloque. Se excluyen del contraste angular los bloques sin señal suficiente en una de las dos corridas. El umbral es amplio. Esta comparación mide repetibilidad numérica bajo un cambio del paso temporal y no estima el acierto respecto a observaciones.

### Sensibilidad numérica

En **Vuelo completo**, para el mes 6 con 50,6 mm triangulares en 60 min y parámetros iniciales, al minuto 90 el modelo calcula 2.769 m³ en el pit con paso de 2 s y 3.295 m³ con paso de 1 s (19 % de diferencia). Cambiar la extensión y la resolución cambia los aportes y las cotas representadas. El máximo de todo el vuelo puede estar lejos del pit. Las depresiones profundas del terreno pueden retener agua por falta de cauces o drenajes resueltos.

**Detalle del pit**

En el mes 6 con 50,6 mm triangulares en 60 min, el volumen de agua dentro del pit 30 min después de la lluvia cambia de 2.174 m³ a 2.473 m³ al reducir el paso de 2 a 1 s. La diferencia ronda el 14 %. Con paso de 5 s da 1.751 m³. No se ha demostrado convergencia. El balance conservativo no sustituye la validación. No utilizar para dimensionar sistemas de bombeo o tomar decisiones operativas.

[ArcGIS Pro](https://pro.arcgis.com/es/pro-app/3.6/help/mapping/simulation/create-a-flood-simulation-scenario.htm) es una referencia para el flujo de trabajo. Este simulador simplificado es independiente de su motor.

## Reproducción

Sirve esta carpeta por HTTP con Python 3 mediante `python -m http.server 8000` y abre http://localhost:8000. Las dependencias de visualización están incluidas. Three.js se distribuye bajo la licencia adjunta.

Ejecuta `node pruebas.cjs` y `node vuelo.cjs` para controles de balance, sequedad, sensibilidad y máscaras. Para generar la malla y comprobar los estadísticos con los archivos originales, usa `python preparar.py ruta/a/data reporte.zip` con Python, NumPy y pandas. El script copia las dos ortofotos y prepara las mallas. No incluyas el reporte de la estación en el directorio publicado.