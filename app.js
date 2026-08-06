// LÓGICA PRINCIPAL DE LA APLICACIÓN WEB URURAL 2026

document.addEventListener('DOMContentLoaded', () => {
  const svgIcon = (name, size = 14) => {
    const paths = {
      eye: '<path d="M2 7s2-4 6-4 6 4 6 4-2 4-6 4-6-4-6-4Z"/><circle cx="8" cy="7" r="1.8"/>',
      edit: '<path d="m3 11-.5 3 3-.5L13 6l-2.5-2.5L3 11Z"/><path d="m9.5 4.5 2.5 2.5"/>',
      trash: '<path d="M3 4h10M6 4V2h4v2m-6 0 .7 10h6.6L12 4M6.5 7v4M9.5 7v4"/>',
      map: '<path d="m2 3 4-1 4 1 4-1v11l-4 1-4-1-4 1V3Z"/><path d="M6 2v11M10 3v11"/>',
      calendar: '<rect x="2" y="3" width="12" height="11" rx="1"/><path d="M5 1v4M11 1v4M2 7h12"/>',
      book: '<path d="M2 3.5A2.5 2.5 0 0 1 4.5 1H14v11H4.5A2.5 2.5 0 0 0 2 14V3.5Z"/><path d="M2 14a2.5 2.5 0 0 1 2.5-2H14"/>',
      lab: '<path d="M6 2v4l-3.5 6.5A1.7 1.7 0 0 0 4 15h8a1.7 1.7 0 0 0 1.5-2.5L10 6V2M5 2h6M5 10h6"/>',
      pin: '<path d="M8 14s5-4.4 5-8A5 5 0 0 0 3 6c0 3.6 5 8 5 8Z"/><circle cx="8" cy="6" r="1.5"/>',
      plus: '<path d="M8 3v10M3 8h10"/>'
    };
    return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.book}</svg>`;
  };
  let db = null;
  const localDb = localStorage.getItem('URURAL_DB_2026');
  if (localDb) {
    try {
      db = JSON.parse(localDb);
      // Validar integridad de la base de datos recuperada del localStorage
      if (!db || !Array.isArray(db.sedes) || !Array.isArray(db.personal) || !Array.isArray(db.carreras) || !Array.isArray(db.regiones) || !Array.isArray(db.sede_carrera)) {
        console.warn("Base de datos en localStorage incompleta, restaurando INITIAL_DATABASE...");
        db = window.INITIAL_DATABASE;
      }
    } catch(e) {
      console.error("Error al parsear la base de datos persistida, usando valores por defecto:", e);
      db = window.INITIAL_DATABASE;
    }
  } else {
    db = window.INITIAL_DATABASE;
  }

  // Fuente física validada por el usuario. Los demás módulos del sistema se conservan.
  const physicalVersion = '2026-08-06-physical-v9';
  if (window.CLEAN_PHYSICAL_DATABASE && localStorage.getItem('URURAL_PHYSICAL_DATA_VERSION') !== physicalVersion) {
    // La fuente física limpia corrige los lugares físicos, pero no reemplaza
    // el catálogo maestro. Conservamos todos los códigos históricos porque
    // son claves para asignar promotores, enlaces y personal.
    const mergeDefined = (base, update) => Object.entries(update || {}).reduce((result, [key, value]) => {
      if (value !== undefined) result[key] = value;
      return result;
    }, { ...(base || {}) });
    const historicalSedes = [
      ...(window.INITIAL_DATABASE?.sedes || []),
      ...(db.sedes || [])
    ];
    const physicalSedeIds = new Set(window.CLEAN_PHYSICAL_DATABASE.sedes.map(s => String(s.no_sede)));
    const historicalById = new Map();
    historicalSedes.forEach(s => {
      const key = String(s.no_sede);
      historicalById.set(key, mergeDefined(historicalById.get(key), s));
    });
    const retainedHistorical = [...historicalById.values()].map(s => {
      const isSpecialSede = Number(s.no_sede) >= 400 || s.municipio_nombre === 'No Aplica';
      if (physicalSedeIds.has(String(s.no_sede))) return s;
      return {
        ...s,
        es_fisica: false,
        activa: isSpecialSede ? true : false,
        observaciones: isSpecialSede
          ? (s.observaciones || '')
          : [s.observaciones, 'Conservada del catálogo histórico; pendiente de validación física.'].filter(Boolean).join(' ')
      };
    });
    const physicalById = new Map(window.CLEAN_PHYSICAL_DATABASE.sedes.map(s => [String(s.no_sede), s]));
    db.sedes = [...historicalById.keys()].map(id => {
      const historical = retainedHistorical.find(s => String(s.no_sede) === id) || historicalById.get(id);
      const physical = physicalById.get(id);
      return physical ? mergeDefined(historical, physical) : historical;
    })
      .concat([...physicalById.entries()].filter(([id]) => !historicalById.has(id)).map(([, s]) => s))
      .filter(Boolean)
      .sort((a, b) => Number(a.no_sede) - Number(b.no_sede));
    db.laboratorios = window.CLEAN_PHYSICAL_DATABASE.laboratorios;
    const normalizeName = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    db.sedes.forEach(s => {
      const wanted = normalizeName(s.municipio_nombre === 'Central' ? 'Guatemala' : s.municipio_nombre.split(',')[0]);
      const municipality = db.municipios.find(m => {
        const actual = normalizeName(m.nombre_municipio);
        return actual === wanted || actual.includes(wanted) || wanted.includes(actual);
      });
      if (municipality) s.id_municipio = municipality.id_municipio;
    });
    localStorage.setItem('URURAL_PHYSICAL_DATA_VERSION', physicalVersion);
    localStorage.setItem('URURAL_DB_2026', JSON.stringify(db));
  }

  // Garantizar que la tabla de laboratorios exista y esté poblada
  if (!db.laboratorios || !Array.isArray(db.laboratorios)) {
    db.laboratorios = [
      { id_laboratorio: "L-001", no_sede: 1, tipo: "aula_presencial", es_en_sede: true, direccion: "En instalaciones de la sede", municipio_nombre: "Guatemala" },
      { id_laboratorio: "L-002", no_sede: 1, tipo: "lab_ciencias", es_en_sede: false, direccion: "3ra Avenida 4-12 Zona 1 (Alquilado)", municipio_nombre: "Guatemala" },
      { id_laboratorio: "L-003", no_sede: 2, tipo: "lab_artes", es_en_sede: false, direccion: "Calle Real 2-15 (Alquilado)", municipio_nombre: "Mixco" },
      { id_laboratorio: "L-004", no_sede: 3, tipo: "aula_presencial", es_en_sede: true, direccion: "En instalaciones de la sede", municipio_nombre: "Cobán" },
      { id_laboratorio: "L-005", no_sede: 5, tipo: "lab_ciencias", es_en_sede: true, direccion: "En instalaciones de la sede", municipio_nombre: "San Pedro Sacatepéquez" }
    ];
    localStorage.setItem('URURAL_DB_2026', JSON.stringify(db));
  }

  // Las sedes 400+ son categorías académicas/administrativas, no lugares físicos.
  // No deben desaparecer ni quedar inactivas por no tener dirección territorial.
  db.sedes.forEach(s => {
    const isSpecialSede = Number(s.no_sede) >= 400 || s.municipio_nombre === 'No Aplica';
    if (isSpecialSede) {
      s.id_region = null;
      s.id_municipio = null;
      s.es_fisica = false;
      s.activa = true;
    } else if (!s.direccion || s.direccion.trim() === '' || s.direccion === '—') {
      s.activa = false;
      s.es_fisica = false;
    } else if (s.es_fisica !== false) {
      s.es_fisica = true;
    }
  });

  // Separar el nombre base de las notas heredadas entre paréntesis.
  // La nota queda como dato estructurado para filtros, exportaciones y vistas.
  db.sedes.forEach(s => {
    if (!s.nombre_sede_original) s.nombre_sede_original = s.nombre_sede || '';
    const original = String(s.nombre_sede_original);
    const notes = [...original.matchAll(/\(([^)]*)\)/g)].map(match => match[1].trim()).filter(Boolean);
    const noteText = notes.join(' ').toLowerCase();
    s.nombre_sede = original.replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim() || original;
    if (/exonerad/.test(noteText) || s.tipo_sede === 'exonerada') {
      s.condicion_sede = 'Exonerada';
    } else if (/antiguamente|históric/.test(noteText)) {
      s.condicion_sede = 'Histórica';
    } else if (notes.length) {
      s.condicion_sede = notes.join(' / ');
    } else {
      s.condicion_sede = s.condicion_sede || 'Regular';
    }
  });

  // Catálogo territorial canónico: los reportes muestran el nombre oficial
  // y conservan el nombre interno del sistema solamente como alias de búsqueda.
  const municipalityVersion = '2026-08-06-municipality-canonical-v2';
  if (localStorage.getItem('URURAL_MUNICIPALITY_VERSION') !== municipalityVersion) {
    const normalizeMunicipality = value => String(value || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const municipalitiesById = new Map((db.municipios || []).map(m => [String(m.id_municipio), m]));
    const municipalities = db.municipios || [];
    const departmentsById = new Map((db.departamentos || []).map(d => [String(d.id_departamento), d]));

    municipalities.forEach(m => {
      m.nombre_oficial = m.nombre_municipio || m.nombre_alternativo || '';
      m.nombre_sistema = m.nombre_alternativo || m.nombre_municipio || '';
    });

    db.sedes.forEach(s => {
      if (Number(s.no_sede) >= 400 || s.municipio_nombre === 'No Aplica') return;
      let municipality = municipalitiesById.get(String(s.id_municipio));
      if (!municipality) {
        const wanted = normalizeMunicipality(String(s.municipio_nombre || '').split(',')[0]);
        municipality = municipalities.find(m => {
          const names = [m.nombre_oficial, m.nombre_sistema].map(normalizeMunicipality);
          return wanted && names.some(name => name === wanted || name.includes(wanted) || wanted.includes(name));
        });
      }
      if (municipality) {
        s.id_municipio = municipality.id_municipio;
        s.municipio_nombre = municipality.nombre_oficial;
        s.departamento_nombre = municipality.departamento_nombre;
      }
      const resolvedMunicipality = municipalitiesById.get(String(s.id_municipio));
      const department = departmentsById.get(String(resolvedMunicipality?.id_departamento));
      if (department) s.id_region = department.id_region;
    });
    localStorage.setItem('URURAL_MUNICIPALITY_VERSION', municipalityVersion);
  }

  // Estado operativo separado de la existencia física: una sede puede estar
  // activa como oficina o punto de atención aunque no sea una ubicación física
  // incluida en la lista validada de sedes físicas.
  const operationalVersion = '2026-08-06-operational-v1';
  if (window.OPERATIONAL_SEDE_STATUS && localStorage.getItem('URURAL_OPERATIONAL_STATUS_VERSION') !== operationalVersion) {
    const activeSedeIds = new Set(window.OPERATIONAL_SEDE_STATUS.active_sede_ids.map(id => String(id)));
    db.sedes.forEach(s => {
      const isSpecialSede = Number(s.no_sede) >= 400 || s.municipio_nombre === 'No Aplica';
      s.activa = isSpecialSede || activeSedeIds.has(String(s.no_sede));
    });
    localStorage.setItem('URURAL_OPERATIONAL_STATUS_VERSION', operationalVersion);
  }

  localStorage.setItem('URURAL_DB_2026', JSON.stringify(db));

  let currentRegionId = 'ALL';
  let currentTab = 'dashboard';
  // En esta versión local, ALL representa al Administrador Global.
  // El selector de región no sustituye una autenticación real en producción.
  const canManagePersonal = () => currentRegionId === 'ALL' || Number.isFinite(Number(currentRegionId));
  const canEditRegionRecord = regionId => currentRegionId === 'ALL' || Number(regionId) === Number(currentRegionId);
  const formatSedeNo = value => String(value ?? '').replace(/\.0$/, '').padStart(3, '0');

  const exportCatalog = {
    sedes: { label: 'Sedes', columns: ['no_sede','nombre_sede','condicion_sede','municipio_nombre','direccion','tipo_sede','activa','horario_inicio','horario_fin'], get: () => getFilteredSedes() },
    personal: { label: 'Personal', columns: ['id_personal','nombre','tipo','cargo','id_region','correo','celular','dias_descanso'], get: () => getFilteredPersonal() },
    espacios_fisicos: { label: 'Aulas y laboratorios', columns: ['id_laboratorio','no_sede','nombre_espacio','tipo','direccion','es_en_sede','municipio_nombre'], get: () => getFilteredLaboratorios() },
    carreras: { label: 'Carreras', columns: ['id_carrera','nombre_carrera','nivel'], get: () => db.carreras },
    sede_carrera: { label: 'Oferta sede–carrera', columns: ['no_sede','id_carrera','jornada'], get: () => db.sede_carrera },
    regiones: { label: 'Regiones', columns: ['id_region','nombre_region','jefe_id','jefe_nombre','jefe_cargo','tipo_jefe','es_interino'], get: () => db.regiones },
    municipios: { label: 'Municipios', columns: ['id_municipio','id_departamento','departamento_nombre','nombre_oficial','nombre_sistema'], get: () => db.municipios },
    coordinadores: { label: 'Coordinadores y jefaturas', columns: ['id_region','nombre_region','jefe_id','jefe_nombre','jefe_cargo','tipo_jefe','es_interino'], get: () => db.regiones },
    promotores: { label: 'Promotores', columns: ['id_personal','nombre','tipo','id_region','celular','correo','direccion'], get: () => db.personal.filter(p => p.tipo === 'promotor') },
    enlaces: { label: 'Enlaces municipales', columns: ['id_enlace','no_sede','municipio','giro_negocio','direccion','telefono','nombre'], get: () => db.enlaces || [] }
  };
  let personalFilter = 'ALL';
  let sedesFilter = 'ALL';

  // Estado de filtros múltiples y ordenación avanzada por columna (Estilo Excel)
  let sedesColFilters = {
    no_sede: 'ALL',
    nombre_sede: 'ALL',
    municipio: 'ALL',
    direccion: 'ALL',
    secretarios: 'ALL',
    tipo: 'ALL',
    condicion: 'ALL',
    estado: 'ALL'
  };
  let sedesSortCol = 'no_sede';
  let sedesSortOrder = 'ASC'; // 'ASC', 'DESC', 'NONE'

  let personalColFilters = {
    id: 'ALL',
    nombre: 'ALL',
    tipo: 'ALL',
    descanso: 'ALL'
  };
  let personalSortCol = 'id';
  let personalSortOrder = 'ASC';

  let labsColFilters = {
    id_laboratorio: 'ALL',
    no_sede: 'ALL',
    municipio: 'ALL',
    tipo: 'ALL',
    es_en_sede: 'ALL'
  };
  let labsSortCol = 'id_laboratorio';
  let labsSortOrder = 'ASC';

  // Configuración de visualización de columnas (Persistida con tolerancia a fallos)
  let visibleColsSedes = ['no_sede', 'nombre_sede', 'municipio', 'direccion', 'secretarios', 'telefonos', 'correo', 'horario', 'tipo', 'estado'];
  try {
    const cachedSedes = localStorage.getItem('URURAL_COLS_SEDES');
    if (cachedSedes) {
      const parsed = JSON.parse(cachedSedes);
      if (Array.isArray(parsed) && parsed.length > 0) {
        visibleColsSedes = parsed;
      }
    }
  } catch (e) {
    console.error("Error cargando columnas de sedes:", e);
  }

  let visibleColsPersonal = ['id', 'nombre', 'tipo', 'cargo', 'correo', 'celular', 'sedes', 'descanso'];
  try {
    const cachedPersonal = localStorage.getItem('URURAL_COLS_PERSONAL');
    if (cachedPersonal) {
      const parsed = JSON.parse(cachedPersonal);
      if (Array.isArray(parsed) && parsed.length > 0) {
        visibleColsPersonal = parsed;
      }
    }
  } catch (e) {
    console.error("Error cargando columnas de personal:", e);
  }

  function saveState() {
    localStorage.setItem('URURAL_DB_2026', JSON.stringify(db));
  }

  const regionSelector = document.getElementById('regionSelector');
  const navItems = document.querySelectorAll('.nav-item');
  const viewPanels = document.querySelectorAll('.view-panel');
  const searchInput = document.getElementById('searchInput');
  const navJefatura = document.querySelector('.nav-item[data-target="jefatura"]');
  const navOtros = document.querySelector('.nav-item[data-target="otros"]');

  // ===================== INICIALIZACIÓN =====================

  function initRegionSelector() {
    regionSelector.innerHTML = '<option value="ALL">Vista General (Admin Global)</option>';
    db.regiones.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.id_region;
      opt.textContent = `Región ${r.id_region}: ${r.nombre_region}`;
      regionSelector.appendChild(opt);
    });

    regionSelector.addEventListener('change', (e) => {
      currentRegionId = e.target.value;
      const navCarreras = document.getElementById('navCarreras');
      const adminIndicator = document.getElementById('adminIndicator');
      
      if (currentRegionId === 'ALL') {
        if (navJefatura) navJefatura.style.display = 'flex';
        if (navCarreras) navCarreras.style.display = 'flex';
        if (navOtros) navOtros.style.display = 'flex';
        if (adminIndicator) adminIndicator.style.display = 'flex';
      } else {
        if (navJefatura) navJefatura.style.display = 'none';
        if (navCarreras) navCarreras.style.display = 'none';
        if (navOtros) navOtros.style.display = 'none';
        if (adminIndicator) adminIndicator.style.display = 'none';
        if (currentTab === 'jefatura' || currentTab === 'carreras' || currentTab === 'otros') switchTab('dashboard');
      }

      renderCurrentView();
    });

    // Mostrar admin indicator al inicio
    const adminIndicator = document.getElementById('adminIndicator');
    if (adminIndicator) adminIndicator.style.display = 'flex';
  }

  function switchTab(target, filterPreset = null) {
    currentTab = target;
    navItems.forEach(i => {
      i.classList.remove('active');
      if (i.dataset.target === target) i.classList.add('active');
    });

    viewPanels.forEach(p => p.classList.remove('active'));
    const activePanel = document.getElementById(`panel-${target}`);
    if (activePanel) activePanel.classList.add('active');

    if (filterPreset) {
      if (target === 'sedes') {
        sedesFilter = filterPreset;
        updateSedesTabButtons();
      }
      if (target === 'personal') {
        personalFilter = filterPreset;
        updatePersonalTabButtons();
      }
    }

    renderCurrentView();
  }

  function updateSedesTabButtons() {
    document.querySelectorAll('.tab-btn-sede').forEach(b => {
      if (b.dataset.filter === sedesFilter) b.classList.add('active');
      else b.classList.remove('active');
    });
  }

  function updatePersonalTabButtons() {
    document.querySelectorAll('.tab-btn-personal').forEach(b => {
      if (b.dataset.filter === personalFilter) b.classList.add('active');
      else b.classList.remove('active');
    });
  }

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const preset = item.dataset.preset || null;
      switchTab(item.dataset.target, preset);
    });
  });

  function renderCurrentView() {
    populateHeaderFilters();
    switch(currentTab) {
      case 'dashboard':
        renderDashboard();
        break;
      case 'sedes':
        renderSedesTable();
        break;
      case 'personal':
        renderPersonalTable();
        break;
      case 'oferta':
        renderOfertaTable();
        break;
      case 'laboratorios':
        renderLaboratoriosTable();
        break;
      case 'otros':
        if (currentRegionId === 'ALL') renderOtherSedes();
        break;
      case 'referencias':
        renderReferenceViews();
        break;
      case 'jefatura':
        if (currentRegionId === 'ALL') renderJefaturaTable();
        break;
      case 'carreras':
        if (currentRegionId === 'ALL') renderCarrerasMasterTable();
        break;
    }
  }

  // ===================== 1. DASHBOARD =====================

  function renderDashboard() {
    const isGlobal = currentRegionId === 'ALL';
    let sedesRegion = db.sedes;
    let personalRegion = db.personal;

    if (!isGlobal) {
      const regIdNum = parseInt(currentRegionId);
      const deptosRegion = db.departamentos.filter(d => d.id_region === regIdNum).map(d => d.id_departamento);
      const munisRegion = db.municipios.filter(m => deptosRegion.includes(m.id_departamento)).map(m => m.id_municipio);
      
      sedesRegion = db.sedes.filter(s => munisRegion.includes(s.id_municipio));
      personalRegion = db.personal.filter(p => p.id_region === regIdNum);
    }

    // KPIs con animación de conteo
    animateValue('kpi-sedes', sedesRegion.length);
    animateValue('kpi-sedes-activas', sedesRegion.filter(s => s.activa).length);
    animateValue('kpi-personal', personalRegion.length);
    animateValue('kpi-carreras', db.carreras.length);
    renderCoverageDashboard(sedesRegion);

    // Dashboard actions (solo Admin)
    const dashActions = document.getElementById('dashboardActions');
    if (dashActions) {
      dashActions.style.display = isGlobal ? 'flex' : 'none';
    }

    // Resumen regional para el Admin Global
    const adminStatsSection = document.getElementById('adminGlobalStats');
    const adminStatsTbody = document.getElementById('adminStatsTbody');

    if (isGlobal) {
      if (adminStatsSection) adminStatsSection.style.display = 'block';
      if (adminStatsTbody) {
        adminStatsTbody.innerHTML = '';

        let totalGlobalSedes = 0;
        let totalGlobalActivas = 0;
        let totalGlobalPersonal = 0;

        db.regiones.forEach(r => {
          const deptos = db.departamentos.filter(d => d.id_region === r.id_region).map(d => d.id_departamento);
          const munis = db.municipios.filter(m => deptos.includes(m.id_departamento)).map(m => m.id_municipio);
          const sedesReg = db.sedes.filter(s => munis.includes(s.id_municipio));
          
          const totalSedes = sedesReg.length;
          const activas = sedesReg.filter(s => s.activa).length;
          const inactivas = totalSedes - activas;
          const totalPers = db.personal.filter(p => p.id_region === r.id_region).length;

          totalGlobalSedes += totalSedes;
          totalGlobalActivas += activas;
          totalGlobalPersonal += totalPers;
          
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td><span class="stat-highlight">${r.id_region}</span></td>
            <td style="font-weight:600; color:var(--text-main);">${r.nombre_region}</td>
            <td style="font-weight:700; font-size:15px;">${totalSedes}</td>
            <td><span class="badge badge-titular">${activas}</span></td>
            <td><span class="badge badge-interino">${inactivas}</span></td>
            <td style="font-weight:600;">${totalPers}</td>
            <td style="font-size:12px; font-weight:600; color:var(--primary);">${r.jefe_nombre || '<span style="color:var(--text-dim);">Sin Coordinador</span>'}</td>
            <td>
              <button class="btn btn-outline btn-goto-region" data-region="${r.id_region}" style="padding:4px 10px; font-size:11px;">
                ${svgIcon('eye', 13)} Ver Región
              </button>
            </td>
          `;
          adminStatsTbody.appendChild(tr);
        });

        // Fila de totales
        const trTotal = document.createElement('tr');
        trTotal.style.background = 'var(--table-header-bg)';
        trTotal.style.fontWeight = '700';
        trTotal.innerHTML = `
          <td colspan="2" style="font-weight:800; color:var(--primary); font-size:13px;">TOTALES INSTITUCIONALES</td>
          <td style="font-weight:800; font-size:16px; color:var(--primary);">${totalGlobalSedes}</td>
          <td><span class="badge badge-titular" style="font-size:12px;">${totalGlobalActivas}</span></td>
          <td><span class="badge badge-interino" style="font-size:12px;">${totalGlobalSedes - totalGlobalActivas}</span></td>
          <td style="font-weight:800; font-size:16px; color:var(--accent-gold);">${totalGlobalPersonal}</td>
          <td colspan="2"></td>
        `;
        adminStatsTbody.appendChild(trTotal);

        // Event listeners para botones "Ver Región"
        adminStatsTbody.querySelectorAll('.btn-goto-region').forEach(btn => {
          btn.addEventListener('click', () => {
            regionSelector.value = btn.dataset.region;
            regionSelector.dispatchEvent(new Event('change'));
          });
        });
      }
    } else {
      if (adminStatsSection) adminStatsSection.style.display = 'none';
    }

    // Boss Banner
    const bossBanner = document.getElementById('bossBanner');
    if (isGlobal) {
      bossBanner.classList.remove('interino');
      document.getElementById('bossBannerSubtitle').textContent = "PANEL DE CONTROL GENERAL — ADMINISTRADOR DE SISTEMA";
      document.getElementById('bossName').textContent = "Administración Central URURAL";
      document.getElementById('bossBadge').className = "badge badge-titular";
      document.getElementById('bossBadge').textContent = "ADMIN GLOBAL";
      document.getElementById('bossContact').textContent = "Supervisión total de las 14 regiones operativas.";
    } else {
      const reg = db.regiones.find(r => r.id_region === parseInt(currentRegionId));
      if (reg) {
        document.getElementById('bossBannerSubtitle').textContent = `JEFATURA DE REGIÓN ${reg.id_region} — ${reg.nombre_region.toUpperCase()}`;
        document.getElementById('bossName').textContent = reg.jefe_nombre || "Sin Asignar";
        
        const badge = document.getElementById('bossBadge');
        if (reg.es_interino) {
          bossBanner.classList.add('interino');
          badge.className = "badge badge-interino";
          badge.textContent = "JEFE INTERINO";
        } else {
          bossBanner.classList.remove('interino');
          badge.className = "badge badge-titular";
          badge.textContent = "COORDINADOR TITULAR";
        }
        
        document.getElementById('bossContact').textContent = `Cargo: ${reg.jefe_cargo || 'N/A'}`;
      }
    }
  }

  // Animación de conteo para los KPIs
  function animateValue(id, end) {
    const el = document.getElementById(id);
    if (!el) return;
    const current = parseInt(el.textContent) || 0;
    if (current === end) return;
    
    const duration = 400;
    const steps = 20;
    const increment = (end - current) / steps;
    let step = 0;
    
    const timer = setInterval(() => {
      step++;
      el.textContent = Math.round(current + increment * step);
      if (step >= steps) {
        el.textContent = end;
        clearInterval(timer);
      }
    }, duration / steps);
  }

  // ===================== AUXILIARES DE FILTRADO =====================

  // Motor de ordenamiento y filtrado tipo Excel
  function applyFiltersAndSort(list, colFilters, sortCol, sortOrder, isSedesTable = false, isPersonalTable = false, isLabsTable = false) {
    let filtered = [...list];

    // 1. Aplicar cada filtro activo de columna
    for (const [col, val] of Object.entries(colFilters)) {
      if (!val || val === 'ALL') continue;

      filtered = filtered.filter(item => {
        const itemVal = getItemValueForCol(item, col, isSedesTable, isPersonalTable, isLabsTable);
        
        if (val === 'FILTER_EMPTY') {
          return !itemVal || itemVal.toString().trim() === '' || itemVal.toString() === '—';
        }
        if (val === 'FILTER_NOT_EMPTY') {
          return itemVal && itemVal.toString().trim() !== '' && itemVal.toString() !== '—';
        }
        // Saltar valores de ordenamiento que están en el select de filtros
        if (val === 'SORT_ASC' || val === 'SORT_DESC') {
          return true;
        }

        // Casos particulares de badges
        if (isSedesTable && col === 'estado') {
          return (val === 'activa') ? item.activa : !item.activa;
        }
        if (isLabsTable && col === 'es_en_sede') {
          return (val === 'interno') ? item.es_en_sede : !item.es_en_sede;
        }

        return itemVal && itemVal.toString().toLowerCase() === val.toLowerCase();
      });
    }

    // 2. Aplicar ordenamiento
    if (sortCol && sortOrder && sortOrder !== 'NONE') {
      filtered.sort((a, b) => {
        let valA = getItemValueForCol(a, sortCol, isSedesTable, isPersonalTable, isLabsTable);
        let valB = getItemValueForCol(b, sortCol, isSedesTable, isPersonalTable, isLabsTable);

        // Numéricos
        const numA = parseFloat(valA);
        const numB = parseFloat(valB);
        if (!isNaN(numA) && !isNaN(numB)) {
          return sortOrder === 'ASC' ? numA - numB : numB - numA;
        }

        // Texto
        const strA = (valA || '').toString().toLowerCase().trim();
        const strB = (valB || '').toString().toLowerCase().trim();

        if (strA < strB) return sortOrder === 'ASC' ? -1 : 1;
        if (strA > strB) return sortOrder === 'ASC' ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }

  function getItemValueForCol(item, col, isSedes, isPersonal, isLabs) {
    if (isSedes) {
      if (col === 'no_sede') return item.no_sede;
      if (col === 'nombre_sede') return item.nombre_sede;
      if (col === 'municipio') return item.municipio_nombre;
      if (col === 'direccion') return item.direccion;
      if (col === 'tipo') return item.tipo_sede;
      if (col === 'condicion') return item.condicion_sede;
      if (col === 'estado') return item.activa ? 'activa' : 'inactiva';
      if (col === 'secretarios') {
        const secretarios = db.personal.filter(p => p.sede_ids && p.sede_ids.includes(item.no_sede) && p.tipo.includes('secretario'));
        return secretarios.map(sc => sc.nombre).join(', ');
      }
    }
    if (isPersonal) {
      if (col === 'id') return item.id;
      if (col === 'nombre') return item.nombre;
      if (col === 'tipo') return item.tipo;
      if (col === 'descanso') return item.dias_descanso;
    }
    if (isLabs) {
      if (col === 'id_laboratorio') return item.id_laboratorio;
      if (col === 'no_sede') return item.no_sede;
      if (col === 'municipio') return item.municipio_nombre;
      if (col === 'tipo') return item.tipo;
      if (col === 'es_en_sede') return item.es_en_sede ? 'interno' : 'externo';
    }
    return '';
  }

  function getFilteredSedes() {
    let list = db.sedes;
    if (currentRegionId !== 'ALL') {
      const regIdNum = parseInt(currentRegionId);
      const deptosRegion = db.departamentos.filter(d => d.id_region === regIdNum).map(d => d.id_departamento);
      const munisRegion = db.municipios.filter(m => deptosRegion.includes(m.id_departamento)).map(m => m.id_municipio);
      list = list.filter(s => munisRegion.includes(s.id_municipio));
    }

    if (sedesFilter === 'ACTIVAS') list = list.filter(s => s.activa);
    if (sedesFilter === 'INACTIVAS') list = list.filter(s => !s.activa);
    if (sedesFilter === 'FISICAS') list = list.filter(s => s.es_fisica);
    if (sedesFilter === 'PROPIAS') list = list.filter(s => s.tipo_sede === 'propia');
    if (sedesFilter === 'ALQUILER') list = list.filter(s => s.tipo_sede === 'alquiler');
    if (sedesFilter === 'EXONERADAS') list = list.filter(s => s.condicion_sede === 'Exonerada' || s.tipo_sede === 'exonerada');

    // Aplicar filtros dinámicos de columna y ordenación
    list = applyFiltersAndSort(list, sedesColFilters, sedesSortCol, sedesSortOrder, true, false, false);

    const term = searchInput.value.toLowerCase().trim();
    if (term) {
      list = list.filter(s => s.nombre_sede.toLowerCase().includes(term) || s.direccion.toLowerCase().includes(term) || s.municipio_nombre.toLowerCase().includes(term));
    }
    return list;
  }

  function getFilteredPersonal() {
    let list = db.personal;
    if (currentRegionId !== 'ALL') {
      list = list.filter(p => p.id_region === parseInt(currentRegionId));
    }

    if (personalFilter !== 'ALL') {
      if (personalFilter === 'SECRETARIOS') {
        list = list.filter(p => p.tipo.includes('secretario'));
      } else if (personalFilter === 'MANTENIMIENTO') {
        list = list.filter(p => p.tipo === 'mantenimiento' || p.tipo === 'conserje');
      } else {
        list = list.filter(p => p.tipo === personalFilter);
      }
    }

    // Aplicar filtros dinámicos de columna y ordenación
    list = applyFiltersAndSort(list, personalColFilters, personalSortCol, personalSortOrder, false, true, false);

    const term = searchInput.value.toLowerCase().trim();
    if (term) {
      list = list.filter(p => p.nombre.toLowerCase().includes(term) || p.cargo.toLowerCase().includes(term) || (p.correo && p.correo.toLowerCase().includes(term)));
    }
    return list;
  }

  // Formatear tipo de personal de forma legible
  function formatTipo(tipo) {
    const map = {
      'secretario_municipal': 'Secretario Municipal',
      'secretario_departamental': 'Secretario Departamental',
      'promotor': 'Promotor',
      'docente': 'Docente',
      'mantenimiento': 'Mantenimiento',
      'conserje': 'Conserje',
      'guardian': 'Guardián',
      'enlace_municipal': 'Enlace Municipal',
      'coordinador': 'Coordinador'
    };
    return map[tipo] || tipo;
  }

  // Formatear tipo de sede legible
  function formatTipoSede(tipo) {
    const map = {
      'alquiler': 'Alquiler',
      'propia': 'Propia',
      'exonerada': 'Exonerada',
      'lab_presencial': 'Lab. Presencial'
    };
    return map[tipo] || tipo;
  }

  // Color del badge de tipo
  function tipoBadgeClass(tipo) {
    if (tipo.includes('secretario')) return 'badge-es';
    if (tipo === 'promotor') return 'badge-sab';
    if (tipo === 'docente') return 'badge-dom';
    if (tipo === 'coordinador') return 'badge-titular';
    return '';
  }

  function renderCoverageDashboard(sedesRegion) {
    const active = sedesRegion.filter(s => s.activa);
    const physical = sedesRegion.filter(s => s.es_fisica);
    const exonerated = sedesRegion.filter(s => s.condicion_sede === 'Exonerada' || s.tipo_sede === 'exonerada');
    const municipalities = new Set(active.map(s => s.id_municipio).filter(Boolean));
    const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    setText('coverageActive', active.length);
    setText('coveragePhysical', physical.length);
    setText('coverageExonerated', exonerated.length);
    setText('coverageMunicipalities', municipalities.size);

    const map = document.getElementById('coverageMap');
    if (!map) return;
    const parseCoord = value => {
      const text = String(value || '').replace(',', '.');
      const n = parseFloat(text);
      if (!Number.isFinite(n)) return null;
      return /\b(W|O|Oeste|West)\b/i.test(text) ? -Math.abs(n) : /\b(S|Sur|South)\b/i.test(text) ? -Math.abs(n) : n;
    };
    const coords = new Map((db.municipios || []).map(m => [String(m.id_municipio), { lat: parseCoord(m.latitud), lon: parseCoord(m.longitud) }]));
    const points = active.map(s => ({ sede: s, coord: coords.get(String(s.id_municipio)) })).filter(p => p.coord?.lat != null && p.coord?.lon != null);
    const mapFeatures = window.GUATEMALA_DEPARTAMENTOS?.features || [];
    const mapCoordinates = mapFeatures.flatMap(feature => feature.geometry.coordinates).flat();
    const mapLongitudes = mapCoordinates.map(point => point[0]);
    const mapLatitudes = mapCoordinates.map(point => point[1]);
    const mapMinLon = Math.min(...mapLongitudes, -92.3);
    const mapMaxLon = Math.max(...mapLongitudes, -88.0);
    const mapMinLat = Math.min(...mapLatitudes, 13.7);
    const mapMaxLat = Math.max(...mapLatitudes, 18.6);
    const toX = lon => 4 + ((lon - mapMinLon) / (mapMaxLon - mapMinLon)) * 92;
    const toY = lat => 96 - ((lat - mapMinLat) / (mapMaxLat - mapMinLat)) * 92;
    const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const departmentName = feature => String(feature.properties?.Depto || '');
    const normalizeDepartment = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const activeByDepartment = new Map();
    active.forEach(s => {
      const municipality = db.municipios.find(m => String(m.id_municipio) === String(s.id_municipio));
      if (municipality) activeByDepartment.set(municipality.departamento_nombre, (activeByDepartment.get(municipality.departamento_nombre) || 0) + 1);
    });
    const maxDepartmentCount = Math.max(...activeByDepartment.values(), 1);
    const pathForRing = ring => ring.map((point, index) => `${index ? 'L' : 'M'}${toX(point[0]).toFixed(2)} ${toY(point[1]).toFixed(2)}`).join(' ') + 'Z';
    const departments = mapFeatures.map(feature => {
      const name = departmentName(feature);
      const count = [...activeByDepartment.entries()].find(([key]) => normalizeDepartment(key) === normalizeDepartment(name))?.[1] || 0;
      const fillLevel = count ? Math.round(18 + (count / maxDepartmentCount) * 48) : 8;
      const d = feature.geometry.coordinates.map(pathForRing).join(' ');
      const opacity = (0.28 + (fillLevel / 100) * 0.55).toFixed(2);
      return `<path class="coverage-department" style="fill-opacity:${opacity}" d="${d}"><title>${escape(name)}: ${count} sedes activas</title></path>`;
    }).join('');
    const dots = points.map(({ sede, coord }) => {
      const x = toX(coord.lon), y = toY(coord.lat);
      const color = sede.condicion_sede === 'Exonerada' || sede.tipo_sede === 'exonerada' ? 'gold' : 'green';
      return `<g class="coverage-point ${color}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><title>Sede ${formatSedeNo(sede.no_sede)} — ${escape(sede.nombre_sede)} (${escape(sede.municipio_nombre)})</title><circle r="2.15"></circle><circle class="coverage-point-core" r="0.8"></circle></g>`;
    }).join('');
    map.innerHTML = `<rect class="coverage-map-bg" x="0" y="0" width="100" height="100"></rect>${departments}${dots}`;
    const hint = document.getElementById('coverageMapHint');
    if (hint) hint.textContent = `${points.length} sedes ubicadas por municipio; ${active.length - points.length} sin coordenadas geográficas.`;

    const regionCounts = new Map();
    active.forEach(s => {
      const dept = db.municipios.find(m => String(m.id_municipio) === String(s.id_municipio));
      const regionId = db.departamentos.find(d => d.id_departamento === dept?.id_departamento)?.id_region;
      const region = db.regiones.find(r => r.id_region === regionId);
      const key = region?.nombre_region || 'Sin región asignada';
      regionCounts.set(key, (regionCounts.get(key) || 0) + 1);
    });
    const ranked = [...regionCounts.entries()].sort((a, b) => b[1] - a[1]);
    const max = ranked[0]?.[1] || 1;
    const insights = document.getElementById('coverageInsights');
    if (insights) insights.innerHTML = ranked.length ? ranked.map(([name, count]) => `<div class="coverage-insight-row"><div class="coverage-insight-label"><span>${escape(name)}</span><strong>${count}</strong></div><div class="coverage-bar"><span style="width:${Math.round((count / max) * 100)}%"></span></div></div>`).join('') : '<p class="muted">No hay sedes activas con región identificada.</p>';
  }

  // ===================== 2. TABLA DE SEDES =====================

  function renderOtherSedes() {
    const tbody = document.getElementById('otrosTbody');
    const counter = document.getElementById('otrosCount');
    if (!tbody) return;
    const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const list = db.sedes.filter(s => Number(s.no_sede) >= 400 || s.municipio_nombre === 'No Aplica').sort((a, b) => Number(a.no_sede) - Number(b.no_sede));
    const activeCount = list.filter(s => s.activa).length;
    if (counter) counter.textContent = `${list.length} sin región · ${activeCount} activas · ${list.length - activeCount} inactivas`;
    tbody.innerHTML = list.length ? list.map(s => `
      <tr>
        <td><strong class="sede-code">${formatSedeNo(s.no_sede)}</strong></td>
        <td><strong>${escape(s.nombre_sede)}</strong></td>
        <td>${escape(s.municipio_nombre || 'No asignado')}</td>
        <td>${escape(s.departamento_nombre || 'No asignado')}</td>
        <td><span class="badge ${s.activa ? 'badge-titular' : 'badge-interino'}">${s.activa ? 'Activa' : 'Inactiva'}</span></td>
        <td><span class="condition-badge">${escape(s.condicion_sede || 'Regular')}</span></td>
        <td class="other-observation">${escape(s.observaciones || 'Pendiente de clasificación territorial.')}</td>
      </tr>`).join('') : '<tr><td colspan="7" class="empty-state">No hay sedes sin región asignada.</td></tr>';
    if (list.length) {
      tbody.querySelectorAll('tr').forEach((row, index) => {
        const sede = list[index];
        const cell = row.insertCell(-1);
        cell.innerHTML = `<button class="btn btn-outline btn-edit-sede" data-id="${sede.no_sede}" style="padding:4px 10px; font-size:11px;">${svgIcon('edit', 12)} Editar</button>`;
      });
      tbody.querySelectorAll('.btn-edit-sede').forEach(btn => {
        btn.addEventListener('click', () => openEditSedeModal(parseInt(btn.dataset.id)));
      });
    }
  }

  function renderSedesTable() {
    const tbody = document.getElementById('sedesTbody');
    tbody.innerHTML = '';

    const list = getFilteredSedes();
    const filterLabel = sedesFilter === 'ALL' ? 'todas' : sedesFilter.toLowerCase();
    document.getElementById('sedesCount').textContent = `Mostrando ${list.length} sedes — Filtro: ${filterLabel}`;

    // Solo el Admin Global puede agregar nuevas sedes
    const btnNuevaSede = document.getElementById('btnNuevaSede');
    if (btnNuevaSede) {
      btnNuevaSede.style.display = (currentRegionId === 'ALL') ? 'inline-flex' : 'none';
    }

    const isGlobal = currentRegionId === 'ALL';

    if (list.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td colspan="12" style="text-align:center; padding:40px; color:var(--text-dim); font-size:14px;">No se encontraron sedes con el filtro actual.</td>`;
      tbody.appendChild(tr);
      return;
    }

    list.forEach(s => {
      const secretarios = db.personal.filter(p => p.sede_ids && p.sede_ids.includes(s.no_sede) && p.tipo.includes('secretario'));
      const secNames = secretarios.length > 0
        ? `<div class="secretary-chips">${secretarios.map(sc => `<span class="secretary-chip">${sc.nombre}</span>`).join('')}</div>`
        : '<span class="secretary-empty">Sin asignar</span>';

      // El Admin Global tiene botón de Eliminar
      const actionHtml = isGlobal
        ? `<button class="btn btn-outline btn-edit-sede" data-id="${s.no_sede}" style="padding:4px 10px; font-size:11px; margin-right:6px;">${svgIcon('edit', 12)} Editar</button>
           <button class="btn btn-danger btn-delete-sede" data-id="${s.no_sede}" style="padding:4px 10px; font-size:11px;">${svgIcon('trash', 12)}</button>`
        : `<button class="btn btn-outline btn-edit-sede" data-id="${s.no_sede}" style="padding:4px 10px; font-size:11px;">${svgIcon('edit', 12)} Editar</button>`;

      // Obtener laboratorios asociados a la sede
      const laboratoriosSede = db.laboratorios ? db.laboratorios.filter(l => l.no_sede === s.no_sede) : [];
      let labsBadgeHtml = '';
      if (laboratoriosSede.length > 0) {
        labsBadgeHtml = '<div style="margin-top: 6px; display:flex; gap:4px; flex-wrap:wrap;">';
        laboratoriosSede.forEach(l => {
          let icon = svgIcon('book', 11);
          let title = 'Aula Presencial';
          if (l.tipo === 'lab_artes') { icon = svgIcon('book', 11); title = 'Lab. Artes'; }
          if (l.tipo === 'lab_ciencias') { icon = svgIcon('lab', 11); title = 'Lab. Ciencias'; }
          
          if (!l.es_en_sede) {
            labsBadgeHtml += `<span class="tag tooltip" data-tip="${title} (Externo alquilado: ${l.direccion})" style="font-size:9px; padding:1px 5px; background-color:#fffbeb; color:#d97706; border-color:#fde68a;">${icon} Externo</span>`;
          } else {
            labsBadgeHtml += `<span class="tag tooltip" data-tip="${title} (Instalación física propia)" style="font-size:9px; padding:1px 5px; background-color:#ecfdf5; color:#059669; border-color:#a7f3d0;">${icon} Propio</span>`;
          }
        });
        labsBadgeHtml += '</div>';
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="col-no_sede" style="font-weight:700; color:var(--primary-color);">${formatSedeNo(s.no_sede)}</td>
        <td class="col-nombre_sede">
          <div style="font-weight:600; color:var(--text-primary);">${s.nombre_sede}</div>
          ${labsBadgeHtml}
        </td>
        <td class="col-municipio">${s.municipio_nombre}</td>
        <td class="col-direccion" style="font-size:12px; max-width:200px;">${s.direccion || '<span style="color:var(--text-muted);">—</span>'}</td>
        <td class="col-secretarios">${secNames}</td>
        <td class="col-telefonos" style="font-size:12px;">${s.telefono_planta || '—'} ${s.telefono_secundario ? '<br>' + s.telefono_secundario : ''}</td>
        <td class="col-correo" style="font-size:12px;">${s.correo || '—'}</td>
        <td class="col-horario" style="font-size:12px; white-space:nowrap;">${s.horario_inicio} - ${s.horario_fin}</td>
        <td class="col-tipo"><span class="tag">${formatTipoSede(s.tipo_sede)}</span></td>
        <td class="col-condicion"><span class="tag ${s.condicion_sede === 'Exonerada' ? 'tag-warning' : ''}">${s.condicion_sede || 'Regular'}</span></td>
        <td class="col-estado"><span class="badge ${s.activa ? 'badge-titular' : 'badge-interino'}">${s.activa ? 'Activa' : 'Inactiva'}</span></td>
        <td style="white-space:nowrap;">${actionHtml}</td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.btn-edit-sede').forEach(btn => {
      btn.addEventListener('click', () => openEditSedeModal(parseInt(btn.dataset.id)));
    });

    tbody.querySelectorAll('.btn-delete-sede').forEach(btn => {
      btn.addEventListener('click', () => eliminarSede(parseInt(btn.dataset.id)));
    });

    applyColumnVisibility();
  }

  function eliminarSede(noSede) {
    const s = db.sedes.find(x => x.no_sede === noSede);
    if (!s) return;
    if (confirm(`¿Está seguro de que desea eliminar permanentemente la sede "${s.nombre_sede}" (Código ${noSede})?\n\nEsta acción no se puede deshacer.`)) {
      db.sedes = db.sedes.filter(x => x.no_sede !== noSede);
      // Limpiar de personal
      db.personal.forEach(p => {
        if (p.sede_ids) {
          p.sede_ids = p.sede_ids.filter(sid => sid !== noSede);
        }
      });
      // Limpiar de oferta
      db.sede_carrera = db.sede_carrera.filter(sc => sc.no_sede !== noSede);
      saveState();
      renderCurrentView();
    }
  }

  // ===================== 3. TABLA DE PERSONAL =====================

  function renderPersonalTable() {
    const tbody = document.getElementById('personalTbody');
    tbody.innerHTML = '';

    const list = getFilteredPersonal();
    const filterLabel = personalFilter === 'ALL' ? 'todos los roles' : personalFilter.toLowerCase();
    document.getElementById('personalCount').textContent = `Mostrando ${list.length} miembros — Filtro: ${filterLabel}`;

    // Solo el Admin Global puede agregar nuevo personal
    const btnNuevoPersonal = document.getElementById('btnNuevoPersonal');
    if (btnNuevoPersonal) {
      btnNuevoPersonal.style.display = 'inline-flex';
    }

    // Botón eliminar (solo Admin)
    const btnEliminar = document.getElementById('btnEliminarPersonal');
    if (btnEliminar) {
      btnEliminar.style.display = (currentRegionId === 'ALL') ? 'inline-flex' : 'none';
    }

    const isGlobal = currentRegionId === 'ALL';

    if (list.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td colspan="9" style="text-align:center; padding:40px; color:var(--text-dim); font-size:14px;">No se encontró personal con el filtro actual.</td>`;
      tbody.appendChild(tr);
      return;
    }

    list.forEach(p => {
      let sedesTxt = '<span style="color:var(--text-dim); font-style:italic;">Sin asignar</span>';
      if (p.sede_ids && p.sede_ids.length > 0) {
        const sedesObj = db.sedes.filter(s => p.sede_ids.includes(s.no_sede));
        sedesTxt = sedesObj.map(s => `<span class="tag" style="margin:1px 2px; font-size:10px;">${formatSedeNo(s.no_sede)} ${s.nombre_sede}</span>`).join(' ');
      }

      const actionHtml = isGlobal
        ? `<button class="btn btn-outline btn-edit-personal" data-id="${p.id_personal}" style="padding:4px 10px; font-size:11px; margin-right:6px;">${svgIcon('edit', 12)} Editar</button>
           <button class="btn btn-danger btn-delete-personal" data-id="${p.id_personal}" style="padding:4px 10px; font-size:11px;">${svgIcon('trash', 12)}</button>`
        : `<button class="btn btn-outline btn-edit-personal" data-id="${p.id_personal}" style="padding:4px 10px; font-size:11px;">${svgIcon('edit', 12)} Editar</button>`;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="col-id" style="font-weight:700; color:var(--warning-text); font-size:11px;">${p.id_personal}</td>
        <td class="col-nombre" style="font-weight:600; color:var(--text-primary);">${p.nombre}</td>
        <td class="col-tipo"><span class="badge ${tipoBadgeClass(p.tipo)}" style="font-size:10px;">${formatTipo(p.tipo)}</span></td>
        <td class="col-cargo" style="font-size:12px;">${p.cargo}</td>
        <td class="col-correo" style="font-size:12px;">${p.correo || '—'}</td>
        <td class="col-celular" style="font-size:12px; white-space:nowrap;">${p.celular || '—'}</td>
        <td class="col-sedes" style="font-size:11px;">${sedesTxt}</td>
        <td class="col-descanso" style="font-size:12px;">${p.dias_descanso || '—'}</td>
        <td style="white-space:nowrap;">${actionHtml}</td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.btn-edit-personal').forEach(btn => {
      btn.addEventListener('click', () => openEditPersonalModal(btn.dataset.id));
    });

    if (!canManagePersonal()) {
      tbody.querySelectorAll('.btn-edit-personal').forEach(btn => {
        const locked = document.createElement('span');
        locked.textContent = 'Solo Admin';
        locked.style.cssText = 'font-size:11px;color:var(--text-muted);';
        btn.replaceWith(locked);
      });
    }

    tbody.querySelectorAll('.btn-delete-personal').forEach(btn => {
      btn.addEventListener('click', () => eliminarPersonal(btn.dataset.id));
    });

    applyColumnVisibility();
  }

  function eliminarPersonal(pid) {
    if (!canManagePersonal()) {
      alert('Solo el Administrador Global puede eliminar personal.');
      return;
    }
    const p = db.personal.find(x => x.id_personal === pid);
    if (!p) return;
    if (confirm(`¿Está seguro de que desea eliminar permanentemente a "${p.nombre}"?\n\nEsta acción no se puede deshacer.`)) {
      db.personal = db.personal.filter(x => x.id_personal !== pid);
      saveState();
      renderCurrentView();
    }
  }

  // ===================== 4. OFERTA ACADÉMICA EN TARJETAS =====================

  function renderOfertaTable() {
    const grid = document.getElementById('ofertaGrid');
    const emptyState = document.getElementById('ofertaEmpty');
    if (!grid) return;
    grid.innerHTML = '';

    const list = getFilteredSedes().filter(s => s.activa);

    if (list.length === 0) {
      if (emptyState) emptyState.style.display = 'flex';
      document.getElementById('ofertaCount').textContent = 'Sin sedes activas en esta región.';
      return;
    } else {
      if (emptyState) emptyState.style.display = 'none';
    }

    list.forEach(s => {
      const ofertasSede = db.sede_carrera.filter(sc => sc.no_sede === s.no_sede);
      let entreSemanaList = [];
      let sabadoList = [];
      let domingoList = [];

      ofertasSede.forEach(of => {
        const car = db.carreras.find(c => c.id_carrera === of.id_carrera);
        if (car) {
          if (of.jornada === 'entre_semana') entreSemanaList.push(car.nombre_carrera);
          if (of.jornada === 'sabado') sabadoList.push(car.nombre_carrera);
          if (of.jornada === 'domingo') domingoList.push(car.nombre_carrera);
        }
      });

      const totalCarreras = entreSemanaList.length + sabadoList.length + domingoList.length;
      const card = document.createElement('div');
      card.className = 'oferta-card';
      
      // Crear contenido de jornadas
      let esHtml = entreSemanaList.length > 0 
        ? entreSemanaList.map(c => `<span class="oferta-carrera-badge badge-es">${c}</span>`).join('')
        : '<span style="font-size:11px; color:var(--text-dim); font-style:italic;">Sin oferta</span>';

      let sabHtml = sabadoList.length > 0 
        ? sabadoList.map(c => `<span class="oferta-carrera-badge badge-sab">${c}</span>`).join('')
        : '<span style="font-size:11px; color:var(--text-dim); font-style:italic;">Sin oferta</span>';

      let domHtml = domingoList.length > 0 
        ? domingoList.map(c => `<span class="oferta-carrera-badge badge-dom">${c}</span>`).join('')
        : '<span style="font-size:11px; color:var(--text-dim); font-style:italic;">Sin oferta</span>';

      card.innerHTML = `
        <div>
          <div class="oferta-card-header">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div class="sede-code">Sede ${formatSedeNo(s.no_sede)}</div>
              <span class="badge badge-titular" style="font-size:9px; padding:2px 6px;">${totalCarreras} carrera${totalCarreras !== 1 ? 's' : ''}</span>
            </div>
            <div class="sede-name">${s.nombre_sede}</div>
            <div class="sede-muni">${svgIcon('pin', 13)} ${s.municipio_nombre}</div>
          </div>
          
          <div class="oferta-jornada-section">
            <div class="oferta-jornada-title" style="color:#1e40af;">${svgIcon('calendar', 13)} Entre Semana</div>
            <div class="oferta-carrera-list">${esHtml}</div>
          </div>

          <div class="oferta-jornada-section">
            <div class="oferta-jornada-title" style="color:#92400e;">${svgIcon('calendar', 13)} Sábado</div>
            <div class="oferta-carrera-list">${sabHtml}</div>
          </div>

          <div class="oferta-jornada-section">
            <div class="oferta-jornada-title" style="color:#065f46;">${svgIcon('calendar', 13)} Domingo</div>
            <div class="oferta-carrera-list">${domHtml}</div>
          </div>
        </div>
        
        <div style="margin-top:16px; border-top:1px solid var(--border-color); padding-top:12px; display:flex; justify-content:flex-end;">
          <button class="btn btn-outline btn-edit-oferta" data-id="${s.no_sede}" style="padding:6px 12px; font-size:12px;">${svgIcon('edit', 12)} Editar Oferta</button>
        </div>
      `;
      grid.appendChild(card);
    });

    grid.querySelectorAll('.btn-edit-oferta').forEach(btn => {
      btn.addEventListener('click', () => openEditOfertaSedeModal(parseInt(btn.dataset.id)));
    });

    document.getElementById('ofertaCount').textContent = `Total: ${list.length} sedes activas con oferta académica desglosada`;
  }

  // ===================== 5. TABLA DE JEFATURA & PERMISOS =====================

  function renderJefaturaTable() {
    const tbody = document.getElementById('jefaturaTbody');
    tbody.innerHTML = '';

    db.regiones.forEach(r => {
      const candidatos = db.personal.filter(p => p.id_region === r.id_region && (p.tipo === 'coordinador' || p.tipo === 'secretario_departamental'));

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span class="stat-highlight">${r.id_region}</span></td>
        <td style="font-weight:600; color:var(--text-main);">${r.nombre_region}</td>
        <td style="font-size:13px; font-weight:600;">${r.jefe_nombre || '<span style="color:var(--text-dim); font-style:italic;">Sin Asignar</span>'}</td>
        <td><span class="badge ${r.es_interino ? 'badge-interino' : 'badge-titular'}">${r.es_interino ? 'Jefe Interino' : 'Coordinador Titular'}</span></td>
        <td>
          <select class="form-control select-jefe" data-region="${r.id_region}" style="width:280px; font-size:12px; padding:6px 10px;">
            <option value="">— Seleccionar Jefe —</option>
            ${candidatos.map(c => `<option value="${c.id_personal}" ${c.id_personal === r.jefe_id ? 'selected' : ''}>${c.nombre} (${formatTipo(c.tipo)})</option>`).join('')}
          </select>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.select-jefe').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const regId = parseInt(sel.dataset.region);
        const newJefeId = sel.value;
        const reg = db.regiones.find(r => r.id_region === regId);
        const p = db.personal.find(x => x.id_personal === newJefeId);

        if (reg && p) {
          reg.jefe_id = p.id_personal;
          reg.jefe_nombre = p.nombre;
          reg.jefe_cargo = p.cargo;
          reg.es_interino = (p.tipo !== 'coordinador');
          reg.tipo_jefe = p.tipo;

          saveState();
          renderCurrentView();
        }
      });
    });
  }

  // ===================== MODALES =====================

  const modalSede = document.getElementById('modalSede');
  const modalPersonal = document.getElementById('modalPersonal');

  function getRegionContext() {
    if (currentRegionId === 'ALL') return null;
    return parseInt(currentRegionId);
  }

  function getRegionOfSede(noSede) {
    const s = db.sedes.find(x => x.no_sede === noSede);
    if (!s) return null;
    const muni = db.municipios.find(m => m.id_municipio === s.id_municipio);
    if (!muni) return null;
    const depto = db.departamentos.find(d => d.id_departamento === muni.id_departamento);
    if (!depto) return null;
    return depto.id_region;
  }

  // --- MODAL SEDE ---
  function openSedeModal(noSede = null) {
    const isNew = (noSede === null);
    if (!isNew && currentRegionId !== 'ALL' && getRegionOfSede(noSede) !== Number(currentRegionId)) {
      alert('Solo puede editar sedes de su propia region.');
      return;
    }
    document.getElementById('sedeModalTitle').textContent = isNew ? 'Agregar Nueva Sede' : 'Editar Sede';
    document.getElementById('editSedeNo').textContent = isNew ? '(Nuevo Registro)' : 'Sede ' + noSede;
    
    // Regla: Bloquear Código/Nombre de sede si no es Admin Global
    const nameInput = document.getElementById('sedeNombreInput');
    if (currentRegionId !== 'ALL') {
      nameInput.disabled = true;
      nameInput.title = "Solo el Admin Global puede cambiar el nombre de la sede.";
    } else {
      nameInput.disabled = false;
      nameInput.title = "";
    }

    if (isNew) {
      document.getElementById('sedeIdInput').value = '';
      document.getElementById('sedeNombreInput').value = '';
      document.getElementById('sedeDireccionInput').value = '';
      document.getElementById('sedeTel1Input').value = '';
      document.getElementById('sedeTel2Input').value = '';
      document.getElementById('sedeCorreoInput').value = '';
      document.getElementById('sedeHorarioInInput').value = '08:00';
      document.getElementById('sedeHorarioFinInput').value = '17:00';
      document.getElementById('sedeTipoInput').value = 'alquiler';
      document.getElementById('sedeActivaCheckbox').checked = true;
    } else {
      const s = db.sedes.find(x => x.no_sede === noSede);
      if (!s) return;
      document.getElementById('sedeIdInput').value = s.no_sede;
      document.getElementById('sedeNombreInput').value = s.nombre_sede;
      document.getElementById('sedeDireccionInput').value = s.direccion;
      document.getElementById('sedeTel1Input').value = s.telefono_planta;
      document.getElementById('sedeTel2Input').value = s.telefono_secundario;
      document.getElementById('sedeCorreoInput').value = s.correo;
      document.getElementById('sedeHorarioInInput').value = s.horario_inicio;
      document.getElementById('sedeHorarioFinInput').value = s.horario_fin;
      document.getElementById('sedeTipoInput').value = s.tipo_sede;
      document.getElementById('sedeActivaCheckbox').checked = s.activa;
    }

    // Llenar checkboxes de Secretarios
    const secBox = document.getElementById('sedeSecretariosCheckboxes');
    secBox.innerHTML = '';
    
    let listSecretarios = db.personal.filter(p => p.tipo.includes('secretario'));
    
    // Sincronizar secretarios únicamente de la región de la sede
    let regId = null;
    if (!isNew) {
      regId = getRegionOfSede(noSede);
    } else {
      regId = getRegionContext();
    }

    if (regId) {
      listSecretarios = listSecretarios.filter(p => p.id_region === regId);
    }

    if (listSecretarios.length === 0) {
      secBox.innerHTML = '<div style="text-align:center; padding:16px; color:var(--text-dim); font-size:12px;">No hay secretarios disponibles en esta región.</div>';
    } else {
      listSecretarios.forEach(p => {
        const label = document.createElement('label');
        label.className = 'checkbox-group';
        const isChecked = !isNew && p.sede_ids && p.sede_ids.includes(noSede);
        label.innerHTML = `
          <input type="checkbox" value="${p.id_personal}" ${isChecked ? 'checked' : ''}>
          <span>${p.nombre} (${p.cargo || formatTipo(p.tipo)})</span>
        `;
        secBox.appendChild(label);
      });
    }

    modalSede.classList.add('active');
  }

  document.getElementById('btnNuevaSede')?.addEventListener('click', () => openSedeModal(null));
  document.getElementById('closeModalSede').addEventListener('click', () => modalSede.classList.remove('active'));

  // Dashboard quick actions
  document.getElementById('btnDashAddSede')?.addEventListener('click', () => openSedeModal(null));
  document.getElementById('btnDashAddPersonal')?.addEventListener('click', () => openPersonalModal(null));

  // KPI cards como accesos rápidos
  document.getElementById('kpiCardSedes')?.addEventListener('click', () => switchTab('sedes'));
  document.getElementById('kpiCardActivas')?.addEventListener('click', () => switchTab('sedes', 'ACTIVAS'));
  document.getElementById('kpiCardPersonal')?.addEventListener('click', () => switchTab('personal'));
  
  document.getElementById('formEditSede').addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = document.getElementById('sedeIdInput').value;
    const isNew = !idVal;
    
    let noSede;
    let s;
    if (isNew) {
      noSede = Math.max(...db.sedes.map(x => x.no_sede)) + 1;
      s = { no_sede: noSede, id_municipio: 1 };
      db.sedes.push(s);
    } else {
      noSede = parseInt(idVal);
      s = db.sedes.find(x => x.no_sede === noSede);
    }

    if (s) {
      s.nombre_sede = document.getElementById('sedeNombreInput').value;
      s.direccion = document.getElementById('sedeDireccionInput').value;
      s.telefono_planta = document.getElementById('sedeTel1Input').value;
      s.telefono_secundario = document.getElementById('sedeTel2Input').value;
      s.correo = document.getElementById('sedeCorreoInput').value;
      s.horario_inicio = document.getElementById('sedeHorarioInInput').value;
      s.horario_fin = document.getElementById('sedeHorarioFinInput').value;
      s.tipo_sede = document.getElementById('sedeTipoInput').value;
      s.activa = document.getElementById('sedeActivaCheckbox').checked;

      // Regla de consistencia: Si no hay dirección física registrada, no puede estar activa ni considerarse física
      if (!s.direccion || s.direccion.trim() === '' || s.direccion === '—') {
        s.es_fisica = false;
      }

      // Municipio nombre para búsquedas
      if (isNew) {
        const muni = db.municipios.find(m => m.id_municipio === s.id_municipio);
        s.municipio_nombre = muni ? muni.nombre_municipio : 'Sin municipio';
      }

      // Actualizar relación N:M con secretarios
      const selectedSecIds = Array.from(document.querySelectorAll('#sedeSecretariosCheckboxes input:checked')).map(cb => cb.value);
      
      db.personal.filter(p => p.tipo.includes('secretario')).forEach(p => {
        if (!p.sede_ids) p.sede_ids = [];
        const isSelected = selectedSecIds.includes(p.id_personal.toString());
        const hasSede = p.sede_ids.includes(noSede);
        
        if (isSelected && !hasSede) {
          p.sede_ids.push(noSede);
        } else if (!isSelected && hasSede) {
          p.sede_ids = p.sede_ids.filter(sid => sid !== noSede);
        }
      });

      saveState();
      modalSede.classList.remove('active');
      renderCurrentView();
    }
  });

  // --- MODAL PERSONAL ---
  function openPersonalModal(pid = null) {
    if (!canManagePersonal()) {
      alert('La sesiÃ³n actual no tiene permiso para modificar personal.');
      return;
    }
    const isNew = (pid === null);
    const existingPersonal = !isNew ? db.personal.find(x => x.id_personal === pid) : null;
    if (existingPersonal && !canEditRegionRecord(existingPersonal.id_region)) {
      alert('Solo puede editar personal de su propia region.');
      return;
    }
    document.getElementById('personalModalTitle').textContent = isNew ? 'Agregar Personal' : 'Editar Personal';
    document.getElementById('editPersonalName').textContent = isNew ? '(Nuevo Registro)' : pid;

    if (isNew) {
      document.getElementById('personalIdInput').value = '';
      document.getElementById('personalNombreInput').value = '';
      document.getElementById('personalCargoInput').value = '';
      document.getElementById('personalCelularInput').value = '';
      document.getElementById('personalCorreoInput').value = '';
      document.getElementById('personalDescansoInput').value = '';
      document.getElementById('personalTipoInput').value = 'secretario_municipal';
    } else {
      const p = db.personal.find(x => x.id_personal === pid);
      if (!p) return;
      document.getElementById('personalIdInput').value = p.id_personal;
      document.getElementById('personalNombreInput').value = p.nombre;
      document.getElementById('personalCargoInput').value = p.cargo;
      document.getElementById('personalCelularInput').value = p.celular;
      document.getElementById('personalCorreoInput').value = p.correo;
      document.getElementById('personalDescansoInput').value = p.dias_descanso;
      document.getElementById('personalTipoInput').value = p.tipo;
    }

    const sedesBox = document.getElementById('personalSedesCheckboxes');
    sedesBox.innerHTML = '';
    
    let listSedes = db.sedes;
    const regCtx = isNew ? getRegionContext() : db.personal.find(x => x.id_personal === pid)?.id_region;
    
    if (regCtx) {
      const deptos = db.departamentos.filter(d => d.id_region === regCtx).map(d => d.id_departamento);
      const munis = db.municipios.filter(m => deptos.includes(m.id_departamento)).map(m => m.id_municipio);
      listSedes = db.sedes.filter(s => munis.includes(s.id_municipio));
    }

    const assignedSedes = isNew ? [] : (db.personal.find(x => x.id_personal === pid)?.sede_ids || []);

    listSedes.forEach(s => {
      const label = document.createElement('label');
      label.className = 'checkbox-group';
      const isChecked = assignedSedes.includes(s.no_sede);
      label.innerHTML = `
        <input type="checkbox" value="${s.no_sede}" ${isChecked ? 'checked' : ''}>
        <span>Sede ${formatSedeNo(s.no_sede)} — ${s.nombre_sede} ${s.activa ? '' : '<span style="color:var(--text-dim);">(Inactiva)</span>'}</span>
      `;
      sedesBox.appendChild(label);
    });

    modalPersonal.classList.add('active');
  }

  document.getElementById('btnNuevoPersonal')?.addEventListener('click', () => openPersonalModal(null));
  document.getElementById('closeModalPersonal').addEventListener('click', () => modalPersonal.classList.remove('active'));
  
  document.getElementById('formEditPersonal').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!canManagePersonal()) {
      alert('La sesión actual no tiene permiso para modificar personal.');
      return;
    }
    const idVal = document.getElementById('personalIdInput').value;
    const isNew = !idVal;
    
    let pid;
    let p;
    if (isNew) {
      pid = "U" + Date.now().toString().slice(-6);
      p = { id_personal: pid, id_region: getRegionContext() || 1 };
      db.personal.push(p);
    } else {
      pid = idVal;
      p = db.personal.find(x => x.id_personal === pid);
    }

    if (p && !isNew && !canEditRegionRecord(p.id_region)) {
      alert('Solo puede editar personal de su propia region.');
      return;
    }

    if (p) {
      p.nombre = document.getElementById('personalNombreInput').value;
      p.cargo = document.getElementById('personalCargoInput').value;
      p.celular = document.getElementById('personalCelularInput').value;
      p.correo = document.getElementById('personalCorreoInput').value;
      p.dias_descanso = document.getElementById('personalDescansoInput').value;
      p.tipo = document.getElementById('personalTipoInput').value;

      const selectedSedes = [];
      document.querySelectorAll('#personalSedesCheckboxes input[type="checkbox"]:checked').forEach(cb => {
        selectedSedes.push(parseInt(cb.value));
      });
      if (currentRegionId !== 'ALL' && !isNew) {
        const allowedDeptos = db.departamentos.filter(d => d.id_region === Number(currentRegionId)).map(d => d.id_departamento);
        const allowedMunis = db.municipios.filter(m => allowedDeptos.includes(m.id_departamento)).map(m => m.id_municipio);
        const allowedSedeIds = new Set(db.sedes.filter(s => allowedMunis.includes(s.id_municipio)).map(s => s.no_sede));
        (p.sede_ids || []).filter(id => !allowedSedeIds.has(id)).forEach(id => selectedSedes.push(id));
      }
      p.sede_ids = selectedSedes;

      saveState();
      modalPersonal.classList.remove('active');
      renderCurrentView();
    }
  });

  // Re-mapear clicks de edición
  function openEditSedeModal(noSede) { openSedeModal(noSede); }
  function openEditPersonalModal(pid) { openPersonalModal(pid); }

  // ===================== CATÁLOGO MAESTRO DE CARRERAS (ADMIN) =====================

  const modalCarrera = document.getElementById('modalCarrera');

  function renderCarrerasMasterTable() {
    const tbody = document.getElementById('carrerasTbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    db.carreras.forEach(c => {
      // Contar cuántas sedes imparten esta carrera
      const sedesConCarrera = [...new Set(db.sede_carrera.filter(sc => sc.id_carrera === c.id_carrera).map(sc => sc.no_sede))];
      const sedesCount = sedesConCarrera.length;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:var(--accent-purple);">${c.id_carrera}</td>
        <td style="font-weight:600; color:var(--text-main);">${c.nombre_carrera}</td>
        <td><span class="badge ${sedesCount > 0 ? 'badge-titular' : 'badge-interino'}" style="font-size:10px;">${sedesCount} sede${sedesCount !== 1 ? 's' : ''}</span></td>
        <td style="white-space:nowrap;">
          <button class="btn btn-outline btn-edit-carrera" data-id="${c.id_carrera}" style="padding:4px 10px; font-size:11px; margin-right:6px;">${svgIcon('edit', 12)} Editar</button>
          <button class="btn btn-danger btn-delete-carrera" data-id="${c.id_carrera}" style="padding:4px 10px; font-size:11px;">${svgIcon('trash', 12)} Eliminar</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.btn-edit-carrera').forEach(btn => {
      btn.addEventListener('click', () => openCarreraModal(btn.dataset.id));
    });

    tbody.querySelectorAll('.btn-delete-carrera').forEach(btn => {
      btn.addEventListener('click', () => eliminarCarrera(btn.dataset.id));
    });
  }

  function openCarreraModal(idCarrera = null) {
    const isNew = (idCarrera === null);
    document.getElementById('carreraModalTitle').textContent = isNew ? 'Agregar Nueva Carrera' : 'Editar Carrera';
    
    if (isNew) {
      document.getElementById('carreraIdInput').value = '';
      document.getElementById('carreraNombreInput').value = '';
    } else {
      const c = db.carreras.find(x => x.id_carrera === idCarrera);
      if (!c) return;
      document.getElementById('carreraIdInput').value = c.id_carrera;
      document.getElementById('carreraNombreInput').value = c.nombre_carrera;
    }
    modalCarrera.classList.add('active');
  }

  document.getElementById('btnNuevaCarrera')?.addEventListener('click', () => openCarreraModal(null));
  document.getElementById('closeModalCarrera')?.addEventListener('click', () => modalCarrera.classList.remove('active'));

  document.getElementById('formEditCarrera')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = document.getElementById('carreraIdInput').value;
    const isNew = !idVal;

    let idCarrera;
    let c;
    if (isNew) {
      const maxIdNum = Math.max(...db.carreras.map(x => parseInt(x.id_carrera.replace(/\D/g, '')) || 0)) + 1;
      idCarrera = "C-" + maxIdNum.toString().padStart(4, '0');
      c = { id_carrera: idCarrera };
      db.carreras.push(c);
    } else {
      idCarrera = idVal;
      c = db.carreras.find(x => x.id_carrera === idCarrera);
    }

    if (c) {
      c.nombre_carrera = document.getElementById('carreraNombreInput').value;
      saveState();
      modalCarrera.classList.remove('active');
      renderCarrerasMasterTable();
      renderCurrentView();
    }
  });

  function eliminarCarrera(idCarrera) {
    const c = db.carreras.find(x => x.id_carrera === idCarrera);
    if (!c) return;
    const sedesAfectadas = [...new Set(db.sede_carrera.filter(sc => sc.id_carrera === idCarrera).map(sc => sc.no_sede))].length;
    if (confirm(`¿Está seguro de que desea eliminar "${c.nombre_carrera}" del catálogo?\n\nEsto eliminará su oferta en ${sedesAfectadas} sede(s).\nEsta acción no se puede deshacer.`)) {
      db.carreras = db.carreras.filter(x => x.id_carrera !== idCarrera);
      db.sede_carrera = db.sede_carrera.filter(sc => sc.id_carrera !== idCarrera);
      saveState();
      renderCarrerasMasterTable();
      renderCurrentView();
    }
  }

  // ===================== EDICIÓN DE OFERTA ACADÉMICA POR SEDE =====================

  const modalOfertaSede = document.getElementById('modalOfertaSede');

  function openEditOfertaSedeModal(noSede) {
    const s = db.sedes.find(x => x.no_sede === noSede);
    if (!s) return;

    document.getElementById('ofertaSedeNombre').textContent = s.nombre_sede;
    document.getElementById('ofertaSedeIdInput').value = s.no_sede;

    const tbody = document.getElementById('ofertaSedeModalTbody');
    tbody.innerHTML = '';

    const ofertaActual = db.sede_carrera.filter(sc => sc.no_sede === noSede);

    db.carreras.forEach(c => {
      const hasES = ofertaActual.some(of => of.id_carrera === c.id_carrera && of.jornada === 'entre_semana');
      const hasSab = ofertaActual.some(of => of.id_carrera === c.id_carrera && of.jornada === 'sabado');
      const hasDom = ofertaActual.some(of => of.id_carrera === c.id_carrera && of.jornada === 'domingo');

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:600; font-size:12px; color:var(--text-main);">${c.nombre_carrera}</td>
        <td style="text-align:center;"><input type="checkbox" class="chk-jornada" data-carrera="${c.id_carrera}" data-jornada="entre_semana" ${hasES ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;"></td>
        <td style="text-align:center;"><input type="checkbox" class="chk-jornada" data-carrera="${c.id_carrera}" data-jornada="sabado" ${hasSab ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;"></td>
        <td style="text-align:center;"><input type="checkbox" class="chk-jornada" data-carrera="${c.id_carrera}" data-jornada="domingo" ${hasDom ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;"></td>
      `;
      tbody.appendChild(tr);
    });

    modalOfertaSede.classList.add('active');
  }

  document.getElementById('closeModalOfertaSede')?.addEventListener('click', () => modalOfertaSede.classList.remove('active'));

  document.getElementById('formEditOfertaSede')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const noSede = parseInt(document.getElementById('ofertaSedeIdInput').value);
    
    // Eliminar oferta existente para esta sede
    db.sede_carrera = db.sede_carrera.filter(sc => sc.no_sede !== noSede);

    // Leer nuevos checkboxes
    const checkboxes = document.querySelectorAll('#ofertaSedeModalTbody .chk-jornada:checked');
    checkboxes.forEach(chk => {
      const id_carrera = chk.dataset.carrera;
      const jornada = chk.dataset.jornada;
      db.sede_carrera.push({
        no_sede: noSede,
        id_carrera: id_carrera,
        jornada: jornada
      });
    });

    saveState();
    modalOfertaSede.classList.remove('active');
    renderCurrentView();
  });

  // ===================== FILTROS DE TABS =====================

  document.querySelectorAll('.tab-btn-sede').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn-sede').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sedesFilter = btn.dataset.filter;
      renderCurrentView();
    });
  });

  document.querySelectorAll('.tab-btn-personal').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn-personal').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      personalFilter = btn.dataset.filter;
      renderCurrentView();
    });
  });

  searchInput.addEventListener('input', () => renderCurrentView());

  // Cerrar modales al hacer click fuera
  [modalSede, modalPersonal, modalCarrera, modalOfertaSede].forEach(modal => {
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('active');
      });
    }
  });

  // --- LÓGICA INTERACTIVA DE SIDEBAR ---
  const btnToggleSidebar = document.getElementById('btnToggleSidebar');
  const sidebar = document.querySelector('.sidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');

  // Recuperar estado previo de la barra lateral
  if (localStorage.getItem('URURAL_SIDEBAR_COLLAPSED') === 'true') {
    document.body.classList.add('sidebar-collapsed');
  }

  btnToggleSidebar?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.innerWidth <= 1024) {
      sidebar.classList.toggle('open');
      sidebarOverlay.classList.toggle('active');
    } else {
      document.body.classList.toggle('sidebar-collapsed');
      localStorage.setItem('URURAL_SIDEBAR_COLLAPSED', document.body.classList.contains('sidebar-collapsed'));
    }
  });

  sidebarOverlay?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('active');
  });

  // --- MENÚS DE VISUALIZACIÓN DE COLUMNAS ---
  const btnColSedes = document.getElementById('btnColSelectorSedes');
  const menuColSedes = document.getElementById('colMenuSedes');
  const btnColPersonal = document.getElementById('btnColSelectorPersonal');
  const menuColPersonal = document.getElementById('colMenuPersonal');

  btnColSedes?.addEventListener('click', (e) => {
    e.stopPropagation();
    menuColSedes.classList.toggle('active');
    menuColPersonal.classList.remove('active');
  });

  btnColPersonal?.addEventListener('click', (e) => {
    e.stopPropagation();
    menuColPersonal.classList.toggle('active');
    menuColSedes.classList.remove('active');
  });

  document.addEventListener('click', () => {
    menuColSedes?.classList.remove('active');
    menuColPersonal?.classList.remove('active');
  });

  menuColSedes?.addEventListener('click', (e) => e.stopPropagation());
  menuColPersonal?.addEventListener('click', (e) => e.stopPropagation());

  // Checkboxes de columnas
  function initColumnCheckboxes() {
    // Sedes
    document.querySelectorAll('#colMenuSedes input[type="checkbox"]').forEach(chk => {
      const col = chk.dataset.col;
      chk.checked = visibleColsSedes.includes(col);
      chk.addEventListener('change', () => {
        if (chk.checked) {
          if (!visibleColsSedes.includes(col)) visibleColsSedes.push(col);
        } else {
          visibleColsSedes = visibleColsSedes.filter(c => c !== col);
        }
        localStorage.setItem('URURAL_COLS_SEDES', JSON.stringify(visibleColsSedes));
        applyColumnVisibility();
      });
    });

    // Personal
    document.querySelectorAll('#colMenuPersonal input[type="checkbox"]').forEach(chk => {
      const col = chk.dataset.col;
      chk.checked = visibleColsPersonal.includes(col);
      chk.addEventListener('change', () => {
        if (chk.checked) {
          if (!visibleColsPersonal.includes(col)) visibleColsPersonal.push(col);
        } else {
          visibleColsPersonal = visibleColsPersonal.filter(c => c !== col);
        }
        localStorage.setItem('URURAL_COLS_PERSONAL', JSON.stringify(visibleColsPersonal));
        applyColumnVisibility();
      });
    });
  }

  function applyColumnVisibility() {
    // Columnas Sedes
    const sedeCols = ['no_sede', 'nombre_sede', 'municipio', 'direccion', 'secretarios', 'telefonos', 'correo', 'horario', 'tipo', 'estado'];
    sedeCols.forEach(col => {
      const isVisible = visibleColsSedes.includes(col);
      document.querySelectorAll(`.col-${col}`).forEach(el => {
        if (isVisible) el.classList.remove('col-hidden');
        else el.classList.add('col-hidden');
      });
    });

    // Columnas Personal
    const persCols = ['id', 'nombre', 'tipo', 'cargo', 'correo', 'celular', 'sedes', 'descanso'];
    persCols.forEach(col => {
      const isVisible = visibleColsPersonal.includes(col);
      document.querySelectorAll(`.col-${col}`).forEach(el => {
        if (isVisible) el.classList.remove('col-hidden');
        else el.classList.add('col-hidden');
      });
    });
  }

  // --- LÓGICA DE AULAS & LABORATORIOS ---
  let labFilter = 'ALL';

  function getFilteredLaboratorios() {
    let list = db.laboratorios || [];
    
    // 1. Filtrado regional: buscar la sede del laboratorio
    if (currentRegionId !== 'ALL') {
      const regIdNum = parseInt(currentRegionId);
      const deptosRegion = db.departamentos.filter(d => d.id_region === regIdNum).map(d => d.id_departamento);
      const munisRegion = db.municipios.filter(m => deptosRegion.includes(m.id_departamento)).map(m => m.id_municipio);
      
      list = list.filter(lab => {
        const s = db.sedes.find(x => x.no_sede === lab.no_sede);
        return s && munisRegion.includes(s.id_municipio);
      });
    }

    // 2. Filtrado por pestaña de tipo
    if (labFilter !== 'ALL') {
      if (labFilter === 'EXTERNO') {
        list = list.filter(l => !l.es_en_sede);
      } else if (labFilter === 'INTERNO') {
        list = list.filter(l => l.es_en_sede);
      } else {
        list = list.filter(l => l.tipo === labFilter);
      }
    }

    // Aplicar filtros dinámicos de columna y ordenación
    list = applyFiltersAndSort(list, labsColFilters, labsSortCol, labsSortOrder, false, false, true);

    // 3. Filtrado por barra de búsqueda
    const term = searchInput.value.toLowerCase().trim();
    if (term) {
      list = list.filter(l => {
        const s = db.sedes.find(x => x.no_sede === l.no_sede);
        const tipoTxt = formatTipoLab(l.tipo).toLowerCase();
        return (s && s.nombre_sede.toLowerCase().includes(term)) || 
               l.direccion.toLowerCase().includes(term) || 
               l.municipio_nombre.toLowerCase().includes(term) || 
               tipoTxt.includes(term);
      });
    }

    return list;
  }

  function formatTipoLab(tipo) {
    const map = {
      'aula_presencial': 'Aula de Presencialidad',
      'lab_artes': 'Laboratorio de Artes',
      'lab_ciencias': 'Laboratorio de Ciencias',
      'lab_artes_ciencias': 'Laboratorio de Artes y Ciencias'
    };
    return map[tipo] || tipo;
  }

  function renderLaboratoriosTable() {
    const tbody = document.getElementById('laboratoriosTbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const list = getFilteredLaboratorios();
    document.getElementById('laboratoriosCount').textContent = `Mostrando ${list.length} instalaciones — Filtro: ${labFilter === 'ALL' ? 'todas' : labFilter.toLowerCase()}`;

    // Mostrar/ocultar botón agregar según rol
    const btnNuevoLab = document.getElementById('btnNuevoLaboratorio');
    if (btnNuevoLab) {
      // Admin Global y coordinadores/jefes de la región pueden gestionar sus espacios.
      btnNuevoLab.style.display = 'inline-flex';
    }

    const isGlobal = currentRegionId === 'ALL';

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:40px; color:var(--text-muted); font-size:14px;">No se encontraron aulas o laboratorios.</td></tr>`;
      return;
    }

    list.forEach(l => {
      const s = db.sedes.find(x => x.no_sede === l.no_sede);
      const sedeTxt = s ? `Sede ${formatSedeNo(s.no_sede)} — ${s.nombre_sede}` : `Sede ${formatSedeNo(l.no_sede)} (Desconocida)`;
      
      const ubicacionBadge = l.es_en_sede 
        ? `<span class="badge badge-titular">En la Sede</span>`
        : `<span class="badge badge-interino">Ubicación Externa</span>`;

      const actionHtml = true
        ? `<button class="btn btn-outline btn-edit-lab" data-id="${l.id_laboratorio}" style="padding:4px 10px; font-size:11px; margin-right:6px;">${svgIcon('edit', 12)} Editar</button>
           <button class="btn btn-danger btn-delete-lab" data-id="${l.id_laboratorio}" style="padding:4px 10px; font-size:11px;">${svgIcon('trash', 12)}</button>`
        : `<span style="font-size:11px; color:var(--text-muted);">Sin permisos</span>`;

      // Dirección física correspondiente
      const dirFisica = l.es_en_sede ? (s ? s.direccion : 'Misma dirección') : l.direccion;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:var(--accent-purple); font-size:11px;">${l.id_laboratorio}</td>
        <td style="font-weight:600; color:var(--text-primary);">${sedeTxt}</td>
        <td>${l.municipio_nombre}</td>
        <td><span class="badge badge-es" style="font-size:10px;">${formatTipoLab(l.tipo)}</span></td>
        <td>${ubicacionBadge}</td>
        <td style="font-size:12px; max-width:250px;">${dirFisica || '<span style="color:var(--text-muted);">—</span>'}</td>
        <td style="white-space:nowrap;">${actionHtml}</td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.btn-edit-lab').forEach(btn => {
      btn.addEventListener('click', () => openLaboratorioModal(btn.dataset.id));
    });

    tbody.querySelectorAll('.btn-delete-lab').forEach(btn => {
      btn.addEventListener('click', () => eliminarLaboratorio(btn.dataset.id));
    });
  }

  const modalLaboratorio = document.getElementById('modalLaboratorio');
  const labEnSedeCheckbox = document.getElementById('labEnSedeCheckbox');
  const labDireccionGroup = document.getElementById('labDireccionGroup');

  // Toggle de visibilidad de dirección externa al cambiar checkbox
  labEnSedeCheckbox?.addEventListener('change', () => {
    if (labEnSedeCheckbox.checked) {
      labDireccionGroup.style.display = 'none';
      document.getElementById('labDireccionInput').removeAttribute('required');
    } else {
      labDireccionGroup.style.display = 'block';
      document.getElementById('labDireccionInput').setAttribute('required', 'true');
    }
  });

  function openLaboratorioModal(labId = null) {
    const isNew = (labId === null);
    document.getElementById('labModalTitle').textContent = isNew ? 'Agregar Instalación' : 'Editar Instalación';
    document.getElementById('editLabNo').textContent = isNew ? '(Nuevo Registro)' : labId;

    // Llenar select de sedes
    const sedeSelect = document.getElementById('labSedeSelect');
    if (sedeSelect) {
      sedeSelect.innerHTML = '';
      db.sedes.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.no_sede;
      opt.textContent = `Sede ${formatSedeNo(s.no_sede)} — ${s.nombre_sede} (${s.municipio_nombre})`;
        sedeSelect.appendChild(opt);
      });
    }

    if (isNew) {
      document.getElementById('labIdInput').value = '';
      document.getElementById('labTipoInput').value = 'aula_presencial';
      document.getElementById('labDireccionInput').value = '';
      labEnSedeCheckbox.checked = true;
      labDireccionGroup.style.display = 'none';
      document.getElementById('labDireccionInput').removeAttribute('required');
    } else {
      const l = db.laboratorios.find(x => x.id_laboratorio === labId);
      if (!l) return;
      document.getElementById('labIdInput').value = l.id_laboratorio;
      document.getElementById('labSedeSelect').value = l.no_sede;
      document.getElementById('labTipoInput').value = l.tipo;
      document.getElementById('labDireccionInput').value = l.direccion || '';
      labEnSedeCheckbox.checked = l.es_en_sede;
      labDireccionGroup.style.display = l.es_en_sede ? 'none' : 'block';
      if (l.es_en_sede) {
        document.getElementById('labDireccionInput').removeAttribute('required');
      } else {
        document.getElementById('labDireccionInput').setAttribute('required', 'true');
      }
    }

    modalLaboratorio.classList.add('active');
  }

  document.getElementById('btnNuevoLaboratorio')?.addEventListener('click', () => openLaboratorioModal(null));
  document.getElementById('closeModalLaboratorio')?.addEventListener('click', () => modalLaboratorio.classList.remove('active'));

  document.getElementById('formEditLaboratorio')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = document.getElementById('labIdInput').value;
    const isNew = !idVal;

    let labId;
    let l;
    if (isNew) {
      const maxIdNum = Math.max(...db.laboratorios.map(x => parseInt(x.id_laboratorio.replace(/\D/g, '')) || 0)) + 1;
      labId = "L-" + maxIdNum.toString().padStart(3, '0');
      l = { id_laboratorio: labId };
      db.laboratorios.push(l);
    } else {
      labId = idVal;
      l = db.laboratorios.find(x => x.id_laboratorio === labId);
    }

    if (l) {
      l.no_sede = parseInt(document.getElementById('labSedeSelect').value);
      l.tipo = document.getElementById('labTipoInput').value;
      l.es_en_sede = labEnSedeCheckbox.checked;
      
      const s = db.sedes.find(x => x.no_sede === l.no_sede);
      l.municipio_nombre = s ? s.municipio_nombre : 'Desconocido';

      if (l.es_en_sede) {
        l.direccion = "En instalaciones de la sede";
      } else {
        l.direccion = document.getElementById('labDireccionInput').value;
      }

      saveState();
      modalLaboratorio.classList.remove('active');
      renderLaboratoriosTable();
      renderCurrentView();
    }
  });

  function eliminarLaboratorio(labId) {
    const l = db.laboratorios.find(x => x.id_laboratorio === labId);
    if (!l) return;
    if (confirm(`¿Está seguro de que desea eliminar permanentemente la instalación "${formatTipoLab(l.tipo)}" con ID ${labId}?`)) {
      db.laboratorios = db.laboratorios.filter(x => x.id_laboratorio !== labId);
      saveState();
      renderLaboratoriosTable();
      renderCurrentView();
    }
  }

  // Bind filtros de laboratorios
  document.querySelectorAll('.tab-btn-lab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn-lab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      labFilter = btn.dataset.filter;
      renderCurrentView();
    });
  });

  // Cerrar modal al hacer click fuera
  modalLaboratorio?.addEventListener('click', (e) => {
    if (e.target === modalLaboratorio) modalLaboratorio.classList.remove('active');
  });


  // --- CONTROL DE FILTROS DE COLUMNAS (POPULATE & EVENT BIND) ---

  // Retorna las opciones básicas que deben tener todas las columnas
  function getCommonHeaderOptions(colName, colFilters, sortCol, sortOrder, showEmptyFilter = true) {
    const isSortedAsc = (sortCol === colName && sortOrder === 'ASC');
    const isSortedDesc = (sortCol === colName && sortOrder === 'DESC');
    const isEmptyFiltered = (colFilters[colName] === 'FILTER_EMPTY');
    const isNotEmptyFiltered = (colFilters[colName] === 'FILTER_NOT_EMPTY');

    return `
      <option value="ALL" ${(!isSortedAsc && !isSortedDesc && colFilters[colName] === 'ALL') ? 'selected' : ''}>Todos</option>
      <option value="SORT_ASC" ${isSortedAsc ? 'selected' : ''}>↑ Ordenar A-Z</option>
      <option value="SORT_DESC" ${isSortedDesc ? 'selected' : ''}>↓ Ordenar Z-A</option>
      ${showEmptyFilter ? `
        <option value="FILTER_EMPTY" ${isEmptyFiltered ? 'selected' : ''}>∅ Vacíos</option>
        <option value="FILTER_NOT_EMPTY" ${isNotEmptyFiltered ? 'selected' : ''}>≄ No Vacíos</option>
      ` : ''}
      <option value="SEP" disabled>──────────</option>
    `;
  }

  function populateHeaderFilters() {
    // ==================== 1. SEDES ====================
    // No. Sede (solo orden)
    const filterSedeNoSede = document.getElementById('filterColSedeNoSede');
    if (filterSedeNoSede) {
      filterSedeNoSede.innerHTML = `
        <option value="ALL" ${(sedesSortCol !== 'no_sede') ? 'selected' : ''}>Todos</option>
        <option value="SORT_ASC" ${(sedesSortCol === 'no_sede' && sedesSortOrder === 'ASC') ? 'selected' : ''}>↑ Menor a Mayor</option>
        <option value="SORT_DESC" ${(sedesSortCol === 'no_sede' && sedesSortOrder === 'DESC') ? 'selected' : ''}>↓ Mayor a Menor</option>
      `;
    }

    // Nombre Sede
    const filterSedeNombre = document.getElementById('filterColSedeNombreSede');
    if (filterSedeNombre) {
      filterSedeNombre.innerHTML = getCommonHeaderOptions('nombre_sede', sedesColFilters, sedesSortCol, sedesSortOrder, true);
    }

    // Municipio
    const filterSedeMuni = document.getElementById('filterColSedeMunicipio');
    if (filterSedeMuni) {
      const prevFilterVal = sedesColFilters.municipio;
      let sedesReg = db.sedes;
      if (currentRegionId !== 'ALL') {
        const regIdNum = parseInt(currentRegionId);
        const deptosRegion = db.departamentos.filter(d => d.id_region === regIdNum).map(d => d.id_departamento);
        const munisRegion = db.municipios.filter(m => deptosRegion.includes(m.id_departamento)).map(m => m.id_municipio);
        sedesReg = sedesReg.filter(s => munisRegion.includes(s.id_municipio));
      }
      const munisUnicos = [...new Set(sedesReg.map(s => s.municipio_nombre))].sort();

      let html = getCommonHeaderOptions('municipio', sedesColFilters, sedesSortCol, sedesSortOrder, false);
      munisUnicos.forEach(m => {
        const isSel = (prevFilterVal === m);
        html += `<option value="${m}" ${isSel ? 'selected' : ''}>${m}</option>`;
      });
      filterSedeMuni.innerHTML = html;
    }

    // Dirección
    const filterSedeDir = document.getElementById('filterColSedeDireccion');
    if (filterSedeDir) {
      filterSedeDir.innerHTML = getCommonHeaderOptions('direccion', sedesColFilters, sedesSortCol, sedesSortOrder, true);
    }

    // Secretarios
    const filterSedeSec = document.getElementById('filterColSedeSecretarios');
    if (filterSedeSec) {
      filterSedeSec.innerHTML = getCommonHeaderOptions('secretarios', sedesColFilters, sedesSortCol, sedesSortOrder, true);
    }

    // Tipo Sede
    const filterSedeTipo = document.getElementById('filterColSedeTipo');
    if (filterSedeTipo) {
      const prevFilterVal = sedesColFilters.tipo;
      let html = getCommonHeaderOptions('tipo', sedesColFilters, sedesSortCol, sedesSortOrder, true);
      html += `
        <option value="propia" ${(prevFilterVal === 'propia') ? 'selected' : ''}>Propia</option>
        <option value="alquiler" ${(prevFilterVal === 'alquiler') ? 'selected' : ''}>Alquiler</option>
        <option value="exonerada" ${(prevFilterVal === 'exonerada') ? 'selected' : ''}>Exonerada</option>
      `;
      filterSedeTipo.innerHTML = html;
    }

    // Estado Sede
    const filterSedeCondicion = document.getElementById('filterColSedeCondicion');
    if (filterSedeCondicion) {
      const prevFilterVal = sedesColFilters.condicion;
      const condiciones = [...new Set(db.sedes.map(s => s.condicion_sede).filter(Boolean))].sort();
      let html = getCommonHeaderOptions('condicion', sedesColFilters, sedesSortCol, sedesSortOrder, true);
      condiciones.forEach(c => { html += `<option value="${c}" ${prevFilterVal === c ? 'selected' : ''}>${c}</option>`; });
      filterSedeCondicion.innerHTML = html;
    }

    // Estado Sede
    const filterSedeEstado = document.getElementById('filterColSedeEstado');
    if (filterSedeEstado) {
      const prevFilterVal = sedesColFilters.estado;
      let html = getCommonHeaderOptions('estado', sedesColFilters, sedesSortCol, sedesSortOrder, false);
      html += `
        <option value="activa" ${(prevFilterVal === 'activa') ? 'selected' : ''}>Activas</option>
        <option value="inactiva" ${(prevFilterVal === 'inactiva') ? 'selected' : ''}>Inactivas</option>
      `;
      filterSedeEstado.innerHTML = html;
    }


    // ==================== 2. PERSONAL ====================
    // ID Personal (solo orden)
    const filterPersId = document.getElementById('filterColPersId');
    if (filterPersId) {
      filterPersId.innerHTML = `
        <option value="ALL" ${(personalSortCol !== 'id') ? 'selected' : ''}>Todos</option>
        <option value="SORT_ASC" ${(personalSortCol === 'id' && personalSortOrder === 'ASC') ? 'selected' : ''}>↑ Menor a Mayor</option>
        <option value="SORT_DESC" ${(personalSortCol === 'id' && personalSortOrder === 'DESC') ? 'selected' : ''}>↓ Mayor a Menor</option>
      `;
    }

    // Nombre Completo
    const filterPersNombre = document.getElementById('filterColPersNombre');
    if (filterPersNombre) {
      filterPersNombre.innerHTML = getCommonHeaderOptions('nombre', personalColFilters, personalSortCol, personalSortOrder, true);
    }

    // Tipo / Rol
    const filterPersTipo = document.getElementById('filterColPersTipo');
    if (filterPersTipo) {
      const prevFilterVal = personalColFilters.tipo;
      let html = getCommonHeaderOptions('tipo', personalColFilters, personalSortCol, personalSortOrder, true);
      const roles = [
        { val: 'secretario_municipal', label: 'Secretario Municipal' },
        { val: 'secretario_departamental', label: 'Secretario Departamental' },
        { val: 'promotor', label: 'Promotor' },
        { val: 'docente', label: 'Docente' },
        { val: 'enlace_municipal', label: 'Enlace Municipal' },
        { val: 'mantenimiento', label: 'Mantenimiento' },
        { val: 'conserje', label: 'Conserje' },
        { val: 'guardian', label: 'Guardián' },
        { val: 'coordinador', label: 'Coordinador' }
      ];
      roles.forEach(r => {
        html += `<option value="${r.val}" ${(prevFilterVal === r.val) ? 'selected' : ''}>${r.label}</option>`;
      });
      filterPersTipo.innerHTML = html;
    }

    // Días de Descanso
    const filterPersDescanso = document.getElementById('filterColPersDescanso');
    if (filterPersDescanso) {
      const prevFilterVal = personalColFilters.descanso;
      let persReg = db.personal;
      if (currentRegionId !== 'ALL') {
        persReg = persReg.filter(p => p.id_region === parseInt(currentRegionId));
      }
      const descansosUnicos = [...new Set(persReg.map(p => p.dias_descanso).filter(d => d && d.trim() !== ''))].sort();

      let html = getCommonHeaderOptions('descanso', personalColFilters, personalSortCol, personalSortOrder, true);
      descansosUnicos.forEach(d => {
        html += `<option value="${d}" ${(prevFilterVal === d) ? 'selected' : ''}>${d}</option>`;
      });
      filterPersDescanso.innerHTML = html;
    }


    // ==================== 3. LABORATORIOS ====================
    // ID (solo orden)
    const filterLabId = document.getElementById('filterColLabId');
    if (filterLabId) {
      filterLabId.innerHTML = `
        <option value="ALL" ${(labsSortCol !== 'id_laboratorio') ? 'selected' : ''}>Todos</option>
        <option value="SORT_ASC" ${(labsSortCol === 'id_laboratorio' && labsSortOrder === 'ASC') ? 'selected' : ''}>↑ Menor a Mayor</option>
        <option value="SORT_DESC" ${(labsSortCol === 'id_laboratorio' && labsSortOrder === 'DESC') ? 'selected' : ''}>↓ Mayor a Menor</option>
      `;
    }

    // Sede Asociada
    const filterLabSede = document.getElementById('filterColLabSede');
    if (filterLabSede) {
      const prevFilterVal = labsColFilters.no_sede;
      let labsReg = db.laboratorios || [];
      if (currentRegionId !== 'ALL') {
        const regIdNum = parseInt(currentRegionId);
        const deptosRegion = db.departamentos.filter(d => d.id_region === regIdNum).map(d => d.id_departamento);
        const munisRegion = db.municipios.filter(m => deptosRegion.includes(m.id_departamento)).map(m => m.id_municipio);
        labsReg = labsReg.filter(l => {
          const s = db.sedes.find(x => x.no_sede === l.no_sede);
          return s && munisRegion.includes(s.id_municipio);
        });
      }
      const sedesIdsConLab = [...new Set(labsReg.map(l => l.no_sede))];
      const sedesConLab = db.sedes.filter(s => sedesIdsConLab.includes(s.no_sede)).sort((a,b) => a.no_sede - b.no_sede);

      let html = getCommonHeaderOptions('no_sede', labsColFilters, labsSortCol, labsSortOrder, false);
      sedesConLab.forEach(s => {
        html += `<option value="${s.no_sede}" ${(prevFilterVal === s.no_sede.toString()) ? 'selected' : ''}>Sede ${formatSedeNo(s.no_sede)} — ${s.nombre_sede}</option>`;
      });
      filterLabSede.innerHTML = html;
    }

    // Municipio
    const filterLabMuni = document.getElementById('filterColLabMuni');
    if (filterLabMuni) {
      const prevFilterVal = labsColFilters.municipio;
      let labsReg = db.laboratorios || [];
      if (currentRegionId !== 'ALL') {
        const regIdNum = parseInt(currentRegionId);
        const deptosRegion = db.departamentos.filter(d => d.id_region === regIdNum).map(d => d.id_departamento);
        const munisRegion = db.municipios.filter(m => deptosRegion.includes(m.id_departamento)).map(m => m.id_municipio);
        labsReg = labsReg.filter(l => {
          const s = db.sedes.find(x => x.no_sede === l.no_sede);
          return s && munisRegion.includes(s.id_municipio);
        });
      }
      const munisLabUnicos = [...new Set(labsReg.map(l => l.municipio_nombre))].sort();

      let html = getCommonHeaderOptions('municipio', labsColFilters, labsSortCol, labsSortOrder, false);
      munisLabUnicos.forEach(m => {
        html += `<option value="${m}" ${(prevFilterVal === m) ? 'selected' : ''}>${m}</option>`;
      });
      filterLabMuni.innerHTML = html;
    }

    // Tipo de Instalación
    const filterLabTipo = document.getElementById('filterColLabTipo');
    if (filterLabTipo) {
      const prevFilterVal = labsColFilters.tipo;
      let html = getCommonHeaderOptions('tipo', labsColFilters, labsSortCol, labsSortOrder, false);
      html += `
        <option value="aula_presencial" ${(prevFilterVal === 'aula_presencial') ? 'selected' : ''}>Aula Presencial</option>
        <option value="lab_artes" ${(prevFilterVal === 'lab_artes') ? 'selected' : ''}>Lab. Artes</option>
        <option value="lab_ciencias" ${(prevFilterVal === 'lab_ciencias') ? 'selected' : ''}>Lab. Ciencias</option>
      `;
      filterLabTipo.innerHTML = html;
    }

    // Ubicación
    const filterLabUbi = document.getElementById('filterColLabUbicacion');
    if (filterLabUbi) {
      const prevFilterVal = labsColFilters.es_en_sede;
      let html = getCommonHeaderOptions('es_en_sede', labsColFilters, labsSortCol, labsSortOrder, false);
      html += `
        <option value="interno" ${(prevFilterVal === 'interno') ? 'selected' : ''}>En la Sede</option>
        <option value="externo" ${(prevFilterVal === 'externo') ? 'selected' : ''}>Ubicación Externa</option>
      `;
      filterLabUbi.innerHTML = html;
    }
  }

  function handleColumnSelectorChange(table, colName, value) {
    if (value === 'SORT_ASC' || value === 'SORT_DESC') {
      if (table === 'sedes') {
        sedesSortCol = colName;
        sedesSortOrder = (value === 'SORT_ASC') ? 'ASC' : 'DESC';
      } else if (table === 'personal') {
        personalSortCol = colName;
        personalSortOrder = (value === 'SORT_ASC') ? 'ASC' : 'DESC';
      } else if (table === 'laboratorios') {
        labsSortCol = colName;
        labsSortOrder = (value === 'SORT_ASC') ? 'ASC' : 'DESC';
      }
    } else {
      if (table === 'sedes') {
        sedesColFilters[colName] = value;
      } else if (table === 'personal') {
        personalColFilters[colName] = value;
      } else if (table === 'laboratorios') {
        labsColFilters[colName] = value;
      }
    }
    renderCurrentView();
  }

  function initHeaderFilters() {
    // 1. SEDES Listeners
    const sedesSelectors = [
      { id: 'filterColSedeNoSede', col: 'no_sede' },
      { id: 'filterColSedeNombreSede', col: 'nombre_sede' },
      { id: 'filterColSedeMunicipio', col: 'municipio' },
      { id: 'filterColSedeDireccion', col: 'direccion' },
      { id: 'filterColSedeSecretarios', col: 'secretarios' },
      { id: 'filterColSedeTipo', col: 'tipo' },
      { id: 'filterColSedeEstado', col: 'estado' }
    ];
    sedesSelectors.forEach(sel => {
      document.getElementById(sel.id)?.addEventListener('change', (e) => {
        handleColumnSelectorChange('sedes', sel.col, e.target.value);
      });
    });

    // 2. PERSONAL Listeners
    const personalSelectors = [
      { id: 'filterColPersId', col: 'id' },
      { id: 'filterColPersNombre', col: 'nombre' },
      { id: 'filterColPersTipo', col: 'tipo' },
      { id: 'filterColPersDescanso', col: 'descanso' }
    ];
    personalSelectors.forEach(sel => {
      document.getElementById(sel.id)?.addEventListener('change', (e) => {
        handleColumnSelectorChange('personal', sel.col, e.target.value);
      });
    });

    // 3. LABORATORIOS Listeners
    const labsSelectors = [
      { id: 'filterColLabId', col: 'id_laboratorio' },
      { id: 'filterColLabSede', col: 'no_sede' },
      { id: 'filterColLabMuni', col: 'municipio' },
      { id: 'filterColLabTipo', col: 'tipo' },
      { id: 'filterColLabUbicacion', col: 'es_en_sede' }
    ];
    labsSelectors.forEach(sel => {
      document.getElementById(sel.id)?.addEventListener('change', (e) => {
        handleColumnSelectorChange('laboratorios', sel.col, e.target.value);
      });
    });
  }

  // ===================== VISTAS DE REFERENCIA DEL EXCEL =====================
  const referenceCatalog = {
    sedes_activas: { label: 'Sedes activas', hint: 'Directorio operativo', columns: ['no_sede','nombre_sede','municipio_nombre','direccion','tipo_sede'], get: () => db.sedes.filter(s => s.activa) },
    sedes_fisicas: { label: 'Sedes físicas', hint: 'Ubicaciones reales validadas', columns: ['no_sede','nombre_sede','municipio_nombre','direccion','es_fisica'], get: () => db.sedes.filter(s => s.es_fisica) },
    promotores: { label: 'Vista Promotores', hint: 'Cobertura territorial', columns: ['id_personal','nombre','id_region','celular','direccion'], get: () => db.personal.filter(p => p.tipo === 'promotor') },
    secretarios: { label: 'Vista Secretarios', hint: 'Atención de sedes', columns: ['id_personal','nombre','tipo','correo','celular','dias_descanso'], get: () => db.personal.filter(p => String(p.tipo || '').includes('secretario')) },
    coordinadores: { label: 'Coordinadores', hint: 'Responsables por región', columns: ['id_region','nombre_region','jefe_id','jefe_nombre','jefe_cargo','tipo_jefe'], get: () => db.regiones },
    municipios: { label: 'Municipios', hint: 'Nombre oficial + alias del sistema', columns: ['id_municipio','id_departamento','departamento_nombre','nombre_oficial','nombre_sistema'], get: () => db.municipios },
    enlaces: { label: 'Enlaces municipales', hint: 'Puntos informativos', columns: ['id_enlace','no_sede','municipio','giro_negocio','direccion','telefono','nombre'], get: () => db.enlaces || [] }
  };
  let selectedReferenceView = 'sedes_activas';

  function referenceRows(key) {
    const rows = referenceCatalog[key]?.get?.() || [];
    if (currentRegionId === 'ALL') return rows;
    const region = parseInt(currentRegionId);
    if (key === 'coordinadores') return rows.filter(r => r.id_region === region);
    if (key === 'promotores' || key === 'secretarios') return rows.filter(r => r.id_region === region);
    if (key === 'sedes_activas' || key === 'sedes_fisicas') return getFilteredSedes().filter(s => key === 'sedes_activas' ? s.activa : s.es_fisica);
    if (key === 'municipios') {
      const deptos = db.departamentos.filter(d => d.id_region === region).map(d => d.id_departamento);
      return rows.filter(r => deptos.includes(r.id_departamento));
    }
    return rows;
  }

  function renderReferenceViews() {
    const cards = document.getElementById('referenceCards');
    const select = document.getElementById('referenceViewSelect');
    const head = document.getElementById('referenceHead');
    const body = document.getElementById('referenceBody');
    if (!cards || !select || !head || !body) return;
    cards.innerHTML = Object.entries(referenceCatalog).map(([key, item]) => {
      const count = referenceRows(key).length;
      return `<button class="reference-card ${key === selectedReferenceView ? 'active' : ''}" data-reference="${key}"><span>${item.label}</span><strong>${count}</strong><small>${item.hint}</small></button>`;
    }).join('');
    select.innerHTML = Object.entries(referenceCatalog).map(([key, item]) => `<option value="${key}" ${key === selectedReferenceView ? 'selected' : ''}>${item.label}</option>`).join('');
    const config = referenceCatalog[selectedReferenceView];
    const rows = referenceRows(selectedReferenceView);
    head.innerHTML = `<tr>${config.columns.map(c => `<th>${c.replaceAll('_',' ').toUpperCase()}</th>`).join('')}</tr>`;
    body.innerHTML = rows.length ? rows.slice(0, 1000).map(row => `<tr>${config.columns.map(c => `<td>${exportValue(row[c], c) || '—'}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${config.columns.length}" class="reference-empty">No hay registros disponibles para esta vista.</td></tr>`;
    cards.querySelectorAll('[data-reference]').forEach(card => card.addEventListener('click', () => { selectedReferenceView = card.dataset.reference; renderReferenceViews(); }));
    select.onchange = e => { selectedReferenceView = e.target.value; renderReferenceViews(); };
    document.getElementById('btnExportReference').onclick = () => performReferenceExport();
  }

  function performReferenceExport() {
    const config = referenceCatalog[selectedReferenceView];
    const rows = referenceRows(selectedReferenceView);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadExport(exportCsv(rows, config.columns), `${selectedReferenceView}-${stamp}.csv`, 'text/csv;charset=utf-8');
  }

  // ===================== EXPORTACIÓN DE TABLAS =====================
  function exportValue(value, key = '') {
    if (value === null || value === undefined) return '';
    if (key === 'no_sede') return formatSedeNo(value);
    if (Array.isArray(value)) return value.join(' | ');
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  function exportCsv(rows, columns) {
    const lines = [columns.join(',')];
    rows.forEach(row => lines.push(columns.map(col => {
      const value = exportValue(row[col], col);
      return /[",\n\r]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
    }).join(',')));
    return '\uFEFF' + lines.join('\r\n');
  }

  function downloadExport(content, filename, type) {
    const blob = new Blob([content], { type });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  function performExport(dataset, format) {
    const config = exportCatalog[dataset];
    if (!config) return;
    const rows = config.get() || [];
    const stamp = new Date().toISOString().slice(0, 10);
    const suffix = currentRegionId === 'ALL' ? 'global' : `region-${currentRegionId}`;
    if (format === 'json') {
      downloadExport(JSON.stringify(rows, null, 2), `${dataset}-${suffix}-${stamp}.json`, 'application/json;charset=utf-8');
    } else {
      downloadExport(exportCsv(rows, config.columns), `${dataset}-${suffix}-${stamp}.csv`, 'text/csv;charset=utf-8');
    }
  }

  function openExportModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
      <div class="modal-content" style="max-width:520px;">
        <div class="modal-header"><h2>Exportar tabla</h2><button class="close-btn" type="button">&times;</button></div>
        <div style="padding:1.5rem;">
          <p style="margin-top:0;color:var(--text-secondary);">Elige una tabla. Sedes, personal y aulas respetan los filtros y la región activa.</p>
          <label class="form-label">Tabla</label>
          <select class="form-control" id="exportDataset">${Object.entries(exportCatalog).map(([key, item]) => `<option value="${key}">${item.label}</option>`).join('')}</select>
          <label class="form-label" style="margin-top:1rem;">Formato</label>
          <select class="form-control" id="exportFormat"><option value="csv">CSV para Excel o Google Sheets</option><option value="json">JSON para respaldo o Google AI Studio</option></select>
          <div id="exportScope" style="margin-top:1rem;font-size:12px;color:var(--text-muted);"></div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:1.5rem;"><button class="btn btn-outline close-btn" type="button">Cancelar</button><button class="btn btn-primary" id="confirmExport" type="button">Descargar</button></div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    const scope = modal.querySelector('#exportScope');
    const updateScope = () => { scope.textContent = currentRegionId === 'ALL' ? 'Alcance: vista global.' : `Alcance: región ${currentRegionId}.`; };
    updateScope();
    modal.querySelectorAll('.close-btn').forEach(btn => btn.addEventListener('click', () => modal.remove()));
    modal.querySelector('#confirmExport').addEventListener('click', () => {
      performExport(modal.querySelector('#exportDataset').value, modal.querySelector('#exportFormat').value);
      modal.remove();
    });
  }

  document.getElementById('btnExportData')?.addEventListener('click', openExportModal);

  // ===================== INICIAR APP =====================
  initRegionSelector();
  initColumnCheckboxes();
  initHeaderFilters();
  renderCurrentView();
});
