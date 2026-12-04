/**
 * Motor Pedagógico Experto — Libro Interactivo de Scripts SQL FED 2026-2027
 * Autoría didáctica: Arquitectura de Bases de Datos & Ingeniería Clínica HISMINSA
 */
window.FED_PEDAGOGIA = {
  glosarioSql: [
    {
      termino: "tempdb..#tabla (Tablas Temporales Locales)",
      nivel: "Fundamento T-SQL",
      color: "cyan",
      explicacion: "En SQL Server, todo nombre que empieza con un michi (#his_minsa, #denominador) vive en la base del sistema tempdb solo mientras dura tu sesión. OGEI divide consultas gigantes en 5 a 10 tablas #temporales para no ahogar el optimizador de consultas y poder auditar cuántos registros quedan en cada embudo.",
      ejemplo: "IF OBJECT_ID(N'tempdb..#his_minsa', N'U') IS NOT NULL DROP TABLE #his_minsa;\nSELECT ... INTO #his_minsa FROM ...;"
    },
    {
      termino: "ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...)",
      nivel: "Patrón Rey Anti-Duplicados",
      color: "violet",
      explicacion: "Es la herramienta número 1 de todos los scripts FED. Agrupa filas por persona (PARTITION BY num_doc o co_padron_nominal), las numera según prioridad (por ejemplo: primero quien sí cumplió numerador DESC, y luego la atención más antigua fecha_aten ASC) y al filtrar WHERE idd = 1 garantiza matemáticamente 1 sola fila por paciente.",
      ejemplo: "ROW_NUMBER() OVER (PARTITION BY num_doc ORDER BY numerador DESC, fecha_aten ASC) AS idd\n-- Luego afuera: WHERE idd = 1"
    },
    {
      termino: "Fórmula Aritmética Inversa del Inicio de Gestación",
      nivel: "Lógica Clínica SQL",
      color: "rose",
      explicacion: "Como el HIS no siempre tiene la FUR (Fecha de Última Regla) confiable, OGEI toma del CNV la fecha exacta del parto (fe_nacido) y las semanas de gestación (dur_emb_parto), multiplica semanas × 7 días y retrocede en el calendario con DATEADD. Desde ese día cero reconstruye exactamente cuándo empezó la semana 14, 25, 28, 31 o 35.",
      ejemplo: "DATEADD(dd, -(semanas_gestacion * 7), fecha_parto) AS fecha_inicio_gestacion,\nDATEADD(dd, (7 * 14), DATEADD(dd, -(semanas_gestacion * 7), fecha_parto)) AS fecha_inicio_semana14"
    },
    {
      termino: "Exclusión Completa por id_cita (C0011 y 99499*)",
      nivel: "Trampa Clásica HIS",
      color: "amber",
      explicacion: "¡Cuidado! El script NO borra solo la fila donde cod_item = 'C0011' o '99499'. Borra TODAS las filas que compartan el mismo id_cita. Si un profesional registró en la misma cita (misma hoja/línea de atención) una APN o examen de glucosa junto con Telemedicina (99499), toda esa cita desaparece del cálculo.",
      ejemplo: "DELETE FROM #his_minsa\nWHERE id_cita IN (SELECT id_cita FROM #his_minsa WHERE SUBSTRING(cod_item,1,5) = '99499');"
    },
    {
      termino: "Doble Llave Infantil: UNION ALL por DNI (Tipo 1) + CNV (Tipo 6)",
      nivel: "Arquitectura Padrón-HIS",
      color: "emerald",
      explicacion: "Un bebé puede ser atendido el primer mes con su código CNV (id_tipo_doc = 6) y a los 4 meses ya tener DNI (id_tipo_doc = 1). Si solo cruzas por DNI, pierdes sus controles de recién nacido. Por eso los scripts infantiles hacen UNION ALL buscando primero por DNI y luego por CNV, unificando todo bajo co_padron_nominal.",
      ejemplo: "INNER JOIN #his_minsa b ON a.dni = b.num_doc AND b.id_tipo_doc = 1\nUNION ALL\nINNER JOIN #his_minsa b ON a.cnv = b.num_doc AND b.id_tipo_doc = 6"
    },
    {
      termino: "Regla Especial del Hierro en Visita Domiciliaria (C0011)",
      nivel: "Regla Fina Nutrición",
      color: "amber",
      explicacion: "En niños (SI-05 y MC-02), el código 99199.17 en consultorio externo vale sin LAB (siempre que LAB <> 'TA'). Pero si en esa misma id_cita existe C0011 (Visita familiar integral), el script EXIGE que 99199.17 tenga un valor_lab explícito (SF1..SF6, PO1..PO6, P01..P06 o 1..6); de lo contrario, no cuenta.",
      ejemplo: "-- Sin C0011: vale sin LAB (excepto 'TA')\n-- Con C0011 en el mismo id_cita: exige valor_lab IN ('SF1'..'SF6','PO1'..'PO6','1'..'6')"
    },
    {
      termino: "Cascada Descendente de Combinaciones (6 APN → 1 APN)",
      nivel: "Algoritmo Avanzado",
      color: "indigo",
      explicacion: "En SI-02.02 y MC-01.01 una gestante puede tener 8 o 9 controles prenatales que forman decenas de combinaciones posibles. El script construye tablas progresivas (#num_Trim1_APN1 hasta #num_Trim3_APN3), inserta primero a las que lograron las 6 APN y luego ejecuta DELETE de esas mujeres en la tabla de 5 APN, y así sucesivamente hasta 1 APN.",
      ejemplo: "INSERT INTO #numerador SELECT ... FROM #num_Trim3_apn3 WHERE idd = 1;\nDELETE FROM #num_Trim3_apn2 WHERE num_doc IN (SELECT num_doc FROM #numerador);"
    },
    {
      termino: "WITH (NOLOCK) y TRY_CONVERT()",
      nivel: "Rendimiento y Resiliencia",
      color: "cyan",
      explicacion: "WITH (NOLOCK) lee páginas sin bloquear tablas masivas de millones de filas en SQL Server. TRY_CONVERT(int, valor_lab) evita que el script explote con error de conversión cuando en valor_lab aparece texto como 'RP', 'N', 'TA' o espacios vacíos: si no es número, devuelve NULL limpiamente.",
      ejemplo: "FROM BD_BACKUP_OGEI.dbo.TramaHisMinsa WITH (NOLOCK)\nWHERE TRY_CONVERT(int, valor_lab) = 1"
    }
  ],

  indicadores: {
    "SI-01.01": {
      orden: 1,
      codigo: "SI-01.01",
      compromiso: "SI-01 · Gestantes con suplementación/tratamiento de hierro",
      tituloCorto: "Condición Previa: 1ra APN en 1er Trimestre",
      tituloOficial: "Condición previa: Porcentaje de gestantes atendidas en EESS del Gobierno Regional que reciben su primera atención prenatal en el primer trimestre de gestación.",
      familia: "materno",
      color: "rose",
      estado2027: "ACTUALIZADO",
      exCodigo: "SI-01.01",
      dificultad: "Nivel 1 · Básico",
      fuentes: ["TramaHisMinsa (2026)", "Renaes (I-1 a I-4)"],
      analogiaProfesor: "Piensa en este script como la 'llave de entrada' del compromiso SI-01. No usa CNV ni Padrón Nominal: fotografía directamente en HISMINSA a todas las gestantes que iniciaron su primer control prenatal (Lab1 = 1) este mes en un puesto o centro de salud (I-1 a I-4), y premia a los establecimientos que lograron captarlas temprano, antes de cumplir 14 semanas (códigos Z3491 o Z3591).",
      formulaVisual: {
        denominador: "Gestantes con DNI atendidas en EESS I-1 a I-4 con 1ra APN en cualquier trimestre (Z3491..Z3593 con LAB1 = 1).",
        numerador: "Gestantes del denominador cuya 1ra APN fue en el 1er trimestre (< 14 semanas: Z3491 o Z3591 con LAB1 = 1) el mismo día y EESS.",
        corte: "Mensual directo sobre fecha de atención HIS (sin rezago de parto)."
      },
      lineaTiempo: [
        { etiqueta: "Semana 0 a 13 (+6d)", ventana: "Z3491 / Z3591 + Lab1=1", color: "emerald", detalle: "1er Trimestre: Entra al Denominador Y CUMPLE Numerador." },
        { etiqueta: "Semana 14 a 27", ventana: "Z3492 / Z3592 + Lab1=1", color: "amber", detalle: "2do Trimestre: Entra al Denominador pero NO cumple Numerador (0)." },
        { etiqueta: "Semana 28 a más", ventana: "Z3493 / Z3593 + Lab1=1", color: "rose", detalle: "3er Trimestre: Captación tardía; suma al Denominador y resta avance." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Extracción acotada de HIS MINSA y Filtro RENIPRESS Primer Nivel",
          queHace: "Extrae de TramaHisMinsa únicamente los 6 códigos CIE-10 de Atención Prenatal (Z3491-Z3493 embarazo normal, Z3591-Z3593 alto riesgo) en mujeres (id_genero='F') con DNI válido de 8 dígitos (id_tipo_doc=1, sw=1). En paralelo carga #renipress filtrando ámbito MINSA (ambito=1) y exclusivamente categorías I-1, I-2, I-3 e I-4 (los hospitales II y III quedan fuera).",
          secretoSql: "Filtrar los 6 códigos y sexo/DNI en el primer SELECT INTO #HIS_MINSA reduce millones de filas de la trama nacional a unas pocas decenas de miles en segundos.",
          tablasTemp: ["#HIS_MINSA", "#renipress"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Identificación de la 1ra APN del Embarazo (#denominador)",
          queHace: "Dentro del bucle mensual (while @mes_inicio <= @mes_evaluacion), cruza #HIS_MINSA con #renipress por código RENAES y exige DOS condiciones simultáneas sobre el laboratorio: TRY_CONVERT(int, valor_lab) = 1 (significa APN número 1) Y CONVERT(int, i_rownum_lab) = 1 (que ese '1' esté escrito específicamente en el primer casillero LAB).",
          secretoSql: "Usar TRY_CONVERT(int, valor_lab)=1 evita errores fatales cuando en el campo LAB digitaron letras ('N', 'PC', 'Riesgo'). Además exigir i_rownum_lab=1 impide confundir un '1' de otro casillero secundario.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Verificación de Captación Temprana < 14 Semanas (#numerador)",
          queHace: "Hace INNER JOIN de #denominador consigo mismo contra #HIS_MINSA exigiendo triple igualdad (mismo num_doc, misma fecha_aten y mismo renaes), pero restringiendo el código exclusivamente a 'Z3491' o 'Z3591' con valor_lab=1 e i_rownum_lab=1.",
          secretoSql: "La triple llave (num_doc + fecha_aten + renaes) garantiza que el cumplimiento ocurra en el mismo acto médico y establecimiento.",
          tablasTemp: ["#numerador"]
        },
        {
          landmarkKey: "indicador",
          titulo: "Paso 4: Deduplicación por Mujer (ROW_NUMBER idd = 1) y Consolidado",
          queHace: "Une #denominador y #numerador con LEFT JOIN y aplica ROW_NUMBER() OVER (PARTITION BY num_doc ORDER BY numerador DESC, fecha_aten ASC, fecha_registro ASC). Si una gestante tuvo por error dos '1ra APN' en el mismo mes en distintos puestos, se queda con 1 solo registro priorizando donde sí cumplió.",
          secretoSql: "Observa la errata curiosa de OGEI al final del archivo: en la sección [3] guarda en una tabla llamada ...SI0201... porque SI-01.01 y SI-02.01 comparten exactamente el mismo script de condición previa.",
          tablasTemp: ["#Tabla_Reporte"]
        }
      ],
      codigosHis: [
        { codigo: "Z3491 / Z3591", tipo: "D / P / R", lab: "LAB1 = 1", rol: "Denominador y Numerador", descripcion: "Supervisión de embarazo normal / alto riesgo en 1er trimestre (< 14 sem)." },
        { codigo: "Z3492 / Z3592", tipo: "D / P / R", lab: "LAB1 = 1", rol: "Solo Denominador", descripcion: "Supervisión de embarazo en 2do trimestre (14 a 27 sem)." },
        { codigo: "Z3493 / Z3593", tipo: "D / P / R", lab: "LAB1 = 1", rol: "Solo Denominador", descripcion: "Supervisión de embarazo en 3er trimestre (>= 28 sem)." }
      ],
      puenteBdInfoHis: "En BDInfoHis_2020 equivale a consultar NOMINAL_TRAMA_NUEVO_Acumulado (Codigo_Item IN Z3491..Z3593, TRY_CAST(Valor_Lab AS INT)=1, TRY_CAST(Id_Correlativo_Lab AS INT)=1) cruzado con MAESTRO_PACIENTE (Id_Tipo_Documento_Paciente=1, Id_Genero='F') y MAESTRO_HIS_ESTABLECIMIENTO.",
      alertasAuditor: [
        "Errata en cabecera oficial OGEI: El comentario inicial menciona SI-01, pero al final del script la tabla física de salida dice SI0201.",
        "Si el obstetra pone el '1' en el 2do casillero LAB (Id_Correlativo_Lab = 2), el script oficial NO la cuenta ni en el denominador.",
        "No filtra por Tipo_Diagnostico='D', pero por buena práctica HIS toda 1ra APN debe registrarse como Definitivo (D)."
      ]
    },

    "SI-01.02": {
      orden: 2,
      codigo: "SI-01.02",
      compromiso: "SI-01 · Gestantes con suplementación/tratamiento de hierro",
      tituloCorto: "Gestantes con Anemia: Tratamiento Fe + Dosajes Hb",
      tituloOficial: "Porcentaje de mujeres que presentaron anemia durante la gestación, recibieron tratamiento con hierro más ácido fólico y dosajes de hemoglobina.",
      familia: "materno",
      color: "rose",
      estado2027: "REFACTOR 2027",
      exCodigo: "SI-01.02",
      dificultad: "Nivel 4 · Arquitectura Maestra",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Partos >= 37 sem)", "Renaes"],
      analogiaProfesor: "¡Atención aquí porque este script cambió radicalmente en 2027! Ya no evalúa gestantes sueltas de hace 2 meses: ahora parte de las mujeres que YA DIERON A LUZ con >= 37 semanas en el CNV, reconstruye hacia atrás todo su embarazo, busca su primer dosaje de Hb acompañado de un diagnóstico definitivo de anemia (O990 o D509 hasta 7 días después) y le exige una cantidad distinta de frascos de hierro y controles de Hb según en qué trimestre se le detectó la anemia.",
      formulaVisual: {
        denominador: "Mujeres con DNI y parto >= 37 sem en CNV en el mes evaluado, que tuvieron 1° Hb y Dx definitivo O990/D509 (<= 7 días después del Hb).",
        numerador: "Cumplen esquema según trimestre del Dx: 1er Trim (5 trat + 2 Hb ctrl), 2do Trim (3 trat + 2 Hb ctrl) o 3er Trim (2 trat + 1 Hb ctrl).",
        corte: "Por mes de parto en CNV (requiere leer trama HIS del año actual y año previo)."
      },
      lineaTiempo: [
        { etiqueta: "Dx Anemia en 1T (<14 SG)", ventana: "5 Tratamientos + 2 Hb Control", color: "rose", detalle: "1° trat <=7d del Dx; siguientes cada 25-40d; 2 Hb de control posteriores." },
        { etiqueta: "Dx Anemia en 2T (14-27 SG)", ventana: "3 Tratamientos + 2 Hb Control", color: "amber", detalle: "Como queda menos embarazo, exige 3 entregas de hierro (99199.26) y 2 Hb control." },
        { etiqueta: "Dx Anemia en 3T (>=28 SG)", ventana: "2 Tratamientos + 1 Hb Control", color: "emerald", detalle: "Captación tardía de anemia: exige 2 entregas de hierro y 1 dosaje Hb control." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga Bianual HIS (2026 + 2025) y Deduplicación de Partos CNV",
          queHace: "Carga en #his_minsa los códigos de Hb (85018, 85018.01, 80055.01, 85031), anemia (O990, D509), hierro terapéutico (99199.26), C0011 y 99499* tanto del año actual como de BD_BACKUP_OGEI_2025 (porque un parto de marzo 2026 inició gestación en junio 2025). En #cnv toma partos en EESS MINSA y elimina duplicados conservando el último parto de cada madre.",
          secretoSql: "Sin la unión con el año anterior (2025), todos los partos de enero a septiembre perderían sus controles del 1er trimestre.",
          tablasTemp: ["#his_minsa", "#renipress", "#cnv"]
        },
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 2: Purga Global de Citas Domiciliarias (C0011) y Telemedicina (99499)",
          queHace: "Ejecuta dos DELETE masivos por id_cita sobre #his_minsa antes de entrar al bucle mensual: cualquier prestación registrada en la misma cita que una visita C0011 o telemedicina 99499 queda anulada.",
          secretoSql: "Hacer el DELETE una sola vez fuera del bucle WHILE es mucho más veloz que filtrarlo 9 veces dentro de cada iteración mensual.",
          tablasTemp: ["#his_minsa (limpia)"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 3: Cohorte CNV >= 37 sem, Vínculo Hb + Dx Anemia (<= 7d) y Clasificación Trimestral",
          queHace: "Calcula fecha_inicio_gestacion = fecha_parto - (semanas*7), fecha_inicio_semana14 y semana28. Busca el 1° dosaje de Hb y el 1° diagnóstico definitivo (id_tipitem='D') de O990 o D509 ocurrido entre 0 y 7 días después de ese Hb. Según la fecha del Dx, enciende una sola bandera: denominador_1trim, denominador_2trim o denominador_3trim.",
          secretoSql: "El uso de IIF(fecha_dx < fecha_inicio_semana14, 1, 0) particiona el denominador en 3 sub-cohortes mutuamente excluyentes dentro de la misma tabla.",
          tablasTemp: ["#cnv_denominador", "#cnv_denominador_Hb", "#cnv_denominador_Hb_dx", "#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 4: Evaluación Diferenciada de Tratamientos (99199.26) y Controles Hb",
          queHace: "Evalúa por separado las entregas de hierro más ácido fólico (99199.26) espaciadas entre sí según ventana normativa y los dosajes de Hb de control para cada trimestre (5+2 en 1T, 3+2 en 2T, 2+1 en 3T).",
          secretoSql: "Cada entrega n depende de la fecha de la entrega n-1 encadenando tablas temporales sucesivas.",
          tablasTemp: ["#num_1trim_*", "#num_2trim_*", "#num_3trim_*"]
        },
        {
          landmarkKey: "indicador",
          titulo: "Paso 5: Unión en Bitácora y Consolidación Geográfica por Ubigeo RENIEC",
          queHace: "Suma los cumplimientos de los 3 trimestres en un indicador único (denominador / numerador) y cruza ubigeo_reniec de la madre en el CNV contra el maestro de distritos FED para el reporte nominal y consolidado.",
          secretoSql: "Ojo: este indicador se adjudica territorialmente por el ubigeo de domicilio de la madre en el CNV (ubigeo_reniec), mientras que en SIGES-SALUD además lo vinculamos al EESS que la atendió para gestión local.",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "85018 / 85018.01 / 80055.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "Tamizaje y Controles", descripcion: "Dosaje de hemoglobina o perfil obstétrico." },
        { codigo: "O990 / D509", tipo: "D (Definitivo)", lab: "-", rol: "Denominador", descripcion: "Diagnóstico definitivo de anemia en el embarazo (0 a 7 días tras Hb)." },
        { codigo: "99199.26", tipo: "D / P / R", lab: "1..5", rol: "Numerador", descripcion: "Entrega terapéutica de hierro + ácido fólico en gestantes." },
        { codigo: "C0011 / 99499*", tipo: "-", lab: "-", rol: "Exclusión total", descripcion: "Anula toda la cita (id_cita) donde aparezca." }
      ],
      puenteBdInfoHis: "En BDInfoHis_2020 usamos CNV_Establecimiento_STG (DUR_EMB_PARTO >= 37) + NOMINAL_TRAMA_NUEVO_Acumulado (multi-año en una sola tabla) + pestaña dual de Gestantes Activas para seguimiento oportuno antes del parto.",
      alertasAuditor: [
        "Si el diagnóstico O990/D509 se registra como Presuntivo ('P') o 8 días después del Hb, la gestante ni siquiera entra al denominador.",
        "Registrar código antiguo 59401.04 en vez de 99199.26 hace que la gestante caiga en NO CUMPLE."
      ]
    },

    "SI-01.03": {
      orden: 3,
      codigo: "SI-01.03",
      compromiso: "SI-01 · Gestantes con suplementación/tratamiento de hierro",
      tituloCorto: "Gestantes Sin Anemia: Suplementación + Dosajes Hb",
      tituloOficial: "Porcentaje de mujeres sin anemia durante la gestación, que recibieron suplementación con hierro más ácido fólico y dosajes de hemoglobina.",
      familia: "materno",
      color: "rose",
      estado2027: "ACTUALIZADO",
      exCodigo: "SI-01.03",
      dificultad: "Nivel 4 · Arquitectura Maestra",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Partos >= 37 sem)", "Renaes"],
      analogiaProfesor: "Es el hermano espejo de SI-01.02: toma la misma cohorte de mamás que dieron a luz con >= 37 semanas en el CNV y tuvieron su primer dosaje de hemoglobina, pero EXCLUYE a todas las que tuvieron cualquier registro de anemia (O990 o D509) durante el embarazo. A las mamás sanas restantes les evalúa su suplementación preventiva (99199.26) y sus controles de Hb según el trimestre en que se hicieron su primer análisis.",
      formulaVisual: {
        denominador: "Partos CNV >= 37 sem con al menos 1 dosaje Hb en el embarazo y SIN diagnóstico O990/D509 en toda la gestación.",
        numerador: "Suplementación preventiva (99199.26) + controles de Hb completos según el trimestre del 1° dosaje Hb (1T: 5 sup+2 Hb, 2T: 3 sup+2 Hb, 3T: 2 sup+1 Hb).",
        corte: "Mensual por fecha de parto en CNV."
      },
      lineaTiempo: [
        { etiqueta: "1° Hb en 1T (<14 SG)", ventana: "5 Suplementos + 2 Hb ctrl", color: "emerald", detalle: "Hb controles en semanas 24-27/31 y 32-40 + 5 entregas de 99199.26." },
        { etiqueta: "1° Hb en 2T (14-27 SG)", ventana: "3 Suplementos + 2 Hb ctrl", color: "cyan", detalle: "3 entregas preventivas de hierro + 2 dosajes de control." },
        { etiqueta: "1° Hb en 3T (>=28 SG)", ventana: "2 Suplementos + 1 Hb ctrl", color: "amber", detalle: "2 entregas preventivas + 1 dosaje de control antes del parto." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga de Tramas HIS (2026+2025) y Partos CNV >= 37 semanas",
          queHace: "Extrae dosajes Hb, diagnósticos O990/D509, entregas 99199.26 y códigos de exclusión C0011/99499* de ambos años, más partos únicos por madre en #cnv.",
          secretoSql: "Observa que para excluir anemia en SI-01.03 busca O990/D509 sin importar si fue definitivo o presuntivo (línea 293: where b.cod_item in ('O990','D509')).",
          tablasTemp: ["#his_minsa", "#cnv"]
        },
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 2: Limpieza de Visita Domiciliaria y Telemedicina",
          queHace: "Elimina por id_cita toda atención que contenga C0011 o 99499*.",
          secretoSql: "Garantiza que tanto los dosajes como las entregas de sulfato provengan de atención presencial válida.",
          tablasTemp: ["#his_minsa"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 3: Construcción del Denominador Libre de Anemia por Trimestre",
          queHace: "Cruza #cnv_denominador con #cnv_denominador_Hb (primer Hb) y hace LEFT JOIN con #cnv_denominador_Hb_dx (anemia). Filtra den_hb1=1 AND c.den_dx IS NULL para quedarse solo con gestantes sanas, clasificándolas en 1T, 2T o 3T según la fecha de su primer Hb.",
          secretoSql: "El patrón LEFT JOIN + IS NULL (anti-join) es la forma más clara en T-SQL de restar un conjunto clínico completo.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 4: Secuencia de Entregas 99199.26 y Dosajes Hb de Control",
          queHace: "Valida las entregas encadenadas de hierro + ácido fólico (intervalos 25-40 días) y los dosajes de seguimiento en las ventanas de semanas gestacionales.",
          secretoSql: "Separa numerador_Hb_control y numerador_sup en columnas diagnósticas antes de exigir que ambos sean 1 para el numerador final.",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "85018 / 85018.01 / 80055.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "1° Hb y Controles", descripcion: "Tamizaje inicial y controles de hemoglobina." },
        { codigo: "99199.26", tipo: "D / P / R", lab: "1..5", rol: "Numerador", descripcion: "Suplementación preventiva con hierro + ácido fólico." },
        { codigo: "O990 / D509", tipo: "Cualquiera", lab: "-", rol: "Exclusión del Denominador", descripcion: "Si aparece en el embarazo, pasa al indicador SI-01.02." }
      ],
      puenteBdInfoHis: "Se ejecuta sobre CNV_Establecimiento_STG + NOMINAL_TRAMA_NUEVO_Acumulado verificando ausencia de O990/D509 entre fecha_inicio_gestacion y fecha_parto.",
      alertasAuditor: [
        "En 2027 SI-01.03 ya no exige obligatoriamente que el 1° Hb haya sido en el 1T para entrar al denominador: clasifica en 1T, 2T o 3T según cuándo ocurrió el 1° Hb."
      ]
    },

    "SI-02.01": {
      orden: 4,
      codigo: "SI-02.01",
      compromiso: "SI-02 · Atención prenatal oportuna y 6 APN",
      tituloCorto: "Condición Previa (de 6 APN): 1ra APN en 1er Trimestre",
      tituloOficial: "Condición previa: Porcentaje de gestantes atendidas en EESS del Gobierno Regional que reciben su primera atención prenatal en el primer trimestre.",
      familia: "materno",
      color: "rose",
      estado2027: "NUEVO 2027",
      exCodigo: null,
      dificultad: "Nivel 1 · Básico",
      fuentes: ["TramaHisMinsa (2026)", "Renaes (I-1 a I-4)"],
      analogiaProfesor: "¡Ojo al piojo con la numeración! En 2026 el código SI-02.01 eran 'Niños de 6 meses' (que ahora pasaron a SI-05.01). En 2027, el nuevo compromiso SI-02 mide las 6 APN de la gestante, y usa como 'Condición Previa' exactamente la misma regla y el mismo código SQL que SI-01.01: que al menos el 80% de gestantes inicien su 1ra APN antes de las 14 semanas.",
      formulaVisual: {
        denominador: "Gestantes con DNI en EESS I-1 a I-4 con 1ra APN (Z3491..Z3593 y LAB1 = 1) en el mes.",
        numerador: "Gestantes del denominador con Z3491 o Z3591 y LAB1 = 1 el mismo día y en el mismo EESS.",
        corte: "Mensual directo sobre atenciones HIS."
      },
      lineaTiempo: [
        { etiqueta: "< 14 Semanas", ventana: "Z3491 / Z3591 (LAB1=1)", color: "emerald", detalle: "Cumple la condición previa para habilitar el compromiso SI-02." },
        { etiqueta: ">= 14 Semanas", ventana: "Z3492..Z3593 (LAB1=1)", color: "rose", detalle: "Captación tardía: suma al denominador y reduce el porcentaje." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Extracción de APN y Establecimientos I-1 a I-4",
          queHace: "Filtra TramaHisMinsa para los 6 códigos de APN en mujeres con DNI válido y cruza contra #renipress de primer nivel.",
          secretoSql: "El código SQL línea por línea es un clon exacto de SI-01.01 porque ambos compromisos (SI-01 y SI-02) comparten la misma valla previa.",
          tablasTemp: ["#HIS_MINSA", "#renipress"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Filtro de Primera Atención Prenatal (valor_lab=1 e i_rownum_lab=1)",
          queHace: "Identifica el inicio del control prenatal exigiendo '1' en el primer casillero LAB.",
          secretoSql: "Evita contar controles continuadores (LAB = 2, 3, 4...) dentro del denominador.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Validación de Primer Trimestre y Deduplicación",
          queHace: "Verifica código Z3491/Z3591 en la misma fecha y EESS, y aplica ROW_NUMBER() por num_doc para dejar 1 fila única por gestante.",
          secretoSql: "Ordenar por numerador DESC asegura que si hubo doble registro el mismo mes, prevalezca el registro oportuno.",
          tablasTemp: ["#numerador", "#Tabla_Reporte"]
        }
      ],
      codigosHis: [
        { codigo: "Z3491 / Z3591", tipo: "D", lab: "LAB1 = 1", rol: "Numerador", descripcion: "1ra APN en el primer trimestre (< 14 semanas)." },
        { codigo: "Z3492 / Z3493 / Z3592 / Z3593", tipo: "D", lab: "LAB1 = 1", rol: "Solo Denominador", descripcion: "1ra APN tardía en 2do o 3er trimestre." }
      ],
      puenteBdInfoHis: "Comparte motor SQL en BDInfoHis_2020 con SI-01.01 sobre NOMINAL_TRAMA_NUEVO_Acumulado + MAESTRO_HIS_ESTABLECIMIENTO.",
      alertasAuditor: [
        "No confundir jamás SI-02.01 de 2026 (Niños 6m) con SI-02.01 de 2027 (1ra APN Gestante). Por eso en SIGES-SALUD versionamos ambas campañas por separado."
      ]
    },

    "SI-02.02": {
      orden: 5,
      codigo: "SI-02.02",
      compromiso: "SI-02 · Atención prenatal oportuna y 6 APN",
      tituloCorto: "Gestantes con al menos Seis (06) APN",
      tituloOficial: "Porcentaje de mujeres que durante su gestación recibieron al menos seis (06) atenciones prenatales.",
      familia: "materno",
      color: "rose",
      estado2027: "NUEVO 2027",
      exCodigo: null,
      dificultad: "Nivel 3 · Avanzado",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Partos >= 37 sem)", "Renaes"],
      analogiaProfesor: "Antes las 6 APN estaban 'escondidas' dentro del paquete gigante MC-01.01; ahora en 2027 tienen su propio indicador estrella. Y atención: NO basta con tener 6 controles cualquiera. El script exige una coreografía exacta por trimestres (1 en 1T, 2 en 2T, 3 en 3T) y acorta la distancia mínima permitida entre controles conforme se acerca el parto (25 días, luego 13 días y al final 6 días).",
      formulaVisual: {
        denominador: "Mujeres con DNI y parto >= 37 semanas de gestación en CNV en el mes de evaluación.",
        numerador: "Mujeres del denominador con >= 6 APN válidas: 1 en <14 SG, 2 en 14-27 SG y 3 en >=28 SG respetando intervalos mínimos.",
        corte: "Mensual por fecha de parto CNV."
      },
      lineaTiempo: [
        { etiqueta: "1° Trimestre (<14 SG)", ventana: "Mínimo 1 APN", color: "emerald", detalle: "Entre fecha_inicio_gestacion y 1 día antes de semana 14." },
        { etiqueta: "2° Trimestre (14 a <28 SG)", ventana: "Mínimo 2 APN (int. >=25d)", color: "cyan", detalle: "1ra APN de 2T >= 25d después de la de 1T; 2da APN >= 25d después." },
        { etiqueta: "3° Trimestre (>=28 SG)", ventana: "Mínimo 3 APN (25d / 13d / 6d)", color: "violet", detalle: "Int. >=25d si control previo <31 SG; >=13d entre 31-34 SG; >=6d desde 35 SG." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga de APN (2026+2025) y Partos CNV Únicos",
          queHace: "Reúne todos los códigos Z3491-Z3593, C0011 y 99499* de dos años y depura #cnv dejando el parto más reciente por DNI materno.",
          secretoSql: "Usa ROW_NUMBER() sobre #cnv particionado por num_doc ordenando por fecha_parto DESC y semanas_gestacion DESC.",
          tablasTemp: ["#his_minsa", "#cnv"]
        },
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 2: Exclusión de Visitas Domiciliarias (C0011) y Telemedicina (99499)",
          queHace: "Borra de #his_minsa cualquier id_cita que contenga C0011 o 99499*. Un control prenatal telefónico o en visita domiciliaria no cuenta como APN válida.",
          secretoSql: "Recuerda en instrucción al personal: si hacen visita, registrarla en otra hoja/cita separada del control en consultorio.",
          tablasTemp: ["#his_minsa"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 3: Hitos Gestacionales con DATEADD (Semanas 14, 28, 31 y 35)",
          queHace: "Filtra partos con semanas_gestacion >= 37 y calcula 5 fechas clave por cada mujer: inicio de gestación, inicio de semana 14, semana 28, semana 31 y semana 35.",
          secretoSql: "Observa las notas técnicas del script (líneas 220-222): aunque la FT teórica habla de 32/36/37 SG, operativamente el script busca los cortes de intervalo en las semanas 31 y 35.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 4: Encadenamiento Progresivo de las 6 Tablas de APN",
          queHace: "Construye 6 tablas en cadena: #num_Trim1_APN1 → #num_Trim2_APN1 → #num_Trim2_APN2 → #num_trim3_apn1 → #num_Trim3_APN2 → #num_trim3_apn3. En las 3 últimas usa un CASE WHEN dinámico que aplica 25, 13 o 6 días según en qué semana cayó el control anterior.",
          secretoSql: "Como una mujer puede tener 8 controles, este JOIN en cadena genera múltiples rutas válidas; el siguiente paso elige la mejor.",
          tablasTemp: ["#num_Trim1_APN1 .. #num_Trim3_apn3"]
        },
        {
          landmarkKey: "ordenar_num",
          titulo: "Paso 5: Cascada Descendente de Consolidación (6 APN → 1 APN)",
          queHace: "Inserta en #numerador primero a quienes llegaron a #num_Trim3_apn3 (6 APN), las borra de la tabla de 5 APN, inserta las de 5 APN, las borra de la de 4 APN, y así hasta 1 APN.",
          secretoSql: "Este algoritmo permite que el reporte final no solo diga quién cumplió las 6 APN, sino exactamente en cuál APN (1ra, 2da, 3ra, 4ta o 5ta) se quedó trunca cada gestante.",
          tablasTemp: ["#numerador", "#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "Z3491 / Z3492 / Z3493", tipo: "D / P / R", lab: "1..6+", rol: "Numerador", descripcion: "Control de embarazo normal (1T, 2T, 3T)." },
        { codigo: "Z3591 / Z3592 / Z3593", tipo: "D / P / R", lab: "1..6+", rol: "Numerador", descripcion: "Control de embarazo de alto riesgo (1T, 2T, 3T)." },
        { codigo: "C0011 / 99499*", tipo: "-", lab: "-", rol: "Exclusión", descripcion: "Invalida la cita completa." }
      ],
      puenteBdInfoHis: "Implementado en Fed2027IndicatorsService::getSi0202SeisApnData() con soporte dual: Evaluación Oficial sobre CNV_Establecimiento_STG y Seguimiento Preventivo de Gestantes Activas.",
      alertasAuditor: [
        "Si la gestante NO tuvo ni una sola APN antes de la semana 14, queda en 0 APN válidas aunque tenga 10 controles en el 2do y 3er trimestre, porque #num_Trim2_APN1 nace haciendo INNER JOIN desde #num_Trim1_APN1."
      ]
    },

    "SI-03.01": {
      orden: 6,
      codigo: "SI-03.01",
      compromiso: "SI-03 · Bacteriuria positiva, diagnóstico de ITU y tratamiento",
      tituloCorto: "Bacteriuria Positiva → Urocultivo → Dx ITU → Tratamiento",
      tituloOficial: "Porcentaje de mujeres con bacteriuria positiva, diagnóstico de ITU e iniciaron tratamiento, en EESS del Gobierno Regional.",
      familia: "amber",
      color: "amber",
      estado2027: "NUEVO 2027",
      exCodigo: null,
      dificultad: "Nivel 3 · Avanzado",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Todos los partos)", "Renaes (Filtro >= I-3)"],
      analogiaProfesor: "Una infección urinaria sin tratar en el embarazo puede provocar parto prematuro. Este nuevo script 2027 arma una carrera de postas clínica de 4 relevos exactos: (1) Examen de orina con resultado positivo LAB1='RP' (eso mete a la mamá al denominador); (2) Urocultivo en máximo 15 días; (3) Diagnóstico definitivo O23 en máximo 15 días después del urocultivo; y (4) Entrega de tratamiento 99199.11 el MISMO DÍA del diagnóstico. ¡Y los pasos 2, 3 y 4 deben ocurrir en un establecimiento I-3 o superior!",
      formulaVisual: {
        denominador: "Mujeres con parto en CNV que durante la gestación registraron examen de bacteriuria (81000.02, 81002 o 81007) con valor_lab='RP' en LAB1.",
        numerador: "Mujeres del denominador con Urocultivo (<=15d) + Dx O23 Tipo 'D' (<=15d tras urocultivo) + Tratamiento 99199.11 (mismo día del Dx), en EESS >= I-3.",
        corte: "Mensual sobre partos CNV (sin exigir >=37 sem porque la ITU causa prematuridad)."
      },
      lineaTiempo: [
        { etiqueta: "Día 0: Examen Orina", ventana: "81000.02 / 81002 / 81007 + LAB1='RP'", color: "amber", detalle: "En cualquier EESS: activa el Denominador." },
        { etiqueta: "0 a 15 días después", ventana: "Urocultivo (87086 / 87087 / 87088)", color: "cyan", detalle: "Obligatorio en establecimiento categoría >= I-3." },
        { etiqueta: "0 a 15 días tras Urocultivo", ventana: "Dx ITU: O23* (Tipo 'D')", color: "violet", detalle: "Diagnóstico Definitivo en EESS >= I-3." },
        { etiqueta: "Mismo día del Dx O23", ventana: "Tratamiento CPMS 99199.11", color: "emerald", detalle: "Cierra la posta y suma 1 al Numerador." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga Selectiva HIS + Bandera Filtro_EESS_I3 en RENIPRESS",
          queHace: "Extrae bacteriurias, urocultivos, códigos O23*, tratamiento 99199.11, C0011 y 99499*. En #renipress calcula una columna clave: IIF(cat_estab NOT IN ('I-1','I-2','SD'), 1, 0) AS Filtro_EESS_I3.",
          secretoSql: "Precalcular Filtro_EESS_I3 = 1 en #renipress simplifica todos los INNER JOIN posteriores de laboratorio y consulta médica.",
          tablasTemp: ["#his_minsa", "#renipress", "#cnv"]
        },
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 2: Exclusión de Visita Familiar (C0011) y Telemedicina (99499)",
          queHace: "Elimina por id_cita toda atención vinculada a C0011 o 99499*.",
          secretoSql: "El tratamiento 99199.11 debe entregarse en consulta presencial, nunca por teleorientación.",
          tablasTemp: ["#his_minsa"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 3: Denominador Dinámico = Parto CNV + Bacteriuria LAB1 = 'RP'",
          queHace: "Nota un detalle vital: #den_cnv NO filtra semanas_gestacion >= 37 (toma todos los partos del mes). Luego cruza con #his_minsa buscando 81000.02, 81002 o 81007 con valor_lab='RP' e i_rownum_lab=1 entre el inicio de gestación y el parto.",
          secretoSql: "La búsqueda de bacteriuria positiva se hace en TODOS los EESS (incluso I-1 e I-2), porque un puesto sí puede captar con tira reactiva y referir a un I-3/I-4.",
          tablasTemp: ["#den_cnv", "#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 4: Cadena de 3 Eslabones en EESS >= I-3 (Urocultivo → Dx O23 → 99199.11)",
          queHace: "Encadena #num_urocultivo (fecha_bacteriuria a +15d, Filtro_EESS_I3=1) → #num_Diagnostico_ITU (SUBSTRING(cod_item,1,3)='O23' AND id_tipitem='D', fecha_urocultivo a +15d, Filtro_EESS_I3=1) → #num_Tratamiento_ITU (cod_item='99199.11' en la misma fecha del Dx).",
          secretoSql: "Al final usa ROW_NUMBER() ordenando DESC por cumplimiento de tratamiento, diagnóstico y urocultivo para que si tuvo dos episodios de bacteriuria en el embarazo, cuente el mejor.",
          tablasTemp: ["#num_urocultivo", "#num_Diagnostico_ITU", "#num_Tratamiento_ITU"]
        }
      ],
      codigosHis: [
        { codigo: "81000.02 / 81002 / 81007", tipo: "D / P / R", lab: "LAB1 = RP", rol: "Denominador", descripcion: "Examen de orina / tira reactiva / bacteriuria con resultado positivo." },
        { codigo: "87086 / 87087 / 87088", tipo: "D / P / R", lab: "-", rol: "Numerador (Paso 1)", descripcion: "Urocultivo / antibiograma hasta 15 días después del RP (EESS >= I-3)." },
        { codigo: "O230..O239 (O23*)", tipo: "D (Definitivo)", lab: "-", rol: "Numerador (Paso 2)", descripcion: "Infección de vías genitourinarias en el embarazo (<=15d del urocultivo)." },
        { codigo: "99199.11", tipo: "D / P / R", lab: "-", rol: "Numerador (Paso 3)", descripcion: "Inicio de tratamiento para ITU el mismo día del diagnóstico O23." }
      ],
      puenteBdInfoHis: "En BDInfoHis_2020 validamos categoría >= I-3 combinando sqlite_poblacion.poblacion_asignada y MAESTRO_HIS_ESTABLECIMIENTO, además de alertar en vivo apenas aparece un LAB='RP' para no perder la ventana de 15 días.",
      alertasAuditor: [
        "Error mortal de hiseo #1: poner 'POS' o '+' en lugar de 'RP' en el primer casillero LAB del examen de orina.",
        "Error mortal de hiseo #2: diagnosticar O23 pero olvidar digitar el código CPMS 99199.11 en esa misma fecha."
      ]
    },

    "SI-04.01": {
      orden: 7,
      codigo: "SI-04.01",
      compromiso: "SI-04 · Dos exámenes de glucosa durante la gestación",
      tituloCorto: "Gestantes con Dos (02) Exámenes de Glucosa",
      tituloOficial: "Porcentaje de mujeres que recibieron dos (02) exámenes de glucosa durante la gestación, en EESS del Gobierno Regional.",
      familia: "amber",
      color: "amber",
      estado2027: "NUEVO 2027",
      exCodigo: null,
      dificultad: "Nivel 2 · Intermedio",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Todos los partos)", "Renaes"],
      analogiaProfesor: "Este script es limpio, elegante y directo: busca que a ninguna embarazada se le pase una diabetes gestacional. Toma a todas las mamás con parto en el CNV y revisa en su historial HIS dos fotos de glucosa (82947 en sangre u 82948 con tira reactiva): la primera antes de cumplir 14 semanas, y la segunda a partir de la semana 25 de gestación.",
      formulaVisual: {
        denominador: "Mujeres con DNI con parto registrado en CNV en EESS del Gobierno Regional en el mes evaluado.",
        numerador: "Mujeres del denominador con 1° examen de glucosa (< 14 SG) Y 2° examen de glucosa (>= 25 SG hasta el parto).",
        corte: "Mensual por fecha de parto CNV."
      },
      lineaTiempo: [
        { etiqueta: "Semana 0 a <14 SG", ventana: "1° Glucosa (82947 / 82948)", color: "emerald", detalle: "Antes de fecha_inicio_semana14." },
        { etiqueta: "Semana 14 a 24", ventana: "Zona neutra (no cuenta)", color: "amber", detalle: "Un examen aquí no sirve ni como 1° ni como 2°." },
        { etiqueta: "Semana >=25 hasta Parto", ventana: "2° Glucosa (82947 / 82948)", color: "cyan", detalle: "Aunque la FT menciona 25-33 SG, el script acepta >=25 SG hasta el parto." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Extracción Ultraligera de Códigos 82947 y 82948",
          queHace: "Solo carga en #his_minsa dos códigos de laboratorio ('82947','82948') más C0011 y 99499* de los años 2026 y 2025, junto con los partos únicos de #cnv.",
          secretoSql: "Al pedir solo 2 códigos CPMS, esta tabla temporal pesa apenas unos pocos megabytes y vuela en memoria.",
          tablasTemp: ["#his_minsa", "#cnv"]
        },
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 2: Exclusión de Visita Familiar (C0011) y Telemedicina (99499)",
          queHace: "Limpia por id_cita toda atención asociada a visita domiciliaria o telemedicina.",
          secretoSql: "Incluso si tomaron glucosa con glucómetro portátil (82948) en visita domiciliaria C0011, el DELETE por id_cita la excluye.",
          tablasTemp: ["#his_minsa"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 3: Cálculo de Semanas 14, 25, 28 y 33 sobre Partos CNV",
          queHace: "Toma todos los partos del mes evaluado en #cnv y proyecta las fechas exactas de inicio de gestación, semana 14 y semana 25.",
          secretoSql: "Fíjate que calcula fecha_inicio_semana28 y semana33 para la bitácora diagnóstica, pero en el WHERE real usa semana 25 hasta fecha_parto.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 4: Intersección de 1° Glucosa (<14 SG) y 2° Glucosa (>=25 SG)",
          queHace: "Crea #num_Exam_glucosa_1trim (fecha_aten < fecha_inicio_semana14) y #num_Exam_glucosa_3trim (fecha_aten >= fecha_inicio_semana25 AND <= fecha_parto), escogiendo el primer examen de cada ventana con ROW_NUMBER() idd=1. Cumple si ambas banderas valen 1.",
          secretoSql: "Usar IIF(b1.num_Exam_glucosa_1trim=1 AND b2.num_Exam_glucosa_3trim=1, 1, 0) permite auditar por separado a cuántas les faltó la 1ra vs la 2da glucosa.",
          tablasTemp: ["#num_Exam_glucosa_1trim", "#num_Exam_glucosa_3trim", "#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "82947", tipo: "D / P / R", lab: "-", rol: "Numerador (1T y 3T)", descripcion: "Dosaje de glucosa en sangre cuantitativo." },
        { codigo: "82948", tipo: "D / P / R", lab: "-", rol: "Numerador (1T y 3T)", descripcion: "Glucosa en sangre mediante tira reactiva." },
        { codigo: "C0011 / 99499*", tipo: "-", lab: "-", rol: "Exclusión", descripcion: "Anula la cita donde se registró." }
      ],
      puenteBdInfoHis: "En SIGES-SALUD sobre BDInfoHis_2020 activamos alertas preventivas automáticas cuando una gestante activa entra a la semana 25-33 sin su 2da glucosa.",
      alertasAuditor: [
        "El nombre del archivo oficial dice Script202608_Basal.sql (corte agosto), pero su cabecera fue revisada el 17/11/2026 junto al paquete 2027.",
        "Una glucosa tomada en la semana 20 (2do trimestre) NO cuenta para ninguno de los dos hitos."
      ]
    },

    "SI-05.01": {
      orden: 8,
      codigo: "SI-05.01",
      compromiso: "SI-05 · Niños de 6 y 12 meses con prevención/tratamiento de anemia",
      tituloCorto: "Niños de 6 Meses: Hierro a los 4m + Dosaje Hb a los 6m",
      tituloOficial: "Porcentaje de niñas y niños de seis (06) meses de edad que recibieron suplementación preventiva con hierro y dosaje de hemoglobina.",
      familia: "infantil",
      color: "emerald",
      estado2027: "RENUMERADO",
      exCodigo: "SI-02.01",
      dificultad: "Nivel 2 · Intermedio",
      fuentes: ["TramaPadronNominal", "TramaCNV", "TramaHisMinsa (2026 + 2025)"],
      analogiaProfesor: "Este es nuestro conocido indicador infantil de 4 y 6 meses, que en 2027 se mudó del código SI-02.01 al SI-05.01. Evalúa a los bebés que cumplen 209 días de vida (6 meses y 29 días) en el mes medido, quita a los prematuros o bajo peso (porque ellos van a SI-05.02), y comprueba dos cosas: que iniciaron gotas de hierro (99199.17) a los 4 meses y que les midieron la hemoglobina a los 6 meses.",
      formulaVisual: {
        denominador: "Niños del Padrón Nominal (DNI o CNV) con seguro SIS o Sin Seguro que cumplen 209 días en el mes, excluyendo prematuros (<37s), BPN (<2500g) y anemia previa.",
        numerador: "Entrega de hierro 99199.17 entre 110 y 179 días de edad + Dosaje Hb (85018/85018.01/85031) entre 170 y 209 días.",
        corte: "Al cumplir 209 días de nacido en el Padrón Nominal."
      },
      lineaTiempo: [
        { etiqueta: "110 a 179 días (4-5m)", ventana: "Hierro Preventivo (99199.17)", color: "amber", detalle: "Sin LAB 'TA'; si hay C0011 exige LAB SF1..6 / PO1..6 / 1..6." },
        { etiqueta: "170 a 209 días (6m)", ventana: "Dosaje Hb (85018 / .01 / 85031)", color: "emerald", detalle: "Tamizaje obligatorio a los 6 meses antes de cumplir 210 días." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga de HIS (DNI tipo 1 y CNV tipo 6), Padrón Nominal y CNV",
          queHace: "Extrae atenciones de niños con DNI o CNV, estandariza #padron_nominal priorizando DNI sobre CNV, y extrae peso y edad gestacional de #cnv.",
          secretoSql: "En #padron_nominal mapea seguro=1 cuando el niño tiene SIS o Sin Seguro (excluyendo EsSalud/Privados).",
          tablasTemp: ["#his_minsa", "#padron_nominal", "#cnv"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Cohorte de 209 Días y Exclusión de Prematuros/BPN/Anemia Previa",
          queHace: "Selecciona niños dondeDATEADD(dd, 209, fecha_nac) cae en el año/mes evaluado, depura duplicados priorizando registros con DNI, y elimina con DELETE a quienes en #cnv tuvieron <37 sem o <2500g, o tuvieron anemia definitiva antes de los 170 días.",
          secretoSql: "Usar 209 días exactos da al establecimiento todo el sexto mes completo (hasta 6 meses y 29 días) para realizar el dosaje.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Validación de Hierro 4m (110-179d) y Dosaje Hb 6m (170-209d)",
          queHace: "Cruza por DNI y por CNV (UNION ALL), aplica la regla especial de hierro con/sin C0011 y verifica que el niño tenga ambos hitos en sus ventanas de días.",
          secretoSql: "El cruce dual DNI + CNV rescata las gotas de hierro entregadas a los 4 meses cuando el bebé aún no tenía DNI.",
          tablasTemp: ["#num_hierro4m", "#num_hb6m", "#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "99199.17", tipo: "D / P / R", lab: "Sin TA (Con C0011: SF1..6/1..6)", rol: "Numerador (4m)", descripcion: "Suplementación preventiva con hierro en gotas (110-179d)." },
        { codigo: "85018 / 85018.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "Numerador (6m)", descripcion: "Dosaje de hemoglobina entre 170 y 209 días de vida." }
      ],
      puenteBdInfoHis: "Cruza BDInfoHis_2020.dbo.padron_nominal + CNV_Establecimiento_STG + NOMINAL_TRAMA_NUEVO_Acumulado.",
      alertasAuditor: [
        "Renumerado en 2027: pasó de SI-02.01 a SI-05.01.",
        "Si en visita domiciliaria (C0011) dejan en blanco el LAB del 99199.17, el script lo descarta."
      ]
    },

    "SI-05.02": {
      orden: 9,
      codigo: "SI-05.02",
      compromiso: "SI-05 · Niños de 6 y 12 meses con prevención/tratamiento de anemia",
      tituloCorto: "Niños de 6m Prematuros y/o Bajo Peso Sin Anemia",
      tituloOficial: "Porcentaje de niñas y niños de seis (06) meses de edad prematuros y/o bajo peso al nacer, sin anemia, que recibieron suplementación preventiva con hierro y dosajes de hemoglobina.",
      familia: "infantil",
      color: "emerald",
      estado2027: "RENUMERADO",
      exCodigo: "SI-02.02",
      dificultad: "Nivel 3 · Avanzado",
      fuentes: ["TramaPadronNominal", "TramaCNV (BPN/Prematuro)", "TramaHisMinsa"],
      analogiaProfesor: "Los bebés que nacieron prematuros (34 a 36 semanas) o con bajo peso (1500 a 2499 gramos) tienen menores reservas de hierro y no pueden esperar a los 4 meses: empiezan hierro y dosajes desde los 30 días de nacidos. En 2027 este indicador pasó de SI-02.02 a SI-05.02 y evalúa 5 hitos clínicos hasta los 209 días.",
      formulaVisual: {
        denominador: "Niños de 209 días en Padrón Nominal (SIS/Sin Seguro) cruzados con CNV con peso 1500-2499g y/o 34-36 SG, sin anemia (0-169d) ni malformaciones.",
        numerador: "2 entregas de hierro (30-59d y 3m-4m) + 3 dosajes de hemoglobina (30-59d, ~4m y 170-209d).",
        corte: "Al cumplir 209 días de nacido."
      },
      lineaTiempo: [
        { etiqueta: "30 a 59 días (1m)", ventana: "1° Hb + 1° Hierro (99199.17)", color: "amber", detalle: "Inicio temprano obligatorio al cumplir el primer mes." },
        { etiqueta: "80 a 130 días (3-4m)", ventana: "2° Hierro + 2° Hb control", color: "cyan", detalle: "Continuidad de suplementación y control intermedio." },
        { etiqueta: "170 a 209 días (6m)", ventana: "3° Dosaje Hb (6 meses)", color: "emerald", detalle: "Cierre de evaluación a los 6 meses." }
      ],
      pasosLibro: [
        {
          landmarkKey: "denominador",
          titulo: "Paso 1: Cruce Padrón (209d) × CNV (1500-2499g o 34-36 SG) y Exclusiones",
          queHace: "Une #padron_nominal_209 con #cnv por número de CNV exigiendo peso entre 1500 y 2499g o semanas entre 34 y 36. Luego excluye niños con anemia D509/D649 Tipo D (0-169d) y niños con malformación congénita en el CNV.",
          secretoSql: "Fíjate que prematuros extremos (<34 sem o <1500g) NO entran al denominador porque requieren manejo hospitalario especializado.",
          tablasTemp: ["#padron_nominal_209", "#denominador"]
        },
        {
          landmarkKey: "pre_numerador",
          titulo: "Paso 2: Trama Pre-cruzada HIS (DNI+CNV) y Trama de Hierro Válido",
          queHace: "Construye #his_minsa_numerador uniendo atenciones con DNI y con CNV hasta la fecha de corte (209d), y separa #his_minsa_numerador_hierro aplicando la regla estricta de C0011 + LAB.",
          secretoSql: "Crear #his_minsa_numerador_hierro una sola vez evita repetir 20 líneas de condiciones LAB en cada entrega.",
          tablasTemp: ["#his_minsa_numerador", "#his_minsa_numerador_hierro"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Verificación de los Dosajes Hb y Entregas de Hierro",
          queHace: "Busca secuencialmente #num_hb30d (30-59d), #num_hierro30d (30-59d), #num_hierro_3m_4m, #num_hb4m y #num_hb6m (170-209d) exigiendo que todos estén presentes para numerador = 1.",
          secretoSql: "Cada hito usa ROW_NUMBER() idd=1 ascendente para tomar siempre la primera atención válida dentro de su ventana.",
          tablasTemp: ["#num_hb30d .. #num_hb6m", "#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "85018 / 85018.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "Numerador (x3)", descripcion: "Dosajes Hb a los 30-59d, control intermedio y 170-209d." },
        { codigo: "99199.17", tipo: "D / P / R", lab: "Sin TA", rol: "Numerador (x2)", descripcion: "Suplementación preventiva en gotas (30-59d y 3-4m)." },
        { codigo: "D509 / D649", tipo: "D", lab: "-", rol: "Exclusión (0-169d)", descripcion: "Si presenta anemia antes de los 6m, sale del denominador preventivo." }
      ],
      puenteBdInfoHis: "Cruza padron_nominal.numero_de_certificado_de_nacido_vivo con CNV_Establecimiento_STG (PESO_NACIDO, DUR_EMB_PARTO) y NOMINAL_TRAMA_NUEVO_Acumulado.",
      alertasAuditor: [
        "Si un recién nacido prematuro/BPN aún no tiene código CNV cargado en el Padrón Nominal, el INNER JOIN con #cnv no podrá identificarlo."
      ]
    },

    "SI-05.03": {
      orden: 10,
      codigo: "SI-05.03",
      compromiso: "SI-05 · Niños de 6 y 12 meses con prevención/tratamiento de anemia",
      tituloCorto: "Niños de 12 Meses Con Anemia: Tratamiento + 4 Hb Control",
      tituloOficial: "Porcentaje de niñas y niños de doce (12) meses de edad con anemia, que recibieron tratamiento con hierro y dosajes de hemoglobina.",
      familia: "infantil",
      color: "emerald",
      estado2027: "RENUMERADO",
      exCodigo: "SI-02.03",
      dificultad: "Nivel 3 · Avanzado",
      fuentes: ["TramaPadronNominal (394 días)", "TramaHisMinsa (2026 + 2025)"],
      analogiaProfesor: "Aquí evaluamos si realmente curamos y acompañamos a los bebés diagnosticados con anemia a los 6 meses. Cuando el niño cumple 394 días (12 meses y 29 días), el script mira hacia atrás: si entre los 170 y 209 días tuvo Hb + Dx definitivo de anemia (D509/D649), verifica que haya recibido sus entregas de hierro terapéutico y sus 4 controles de hemoglobina (al mes, 2 meses, 3 meses y 6 meses de iniciado el tratamiento).",
      formulaVisual: {
        denominador: "Niños de 394 días en Padrón Nominal (SIS/Sin Seguro) con 1° Hb y Dx definitivo D509/D649 (<=7d del Hb) entre los 170 y 209 días de edad.",
        numerador: "3 entregas de tratamiento con hierro (99199.17) + 4 dosajes de hemoglobina de control (7m, 8m, 9m y 12m).",
        corte: "Al cumplir 394 días de vida (12 meses y 29 días)."
      },
      lineaTiempo: [
        { etiqueta: "170 a 209 días (6m)", ventana: "Hb + Dx D509/D649 Tipo D + 1° Trat", color: "rose", detalle: "Dx hasta 7d después del Hb; 1° tratamiento inicia el esquema." },
        { etiqueta: "Control 1m, 2m y 3m", ventana: "Hb 7m, 8m, 9m + 2° y 3° Trat", color: "amber", detalle: "Controles seriados de respuesta terapéutica y entregas cada 25-70d." },
        { etiqueta: "Control 6m post-inicio (12m)", ventana: "4° Hb Control (alta/evaluación)", color: "emerald", detalle: "Hasta antes de cumplir los 394 días de corte." }
      ],
      pasosLibro: [
        {
          landmarkKey: "denominador",
          titulo: "Paso 1: Cohorte de 394 Días y Detección de Anemia a los 6 Meses",
          queHace: "Filtra niños con 394 días en el mes evaluado (#padron_nominal_394d), arma #denominador_hb6m (170-209d) y #denominador_hb6m_dx (D509/D649 Tipo D entre 0 y 7 días después del Hb). Además excluye registros con D649 + LAB='RF'.",
          secretoSql: "Excluir D649 + LAB='RF' evita penalizar casos referidos o descartados según regla técnica.",
          tablasTemp: ["#padron_nominal_394d", "#denominador"]
        },
        {
          landmarkKey: "pre_numerador",
          titulo: "Paso 2: Preparación de Trama HIS y Regla de Hierro Terapéutico",
          queHace: "Une atenciones por DNI y CNV hasta los 394 días y filtra entregas válidas de 99199.17 (excluyendo LAB='TA' en el inicio y validando C0011).",
          secretoSql: "Como el niño cumple 394 días en 2026, sus atenciones de 6 meses ocurrieron en 2025: de ahí la importancia vital de cargar ambos años.",
          tablasTemp: ["#his_minsa_numerador", "#his_minsa_numerador_hierro"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Encadenamiento de 3 Entregas de Hierro y 4 Controles de Hb",
          queHace: "Evalúa #num_Hierro_Trat1..3 y #num_Hb7m, #num_Hb8m, #num_Hb9m y #num_Hb12m dentro de sus ventanas respectivas en días desde el inicio.",
          secretoSql: "Guarda las fechas y valores de Hb de los 4 controles en #tabla_reporte para auditoría clínica individual.",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "D509 / D649", tipo: "D (Definitivo)", lab: "Sin RF", rol: "Denominador (170-209d)", descripcion: "Diagnóstico definitivo de anemia a los 6 meses." },
        { codigo: "99199.17", tipo: "D / P / R", lab: "1..6 (Sin TA)", rol: "Numerador (3 entregas)", descripcion: "Tratamiento con hierro en gotas o jarabe." },
        { codigo: "85018 / 85018.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "Numerador (4 controles)", descripcion: "Dosajes de control a 1m, 2m, 3m y 6m del inicio." }
      ],
      puenteBdInfoHis: "Renumerado de SI-02.03 a SI-05.03 sobre BDInfoHis_2020 (padron_nominal + NOMINAL_TRAMA_NUEVO_Acumulado).",
      alertasAuditor: [
        "Basta que falte UNO de los 4 dosajes de hemoglobina de control (por ejemplo el de 2m/8m) para que numerador sea 0."
      ]
    },

    "SI-05.04": {
      orden: 11,
      codigo: "SI-05.04",
      compromiso: "SI-05 · Niños de 6 y 12 meses con prevención/tratamiento de anemia",
      tituloCorto: "Niños de 12 Meses Sin Anemia: Suplementación + Hb 9m y 12m",
      tituloOficial: "Porcentaje de niñas y niños de doce (12) meses de edad sin anemia, que recibieron suplementación preventiva con hierro y dosajes de hemoglobina.",
      familia: "infantil",
      color: "emerald",
      estado2027: "RENUMERADO",
      exCodigo: "SI-02.04",
      dificultad: "Nivel 4 · Arquitectura Maestra",
      fuentes: ["TramaPadronNominal (394 días)", "TramaHisMinsa (2026 + 2025)"],
      analogiaProfesor: "Con 911 líneas de SQL, es el segundo script más extenso de todo el paquete 2027. ¿Por qué es tan largo? Porque a los 6 meses un niño sano puede recibir jarabe/gotas (Sulfato Ferroso/Polimaltosado 99199.17), o sobrecitos de Multimicronutrientes 'Chispitas' (99199.19), ¡o combinaciones mixtas entre ambos! El script programa todas las permutaciones válidas (SFPO puro, 6 MMN puros, o esquemas mixtos SFPO+MMN) además de exigir controles de Hb a los 9 y 12 meses.",
      formulaVisual: {
        denominador: "Niños de 394 días en Padrón Nominal (SIS/Sin Seguro) con dosaje Hb entre 170-209 días y SIN diagnóstico de anemia (D509/D649).",
        numerador: "Esquema completo de suplementación preventiva (SFPO 99199.17, MMN 99199.19 o combinación válida) + Hb control a los 9m y 12m.",
        corte: "Al cumplir 394 días de vida."
      },
      lineaTiempo: [
        { etiqueta: "170 a 209 días (6m)", ventana: "1° Hb Sano + Inicio 99199.17 o 99199.19", color: "emerald", detalle: "El primer suplemento arranca el mismo día del Hb de 6 meses." },
        { etiqueta: "6m a 11m", ventana: "Continuación SFPO (25-70d) o MMN (25-35d)", color: "cyan", detalle: "Evalúa esquema puro SFPO, 6 entregas MMN o 6 combinaciones mixtas." },
        { etiqueta: "9m y 12m", ventana: "Hb 9m (85-119d) + Hb 12m (170-209d)", color: "violet", detalle: "Ambos medidos desde la fecha de inicio de suplementación." }
      ],
      pasosLibro: [
        {
          landmarkKey: "pre_numerador",
          titulo: "Paso 1: Unificación de Hierro (99199.17) y Multimicronutrientes (99199.19)",
          queHace: "Construye #his_minsa_numerador_hierro con 4 bloques UNION ALL: 99199.17 sin C0011, 99199.17 con C0011 (LAB SF/PO/1..6), 99199.19 sin C0011 y 99199.19 con C0011 (LAB 1..6).",
          secretoSql: "Observa que para 99199.19 con C0011 solo acepta LAB numérico 1..6, mientras que para 99199.17 acepta también SF1..SF6 y PO1..PO6.",
          tablasTemp: ["#his_minsa_numerador_hierro"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Niños de 394d con Hb a los 6m Libre de Anemia",
          queHace: "Toma niños con Hb en 170-209d, descarta a quienes tuvieron D509/D649 Tipo D en los 6m y también excluye anemias posteriores entre 170 y 364 días.",
          secretoSql: "Si el niño desarrolla anemia a los 9 meses, es excluido del denominador preventivo para no castigar el cambio a esquema terapéutico.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Árbol de Permutaciones (SFPO puro, MMN puro y 6 Mixtos) + Hb 9m/12m",
          queHace: "Evalúa todas las rutas válidas (`sfpo_completo`, `mn_completo`, `sfpo_mn_mn`, `mn_sfpo_mn`, `mn_mn_sfpo`, etc.) junto con los dosajes Hb a 85-119d (9m) y 170-209d (12m).",
          secretoSql: "Usa banderas binarias por cada permutación y un IIF maestro final: basta que cumpla 1 ruta de suplementación + los 2 dosajes Hb.",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "99199.17", tipo: "D / P / R", lab: "Sin TA", rol: "Suplemento SFPO", descripcion: "Sulfato ferroso / complejo polimaltosado preventivo." },
        { codigo: "99199.19", tipo: "D / P / R", lab: "1..6", rol: "Suplemento MMN", descripcion: "Sobres de multimicronutrientes (Chispitas)." },
        { codigo: "85018 / 85018.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "Hb 6m, 9m y 12m", descripcion: "Tamizaje de ingreso y dos controles preventivos." }
      ],
      puenteBdInfoHis: "Renumerado de SI-02.04 a SI-05.04 sobre BDInfoHis_2020.",
      alertasAuditor: [
        "El primer suplemento (6m) debe entregarse el MISMO DÍA del dosaje Hb de 6 meses; si se entrega al día siguiente, rompe el inicio oportuno."
      ]
    },

    "SI-06.01": {
      orden: 12,
      codigo: "SI-06.01",
      compromiso: "SI-06 · Prevención de anemia en adolescentes mujeres (12-17 años)",
      tituloCorto: "Condición Previa: Dosaje Hb en Adolescentes (12-17a)",
      tituloOficial: "Condición previa: Porcentaje de adolescentes mujeres de 12 a 17 años que reciben atención en EESS del Gobierno Regional con dosaje de hemoglobina.",
      familia: "adolescente",
      color: "violet",
      estado2027: "RENUMERADO",
      exCodigo: "SI-03.01",
      dificultad: "Nivel 2 · Intermedio",
      fuentes: ["TramaHisMinsa (2026)", "Renaes (I-1 a I-4)", "Lista CSMC Excluidos"],
      analogiaProfesor: "En 2027 las adolescentes pasaron del compromiso SI-03 al SI-06. La regla es sencilla pero tiene un filtro de exclusión muy astuto: toda adolescente mujer de 12 a 17 años que pise el centro de salud por cualquier consulta (odontología, medicina, obstetricia, nutrición) entra al denominador y ese mismo día debemos hacerle su hemoglobina... ¡SALVO que haya venido solo a vacunarse, esté embarazada, sea telemedicina o ya tenga un Hb previo este año!",
      formulaVisual: {
        denominador: "Adolescentes mujeres 12-17 años (id_tipedad_reg='A') con DNI atendidas en EESS I-1 a I-4 en el mes, sin Hb previo en el año y excluyendo gestantes/vacunas/CSMC/99499.",
        numerador: "Adolescentes del denominador que cuentan con dosaje Hb (85018, 85018.01 u 85031) el mismo día de su atención.",
        corte: "Mensual directo sobre fecha de atención."
      },
      lineaTiempo: [
        { etiqueta: "Enero al mes previo", ventana: "Verifica ausencia de Hb previo", color: "cyan", detalle: "Si ya tuvo un 85018* antes en el mismo año, sale del denominador." },
        { etiqueta: "Día 0 (Consulta válida)", ventana: "Dosaje Hb 85018 / 85018.01 / 85031", color: "violet", detalle: "Debe registrarse en la misma fecha_atencion." }
      ],
      pasosLibro: [
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 1: Las 4 Grandes Exclusiones Antes del Bucle",
          queHace: "Ejecuta 4 DELETE sobre #his_minsa: (1) Excluye por num_doc a toda adolescente gestante (Z349*, Z359*); (2) Excluye por id_cita las campañas/citas de vacunación (VPH 90649, DT, SR, SPR, Influenza, Dengue, etc.); (3) Excluye CSMC especializados; (4) Excluye telemedicina 99499*.",
          secretoSql: "Nota la diferencia quirúrgica: gestantes se borran por num_doc (toda la persona sale), mientras que vacunas y telemedicina se borran solo por id_cita (si otro día vino a consulta médica, ese otro día sí cuenta).",
          tablasTemp: ["#his_minsa"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Atendidas del Mes y Exclusión de Ya Tamizadas en el Año",
          queHace: "Toma las atendidas del mes en EESS I-1 a I-4 y borra a las que ya registraron 85018/85018.01/85031 en meses anteriores del mismo año calendario.",
          secretoSql: "Así el indicador mide captación anual de primer tamizaje y no obliga a pinchar el dedo cada vez que vuelve en el año.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "indicador",
          titulo: "Paso 3: Cruce Mismo Día y Regla de Desempate Multi-EESS",
          queHace: "Verifica Hb en la misma fecha y usa ROW_NUMBER() ordenando por numerador DESC, fecha_atendida ASC para asignar a la adolescente a un único establecimiento.",
          secretoSql: "Si fue a un puesto sin laboratorio el día 5 y a un centro con laboratorio el día 12 donde sí le hicieron Hb, `ORDER BY numerador DESC` premia al centro que sí realizó el dosaje.",
          tablasTemp: ["#num_dosaje", "#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "85018 / 85018.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "Numerador", descripcion: "Dosaje de hemoglobina el mismo día de la consulta." },
        { codigo: "90649, 90658, 90714...", tipo: "-", lab: "-", rol: "Exclusión por id_cita", descripcion: "12 códigos de vacunas excluidos para no castigar campañas escolares." },
        { codigo: "Z349* / Z359*", tipo: "-", lab: "-", rol: "Exclusión por num_doc", descripcion: "Adolescentes gestantes pasan a los indicadores maternos." }
      ],
      puenteBdInfoHis: "Renumerado de SI-03.01 a SI-06.01 en SeguimientoDataService::getAdolescenteHemoglobinaData().",
      alertasAuditor: [
        "Si una adolescente entra por triaje/admisión o salud bucal sin vacuna y no le piden su Hb anual ese mismo día, cae directo como OBSERVADO."
      ]
    },

    "SI-06.02": {
      orden: 13,
      codigo: "SI-06.02",
      compromiso: "SI-06 · Prevención de anemia en adolescentes mujeres (12-17 años)",
      tituloCorto: "Adolescentes Sin Anemia: Prevención + 2° Dosaje Hb",
      tituloOficial: "Porcentaje de adolescentes mujeres que recibieron prestaciones para la prevención de la anemia, en EESS del Gobierno Regional.",
      familia: "adolescente",
      color: "violet",
      estado2027: "RENUMERADO",
      exCodigo: "SI-03.02",
      dificultad: "Nivel 3 · Avanzado",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "Renaes (I-1 a I-4)"],
      analogiaProfesor: "Es la segunda parte del viaje de la adolescente (antes SI-03.02): toma a las chicas que hace 119 días (~3 meses atrás) se hicieron su primer Hb y NO tuvieron anemia, y verifica si recibieron sus tabletas preventivas de hierro + consejería y regresaron a los 3 meses por su control.",
      formulaVisual: {
        denominador: "Adolescentes mujeres 12-17a con 1° dosaje Hb 119 días antes del mes medido en EESS I-1..I-4, sin Hb previo en el año y sin Dx D509/D649 (0-89d).",
        numerador: "Entrega preventiva de hierro + ácido fólico (99199.26), consejería/prestaciones preventivas y 2° dosaje Hb de verificación.",
        corte: "Cohorte con rezago de 119 días desde el 1° dosaje Hb."
      },
      lineaTiempo: [
        { etiqueta: "Día 0 (Captación)", ventana: "1° Hb + Hierro 99199.26 + Consejería", color: "violet", detalle: "Sin diagnóstico de anemia D509/D649 en los primeros 89 días." },
        { etiqueta: "90 a 119 días después", ventana: "2° Dosaje Hb (85018 / .01 / 85031)", color: "emerald", detalle: "Evaluada en el mes en que cumple 119 días desde su 1° Hb." }
      ],
      pasosLibro: [
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 1: Mismas 4 Exclusiones Base (Gestantes, Vacunas, CSMC, Telemedicina)",
          queHace: "Limpia #his_minsa (cargada con 2026 + 2025 por el rezago de 119 días) eliminando gestantes, citas de vacunas, CSMC y 99499*.",
          secretoSql: "Como enero-abril evalúan captaciones de sept-dic del año previo, incluye TramaHisMinsa 2025.",
          tablasTemp: ["#his_minsa"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Ventana Móvil de 119 Días y Exclusión de Anemia (0-89d)",
          queHace: "Filtra adolescentes donde YEAR(DATEADD(dd,119,fecha_hb))=@año y MONTH(...)=@mes_inicio, se queda con el 1° Hb del año, y borra a quienes tuvieron D509/D649 entre el día 0 y el día 89.",
          secretoSql: "El corte exacto de 119 días equivale a darle hasta el cierre del tercer mes post-captación para completar el esquema.",
          tablasTemp: ["#den_atendidas_hb", "#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Suplementación Preventiva, Consejería y Control Hb",
          queHace: "Verifica la entrega de tabletas de hierro + ácido fólico (99199.26), consejería nutricional (99403 / 99403.01) y el dosaje de control en el tramo final.",
          secretoSql: "Cruza a nivel de num_doc permitiendo seguimiento continuo dentro del primer nivel.",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "85018 / 85018.01 / 85031", tipo: "D / P / R", lab: "Valor Hb", rol: "1° Hb y 2° Hb", descripcion: "Tamizaje inicial (día 0) y control (90-119d)." },
        { codigo: "99199.26", tipo: "D / P / R", lab: "1..2", rol: "Numerador", descripcion: "Suplementación con hierro + ácido fólico." },
        { codigo: "99403 / 99403.01", tipo: "D / P / R", lab: "-", rol: "Numerador", descripcion: "Consejería en alimentación saludable / prevención de anemia." }
      ],
      puenteBdInfoHis: "Renumerado de SI-03.02 a SI-06.02 en SeguimientoDataService::getAdolescenteSinAnemiaData().",
      alertasAuditor: [
        "Si al entregarle el hierro el día 0 olvidan registrar la consejería nutricional o viceversa, pierde el numerador a los 3 meses."
      ]
    },

    "SI-07.01": {
      orden: 14,
      codigo: "SI-07.01",
      compromiso: "SI-07 · Tamizaje de depresión en gestantes y madres de < 5 años",
      tituloCorto: "Condición Previa: Tamizaje Depresión en Gestantes",
      tituloOficial: "Condición previa: Porcentaje de mujeres con parto que cuentan con al menos un (01) tamizaje de depresión durante la gestación.",
      familia: "mental",
      color: "violet",
      estado2027: "NUEVO 2027",
      exCodigo: null,
      dificultad: "Nivel 2 · Intermedio",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Partos >= 37 sem)", "Renaes"],
      analogiaProfesor: "¡Bienvenido al nuevo eje de Salud Mental Perinatal 2027! Este script revisa a las mujeres que dieron a luz a término (>=37 sem) en el CNV y comprueba algo muy concreto: que en al menos UNO de sus controles prenatales durante el embarazo le hayan aplicado el tamizaje de depresión (96150.03, o 96150.08 si era adolescente/joven) exactamente el mismo día de la APN.",
      formulaVisual: {
        denominador: "Mujeres con DNI y parto >= 37 semanas en CNV en EESS del Gobierno Regional en el mes medido.",
        numerador: "Mujeres del denominador con >= 1 APN (Z3491-Z3593) + tamizaje 96150.03 o 96150.08 en la misma fecha de la APN.",
        corte: "Mensual por fecha de parto CNV."
      },
      lineaTiempo: [
        { etiqueta: "Inicio gestación a Parto", ventana: "APN (Z3491-Z3593)", color: "cyan", detalle: "Identifica todas las fechas de atención prenatal de la gestante." },
        { etiqueta: "Misma fecha de alguna APN", ventana: "96150.03 ó 96150.08", color: "violet", detalle: "Al menos 1 coincidencia exacta de fecha suma al Numerador." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Extracción de APN y los 2 Códigos de Tamizaje Mental",
          queHace: "Carga de TramaHisMinsa (2026 y 2025) únicamente los 6 códigos de APN más '96150.03' y '96150.08', junto con #cnv deduplicado al último parto.",
          secretoSql: "Observa que este script NO tiene bloque de exclusión de C0011 ni 99499.",
          tablasTemp: ["#his_minsa", "#cnv"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Partos CNV >= 37 Semanas y Cálculo del Inicio Gestacional",
          queHace: "Selecciona partos del mes con semanas_gestacion >= 37 y calcula fecha_inicio_gestacion = DATEADD(dd, -(semanas_gestacion*7), fecha_parto).",
          secretoSql: "Solo cuentan atenciones dentro del rango [fecha_inicio_gestacion, fecha_parto].",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Cruce por Fecha Exacta APN = Tamizaje (c1: 96150.03 / c2: 96150.08)",
          queHace: "Primero obtiene todas las fechas de APN en #num_APN. Luego genera #num_Tamizaje_depresion_c1 (96150.03 con a.fecha_apn = b.fecha_aten) y #num_Tamizaje_depresion_c2 (96150.08 con a.fecha_apn = b.fecha_aten). Si c1=1 OR c2=1, numerador = 1.",
          secretoSql: "Separar c1 y c2 permite ver en el reporte cuántas fueron tamizadas con código de adulto (96150.03) vs código de niña/adolescente (96150.08).",
          tablasTemp: ["#num_APN", "#num_Tamizaje_depresion_c1", "#num_Tamizaje_depresion_c2"]
        }
      ],
      codigosHis: [
        { codigo: "Z3491..Z3493 / Z3591..Z3593", tipo: "D / P / R", lab: "-", rol: "Ancla de Fecha", descripcion: "Atención prenatal durante el embarazo." },
        { codigo: "96150.03", tipo: "D / P / R", lab: "-", rol: "Numerador (Opción 1)", descripcion: "Tamizaje en trastornos depresivos (mismo día de APN)." },
        { codigo: "96150.08", tipo: "D / P / R", lab: "-", rol: "Numerador (Opción 2)", descripcion: "Tamizaje de trastornos mentales en niñas, niños y adolescentes." }
      ],
      puenteBdInfoHis: "Implementado con pestaña dual (Partos CNV + Gestantes Activas) y alerta preventiva para tamizar antes del parto.",
      alertasAuditor: [
        "Errata en el nombre del archivo oficial: OGEI lo guardó como ..._Basa1.sql (con número 1 en vez de letra l).",
        "Si psicología tamiza a la gestante otro día distinto a su APN con obstetricia, `a.fecha_apn = b.fecha_aten` falla y NO cuenta."
      ]
    },

    "SI-07.02": {
      orden: 15,
      codigo: "SI-07.02",
      compromiso: "SI-07 · Tamizaje de depresión en gestantes y madres de < 5 años",
      tituloCorto: "Tamizaje Depresión en Madres durante CRED del 1er Mes",
      tituloOficial: "Porcentaje de madres de niñas y niños menores de 5 años que recibieron al menos un (01) tamizaje de depresión en el primer mes de vida.",
      familia: "mental",
      color: "violet",
      estado2027: "NUEVO 2027",
      exCodigo: null,
      dificultad: "Nivel 4 · Arquitectura Maestra",
      fuentes: ["TramaCNV (59d previos)", "TramaPadronNominal (Puente Madre-Niño)", "TramaHisMinsa (DNI + CNV)"],
      analogiaProfesor: "¡Este es el cruce relacional más ingenioso de los 20 scripts! En HISMINSA no existe una llave foránea que conecte la ficha del bebé con la ficha de su mamá. ¿Cómo resuelve OGEI saber si tamizaron a la mamá por depresión posparto el día que llevó a su bebé al CRED? Usa una 'triple puente': (1) Saca a la madre del CNV; (2) Cruza con el Padrón Nominal usando `DNI_Madre + Fecha_Parto = Fecha_Nac_Niño` para descubrir el DNI o CNV del bebé; (3) Busca el CRED `99381` del bebé entre los 29 y 59 días; y (4) Con esa fecha exacta de CRED, salta de vuelta al DNI de la madre en HIS buscando `96150.03`!",
      formulaVisual: {
        denominador: "Mujeres con DNI con parto en CNV ocurrido 59 días antes del mes de evaluación.",
        numerador: "Madres del denominador cuyo hijo (vía Padrón Nominal) tuvo CRED 99381 entre 29 y 59 días de vida Y la madre tuvo 96150.03 exactamente ese mismo día.",
        corte: "Al cumplir 59 días postparto (etapa puerperio / cierre del 1er mes de vida del niño)."
      },
      lineaTiempo: [
        { etiqueta: "Día 0: Parto CNV", ventana: "Madre con DNI en #cnv", color: "rose", detalle: "Define el reloj de 59 días para entrar al mes de evaluación." },
        { etiqueta: "Puente Padrón Nominal", ventana: "num_doc_madre + fecha_parto = fecha_nac", color: "cyan", detalle: "Descubre el DNI y/o CNV del recién nacido." },
        { etiqueta: "Día 29 a 59 de vida", ventana: "Niño: 99381 + Madre: 96150.03 (mismo día)", color: "emerald", detalle: "Ambos registros HIS deben compartir exactamente la misma fecha_aten." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga de HIS con id_tipo_doc IN (1, 6), CNV y Padrón con CO_DNI_MADRE",
          queHace: "En #his_minsa carga solo 2 códigos ('96150.03' y '99381') pero acepta id_tipo_doc IN (1, 6) porque al mes de vida muchos bebés se atienden con CNV (tipo 6). En #padron_nominal rescata la columna crítica CO_DNI_MADRE AS num_doc_madre.",
          secretoSql: "Observa la línea 36 del script oficial: `and id_genero='F'`... ¡CUIDADO CON ESE DETALLE! Lee las alertas de auditoría abajo porque ahí descubrimos un hallazgo técnico tremendo en el script de OGEI.",
          tablasTemp: ["#his_minsa", "#cnv", "#padron_nominal"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Denominador de Puérperas a 59 Días Postparto",
          queHace: "Filtra en #cnv a las madres donde `YEAR(DATEADD(dd, 59, fecha_parto)) = @año` y `MONTH(...) = @mes_inicio`.",
          secretoSql: "No exige >=37 semanas de gestación: entran todas las madres con parto institucional MINSA.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: El Triple Salto Relacional (Madre CNV → Hijo Padrón → CRED Niño → Tamizaje Madre)",
          queHace: "(2.1) Une #denominador con #padron_nominal por `a.num_doc = b.num_doc_madre AND a.fecha_parto = b.fecha_nac`. (2.2) Busca en #his_minsa el código `99381` del niño entre los días 29 y 59 usando UNION ALL para DNI (tipo 1) y CNV (tipo 6). (2.3) Con esa `fecha_cred`, busca en #his_minsa el DNI de la madre (tipo 1) con código `96150.03` en `a.fecha_cred = b.fecha_aten`.",
          secretoSql: "Es un ejemplo de libro de texto de cómo resolver una relación Muchos-a-Muchos entre dos pacientes distintos (madre e hijo) usando una tabla maestra externa como pivote.",
          tablasTemp: ["#num_Identificador_niños", "#num_cred", "#num_tamizaje_depresion"]
        }
      ],
      codigosHis: [
        { codigo: "99381 (en el Niño)", tipo: "D / P / R", lab: "-", rol: "Paso 1 Numerador", descripcion: "Control CRED del niño entre los 29 y 59 días de edad." },
        { codigo: "96150.03 (en la Madre)", tipo: "D / P / R", lab: "-", rol: "Paso 2 Numerador", descripcion: "Tamizaje en trastornos depresivos registrado a la madre ese mismo día." }
      ],
      puenteBdInfoHis: "En BDInfoHis_2020 cruzamos padron_nominal.numero_de_documento_de_la_madre (y respaldo por NU_CNV en CNV_Establecimiento_STG) sin filtrar sexo en el niño para incluir bebés varones y mujeres correctamente.",
      alertasAuditor: [
        "¡HALLAZGO CRÍTICO DE AUDITORÍA EN EL SCRIPT OFICIAL OGEI (Líneas 36 y 57)! El script oficial filtró `id_genero='F'` al crear `#his_minsa` para AMBOS códigos (`96150.03` y `99381`), lo que en el script basal de OGEI deja fuera los controles CRED `99381` de los bebés VARONES (`id_genero='M'`). Conviene reportarlo a OGEI; en SIGES-SALUD evaluamos correctamente tanto niños como niñas."
      ]
    },

    "VI-01.01": {
      orden: 16,
      codigo: "VI-01.01",
      compromiso: "VI-01 · Detección positiva de violencia y paquete terapéutico",
      tituloCorto: "Condición Previa: Detección Positiva de Violencia en Gestantes",
      tituloOficial: "Condición previa: Porcentaje de gestantes que cuentan con detección positiva de violencia contra la mujer, en EESS del Gobierno Regional.",
      familia: "mental",
      color: "violet",
      estado2027: "ACTUALIZADO",
      exCodigo: "VI-01.01",
      dificultad: "Nivel 1 · Básico",
      fuentes: ["TramaHisMinsa (2026)", "Renaes (I-1 a I-4)"],
      analogiaProfesor: "Este indicador mide qué proporción de gestantes tamizadas por violencia (96150.01) en su control prenatal resultan con detección positiva. La gran novedad en 2027 está en la línea 127: además del código clásico R456 (problemas relacionados con violencia), ¡ahora también suma como positivo el código Z133 (pesquisa en salud mental), sin importar el tipo de diagnóstico!",
      formulaVisual: {
        denominador: "Gestantes con DNI atendidas en EESS I-1 a I-4 que en el mismo día y EESS tienen APN (Z3491-Z3593) + Tamizaje de violencia (96150.01).",
        numerador: "Gestantes del denominador que ese mismo día y en ese mismo EESS registran R456 o Z133.",
        corte: "Mensual directo sobre atenciones HIS."
      },
      lineaTiempo: [
        { etiqueta: "Mismo día + Mismo EESS", ventana: "APN + 96150.01", color: "cyan", detalle: "Construye el Denominador de gestantes tamizadas." },
        { etiqueta: "Mismo día + Mismo EESS", ventana: "R456 ó Z133", color: "rose", detalle: "Detección positiva: pasa al Numerador y activa seguimiento VI-01.02." }
      ],
      pasosLibro: [
        {
          landmarkKey: "denominador",
          titulo: "Paso 1: Intersección Mismo Día y EESS de APN + Tamizaje 96150.01",
          queHace: "Primero extrae #denominador_apn (Z3491-Z3593 en EESS I-1 a I-4) y luego hace INNER JOIN contra #HIS_MINSA exigiendo `cod_item='96150.01'` en la misma `fecha_apn` y mismo `renaes`.",
          secretoSql: "Si hubo APN pero olvidaron el código 96150.01, ni siquiera entra al denominador de VI-01.01.",
          tablasTemp: ["#denominador_apn", "#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 2: Detección Positiva con R456 o Z133 y Deduplicación",
          queHace: "Cruza #denominador con #HIS_MINSA buscando `cod_item IN ('R456','Z133')` sin restringir `id_tipitem`, y deduplica con ROW_NUMBER() por num_doc priorizando `numerador DESC`.",
          secretoSql: "La nota explícita de la línea 121 confirma que en 2027 se evalúa independientemente de si pusieron Tipo D, P o R.",
          tablasTemp: ["#numerador", "#Tabla_Reporte"]
        }
      ],
      codigosHis: [
        { codigo: "Z3491..Z3593 + 96150.01", tipo: "D / P / R", lab: "-", rol: "Denominador", descripcion: "APN con ficha de tamizaje de violencia aplicada." },
        { codigo: "R456 / Z133", tipo: "Cualquiera", lab: "-", rol: "Numerador", descripcion: "Problemas relacionados con violencia / Pesquisa positiva." }
      ],
      puenteBdInfoHis: "Actualizado en SeguimientoDataService::getVi0101Data() agregando Z133 junto a R456.",
      alertasAuditor: [
        "Novedad 2027: Se incorpora Z133 además de R456."
      ]
    },

    "VI-01.02": {
      orden: 17,
      codigo: "VI-01.02",
      compromiso: "VI-01 · Detección positiva de violencia y paquete terapéutico",
      tituloCorto: "Continuidad VIF Positivo: Dx + 2 CSM + 6 Psicoterapias",
      tituloOficial: "Porcentaje de gestantes con detección positiva de violencia que recibieron un paquete de intervenciones terapéuticas.",
      familia: "mental",
      color: "violet",
      estado2027: "ACTUALIZADO",
      exCodigo: "VI-01.02",
      dificultad: "Nivel 4 · Arquitectura Maestra",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Corte Parto)", "Renaes (I-2 a I-4)"],
      analogiaProfesor: "Cuando una gestante da positivo a violencia (VI-01.01), el sistema de salud debe rodearla de protección antes del parto: primero confirmar el diagnóstico clínico (T740-T749 o Y04-Y08) y brindarle consultas de salud mental (CSM) y sesiones de psicoterapia individual. En 2027 se suman los códigos Z133 (en detección) y 99215.01 (en consultas de salud mental).",
      formulaVisual: {
        denominador: "Gestantes captadas con APN + 96150.01 + R456/Z133 cuyo plazo de atención terapéutica vence en el mes evaluado (acotado por fecha de parto CNV).",
        numerador: "Diagnóstico sindrómico T740-T749 / Y04-Y08 oportuno + paquete completo de Consultas de Salud Mental y Psicoterapias individuales.",
        corte: "Según ventana de seguimiento terapéutico y/o fecha de parto en CNV."
      },
      lineaTiempo: [
        { etiqueta: "Día 0: Captación Positiva", ventana: "APN + 96150.01 + R456/Z133", color: "rose", detalle: "Activa la ruta crítica de protección materna." },
        { etiqueta: "0 a 15 días", ventana: "Dx T740-T749 ó Y04-Y08", color: "amber", detalle: "Confirmación diagnóstica del síndrome de maltrato / agresión." },
        { etiqueta: "Antes del parto (int. 3-30d)", ventana: "2 CSM + 6 Psicoterapias", color: "emerald", detalle: "Cada sesión debe ir acompañada del código Dx de violencia en su id_cita." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Extracción de Salud Mental, Agresiones y Tope de Parto CNV",
          queHace: "Carga APN, 96150.01, R456/Z133, CSM (99207, 99214.06, 99215, 99215.01), Psicoterapias (99207.01, 90806, 90834, 90860) y diagnósticos T740-T749 / Y04-Y08. De #cnv obtiene `MAX(fe_nacido)` como fecha tope del embarazo.",
          secretoSql: "En #renipress activa `filtro_i2_i4` porque los puestos I-1 sin psicólogo/médico refieren al nivel I-2..I-4.",
          tablasTemp: ["#his_minsa", "#renipress", "#cnv"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Cohorte con Ventana de Corte Terapéutico vs. Fecha de Parto",
          queHace: "Identifica la captación positiva y calcula `fecha_corte_atencion` comparándola contra `fecha_parto` de #cnv (`flag_parto`).",
          secretoSql: "Solo cuentan las psicoterapias realizadas HASTA el día del parto; una sesión en puerperio ya no suma al indicador prenatal.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Encadenamiento de CSM (1 y 2) y Psicoterapias (1 a 6)",
          queHace: "Evalúa secuencialmente #num_Csm1, #num_Csm2 y #num_psicoterapia1..6 verificando que en cada cita esté vinculado el diagnóstico T74/Y04-Y08 y se respeten los intervalos en días.",
          secretoSql: "Con 740 líneas, reporta individualmente en qué número de psicoterapia se quedó cada paciente.",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "T740..T749 / Y04..Y08", tipo: "D / P / R", lab: "-", rol: "Diagnóstico Vínculo", descripcion: "Síndrome de maltrato / agresión (debe acompañar cada sesión)." },
        { codigo: "99207 / 99214.06 / 99215 / 99215.01", tipo: "D / P / R", lab: "-", rol: "Numerador (CSM)", descripcion: "Consultas de salud mental (nuevo 99215.01 en 2027)." },
        { codigo: "99207.01 / 90806 / 90834 / 90860", tipo: "D / P / R", lab: "-", rol: "Numerador (Psico)", descripcion: "Intervenciones terapéuticas / psicoterapia individual." }
      ],
      puenteBdInfoHis: "Actualizado en SeguimientoDataService::getVifPositivoData() incluyendo Z133 y 99215.01.",
      alertasAuditor: [
        "Errata en cabecera oficial OGEI: El comentario arriba de VI-01.02 dice por error de copiado 'INDICADOR | VI-01.01', pero todo el código de 740 líneas es efectivamente VI-01.02.",
        "Error clásico: hacer la psicoterapia 90806 pero olvidar poner T741/T743 en la misma cita."
      ]
    },

    "MC-01.01": {
      orden: 18,
      codigo: "MC-01.01",
      compromiso: "MC-01 · Paquete integrado de servicios en gestantes (Quintiles 1 y 2)",
      tituloCorto: "Paquete Integrado de Gestantes (Exámenes 1T + 6 APN + 5 Hierro)",
      tituloOficial: "Porcentaje de mujeres procedentes de distritos Q1 y Q2 de pobreza departamental que durante su gestación recibieron el paquete integrado de servicios.",
      familia: "paquete",
      color: "cyan",
      estado2027: "ACTUALIZADO",
      exCodigo: "MC-01.01",
      dificultad: "Nivel 4 · Arquitectura Maestra",
      fuentes: ["TramaHisMinsa (2026 + 2025)", "TramaCNV (Partos >= 37 sem)", "MaeUbigeo (Quintiles 1 y 2)"],
      analogiaProfesor: "Es la 'Triple Corona' materna: para que una gestante sume 1 punto aquí debe aprobar LOS TRES exámenes a la vez sin fallar ninguno: (1) Sus 4 exámenes auxiliares o perfil obstétrico antes de las 14 semanas; (2) Sus 6 controles prenatales con los nuevos intervalos 2027 (25d/13d/6d); y (3) Sus 5 entregas de sulfato ferroso + ácido fólico.",
      formulaVisual: {
        denominador: "Mujeres con DNI domiciliadas en distritos Q1/Q2 (según ubigeo_reniec del CNV) con parto >= 37 semanas en EESS GORE en el mes evaluado.",
        numerador: "Cumplen simultáneamente: Exámenes 1T (<14 SG) + 6 APN válidas + 5 entregas de hierro (99199.26).",
        corte: "Mensual por fecha de parto CNV."
      },
      lineaTiempo: [
        { etiqueta: "Pilar 1 (<14 SG)", ventana: "80055.01 ó (Hb + VIH + Sífilis + Orina)", color: "cyan", detalle: "Batería completa de laboratorio en el 1er trimestre." },
        { etiqueta: "Pilar 2 (1T, 2T, 3T)", ventana: "6 APN (1 + 2 + 3 con int. 25/13/6d)", color: "violet", detalle: "Exactamente la misma regla escalonada de SI-02.02." },
        { etiqueta: "Pilar 3 (Embarazo)", ventana: "5 entregas de Hierro (99199.26)", color: "emerald", detalle: "Espaciadas entre sí para cubrir toda la gestación." }
      ],
      pasosLibro: [
        {
          landmarkKey: "exclusiones",
          titulo: "Paso 1: Carga Multi-Año y Exclusión de C0011 y Telemedicina 99499*",
          queHace: "Reúne laboratorios (Hb, VIH, Sífilis, Bacteriuria, Perfil Obstétrico 80055.01), APN y 99199.26 de 2025 y 2026, eliminando toda id_cita con C0011 o 99499*.",
          secretoSql: "Cualquier examen o entrega de sulfato ligada a C0011 queda invalidada.",
          tablasTemp: ["#his_minsa", "#cnv"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Cohorte CNV >= 37 Semanas y Ventanas en Semanas 14, 28, 31 y 35",
          queHace: "Calcula los hitos temporales del embarazo desde `fecha_parto` hacia atrás.",
          secretoSql: "Observa cómo en 2027 se unificaron las semanas 31 y 35 tanto en MC-01.01 como en SI-02.02.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Evaluación Independiente de los 3 Pilares (Exámenes, 6 APN y 5 SFAF)",
          queHace: "Evalúa `num_Exam_1trim` (perfil 80055.01 = 1 ó los 4 exámenes individuales = 1), `num_APN` (cascada de 6 APN) y `num_entrega_Sfaf` (5 entregas de 99199.26).",
          secretoSql: "Al guardar las 20 columnas intermedias en #tabla_reporte, puedes saber de inmediato por cuál de los 3 pilares se cayó cada gestante.",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "80055.01", tipo: "D / P / R", lab: "-", rol: "Pilar 1 (Atajo)", descripcion: "Perfil obstétrico completo (< 14 SG)." },
        { codigo: "85018* + 86703/87389 + 86780/86592 + 81007/81002", tipo: "D / P / R", lab: "-", rol: "Pilar 1 (Individual)", descripcion: "Hb + VIH + Sífilis + Bacteriuria (< 14 SG)." },
        { codigo: "Z3491..Z3593", tipo: "D / P / R", lab: "1..6", rol: "Pilar 2", descripcion: "6 atenciones prenatales válidas." },
        { codigo: "99199.26", tipo: "D / P / R", lab: "1..5", rol: "Pilar 3", descripcion: "5 entregas de sulfato ferroso + ácido fólico." }
      ],
      puenteBdInfoHis: "Actualizado en SeguimientoDataService::getMc0101Data() con los cortes de semana 31 (25d) y 35 (13d/6d).",
      alertasAuditor: [
        "Registrar 80055 (sin el .01) no es reconocido como Perfil Obstétrico por el script oficial."
      ]
    },

    "MC-02.01": {
      orden: 19,
      codigo: "MC-02.01",
      compromiso: "MC-02 · Paquete integrado infantil en menores de 12 meses",
      tituloCorto: "Paquete Integrado Niño < 12 Meses (El Titán de 2,203 Líneas)",
      tituloOficial: "Porcentaje de niñas y niños menores de 12 meses de edad procedentes del departamento que recibieron el paquete integrado de servicios.",
      familia: "paquete",
      color: "cyan",
      estado2027: "REFACTOR 2027",
      exCodigo: "MC-02.01",
      dificultad: "Nivel 4 · Arquitectura Maestra",
      fuentes: ["TramaPadronNominal", "TramaCNV", "TramaHisMinsa (2026+2025)", "DNI_FEC_EMISION"],
      analogiaProfesor: "¡Estás frente al 'Jefe Final' de todos los scripts FED: 2,203 líneas y 150 KB de puro T-SQL! Evalúa mensualmente a los niños menores de 1 año del Padrón Nominal según la edad exacta en días que tienen ese mes: revisa sus 4 vacunas troncales (Neumococo, Rotavirus, Antipolio, Pentavalente), sus controles CRED mes a mes, su suplementación/tratamiento de hierro a 4m y 6m+ (incluyendo todas las combinaciones SFPO + MMN), su dosaje de Hb, Vitamina A y hasta si su DNI se emitió en los primeros 30 días de nacido.",
      formulaVisual: {
        denominador: "Niños menores de 12 meses (0 a 364 días) en Padrón Nominal (DNI/CNV, SIS o Sin Seguro) en el departamento.",
        numerador: "Cumplen todos los subcomponentes exigibles para su edad exacta en días (Vacunas + CRED + Hierro/MMN + Dosaje Hb + Vitamina A / DNI).",
        corte: "Evaluación longitudinal dinámica por edad en días en cada mes."
      },
      lineaTiempo: [
        { etiqueta: "0 a 30 días", ventana: "Emisión DNI <=30d + CRED RN", color: "cyan", detalle: "Identificación temprana y controles neonatales." },
        { etiqueta: "2m, 4m y 6m", ventana: "Neumo, Rota, Polio, Penta + Hierro 4m + Hb 6m", color: "emerald", detalle: "Esquema primario de inmunizaciones e inicio nutricional." },
        { etiqueta: "6m a 11m (hasta 364d)", ventana: "CRED mensual + Esquema Fe/MMN + Vitamina A", color: "violet", detalle: "Evalúa sub-numeradores según edad alcanzada." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga de las 5 Grandes Bases (HIS 2 años, Padrón, CNV, Renipress y Emisión DNI)",
          queHace: "Integra TramaHisMinsa 2026 y 2025, Padrón Nominal, CNV (para distinguir prematuros/BPN que tienen su propio esquema de hierro) y la tabla RENIEC `DNI_FEC_EMISION_202609`.",
          secretoSql: "Cruzar con CNV permite saber si a un niño de 5 meses le correspondía hierro desde los 30 días (BPN/Prematuro) o desde los 110 días (a término).",
          tablasTemp: ["#his_minsa", "#padron_nominal", "#cnv", "#emision"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Cálculo Dinámico de Edad en Días y Meses al Cierre de Cada Mes",
          queHace: "Calcula la edad exacta del niño en el mes evaluado (`edad_dias`, `edad_mes`), determinando qué denominadores específicos (`den_vac_ok`, `den_esq_ok`, `den_cred_ok`) le son exigibles a esa edad.",
          secretoSql: "A un bebé de 3 meses solo se le exige 1ra dosis de vacunas y CRED hasta 2m; a uno de 9 meses se le exige esquema completo.",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Los 6 Motores Internos (Vacunas, CRED por Tramo, Hierro/MMN, Hb, Vit. A y DNI)",
          queHace: "Evalúa con intervalos mínimos de 28 días entre dosis vacunales, rangos en días de cada uno de los 11 controles CRED del menor de 1 año, y todas las combinaciones de hierro terapéutico y preventivo (`sfpo_mn_mn`, etc.).",
          secretoSql: "Genera dos indicadores compuestos (`numerador_sub1` prestacional de salud y `numerador_sub2` articulado con identidad).",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "90670/90677, 90681, 90712/90713, 90722/90723", tipo: "D", lab: "1..3", rol: "Vacunas", descripcion: "Neumococo, Rotavirus, Polio y Pentavalente." },
        { codigo: "99381.01 / 99381", tipo: "D", lab: "1..11", rol: "CRED", descripcion: "Controles de crecimiento y desarrollo según edad." },
        { codigo: "99199.17 / 99199.19 / 99199.27", tipo: "D", lab: "1..6", rol: "Hierro / Vit. A", descripcion: "Suplementación con hierro, MMN y Vitamina A." },
        { codigo: "85018 / 85018.01 / 85031", tipo: "D", lab: "Valor Hb", rol: "Dosaje Hb", descripcion: "Tamizaje de hemoglobina según edad." }
      ],
      puenteBdInfoHis: "Evaluado sobre BDInfoHis_2020 (padron_nominal + CNV_Establecimiento_STG + NOMINAL_TRAMA_NUEVO_Acumulado) enfocado en el paquete prestacional de salud.",
      alertasAuditor: [
        "Un solo control CRED fuera de su ventana de 29 días (por ejemplo hacer dos controles en el mismo mes de edad y ninguno en el siguiente) tumba todo el paquete anual del niño."
      ]
    },

    "MC-03.01": {
      orden: 20,
      codigo: "MC-03.01",
      compromiso: "MC-03 · Paquete neonatal en los primeros 21 días de vida",
      tituloCorto: "Paquete Recién Nacido en 21 Días (BCG + HvB + Tamizaje + 3 CRED)",
      tituloOficial: "Porcentaje de niñas y niños que recibieron durante los 21 días de vida del recién nacido: vacunas BCG, HvB, controles CRED y tamizaje neonatal.",
      familia: "paquete",
      color: "cyan",
      estado2027: "ACTUALIZADO",
      exCodigo: "MC-03.01",
      dificultad: "Nivel 2 · Intermedio",
      fuentes: ["TramaPadronNominal (59 días)", "TramaCNV (Excluye BPN/Prematuro)", "TramaHisMinsa (DNI + CNV)"],
      analogiaProfesor: "¡Fíjate en el título nuevo de 2027: dice explícitamente 'durante los 21 días de vida'! Aunque espera a que el bebé cumpla 59 días en el Padrón Nominal para dar tiempo a que se digiten los lotes HIS y el DNI, las prestaciones deben haberse realizado estrictamente en sus primeros 21 días: vacunas en las primeras 24 horas, tamizaje metabólico (talón) y sus 3 controles CRED neonatales.",
      formulaVisual: {
        denominador: "Niños que cumplen 59 días en el mes evaluado en Padrón Nominal (SIS/Sin Seguro), excluyendo prematuros (<37 SG) y bajo peso (<2500g) según CNV.",
        numerador: "Vacuna BCG (90585) + Vacuna HvB (90744) + Tamizaje neonatal (36416) + 3 controles CRED RN (99381.01 / Z001) dentro de los primeros 21 días.",
        corte: "Medido al cumplir 59 días; ventana clínica máxima hasta los 21 días de nacido."
      },
      lineaTiempo: [
        { etiqueta: "0 a 1 día (24h)", ventana: "BCG (90585) + HvB (90744)", color: "amber", detalle: "Aplicación inmediata al nacimiento." },
        { etiqueta: "2 a 6 días", ventana: "Tamizaje Neonatal (36416) + 1° CRED (3-6d)", color: "cyan", detalle: "Toma de muestra de talón y primer control neonatal." },
        { etiqueta: "7 a 21 días", ventana: "2° CRED (7-14d) + 3° CRED (15-21d)", color: "emerald", detalle: "Con intervalo mínimo entre controles; cierra el día 21." }
      ],
      pasosLibro: [
        {
          landmarkKey: "fuentes",
          titulo: "Paso 1: Carga de HIS (DNI tipo 1 + CNV tipo 6), Padrón y CNV",
          queHace: "Extrae vacunas neonatales, CRED RN y tamizaje neonatal identificando pacientes tanto por DNI como por número de CNV.",
          secretoSql: "En los primeros 21 días de vida más del 80% de atenciones HIS se registran con tipo de documento 6 (CNV); el cruce por CNV aquí es vital.",
          tablasTemp: ["#his_minsa", "#padron_nominal", "#cnv"]
        },
        {
          landmarkKey: "denominador",
          titulo: "Paso 2: Cohorte de 59 Días (SIS/Sin Seguro) y Exclusión de Prematuros/BPN",
          queHace: "Selecciona niños con `DATEADD(dd, 59, fecha_nac)` en el mes evaluado y `seguro=1`, depura duplicados y elimina a quienes en `#cnv` tuvieron `<37 semanas` o `<2500 gramos`.",
          secretoSql: "Calcula dos cortes distintos: `fecha_corte_Cred = DATEADD(dd, 21, fecha_nac)` (tope clínico) y `fecha_corte = DATEADD(dd, 59, fecha_nac)` (mes de reporte).",
          tablasTemp: ["#denominador"]
        },
        {
          landmarkKey: "numerador",
          titulo: "Paso 3: Verificación de los 6 Hitos Neonatales (BCG, HvB, CRED 1-2-3, Tamizaje)",
          queHace: "Verifica cada componente en su ventana exacta en días desde `fecha_nac` y exige que todos valgan 1 para encender `numerador = 1`.",
          secretoSql: "Reporta por separado `num_vacuna_BCG`, `num_vacuna_HVB`, `num_CRED_Rn1..3` y `num_Tamizaje_neo` para identificar cuellos de botella entre hospital (vacunas/tamizaje) y primer nivel (CRED 2 y 3).",
          tablasTemp: ["#tabla_reporte"]
        }
      ],
      codigosHis: [
        { codigo: "90585", tipo: "D", lab: "-", rol: "Numerador", descripcion: "Vacuna BCG recién nacido." },
        { codigo: "90744", tipo: "D", lab: "-", rol: "Numerador", descripcion: "Vacuna contra Hepatitis B pediátrica recién nacido." },
        { codigo: "36416", tipo: "D", lab: "-", rol: "Numerador", descripcion: "Toma de muestra para Tamizaje Neonatal." },
        { codigo: "99381.01", tipo: "D", lab: "1..3", rol: "Numerador", descripcion: "3 controles CRED del recién nacido hasta los 21 días." }
      ],
      puenteBdInfoHis: "Actualizado a 21 días en SeguimientoDataService::getMc0301Data() con alertas diferenciadas para EESS con partos (I-4+) vs primer nivel.",
      alertasAuditor: [
        "Cambio clave 2027: el 3° CRED RN cierra estrictamente a los 21 días (un control al día 25 ya no entra)."
      ]
    }
  }
};
