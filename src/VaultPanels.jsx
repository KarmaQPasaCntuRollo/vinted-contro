import React, { useState, useMemo } from 'react';
import {
  TrendingUp, Sparkles, Calendar, ChevronLeft, ChevronRight,
  Award, Layers, Plus, Trash2, Edit3, ShieldCheck, Smartphone,
  Copy, Eye, EyeOff, KeyRound, Download, Upload, RefreshCw
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';

const fmt = (n) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);

const CATS_GASTO = [
  { id: 'destacar', label: '✨ Gastos al Destacar', badge: 'bg-violet-500/15 text-violet-300 border-violet-400/30' },
  { id: 'moviles', label: '📱 Móviles y SIMs', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30' },
  { id: 'embalaje', label: '📦 Embalaje y Envíos', badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  { id: 'otros', label: '⚙️ Otros Gastos', badge: 'bg-slate-500/15 text-slate-300 border-slate-400/30' }
];

const getMonday = (d) => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const mon = new Date(date.setDate(diff));
  mon.setHours(0, 0, 0, 0);
  return mon;
};

export default function VaultPanels({
  activeTab,
  darkMode,
  currentUser,
  lotes,
  productos,
  ventas,
  cuentas,
  gastosGenerales,
  logs,
  metaMensual,
  onSaveMetaMensual,
  onOpenLote,
  onEditVenta,
  onVoidVenta,
  onSaveGasto,
  onUpdateGasto,
  onDeleteGasto,
  onSaveCuenta,
  onDeleteCuenta,
  onChangePassword,
  onCleanOrphanSales,
  onExportCSV,
  onExportJSON,
  onImportJSON,
  presetGastoCat,
  presetLoteId,
  clearPresetGastoCat
}) {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [periodMode, setPeriodMode] = useState('mensual');
  const [selectedMonth, setSelectedMonth] = useState(todayISO.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [loteTableMode, setLoteTableMode] = useState('periodo');

  const [editingMeta, setEditingMeta] = useState(false);
  const [metaInput, setMetaInput] = useState(metaMensual || 1000);

  // Formulario Gastos a Parte (con soporte de Lote vinculado)
  const [gConcepto, setGConcepto] = useState('');
  const [gImporte, setGImporte] = useState('');
  const [gCategoria, setGCategoria] = useState(presetGastoCat || 'destacar');
  const [gLoteId, setGLoteId] = useState(presetLoteId || '');
  const [gPagadoPor, setGPagadoPor] = useState(currentUser || 'miguel');
  const [gFecha, setGFecha] = useState(todayISO);
  const [editingGasto, setEditingGasto] = useState(null);

  React.useEffect(() => {
    if (presetGastoCat) {
      setGCategoria(presetGastoCat);
      if (presetLoteId) setGLoteId(presetLoteId);
      clearPresetGastoCat && clearPresetGastoCat();
    }
  }, [presetGastoCat, presetLoteId, clearPresetGastoCat]);

  // Formulario Multicuentas
  const [showCuentaForm, setShowCuentaForm] = useState(false);
  const [editingCuenta, setEditingCuenta] = useState(null);
  const [cForm, setCForm] = useState({
    dispositivo: '',
    usuarioVinted: '',
    passwordVinted: '',
    email: '',
    telefono: '',
    pinSim: '',
    pukSim: '',
    iban: '',
    tipo: 'Particular',
    responsable: currentUser || 'miguel',
    estado: 'Activa'
  });
  const [visiblePass, setVisiblePass] = useState({});

  const [newPassMiguel, setNewPassMiguel] = useState('');
  const [newPassEsteban, setNewPassEsteban] = useState('');

  const periodRange = useMemo(() => {
    if (periodMode === 'historico') {
      return { start: '2000-01-01', end: '2099-12-31', label: 'Histórico Completo' };
    }
    if (periodMode === 'mensual') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      const dObj = new Date(y, m - 1, 1);
      const label = dObj.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
      return {
        start: `${selectedMonth}-01`,
        end: `${selectedMonth}-${String(lastDay).padStart(2, '0')}`,
        label: label.charAt(0).toUpperCase() + label.slice(1)
      };
    }
    if (periodMode === 'anual') {
      return {
        start: `${selectedYear}-01-01`,
        end: `${selectedYear}-12-31`,
        label: `Año ${selectedYear}`
      };
    }
    const start = new Date(weekStart);
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 6);
    const sISO = start.toISOString().slice(0, 10);
    const eISO = end.toISOString().slice(0, 10);
    const label = `${start.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}`;
    return { start: sISO, end: eISO, label };
  }, [periodMode, selectedMonth, selectedYear, weekStart]);

  const shiftPeriod = (dir) => {
    if (periodMode === 'mensual') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const d = new Date(y, m - 1 + dir, 1);
      setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    } else if (periodMode === 'anual') {
      setSelectedYear((prev) => prev + dir);
    } else if (periodMode === 'semanal') {
      const next = new Date(weekStart);
      next.setDate(next.getDate() + dir * 7);
      setWeekStart(next);
    }
  };

  const lotesMap = useMemo(() => {
    const m = {};
    lotes.forEach((l) => { m[l.id] = l; });
    return m;
  }, [lotes]);

  const prodMap = useMemo(() => {
    const m = {};
    productos.forEach((p) => { m[p.id] = p; });
    return m;
  }, [productos]);

  // Destacados históricos y por lote (sin duplicar entre lote.gastoDestacados legacy y gastos_generales)
  const metrics = useMemo(() => {
    const invPrendasHist = productos.reduce(
      (acc, p) => acc + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0),
      0
    );
    const invEnviosHist = lotes.reduce((acc, l) => acc + (Number(l.gastoEnvioProveedor) || 0), 0);
    const invDestacadosLegacyLote = lotes.reduce((acc, l) => acc + (Number(l.gastoDestacados) || 0), 0);
    const gastosAparteHist = gastosGenerales.reduce((acc, g) => acc + (Number(g.importe) || 0), 0);

    // Gastos generales ya incluye todos los destacados guardados en gastos_generales (tengan loteId o no)
    const inversionTotalGlobal = invPrendasHist + invEnviosHist + invDestacadosLegacyLote + gastosAparteHist;

    const facturacionGlobal = ventas.reduce((acc, v) => acc + (Number(v.precioVenta) || 0), 0);
    const beneficioNetoGlobal = facturacionGlobal - inversionTotalGlobal;
    const breakEvenPctGlobal = inversionTotalGlobal > 0 ? (facturacionGlobal / inversionTotalGlobal) * 100 : 0;

    const ventasPeriodo = ventas.filter((v) => {
      const f = (v.fecha || '').slice(0, 10);
      return f >= periodRange.start && f <= periodRange.end;
    });
    const gastosPeriodo = gastosGenerales.filter((g) => {
      const f = (g.fecha || '').slice(0, 10);
      return f >= periodRange.start && f <= periodRange.end;
    });

    const facturacionPeriodo = ventasPeriodo.reduce((acc, v) => acc + (Number(v.precioVenta) || 0), 0);
    const costePrendasVendidasPeriodo = ventasPeriodo.reduce((acc, v) => {
      const p = prodMap[v.productoId];
      const coste = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
      return acc + coste;
    }, 0);
    const totalGastosPeriodo = gastosPeriodo.reduce((acc, g) => acc + (Number(g.importe) || 0), 0);
    const beneficioLimpioPeriodo = facturacionPeriodo - costePrendasVendidasPeriodo - totalGastosPeriodo;

    const lotesActivosEnPeriodo = new Set(ventasPeriodo.map((v) => v.loteId).filter(Boolean)).size;

    const calcSocio = (socio) => {
      const lotesSocio = lotes.filter((l) => (l.propietario || '').toLowerCase() === socio);
      const loteIds = new Set(lotesSocio.map((l) => l.id));
      const prodsSocio = productos.filter((p) => loteIds.has(p.loteId));

      const invPrendasEnvioSocio =
        prodsSocio.reduce((a, p) => a + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0), 0) +
        lotesSocio.reduce((a, l) => a + (Number(l.gastoEnvioProveedor) || 0) + (Number(l.gastoDestacados) || 0), 0);

      // Todos los gastos en gastos_generales imputables al socio (si tiene loteId va al dueño del lote; si no, a pagadoPor)
      const gastosImputadosSocioAll = gastosGenerales
        .filter((g) => {
          if (g.loteId && lotesMap[g.loteId]) {
            return (lotesMap[g.loteId].propietario || '').toLowerCase() === socio;
          }
          return (g.pagadoPor || '').toLowerCase() === socio;
        })
        .reduce((a, g) => a + (Number(g.importe) || 0), 0);

      const ventasSocioAll = ventas.filter((v) => {
        const l = lotesMap[v.loteId];
        return l ? (l.propietario || '').toLowerCase() === socio : (v.vendedor || '').toLowerCase() === socio;
      });
      const factAll = ventasSocioAll.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
      const netoAll = factAll - invPrendasEnvioSocio - gastosImputadosSocioAll;

      const ventasSocioPer = ventasPeriodo.filter((v) => {
        const l = lotesMap[v.loteId];
        return l ? (l.propietario || '').toLowerCase() === socio : (v.vendedor || '').toLowerCase() === socio;
      });
      const factPer = ventasSocioPer.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
      const costePer = ventasSocioPer.reduce((a, v) => {
        const p = prodMap[v.productoId];
        return a + (v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0));
      }, 0);
      const gastosPer = gastosPeriodo
        .filter((g) => {
          if (g.loteId && lotesMap[g.loteId]) {
            return (lotesMap[g.loteId].propietario || '').toLowerCase() === socio;
          }
          return (g.pagadoPor || '').toLowerCase() === socio;
        })
        .reduce((a, g) => a + (Number(g.importe) || 0), 0);
      const netoPer = factPer - costePer - gastosPer;

      return {
        lotesCount: lotesSocio.length,
        invTotal: invPrendasEnvioSocio + gastosImputadosSocioAll,
        factAll,
        netoAll,
        factPer,
        netoPer,
        udsPer: ventasSocioPer.length
      };
    };

    const miguel = calcSocio('miguel');
    const esteban = calcSocio('esteban');

    const gastosPorCat = {};
    CATS_GASTO.forEach((c) => { gastosPorCat[c.id] = 0; });
    const baseGastosLista = periodMode === 'historico' ? gastosGenerales : gastosPeriodo;
    baseGastosLista.forEach((g) => {
      const cat = CATS_GASTO.some((c) => c.id === g.categoria) ? g.categoria : 'otros';
      gastosPorCat[cat] += Number(g.importe) || 0;
    });
    if (periodMode === 'historico') {
      gastosPorCat.destacar += invDestacadosLegacyLote;
    }

    let chartData = [];
    if (periodMode === 'semanal') {
      const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        const iso = d.toISOString().slice(0, 10);
        const vDia = ventasPeriodo.filter((v) => (v.fecha || '').slice(0, 10) === iso);
        const gDia = gastosPeriodo.filter((g) => (g.fecha || '').slice(0, 10) === iso);
        const ing = vDia.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
        const gastoD = gDia.reduce((a, g) => a + (Number(g.importe) || 0), 0);
        const ben = vDia.reduce((a, v) => {
          const p = prodMap[v.productoId];
          const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
          return a + ((Number(v.precioVenta) || 0) - c);
        }, 0) - gastoD;
        chartData.push({ name: `${dias[i]} ${d.getDate()}`, Ingresos: Number(ing.toFixed(2)), Beneficio: Number(ben.toFixed(2)) });
      }
    } else if (periodMode === 'mensual') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const totalDays = new Date(y, m, 0).getDate();
      for (let day = 1; day <= totalDays; day++) {
        const iso = `${selectedMonth}-${String(day).padStart(2, '0')}`;
        const vDia = ventasPeriodo.filter((v) => (v.fecha || '').slice(0, 10) === iso);
        const gDia = gastosPeriodo.filter((g) => (g.fecha || '').slice(0, 10) === iso);
        const ing = vDia.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
        const gastoD = gDia.reduce((a, g) => a + (Number(g.importe) || 0), 0);
        const ben = vDia.reduce((a, v) => {
          const p = prodMap[v.productoId];
          const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
          return a + ((Number(v.precioVenta) || 0) - c);
        }, 0) - gastoD;
        chartData.push({ name: String(day).padStart(2, '0'), Ingresos: Number(ing.toFixed(2)), Beneficio: Number(ben.toFixed(2)) });
      }
    } else if (periodMode === 'anual') {
      const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      meses.forEach((nom, idx) => {
        const pref = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
        const vMes = ventasPeriodo.filter((v) => (v.fecha || '').startsWith(pref));
        const gMes = gastosPeriodo.filter((g) => (g.fecha || '').startsWith(pref));
        const ing = vMes.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
        const gastoM = gMes.reduce((a, g) => a + (Number(g.importe) || 0), 0);
        const ben = vMes.reduce((a, v) => {
          const p = prodMap[v.productoId];
          const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
          return a + ((Number(v.precioVenta) || 0) - c);
        }, 0) - gastoM;
        chartData.push({ name: nom, Ingresos: Number(ing.toFixed(2)), Beneficio: Number(ben.toFixed(2)) });
      });
    } else {
      const grouped = {};
      ventas.forEach((v) => {
        const ym = (v.fecha || todayISO).slice(0, 7);
        if (!grouped[ym]) grouped[ym] = { Ingresos: 0, Beneficio: 0 };
        const p = prodMap[v.productoId];
        const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
        grouped[ym].Ingresos += Number(v.precioVenta) || 0;
        grouped[ym].Beneficio += (Number(v.precioVenta) || 0) - c;
      });
      gastosGenerales.forEach((g) => {
        const ym = (g.fecha || todayISO).slice(0, 7);
        if (!grouped[ym]) grouped[ym] = { Ingresos: 0, Beneficio: 0 };
        grouped[ym].Beneficio -= Number(g.importe) || 0;
      });
      chartData = Object.keys(grouped)
        .sort()
        .map((ym) => ({
          name: ym,
          Ingresos: Number(grouped[ym].Ingresos.toFixed(2)),
          Beneficio: Number(grouped[ym].Beneficio.toFixed(2))
        }));
    }

    const rankingMap = {};
    ventasPeriodo.forEach((v) => {
      const key = v.productoId || v.productoNombre || 'Item';
      const p = prodMap[v.productoId];
      const nombre = p?.nombre || v.productoNombre || 'Artículo';
      const coste = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
      if (!rankingMap[key]) rankingMap[key] = { nombre, foto: p?.foto || '', uds: 0, facturado: 0, limpio: 0 };
      rankingMap[key].uds += 1;
      rankingMap[key].facturado += Number(v.precioVenta) || 0;
      rankingMap[key].limpio += (Number(v.precioVenta) || 0) - coste;
    });
    const topArticulos = Object.values(rankingMap)
      .sort((a, b) => b.limpio - a.limpio)
      .slice(0, 5);

    const currentYM = todayISO.slice(0, 7);
    const ventasMesActual = ventas.filter((v) => (v.fecha || '').startsWith(currentYM));
    const gastosMesActual = gastosGenerales.filter((g) => (g.fecha || '').startsWith(currentYM));
    const benMesActual =
      ventasMesActual.reduce((a, v) => {
        const p = prodMap[v.productoId];
        const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
        return a + ((Number(v.precioVenta) || 0) - c);
      }, 0) - gastosMesActual.reduce((a, g) => a + (Number(g.importe) || 0), 0);

    return {
      inversionTotalGlobal,
      facturacionGlobal,
      beneficioNetoGlobal,
      breakEvenPctGlobal,
      ventasPeriodo,
      gastosPeriodoFiltered: gastosPeriodo,
      gastosPeriodo: baseGastosLista,
      facturacionPeriodo,
      costePrendasVendidasPeriodo,
      totalGastosPeriodo,
      beneficioLimpioPeriodo,
      lotesActivosEnPeriodo,
      miguel,
      esteban,
      gastosPorCat,
      chartData,
      topArticulos,
      benMesActual
    };
  }, [lotes, productos, ventas, gastosGenerales, periodRange, periodMode, selectedMonth, selectedYear, weekStart, lotesMap, prodMap, todayISO]);

  const cardGlass = darkMode
    ? 'bg-[#0e1324]/80 border border-white/10 backdrop-blur-2xl shadow-xl'
    : 'bg-white/90 border border-slate-200/80 backdrop-blur-2xl shadow-lg';

  const handleSubmitGasto = (e) => {
    e.preventDefault();
    if (!gConcepto.trim() || !gImporte) return;
    const loteAsociado = gLoteId ? lotesMap[gLoteId] : null;
    const payload = {
      concepto: gConcepto.trim(),
      importe: Number(gImporte),
      categoria: gCategoria,
      loteId: gLoteId || '',
      loteNombre: loteAsociado?.nombre || '',
      pagadoPor: gPagadoPor,
      fecha: gFecha || todayISO
    };
    if (editingGasto) {
      onUpdateGasto(editingGasto.id, payload);
      setEditingGasto(null);
    } else {
      onSaveGasto(payload);
    }
    setGConcepto('');
    setGImporte('');
    setGLoteId('');
  };

  const startEditGasto = (g) => {
    setEditingGasto(g);
    setGConcepto(g.concepto || '');
    setGImporte(g.importe || '');
    setGCategoria(g.categoria || 'destacar');
    setGLoteId(g.loteId || '');
    setGPagadoPor(g.pagadoPor || currentUser);
    setGFecha((g.fecha || todayISO).slice(0, 10));
  };

  const handleSubmitCuenta = (e) => {
    e.preventDefault();
    if (!cForm.usuarioVinted.trim()) return;
    onSaveCuenta(cForm, editingCuenta?.id || null);
    setCForm({
      dispositivo: '',
      usuarioVinted: '',
      passwordVinted: '',
      email: '',
      telefono: '',
      pinSim: '',
      pukSim: '',
      iban: '',
      tipo: 'Particular',
      responsable: currentUser || 'miguel',
      estado: 'Activa'
    });
    setEditingCuenta(null);
    setShowCuentaForm(false);
  };

  if (activeTab === 'caja') {
    const faltaBreakEvenGlobal = Math.max(0, metrics.inversionTotalGlobal - metrics.facturacionGlobal);
    const superavitGlobal = Math.max(0, metrics.facturacionGlobal - metrics.inversionTotalGlobal);
    const pctMeta = metaMensual > 0 ? Math.min(100, Math.max(0, (metrics.benMesActual / metaMensual) * 100)) : 0;

    return (
      <div className="space-y-6 animate-fadeIn">
        {/* 1. PATRIMONIO ACUMULADO GLOBAL */}
        <div className={`${cardGlass} rounded-3xl p-6 relative overflow-hidden`}>
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                Acumulado Histórico Total · Todos los Lotes + Destacados + Gastos a Parte
              </span>
              <h2 className="text-2xl font-black mt-1">Patrimonio Global del Negocio</h2>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:gap-5">
              <div className="px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="text-[11px] uppercase text-slate-400 font-semibold">Total Invertido</div>
                <div className="text-lg sm:text-xl font-black">{fmt(metrics.inversionTotalGlobal)}</div>
              </div>
              <div className="px-4 py-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-400/30">
                <div className="text-[11px] uppercase text-cyan-300 font-semibold">Recolectado Total</div>
                <div className="text-lg sm:text-xl font-black text-cyan-400">{fmt(metrics.facturacionGlobal)}</div>
              </div>
              <div className={`px-4 py-2.5 rounded-2xl border ${metrics.beneficioNetoGlobal >= 0 ? 'bg-emerald-500/10 border-emerald-400/30' : 'bg-amber-500/10 border-amber-400/30'}`}>
                <div className="text-[11px] uppercase font-semibold text-slate-300">Limpio Histórico</div>
                <div className={`text-lg sm:text-xl font-black ${metrics.beneficioNetoGlobal >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {fmt(metrics.beneficioNetoGlobal)}
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-black/25 border border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-sm">
              <span className="font-bold flex items-center gap-2">
                {faltaBreakEvenGlobal > 0 ? (
                  <span className="text-amber-400">⏳ Faltan {fmt(faltaBreakEvenGlobal)} para cubrir el Break-Even Global</span>
                ) : (
                  <span className="text-emerald-400">🔥 ¡Break-Even Global Superado! +{fmt(superavitGlobal)} limpios por encima de toda la inversión</span>
                )}
              </span>
              <span className="font-black text-cyan-300">{metrics.breakEvenPctGlobal.toFixed(1)}% amortizado</span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-slate-800/90 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  faltaBreakEvenGlobal > 0
                    ? 'bg-gradient-to-r from-amber-500 via-orange-400 to-cyan-400 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                    : 'bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 shadow-[0_0_16px_rgba(16,185,129,0.6)]'
                }`}
                style={{ width: `${Math.min(100, metrics.breakEvenPctGlobal)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 2. SELECTOR MAESTRO DE PERIODO */}
        <div className={`${cardGlass} rounded-3xl p-4 flex flex-col md:flex-row items-center justify-between gap-4`}>
          <div className="flex items-center gap-2 bg-black/25 p-1.5 rounded-2xl border border-white/10 w-full md:w-auto justify-center">
            {[
              { id: 'semanal', label: 'Semanal' },
              { id: 'mensual', label: 'Mensual' },
              { id: 'anual', label: 'Anual' },
              { id: 'historico', label: 'Histórico' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setPeriodMode(t.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  periodMode === t.id
                    ? 'bg-gradient-to-r from-indigo-500 to-cyan-500 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {periodMode !== 'historico' && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => shiftPeriod(-1)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {periodMode === 'mensual' ? (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                  className="bg-black/30 border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-cyan-300 outline-none"
                />
              ) : (
                <div className="px-4 py-1.5 rounded-xl bg-black/30 border border-white/15 text-sm font-bold text-cyan-300 flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  {periodRange.label}
                </div>
              )}

              <button
                onClick={() => shiftPeriod(1)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* 3. TARJETAS KPI DEL PERIODO + META MENSUAL */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className={`${cardGlass} rounded-3xl p-5 border-t-2 border-t-cyan-400`}>
            <div className="text-xs font-bold uppercase text-cyan-400">Facturado ({periodRange.label})</div>
            <div className="text-3xl font-black mt-2 text-cyan-300">{fmt(metrics.facturacionPeriodo)}</div>
            <div className="text-xs text-slate-400 mt-2">
              {metrics.ventasPeriodo.length} ventas · {metrics.lotesActivosEnPeriodo} lotes con movimiento
            </div>
          </div>

          <div className={`${cardGlass} rounded-3xl p-5 border-t-2 border-t-amber-400`}>
            <div className="text-xs font-bold uppercase text-amber-400">Coste Prendas + Destacar / Gastos</div>
            <div className="text-3xl font-black mt-2 text-amber-300">
              {fmt(metrics.costePrendasVendidasPeriodo + metrics.totalGastosPeriodo)}
            </div>
            <div className="text-xs text-slate-400 mt-2">
              Prendas: {fmt(metrics.costePrendasVendidasPeriodo)} · Destacar/Gastos: {fmt(metrics.totalGastosPeriodo)}
            </div>
          </div>

          <div className={`${cardGlass} rounded-3xl p-5 border-t-2 ${metrics.beneficioLimpioPeriodo >= 0 ? 'border-t-emerald-400' : 'border-t-rose-400'}`}>
            <div className="text-xs font-bold uppercase text-emerald-400">Beneficio Limpio ({periodRange.label})</div>
            <div className={`text-3xl font-black mt-2 ${metrics.beneficioLimpioPeriodo >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {fmt(metrics.beneficioLimpioPeriodo)}
            </div>
            <div className="text-xs text-slate-400 mt-2">
              Descontando coste de prenda, destacados y gastos del periodo
            </div>
          </div>

          <div className={`${cardGlass} rounded-3xl p-5 border-t-2 border-t-violet-400`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-violet-300">🎯 Meta Beneficio Este Mes</span>
              <button
                onClick={() => {
                  if (editingMeta) {
                    onSaveMetaMensual(Number(metaInput) || 1000);
                    setEditingMeta(false);
                  } else {
                    setMetaInput(metaMensual || 1000);
                    setEditingMeta(true);
                  }
                }}
                className="text-xs px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-300 hover:bg-violet-500/30 font-bold"
              >
                {editingMeta ? 'Guardar' : 'Editar'}
              </button>
            </div>
            {editingMeta ? (
              <input
                type="number"
                value={metaInput}
                onChange={(e) => setMetaInput(e.target.value)}
                className="mt-2 w-full bg-black/40 border border-violet-400/40 rounded-xl px-3 py-1.5 text-lg font-black text-white"
              />
            ) : (
              <div className="text-2xl font-black mt-2 text-violet-300">
                {fmt(metrics.benMesActual)} <span className="text-sm text-slate-400 font-semibold">/ {fmt(metaMensual)}</span>
              </div>
            )}
            <div className="w-full h-2.5 rounded-full bg-slate-800 mt-3 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-400 transition-all duration-700"
                style={{ width: `${pctMeta}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 mt-1.5">{pctMeta.toFixed(1)}% completado este mes</div>
          </div>
        </div>

        {/* 4. PROTAGONISMO DE CADA SOCIO + DATO CONJUNTO 50/50 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`${cardGlass} lg:col-span-5 rounded-3xl p-6 border-l-4 border-l-cyan-400`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center font-black text-cyan-300 text-lg">
                  M
                </div>
                <div>
                  <h3 className="font-black text-lg">Rendimiento de Miguel</h3>
                  <span className="text-xs text-slate-400">{metrics.miguel.lotesCount} lotes propios gestionados</span>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                {metrics.miguel.udsPer} ventas en periodo
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
                <div className="text-[11px] text-slate-400 uppercase font-bold">Facturado ({periodMode})</div>
                <div className="text-xl font-black text-cyan-300 mt-0.5">{fmt(metrics.miguel.factPer)}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
                <div className="text-[11px] text-slate-400 uppercase font-bold">Limpio ({periodMode})</div>
                <div className={`text-xl font-black mt-0.5 ${metrics.miguel.netoPer >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {fmt(metrics.miguel.netoPer)}
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-white/10">
              <span>Histórico Miguel (incl. destacar): Inv. {fmt(metrics.miguel.invTotal)}</span>
              <span className="font-bold text-white">Neto Total: {fmt(metrics.miguel.netoAll)}</span>
            </div>
          </div>

          <div className={`${cardGlass} lg:col-span-5 rounded-3xl p-6 border-l-4 border-l-emerald-400`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center font-black text-emerald-300 text-lg">
                  E
                </div>
                <div>
                  <h3 className="font-black text-lg">Rendimiento de Esteban</h3>
                  <span className="text-xs text-slate-400">{metrics.esteban.lotesCount} lotes propios gestionados</span>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                {metrics.esteban.udsPer} ventas en periodo
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
                <div className="text-[11px] text-slate-400 uppercase font-bold">Facturado ({periodMode})</div>
                <div className="text-xl font-black text-emerald-300 mt-0.5">{fmt(metrics.esteban.factPer)}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
                <div className="text-[11px] text-slate-400 uppercase font-bold">Limpio ({periodMode})</div>
                <div className={`text-xl font-black mt-0.5 ${metrics.esteban.netoPer >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {fmt(metrics.esteban.netoPer)}
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-white/10">
              <span>Histórico Esteban (incl. destacar): Inv. {fmt(metrics.esteban.invTotal)}</span>
              <span className="font-bold text-white">Neto Total: {fmt(metrics.esteban.netoAll)}</span>
            </div>
          </div>

          <div className={`${cardGlass} lg:col-span-2 rounded-3xl p-5 flex flex-col justify-between border border-indigo-400/25`}>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300">
                Dato Conjunto 50 / 50
              </span>
              <div className="text-xs text-slate-400 mt-1">Mitad exacta del limpio en {periodRange.label}:</div>
              <div className="text-xl font-black text-indigo-300 mt-1">
                {fmt(metrics.beneficioLimpioPeriodo / 2)} <span className="text-[11px] font-normal">/ socio</span>
              </div>
            </div>
            <div className="pt-3 mt-3 border-t border-white/10">
              <div className="text-[11px] text-slate-400">50% Histórico Global:</div>
              <div className="text-base font-black text-white">{fmt(metrics.beneficioNetoGlobal / 2)}</div>
            </div>
          </div>
        </div>

        {/* 5. GRÁFICA DE EVOLUCIÓN + RANKING TOP ARTÍCULOS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={`${cardGlass} lg:col-span-2 rounded-3xl p-6`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-black text-lg flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-cyan-400" /> Evolución · {periodRange.label}
                </h3>
                <p className="text-xs text-slate-400">Ingresos brutos vs. Beneficio limpio real (descontando gastos/destacados)</p>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.chartData}>
                  <defs>
                    <linearGradient id="colIng" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colBen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1020',
                      borderColor: 'rgba(255,255,255,0.15)',
                      borderRadius: '16px',
                      color: '#fff'
                    }}
                  />
                  <Area type="monotone" dataKey="Ingresos" stroke="#22d3ee" strokeWidth={2.5} fill="url(#colIng)" />
                  <Area type="monotone" dataKey="Beneficio" stroke="#10b981" strokeWidth={2.5} fill="url(#colBen)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`${cardGlass} rounded-3xl p-6`}>
            <h3 className="font-black text-lg flex items-center gap-2 mb-4">
              <Award className="w-5 h-5 text-amber-400" /> Top Artículos ({periodMode})
            </h3>
            {metrics.topArticulos.length === 0 ? (
              <div className="text-sm text-slate-400 py-10 text-center">Sin ventas registradas en este periodo.</div>
            ) : (
              <div className="space-y-3">
                {metrics.topArticulos.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-black/25 border border-white/10">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-300 font-black text-xs flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <div className="truncate">
                        <div className="font-bold text-sm truncate">{it.nombre}</div>
                        <div className="text-[11px] text-slate-400">{it.uds} uds · Fact: {fmt(it.facturado)}</div>
                      </div>
                    </div>
                    <span className="font-black text-sm text-emerald-400 shrink-0">+{fmt(it.limpio)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 6. DESGLOSE DE GASTOS A PARTE Y DESTACADOS (CON VÍNCULO A LOTES) */}
        <div className={`${cardGlass} rounded-3xl p-6`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-black text-xl flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-violet-400" /> Desglose de Gastos a Parte y Destacados
              </h3>
              <p className="text-xs text-slate-400">
                Si vinculas un gasto al destacar a un lote, se sumará también automáticamente a la inversión y cuentas de ese lote
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {CATS_GASTO.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setGCategoria(c.id);
                    if (!gConcepto) setGConcepto(c.label.replace(/^[^\s]+\s/, ''));
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${c.badge}`}
                >
                  + {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {CATS_GASTO.map((c) => (
              <div key={c.id} className="p-4 rounded-2xl bg-black/25 border border-white/10">
                <div className="text-xs font-bold text-slate-300">{c.label}</div>
                <div className="text-2xl font-black mt-1">{fmt(metrics.gastosPorCat[c.id] || 0)}</div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmitGasto} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 mb-5 p-4 rounded-2xl bg-black/20 border border-white/10">
            <input
              type="text"
              placeholder="Concepto (ej: Destacar Vomero / Móvil)"
              value={gConcepto}
              onChange={(e) => setGConcepto(e.target.value)}
              className="lg:col-span-2 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
              required
            />
            <input
              type="number"
              step="0.01"
              placeholder="Importe (€)"
              value={gImporte}
              onChange={(e) => setGImporte(e.target.value)}
              className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
              required
            />
            <select
              value={gCategoria}
              onChange={(e) => setGCategoria(e.target.value)}
              className="bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2 text-sm"
            >
              {CATS_GASTO.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <select
              value={gLoteId}
              onChange={(e) => setGLoteId(e.target.value)}
              className="bg-[#0d1326] border border-violet-400/30 rounded-xl px-3 py-2 text-sm text-violet-200"
              title="Vincular opcionalmente a un lote para reflejarlo en sus cuentas"
            >
              <option value="">Sin lote (General)</option>
              {lotes.map((l) => (
                <option key={l.id} value={l.id}>Lote: {l.nombre}</option>
              ))}
            </select>
            <select
              value={gPagadoPor}
              onChange={(e) => setGPagadoPor(e.target.value)}
              className="bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2 text-sm"
            >
              <option value="miguel">Pagado por Miguel</option>
              <option value="esteban">Pagado por Esteban</option>
            </select>
            <div className="flex gap-2">
              <input
                type="date"
                value={gFecha}
                onChange={(e) => setGFecha(e.target.value)}
                className="w-full bg-black/40 border border-white/15 rounded-xl px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 text-white font-bold text-sm shrink-0"
              >
                {editingGasto ? 'Guardar' : 'Añadir'}
              </button>
            </div>
          </form>

          {metrics.gastosPeriodo.length > 0 && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {metrics.gastosPeriodo.map((g) => {
                const catObj = CATS_GASTO.find((c) => c.id === g.categoria) || CATS_GASTO[3];
                const nombreLote = g.loteId ? (lotesMap[g.loteId]?.nombre || g.loteNombre || 'Lote') : null;
                return (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-black/25 border border-white/10 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border ${catObj.badge}`}>
                        {catObj.label}
                      </span>
                      {nombreLote && (
                        <button
                          type="button"
                          onClick={() => g.loteId && onOpenLote(g.loteId)}
                          className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 hover:bg-indigo-500/30"
                        >
                          📦 {nombreLote}
                        </button>
                      )}
                      <span className="font-bold">{g.concepto}</span>
                      <span className="text-xs text-slate-400">· {g.pagadoPor} · {(g.fecha || '').slice(0, 10)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-black text-rose-400">-{fmt(g.importe)}</span>
                      <button onClick={() => startEditGasto(g)} className="text-slate-400 hover:text-cyan-300">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => onDeleteGasto(g.id)} className="text-slate-400 hover:text-rose-400">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 7. TABLA RESUMEN DE TODOS LOS LOTES (CONTANDO DESTACADOS DEL LOTE) */}
        <div className={`${cardGlass} rounded-3xl p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-black text-lg flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-400" /> Aportación por Lotes (incluyendo Gastos de Destacar)
            </h3>
            <div className="flex bg-black/30 p-1 rounded-xl border border-white/10 text-xs font-bold">
              <button
                onClick={() => setLoteTableMode('periodo')}
                className={`px-3 py-1.5 rounded-lg ${loteTableMode === 'periodo' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
              >
                En este periodo ({periodRange.label})
              </button>
              <button
                onClick={() => setLoteTableMode('historico')}
                className={`px-3 py-1.5 rounded-lg ${loteTableMode === 'historico' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
              >
                Total histórico del lote
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-3 px-3">Lote</th>
                  <th className="py-3 px-3">Socio</th>
                  <th className="py-3 px-3">✨ Destacados</th>
                  <th className="py-3 px-3">Inversión Total (c/ Destacar)</th>
                  <th className="py-3 px-3">{loteTableMode === 'periodo' ? 'Facturado Periodo' : 'Recolectado Total'}</th>
                  <th className="py-3 px-3">{loteTableMode === 'periodo' ? 'Limpio Periodo' : 'Balance Neto Lote'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {lotes.map((l) => {
                  const prodsL = productos.filter((p) => p.loteId === l.id);
                  const gastosLoteAll = gastosGenerales.filter((g) => g.loteId === l.id);
                  const destacadosHistLote =
                    (Number(l.gastoDestacados) || 0) +
                    gastosLoteAll.reduce((a, g) => a + (Number(g.importe) || 0), 0);

                  const invL =
                    prodsL.reduce((a, p) => a + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0), 0) +
                    (Number(l.gastoEnvioProveedor) || 0) +
                    destacadosHistLote;

                  const ventasFuente = loteTableMode === 'periodo'
                    ? metrics.ventasPeriodo.filter((v) => v.loteId === l.id)
                    : ventas.filter((v) => v.loteId === l.id);

                  const gastosLotePeriodo = metrics.gastosPeriodoFiltered
                    .filter((g) => g.loteId === l.id)
                    .reduce((a, g) => a + (Number(g.importe) || 0), 0);

                  const factL = ventasFuente.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
                  const costeVendL = ventasFuente.reduce((a, v) => {
                    const p = prodMap[v.productoId];
                    return a + (v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0));
                  }, 0);

                  const netoMostrar = loteTableMode === 'periodo'
                    ? factL - costeVendL - gastosLotePeriodo
                    : factL - invL;

                  const destMostrar = loteTableMode === 'periodo' ? gastosLotePeriodo : destacadosHistLote;

                  return (
                    <tr
                      key={l.id}
                      onClick={() => onOpenLote(l.id)}
                      className="hover:bg-white/5 cursor-pointer transition"
                    >
                      <td className="py-3 px-3 font-bold text-cyan-300">{l.nombre}</td>
                      <td className="py-3 px-3 capitalize">{l.propietario || 'Sin asignar'}</td>
                      <td className="py-3 px-3 font-bold text-violet-300">{fmt(destMostrar)}</td>
                      <td className="py-3 px-3 font-semibold">{fmt(invL)}</td>
                      <td className="py-3 px-3 font-bold text-cyan-300">{fmt(factL)} ({ventasFuente.length} uds)</td>
                      <td className={`py-3 px-3 font-black ${netoMostrar >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {fmt(netoMostrar)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 8. REGISTRO GLOBAL DE VENTAS */}
        <div className={`${cardGlass} rounded-3xl p-6`}>
          <h3 className="font-black text-lg mb-4">
            Registro Global de Ventas ({metrics.ventasPeriodo.length} en {periodRange.label})
          </h3>
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {metrics.ventasPeriodo.slice(0, 60).map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-black/25 border border-white/10 text-sm">
                <div>
                  <span className="font-bold">{v.productoNombre || prodMap[v.productoId]?.nombre || 'Prenda'}</span>
                  {v.talla && (
                    <span className="ml-2 px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 text-xs font-bold">
                      Talla {v.talla}
                    </span>
                  )}
                  <div className="text-xs text-slate-400 mt-0.5">
                    {(v.fecha || '').slice(0, 10)} · Cuenta: {v.cuentaNombre || 'Manual'} · Socio: {v.vendedor || '—'}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-black text-emerald-400 text-base">{fmt(v.precioVenta)}</span>
                  <button
                    onClick={() => onEditVenta(v)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 text-xs font-bold flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Editar
                  </button>
                  <button
                    onClick={() => onVoidVenta(v)}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-xs font-bold"
                  >
                    Anular
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'multicuentas') {
    const yearActual = String(new Date().getFullYear());
    return (
      <div className="space-y-6 animate-fadeIn">
        <div className={`${cardGlass} rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4`}>
          <div>
            <h2 className="text-2xl font-black flex items-center gap-2">
              <Smartphone className="w-6 h-6 text-cyan-400" /> Bóveda de Multicuentas y Control Fiscal DAC7
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Límite anual DAC7 para cuentas Particulares: 30 ventas o 2.000 € por año natural ({yearActual})
            </p>
          </div>
          <button
            onClick={() => {
              setEditingCuenta(null);
              setShowCuentaForm(!showCuentaForm);
            }}
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-white font-bold text-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Nueva Multicuenta
          </button>
        </div>

        {showCuentaForm && (
          <form onSubmit={handleSubmitCuenta} className={`${cardGlass} rounded-3xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`}>
            <input placeholder="Dispositivo (ej: iPhone 11 Negro)" value={cForm.dispositivo} onChange={(e) => setCForm({ ...cForm, dispositivo: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <input placeholder="Usuario Vinted *" required value={cForm.usuarioVinted} onChange={(e) => setCForm({ ...cForm, usuarioVinted: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <input placeholder="Contraseña Vinted" value={cForm.passwordVinted} onChange={(e) => setCForm({ ...cForm, passwordVinted: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <input placeholder="Email asociado" value={cForm.email} onChange={(e) => setCForm({ ...cForm, email: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <input placeholder="Teléfono SIM" value={cForm.telefono} onChange={(e) => setCForm({ ...cForm, telefono: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <input placeholder="PIN / PUK SIM" value={cForm.pinSim} onChange={(e) => setCForm({ ...cForm, pinSim: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <input placeholder="IBAN Bancario" value={cForm.iban} onChange={(e) => setCForm({ ...cForm, iban: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <select value={cForm.tipo} onChange={(e) => setCForm({ ...cForm, tipo: e.target.value })} className="bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2 text-sm w-1/2">
                <option value="Particular">Particular (DAC7)</option>
                <option value="Vinted Pro">Vinted Pro</option>
              </select>
              <select value={cForm.responsable} onChange={(e) => setCForm({ ...cForm, responsable: e.target.value })} className="bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2 text-sm w-1/2">
                <option value="miguel">Miguel</option>
                <option value="esteban">Esteban</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 mt-2">
              <button type="button" onClick={() => setShowCuentaForm(false)} className="px-4 py-2 rounded-xl bg-white/10 text-sm">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm">Guardar Cuenta</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {cuentas.map((c) => {
            const ventasC = ventas.filter((v) => v.cuentaId === c.id && (v.fecha || '').startsWith(yearActual));
            const numV = ventasC.length;
            const eurV = ventasC.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
            const pctV = Math.min(100, (numV / 30) * 100);
            const pctE = Math.min(100, (eurV / 2000) * 100);
            const maxPct = Math.max(pctV, pctE);
            const isPro = c.tipo === 'Vinted Pro';

            return (
              <div key={c.id} className={`${cardGlass} rounded-3xl p-6 space-y-4`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-lg">@{c.usuarioVinted}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${isPro ? 'bg-violet-500/20 text-violet-300' : 'bg-cyan-500/20 text-cyan-300'}`}>
                        {c.tipo || 'Particular'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      📱 {c.dispositivo || 'Sin móvil'} · Resp: <span className="capitalize text-white">{c.responsable}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setEditingCuenta(c);
                        setCForm({ ...c });
                        setShowCuentaForm(true);
                      }}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10"
                    >
                      <Edit3 className="w-4 h-4 text-cyan-300" />
                    </button>
                    <button onClick={() => onDeleteCuenta(c.id)} className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20">
                      <Trash2 className="w-4 h-4 text-rose-400" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-black/25 p-3 rounded-2xl border border-white/10">
                  <div>
                    <span className="text-slate-400 block">Email / Teléfono:</span>
                    <span className="font-semibold">{c.email || '—'} · {c.telefono || '—'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-slate-400 block">Clave Vinted:</span>
                      <span className="font-mono font-bold">
                        {visiblePass[c.id] ? c.passwordVinted || '—' : '••••••••'}
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setVisiblePass({ ...visiblePass, [c.id]: !visiblePass[c.id] })} className="p-1.5 rounded-lg bg-white/5">
                        {visiblePass[c.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={() => navigator.clipboard.writeText(c.passwordVinted || '')} className="p-1.5 rounded-lg bg-white/5">
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {!isPro && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>Semáforo DAC7 ({yearActual}): {numV}/30 ventas · {fmt(eurV)} / 2.000 €</span>
                      <span className={maxPct >= 85 ? 'text-rose-400' : maxPct >= 65 ? 'text-amber-400' : 'text-emerald-400'}>
                        {maxPct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          maxPct >= 85 ? 'bg-rose-500' : maxPct >= 65 ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${maxPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardGlass} rounded-3xl p-6 space-y-4`}>
          <h3 className="font-black text-lg flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-cyan-400" /> Contraseñas de Acceso (50/50)
          </h3>
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Nueva clave para Miguel"
                value={newPassMiguel}
                onChange={(e) => setNewPassMiguel(e.target.value)}
                className="flex-1 bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm"
              />
              <button
                onClick={() => {
                  if (newPassMiguel.trim()) {
                    onChangePassword('miguel', newPassMiguel.trim());
                    setNewPassMiguel('');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
              >
                Actualizar Miguel
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Nueva clave para Esteban"
                value={newPassEsteban}
                onChange={(e) => setNewPassEsteban(e.target.value)}
                className="flex-1 bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-sm"
              />
              <button
                onClick={() => {
                  if (newPassEsteban.trim()) {
                    onChangePassword('esteban', newPassEsteban.trim());
                    setNewPassEsteban('');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                Actualizar Esteban
              </button>
            </div>
          </div>
        </div>

        <div className={`${cardGlass} rounded-3xl p-6 space-y-4`}>
          <h3 className="font-black text-lg flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" /> Copias de Seguridad y Mantenimiento
          </h3>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={onExportCSV}
              className="px-4 py-2.5 rounded-2xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold text-xs flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Exportar Ventas (.CSV Excel)
            </button>
            <button
              onClick={onExportJSON}
              className="px-4 py-2.5 rounded-2xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 font-bold text-xs flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Descargar Backup Total (.JSON)
            </button>
            <label className="px-4 py-2.5 rounded-2xl bg-violet-500/20 text-violet-300 border border-violet-400/30 font-bold text-xs flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" /> Restaurar Backup (.JSON)
              <input type="file" accept=".json" onChange={onImportJSON} className="hidden" />
            </label>
            <button
              onClick={onCleanOrphanSales}
              className="px-4 py-2.5 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-400/30 font-bold text-xs flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" /> Recalcular / Limpiar Huérfanas
            </button>
          </div>
        </div>
      </div>

      <div className={`${cardGlass} rounded-3xl p-6`}>
        <h3 className="font-black text-lg mb-4">Historial de Actividad Reciente</h3>
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1 text-xs">
          {logs.slice(0, 50).map((lg) => (
            <div key={lg.id} className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-black/25 border border-white/5">
              <span>
                <strong className="uppercase text-cyan-300">{lg.usuario || 'Sistema'}:</strong> {lg.accion}
              </span>
              <span className="text-slate-500">{lg.fecha ? new Date(lg.fecha).toLocaleString('es-ES') : ''}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
