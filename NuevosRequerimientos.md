# VoleyMetrics — Especificación: estadísticas estilo Data Volley (Basic + Pro)

> Documento para Claude Code. Describe qué agregar a la app existente **VoleyMetrics** para incorporar la profundidad estadística de Data Volley, manteniendo la línea y la experiencia actual de la app.

---

## 0. Instrucciones para Claude Code (leer primero)

1. **Explora el repositorio antes de escribir código.** Identifica stack, estructura de carpetas, cómo se guardan hoy los partidos y las acciones, y cómo es el flujo de registro en vivo. Resume lo encontrado antes de proponer cambios.
2. **Mantén la línea de la app.** No rediseñes la interfaz ni reemplaces el flujo de registro actual. Todo lo nuevo se integra al estilo, componentes y patrones existentes.
3. **No rompas datos existentes.** Si cambia el modelo de datos, crea una migración que convierta los partidos ya guardados al nuevo esquema (los campos nuevos quedan vacíos/nulos).
4. **Trabaja por fases** (sección 10). Al terminar cada fase: tests pasando, app funcionando, y un resumen de lo hecho.
5. **Pregunta antes de decisiones irreversibles** (cambiar el motor de base de datos, eliminar funciones, cambios grandes de UI).
6. **Adapta los nombres al código existente.** Los nombres de este documento son orientativos; usa las convenciones del proyecto (idioma de variables, estilo, etc.).

---

## 1. Contexto del producto

- **Usuario:** el asistente técnico, que registra **todo en vivo** durante el partido.
- **Dispositivo de registro:** **notebook** (teclado + mouse/trackpad).
- **Sin video.** No hay sincronización ni análisis de video. Igual se guarda la hora exacta de cada acción (barato y útil a futuro).
- **Dos niveles de producto en una sola app y una sola base de código:**
  - **Basic:** la app actual + estadísticas nuevas con registro simple.
  - **Pro:** registro más detallado y análisis avanzados estilo Data Volley.
- **Principio central:** **un solo modelo de datos para ambas versiones.** Una acción registrada en Basic es una acción Pro con menos campos llenos. Así, un partido registrado en Basic sigue siendo válido si el usuario pasa a Pro.
- Los niveles se controlan con *feature flags* / licencia, no con apps separadas.

---

## 2. Modelo de datos

### 2.1 Entidades

```
Match      — partido (fecha, competición, equipos, resultado, configuración de registro)
Team       — equipo (nombre, entrenador, plantilla)
Player     — jugador (número, nombre, posición: OH/OP/MB/S/L)
Set        — set (número, puntaje final, formaciones iniciales)
Rally      — punto/rally (número, set, equipo que saca, ganador, puntaje antes y después, rotaciones)
Action     — un toque/acción dentro de un rally (ver 2.2)
```

**Cambio estructural clave:** toda acción pertenece a un **Rally** y tiene un **orden** dentro de él. Sin esto no se pueden calcular las estadísticas relacionales (ej.: ataque según calidad de recepción).

### 2.2 Action (campos)

| Campo | Tipo | Basic | Pro | Descripción |
|---|---|---|---|---|
| `id` | id | ✓ | ✓ | |
| `match_id`, `set_number`, `rally_number` | ref/int | ✓ | ✓ | |
| `sequence` | int | ✓ | ✓ | Orden dentro del rally (1, 2, 3…) |
| `timestamp` | datetime | ✓ | ✓ | Hora exacta de registro |
| `team` | `home` \| `away` | ✓ | ✓ | |
| `player_number` | int \| null | ✓ | ✓ | |
| `skill` | enum | ✓ | ✓ | `S` saque, `R` recepción, `E` armada, `A` ataque, `B` bloqueo, `D` defensa, `F` freeball |
| `skill_type` | enum \| null | opc. | ✓ | Tipo/tempo (ver 3.2) |
| `evaluation` | enum | ✓ | ✓ | `#` `+` `!` `-` `/` `=` (ver 3.1) |
| `attack_combo` | string \| null | — | ✓ | Ej. `X5`, `V5`, `X1`, `XP` (ver 4.3) |
| `setter_call` | string \| null | — | ✓ | Ej. `K1`, `K7`, `K2`, `KD`, `KE` (ver 4.4) |
| `target_player` | int \| null | opc. | ✓ | En armadas: a quién se armó |
| `start_zone`, `end_zone` | 1–9 \| null | opc. | ✓ | Zonas de cancha |
| `start_subzone`, `end_subzone` | `A`–`D` \| null | — | ✓ | Cada zona dividida en 4 |
| `start_x`, `start_y`, `end_x`, `end_y` | float \| null | — | ✓ | Coordenadas precisas (clic en cancha), normalizadas 0–1 |
| `num_blockers` | 0–4 \| null | — | ✓ | 0 sin bloqueo … 3 triple, 4 bloqueo con hueco |
| `hit_type` | enum \| null | — | ✓ | `H` potente, `P` suave, `T` toque/finta |
| `custom` | string(≤5) \| null | — | ✓ | Campo libre |
| `inferred` | bool | ✓ | ✓ | `true` si la acción fue generada automáticamente por inferencia |
| `home_lineup`, `away_lineup` | int[6] | ✓ | ✓ | Jugadores en posiciones 1–6 al momento de la acción |
| `home_setter_pos`, `away_setter_pos` | 1–6 | ✓ | ✓ | Posición del armador = número de rotación |

### 2.3 Campos derivados (se calculan, no se registran)

- `phase` (por acción): `Serve` | `Reception` | `Transition`
  - **Reception:** la recepción, la armada y el ataque inmediatamente siguientes, y el bloqueo rival sobre ese ataque.
  - **Transition:** todo lo posterior.
- `point_phase` (por rally): `Sideout` (ganó el equipo que recibía) | `Breakpoint` (ganó el equipo que sacaba).
- `attack_phase` (solo ataques): `Reception` | `Transition sideout` | `Transition breakpoint`.
- `reception_quality_before_attack`: evaluación de la recepción que originó el ataque (si existe).

---

## 3. Escalas y códigos

### 3.1 Evaluación (misma escala para todos los fundamentos)

| Código | Saque | Recepción | Armada | Ataque | Bloqueo | Defensa |
|---|---|---|---|---|---|---|
| `#` | Ace | Perfecta: todas las opciones de ataque abiertas | Perfecta | Punto | Punto de bloqueo | Perfecta |
| `+` | Positivo (rival recibe mal) | Buena: armador se mueve 2–3 pasos | Buena | Positivo (difícil de defender) | Toque que permite contraatacar | Buena |
| `!` | Regular | En la línea de 3 m o cerca | Regular | Bloqueado y cubierto | El rival cubre y vuelve a atacar | Regular |
| `-` | Negativo (rival recibe bien) | Negativa: lejos de la red, muy baja o pegada a la antena | Mala | Negativo (fácil de defender) | Mal bloqueo | Mala |
| `/` | Rival devuelve sin poder atacar | Pelota pasa al otro campo o no se puede atacar | — | Bloqueado (punto rival) | Invasión de red | La pelota vuelve al rival |
| `=` | Error | Error | Error | Error | Bloqueo-out / error | Error |

**Valores numéricos opcionales para promedios de recepción:** `#`=4, `+`=3, `!`=2, `-`=1, `/`=0.5, `=`=0.

### 3.2 Tipo de ejecución (`skill_type`)

- Saque: `Q` salto potente, `M` flotado en salto (por defecto), `H` flotado parado, `T` salto con lanzamiento de flotado.
- Ataque/armada (tempo): `Q` rápida, `H` alta, `M` media, `T` tensa, `U` super, `N` lenta, `O` otra.

### 3.3 Zonas

Zonas 1–6 estándar de voleibol más 7, 8, 9 (7: entre 5 y 6, 8: entre 6 y 1 al fondo, 9: entre 4 y 3/2 adelante según convención). Las subzonas `A`–`D` dividen cada zona en cuatro.
> Implementar zonas, subzonas y coordenadas en un módulo único de geometría de cancha con funciones de conversión coordenada → zona → subzona.

---

## 4. Reglas de negocio

### 4.1 Rotación y marcador (ambas versiones)

- La rotación se identifica por la **posición del armador** (1–6).
- Si gana el punto el equipo que recibía → ese equipo **rota** (sentido horario) y pasa a sacar.
- Validar al cerrar cada rally: que el punto se asigne a un equipo coherente con la última acción (ej.: error de saque → punto del rival).
- Sustituciones y líbero deben actualizar las formaciones (`home_lineup`/`away_lineup`).

### 4.2 Motor de inferencias (núcleo de la velocidad en vivo)

Implementar como reglas configurables en una tabla, no hardcodeadas en la UI.

1. **Saque ↔ Recepción:** al registrar una recepción, crear/actualizar el saque rival con evaluación complementaria. Tabla por defecto:

   | Recepción | Saque inferido |
   |---|---|
   | `#` | `-` |
   | `+` | `-` |
   | `!` | `!` |
   | `-` | `+` |
   | `/` | `/` |
   | `=` | `#` |

   La zona final del saque = zona de la recepción.
2. **Ataque ↔ Bloqueo/Defensa:** después de un ataque, el siguiente toque rival por defecto es **bloqueo**; si se indica defensa, es defensa. La zona final del ataque = zona inicial de la defensa. La evaluación del bloqueo/defensa se infiere del resultado del ataque según una tabla configurable (valores por defecto a validar con el equipo técnico).
3. **Armada:** si existe `setter_call` o atacante, completar equipo y zonas desde las acciones vecinas.
4. **Ataque:** si tiene `attack_combo`, la zona inicial se deduce de la combinación.
5. **Fin de rally:** acciones con `#` (punto) o `=` (error) cierran el rally automáticamente y asignan el punto.
6. Toda acción generada así lleva `inferred = true`.

### 4.3 Combinaciones de ataque por defecto (tabla editable por equipo, Pro)

| Código | Descripción | Zona inicio |
|---|---|---|
| `X5` | Rápida por zona 4 | 4 |
| `V5` | Alta por zona 4 | 4 |
| `X6` | Rápida por zona 2 | 2 |
| `V6` | Alta por zona 2 | 2 |
| `X8` | Rápida desde zona 1 | 1 |
| `V8` | Alta desde zona 1 | 1 |
| `XP` | Pipe rápido | 8 |
| `VP` | Pipe alto | 8 |
| `X1` | Primer tiempo adelante (central) | 3 |
| `X7` | Primer tiempo en gap | 3 |
| `X2` | Primer tiempo atrás | 2 |
| `XD` | Fast | 2 |

### 4.4 Llamadas del armador por defecto (tabla editable, Pro)

`K1` rápida adelante · `K7` gap · `K2` rápida atrás · `KD` fast · `KE` sin llamada.

---

## 5. Estadísticas a calcular

Todas se calculan desde `Action` + `Rally`. Deben poder filtrarse por: partido, set, jugador, rotación, fase (`Reception`/`Transition`) y calidad de recepción previa. Implementar en un **módulo de estadísticas puro** (sin dependencias de UI) con tests unitarios.

### 5.1 Saque
- `total`, `errors` (`=`), `aces` (`#`)
- `efficiency = (aces − errors) / total`
- Distribución de evaluaciones (% de cada código)
- `serves_per_breakpoint = total_saques / breakpoints_ganados`
- Pro: por zona de destino; por tipo de saque; calidad de recepción provocada.

### 5.2 Recepción
- `total`, `errors` (`=`)
- `pos_pct = (# + +) / total`
- `exc_pct = # / total`
- `avg_score` usando la escala numérica de 3.1
- `receptions_per_sideout_point = total_recepciones / puntos_de_sideout`
- Pro: por zona y por rotación; por tipo de saque recibido.

### 5.3 Armada
- **Distribución:** % de armadas a cada atacante y a cada zona/combinación.
- Distribución separada por calidad de recepción previa: **positiva** (`#`,`+`) vs **negativa** (`!`,`-`).
- Distribución por rotación.
- Pro: uso de cada `setter_call`; eficacia del ataque resultante por cada llamada.

### 5.4 Ataque
- `total`, `errors` (`=`), `blocked` (`/`), `kills` (`#`)
- `kill_pct = kills / total`
- `efficiency = (kills − errors − blocked) / total`
- **Split obligatorio (estilo informe Data Volley):**
  - 1er ataque tras **recepción positiva** (`#`,`+`)
  - 1er ataque tras **recepción negativa** (`!`,`-`)
  - Ataque tras **defensa** (transición)
- Pro: por combinación, por zona de inicio → destino, por número de bloqueadores, por tipo de golpe.

### 5.5 Bloqueo y defensa
- Bloqueo: puntos (`#`), toques útiles (`+`), errores (`/`,`=`).
- Defensa: total, positivas (`#`,`+`), errores.

### 5.6 Equipo y jugador
- `sideout_pct = puntos ganados recibiendo / rallies recibiendo`
- `breakpoint_pct = puntos ganados sacando / rallies sacando`
- **Balance por rotación:** puntos ganados y perdidos en cada una de las 6 rotaciones, separado en sideout y breakpoint.
- **Por jugador:** puntos totales (aces + kills + bloqueos), breakpoints, `W-L` (acciones que ganaron punto − acciones que lo perdieron).
- Errores del rival (puntos regalados) por set.
- Gráfico de evolución del marcador (rachas) por set.

---

## 6. Informes

### 6.1 Informe de partido (Basic y Pro)
Tabla por jugador, con totales por set y por equipo, usando las siglas estándar:

| Bloque | Columnas |
|---|---|
| Puntos | Tot · BP · W-L |
| Saque | Tot · Err · Pts |
| Recepción | Tot · Err · Pos% · Exc% |
| Ataque | Tot · Err · Blo · Pts · Pts% |
| Bloqueo | Pts |

Pie de informe: balance por rotación, recepciones por punto, saques por breakpoint, y los tres splits de ataque (5.4).
Exportación: PDF y CSV.

### 6.2 Análisis Pro
- Distribución del armador con filtros (recepción, rotación, set).
- Mapas de zonas y trayectorias (saque, ataque, recepción).
- Constructor de filtros combinables (jugador + fundamento + evaluación + rotación + fase + zona).

---

## 7. Registro en vivo (notebook)

### 7.1 Requisitos comunes
- **Guardado inmediato** de cada acción en almacenamiento local. Si la app se cierra o el equipo se apaga, no se pierde nada.
- **Funciona sin internet** (offline-first); sincroniza después si la app tiene backend.
- **Deshacer** la última acción con un atajo y **editar** cualquier acción del rally actual o anteriores.
- Jugadores mostrados según la **rotación actual** (no la plantilla completa).
- Resolución objetivo mínima: **1280×768**.

### 7.2 Basic
- Mantener el flujo actual de la app.
- Agregar la escala de 6 evaluaciones y los fundamentos nuevos (armada, recepción detallada, etc.).
- Atajos de teclado simples: números para jugador, teclas `# + ! - / =` para evaluación.
- Registro mínimo por acción: jugador + fundamento + evaluación. Zona opcional con clic.

### 7.3 Pro
- Todo lo de Basic, más:
- **Niveles de detalle elegibles antes del partido** (ej.: solo saque/recepción/ataque; o + zonas; o + combinaciones y llamadas).
- **Línea de códigos opcional** estilo Data Volley, con **vista previa en lenguaje natural** antes de confirmar y error en rojo si el código no es válido (sección 8).
- Clic en la cancha para zonas/coordenadas.
- Opción de registrar al rival completo o solo lo clave (saque, ataque, distribución del armador).

---

## 8. Analizador de códigos (Pro, fase posterior)

### 8.1 Gramática

```
[equipo][jugador][fundamento][tipo][evaluación][combinación][zona_ini][zona_fin][subzona_fin][,extendido][,,custom]
```

- `equipo`: `*` local (por defecto si se omite) o `a` visitante
- `jugador`: 1–2 dígitos
- `fundamento`: `S R E A B D F`
- `tipo`: ver 3.2
- `evaluación`: `# + ! - / =`
- **Compuestos con punto (`.`):** `5SQ16.12#` = jugador 5 saca en salto de zona 1 a zona 6, jugador 12 del rival recibe perfecta (se infiere evaluación del saque).
- Ataque + defensa: `5X56.12D#`; ataque + bloqueo: `5V66.12#` (bloqueo por defecto).
- Armada con llamada: `K13` (llamada K1, armador en zona 3; equipo inferido).

### 8.2 Comandos de control
`P` / `aP` punto local/visitante · `C11:24` cambio (sale 11, entra 24) · `T` / `aT` tiempo muerto · `Z1` armador en zona 1 · `I2` fijar rotación 2.

### 8.3 Requisitos
- Parser puro y testeado (tabla de casos válidos e inválidos).
- Devuelve: acciones resultantes + descripción legible + errores.
- La vista previa se actualiza mientras se escribe.

---

## 9. Panel en vivo para el entrenador (Pro)

- La notebook actúa como servidor local del partido.
- El entrenador principal se conecta desde celular/tablet por **red local** (router o hotspot de la notebook), **sin internet**.
- Vista de solo lectura, actualización en tiempo real (ej.: WebSocket): marcador, rotación, recepción por jugador, ataque por situación, balance por rotación, distribución del armador rival.
- El asistente elige qué paneles se comparten.

---

## 10. Plan por fases

| Fase | Alcance | Criterio de aceptación |
|---|---|---|
| **1** | Explorar repo, documentar stack y modelo actual, proponer migración | Resumen escrito y plan aprobado |
| **2** | Modelo de datos con Rally + secuencia + rotaciones; migración de datos existentes | Partidos antiguos abren sin errores; tests de migración |
| **3** | Escala de 6 evaluaciones en saque y recepción; inferencia saque↔recepción | Pos%, Exc%, eficacia de saque correctas en tests |
| **4** | Ataque con resultado y split por calidad de recepción; bloqueo y defensa | Splits de ataque correctos en un partido de prueba |
| **5** | Armada con distribución; sideout/breakpoint; balance por rotación | Informe de partido completo (6.1) en PDF y CSV |
| **6** | Feature flags Basic/Pro | Funciones Pro ocultas en Basic; datos compatibles entre niveles |
| **7** | Pro: zonas, subzonas, coordenadas, tablas de combinaciones y llamadas | Mapas de zonas funcionando |
| **8** | Pro: analizador de códigos con vista previa | Batería de tests del parser pasando |
| **9** | Pro: panel en vivo por red local | Entrenador ve datos en vivo desde otro dispositivo sin internet |
| **10** (opcional) | Importar/exportar `.dvw` | Ida y vuelta de un archivo de prueba sin pérdida |

### Notas para la fase 10
El formato `.dvw` es el estándar de facto (lo usan Data Volley, VolleyStation y Click and Scout). Como referencia de lectura existe el paquete abierto `datavolley` (R, organización *openvolley* en GitHub) y `ovscout2`. **Revisar sus licencias antes de reutilizar código**; usarlos solo como referencia del formato si no son compatibles.

---

## 11. Tests mínimos

- Fixture: un partido sintético de al menos 1 set completo con rallies variados (aces, errores, sideouts, breakpoints, ataques tras recepción buena y mala, transiciones).
- Tests de: rotación tras sideout, inferencias, cierre automático de rally, cada fórmula de la sección 5, fases derivadas, migración de datos antiguos, y (fase 8) parser.

---

## 12. Fuera de alcance

- Video (captura, sincronización, clips).
- Copiar código, diseños de pantalla o marcas de Data Volley/Data Project. Solo se replica la lógica funcional y las convenciones estadísticas del voleibol.