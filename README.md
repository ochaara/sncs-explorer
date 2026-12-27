# Explorador SNCS · heterogeneidad intra-proyecto

Aplicación web interactiva basada en el gráfico de la sección *3.3. Resultados para RQ3: desalineación parcial intra-proyecto* de `InvestigaciónV2.ipynb`. Cada punto es un proyecto: en el eje X está su SNCS y en el eje Y el percentil 25 de sus similitudes normalizadas.

## Funciones

- **Umbrales arrastrables.** La línea vertical (SNCS) y la horizontal (p25) se pueden arrastrar o escribir. Los recuentos de tipologías se actualizan en tiempo real.
- **Tipologías T1–T4.** Se calculan como en el estudio:
  - el SNCS frente al umbral vertical separa alineados de desalineados;
  - la *cola izquierda* exige p25 ≤ umbral horizontal y, si está activado, desviación estándar ≥ umbral;
  - T2 + T4 forman la señal de alerta.
- **Cuartiles del estudio.** Por defecto los umbrales son SNCS = 1, Q1(p25) y Q3(desviación), recalculados para el mínimo de publicaciones elegido. Al arrastrar una línea se pasa a umbrales manuales.
- **Buscador de proyectos.** Busca por referencia (al instante, en los datos ya cargados) y por título o resumen (en MongoDB, vía `/api/search`, con el índice de texto `texto_titulo_resumen`). Todas las palabras deben aparecer, se reconocen variantes de una palabra (p. ej. *learn* encuentra *learning*) y los resultados se ordenan por relevancia, con más peso para el título. Si el índice no existe, se usa una búsqueda por expresiones regulares, más lenta. Al hacer clic en un resultado, el gráfico hace zoom hasta el proyecto, lo señala y abre su panel de detalle. Si el filtro actual lo ocultaba, se ajusta el mínimo de publicaciones o el área y se avisa.
- **Filtros.** Mínimo de publicaciones (1 = todos los proyectos) y área científica.
- **Resúmenes cortados.** El interruptor *Resaltar resúmenes cortados* atenúa el resto de puntos y marca con un anillo morado los proyectos cuyo resumen está cortado también en la web de la AEI. Muestra cuántos hay entre los proyectos mostrados. En el panel de detalle de esos proyectos aparece un aviso sobre el resumen; en los demás no cambia nada. La lista está en `public/data/resumenes_cortados.json`.
- **Señales de alerta verificadas con Claude.** La sección *Señales de alerta* muestra cuántos proyectos son T2 + T4 con los umbrales actuales y cuántos de ellos se verificaron con Claude. El interruptor *Resaltar con publicaciones no relacionadas* atenúa el resto de puntos y marca con un anillo verde azulado las señales de alerta en las que Claude encontró al menos *N* publicaciones no relacionadas con el proyecto (*N* se elige: 1, 2, 3…). El interruptor *Resaltar falsos positivos* marca con un anillo oscuro las señales de alerta en las que Claude no encontró ninguna publicación no relacionada: el indicador dio una falsa alarma. Al abrir un proyecto evaluado, el panel de detalle muestra el veredicto y su razón, y marca cada publicación no relacionada con el motivo; también se pueden mostrar solo esas. La evaluación es una propiedad del proyecto (qué publicaciones no tienen relación con él), no de la tipología: el conjunto evaluado son los proyectos con ≥ 3 publicaciones y p25 ≤ Q1(p25) = 0,808, sin condición de dispersión (72 con SNCS ≥ 1 y 4 423 con SNCS < 1). Con los umbrales del estudio, con o sin dispersión, todas las señales de alerta salen verificadas; con un mínimo de publicaciones mayor también. Los contadores de verificadas, falsos positivos y no relacionadas se calculan siempre sobre las señales de alerta actuales: si al activar la dispersión un proyecto pasa de T4 a T3, deja de contar (no es señal de alerta, luego tampoco falso positivo), aunque su panel sigue mostrando la revisión de sus publicaciones. Con menos de 3 publicaciones o umbrales manuales más amplios, las señales de alerta fuera de ese conjunto aparecen como no evaluadas.
- **Zoom y desplazamiento.** Rueda del ratón o botones `+`, `−` y `⟲`; arrastrar el fondo desplaza la vista.
- **Detalle del proyecto.** Al pasar por encima de un punto se ve su referencia. Al hacer clic se abre un panel con:
  - las métricas del proyecto;
  - su título y resumen;
  - la lista de sus publicaciones, cada una con su título, revista, tipo (revista, congreso, serie de libros…) y su resumen desplegable, más un buscador si hay muchas.

  La revista y el tipo se leen de los campos `prism:publicationName` y `prism:aggregationType` de la colección `publicaciones`. Si una publicación no los tiene, simplemente no se muestran.

  Estos textos se leen de MongoDB a través de la API `/api/project`.

Con un mínimo de 3 publicaciones y los cuartiles del estudio (Q1(p25) = 0,808, Q3(desviación) = 0,166), la app da: T1 8 438, T2 72, T3 7 812, T4 1 649 (1 721 alertas, 9,6 %). Son los datos con los resúmenes retraducidos y los 114 resúmenes recuperados de la web de la AEI (Drive `1xlDkjnlpFNI8XZlCpUEyHP3l-em9HB_S`).

`public/data/evaluacion_resumen.json` (tipología evaluada, veredicto y número de publicaciones no relacionadas por proyecto; se carga al inicio) y `public/data/evaluacion_detalle.json` (razón del veredicto y motivo de cada publicación no relacionada; se descarga la primera vez que se abre un proyecto evaluado) se generan con `scripts/build_evaluacion.py` a partir de los resultados de `investigacion-app/backend/evaluar_tipos.py`:

```bash
# en investigacion-app/backend
python evaluar_tipos.py --tipo T2 --sin-dispersion --ejecutar
python evaluar_tipos.py --tipo T4 --sin-dispersion --ejecutar
# en sncs-explorer
python3 scripts/build_evaluacion.py
```

Si faltan estos ficheros, la app funciona sin la parte de evaluación.

## Tecnología

- Vite + React + TypeScript, compilado como sitio estático.
- Puntos dibujados en `<canvas>` (24 203 proyectos); ejes, líneas y selección en SVG.
- d3-zoom para el zoom y d3-quadtree para localizar el punto bajo el cursor.
- `api/project.ts`: función serverless de Vercel que consulta MongoDB (colecciones `proyectos` y `publicaciones`). La URL de conexión solo existe en el servidor y nunca llega al navegador. En desarrollo, `vite.config.ts` sirve la misma función.

## Variables de entorno

| Variable | Descripción |
|---|---|
| `MONGODB_URI` | URL de conexión a MongoDB, con la base de datos `proyectos` en la ruta |

Para desarrollo local, copia `.env.example` a `.env.local` y pon la URL real. `.env.local` está en `.gitignore` y no se sube al repositorio.

## Datos

`public/data/projects.json` contiene, por proyecto: referencia, área, número de publicaciones, SNCS, p25 y desviación estándar de las similitudes normalizadas. No incluye la financiación ni las similitudes individuales.

`public/data/resumenes_cortados.json` lista los 224 proyectos cuyo resumen está cortado también en la web de la AEI (comprobado el 5/12/2026), con la causa: `limite` (cortado al llegar al máximo de caracteres de la convocatoria) u `origen` (cortado antes). 128 de ellos aparecen en el gráfico; el resto no tiene publicaciones. Se mantiene a mano: `build_data.py` no lo genera.

Se genera con `scripts/build_data.py`, que reproduce los cálculos del notebook:

```bash
# Descarga el JSON de Google Drive y regenera public/data/projects.json (requiere numpy)
python3 scripts/build_data.py

# O a partir de un fichero local
python3 scripts/build_data.py ruta/al/fichero.json
```

## Desarrollo

```bash
npm install
npm run dev       # servidor de desarrollo en http://localhost:5173
npm run build     # compilación de producción en dist/
npm run preview   # sirve dist/ en http://localhost:4173 (sin la API de MongoDB)
```

`npm run dev` incluye la API. `npm run preview` solo sirve los archivos estáticos, así que en él el panel de publicaciones dará error. Para probar la versión completa como en Vercel, usa `npx vercel dev`.

## Despliegue en Vercel

Vercel detecta el proyecto como Vite (`vercel.json` fija `npm run build` y la salida `dist/`) y despliega `api/project.ts` como función serverless.

Antes del primer despliegue:

1. **Variable de entorno:** en Vercel, ve a *Project → Settings → Environment Variables* y añade `MONGODB_URI` en *Production* y *Preview*. Si el proyecto ya estaba desplegado, vuelve a desplegarlo para que la recoja.
2. **Acceso de red en MongoDB Atlas:** las funciones de Vercel no tienen IP fija. En Atlas, ve a *Network Access → Add IP Address* y permite `0.0.0.0/0`, protegido por usuario y contraseña. Usa un usuario de base de datos **solo de lectura** sobre `proyectos`.
3. **Índices** (ya creados en Atlas):
   ```js
   db.proyectos.createIndex({ Referencia: 1 }, { name: 'referencia_1' })
   db.proyectos.createIndex(
     { Título_EN: 'text', Resumen_EN: 'text' },
     { name: 'texto_titulo_resumen', weights: { Título_EN: 3, Resumen_EN: 1 }, default_language: 'english' },
   )
   ```
   El índice de texto ocupa unos 80 MB, a tener en cuenta en el plan gratuito de 512 MB.

- **Desde Git:** sube el repositorio a GitHub, GitLab o Bitbucket y en Vercel elige *Add New → Project* e impórtalo.
- **Desde la terminal:** `npx vercel` (vista previa) y `npx vercel --prod` (producción).

El sitio desplegado es público salvo que se active la protección de despliegues de Vercel, y `projects.json` es accesible para cualquiera con la URL.

## Actualizar los textos en Atlas

`scripts/sync_atlas.mjs` copia `Título_EN` y `Resumen_EN` de la MongoDB local a Atlas, emparejando por `_id`. Solo cambia esos campos y nunca sobrescribe con un texto vacío.

```bash
export MONGODB_URI=...   # Atlas
export LOCAL_URI=...     # MongoDB local
node scripts/sync_atlas.mjs           # simulación
node scripts/sync_atlas.mjs --apply   # aplica los cambios
```

Comprueba antes el espacio libre en Atlas: el plan gratuito permite 512 MB para todo el clúster. Después vuelve a desplegar en Vercel para vaciar la caché de `/api/project`.
