import React, { useState, useMemo } from 'react';
import {
  TrendingUp, Wallet, Sparkles, Calendar, ChevronLeft, ChevronRight,
  Award, Layers, Plus, Trash2, Edit3, ShieldCheck, Smartphone,
  Copy, Eye, EyeOff, KeyRound, Download, Upload, RefreshCw, CheckCircle2, AlertTriangle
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
  setActiveTab,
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
  clearPresetGastoCat
}) {
  // Selector Maestro de Periodo en La Caja
  const todayISO = new Date().toISOString().slice(0, 10);
  const [periodMode, setPeriodMode] = useState('mensual'); // 'semanal' | 'mensual' | 'anual' | 'historico'
  const [selectedMonth, setSelectedMonth] = useState(todayISO.slice(0, 7)); // YYYY-MM
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [loteTableMode, setLoteTableMode] = useState('periodo'); // 'periodo' | 'historico'

  // Meta mensual editable
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaInput, setMetaInput] = useState(metaMensual || 1000);

  // Formulario Gastos a Parte
  const [gConcepto, setGConcepto] = useState('');
  const [gImporte, setGImporte] = useState('');
  const [gCategoria, setGCategoria] = useState(presetGastoCat || 'destacar');
  const [gPagadoPor, setGPagadoPor] = useState(currentUser || 'miguel');
  const [gFecha, setGFecha] = useState(todayISO);
  const [editingGasto, setEditingGasto] = useState(null);

  React.useEffect(() => {
    if (presetGastoCat) {
      setGCategoria(presetGastoCat);
      clearPresetGastoCat && clearPresetGastoCat();
    }
  }, [presetGastoCat, clearPresetGastoCat]);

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

  // Admin: cambio de contraseñas
  const [newPassMiguel, setNewPassMiguel] = useState('');
  const [newPassEsteban, setNewPassEsteban] = useState('');

  // Rango de fechas activo del Selector Maestro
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
    // Semanal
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

  // Mapas rápidos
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

  // Cálculos Globales Históricos + Periodo + Socios
  const metrics = useMemo(() => {
    // Histórico total
    const invPrendasHist = productos.reduce(
      (acc, p) => acc + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0),
      0
    );
    const invEnviosHist = lotes.reduce((acc, l) => acc + (Number(l.gastoEnvioProveedor) || 0), 0);
    const gastosAparteHist = gastosGenerales.reduce((acc, g) => acc + (Number(g.importe) || 0), 0);
    const inversionTotalGlobal = invPrendasHist + invEnviosHist + gastosAparteHist;

    const facturacionGlobal = ventas.reduce((acc, v) => acc + (Number(v.precioVenta) || 0), 0);
    const beneficioNetoGlobal = facturacionGlobal - inversionTotalGlobal;
    const breakEvenPctGlobal = inversionTotalGlobal > 0 ? (facturacionGlobal / inversionTotalGlobal) * 100 : 0;

    // Filtrado por periodo seleccionado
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

    // Rendimiento Individual por Socio (Protagonista)
    const calcSocio = (socio) => {
      const lotesSocio = lotes.filter((l) => (l.propietario || '').toLowerCase() === socio);
      const loteIds = new Set(lotesSocio.map((l) => l.id));
      const prodsSocio = productos.filter((p) => loteIds.has(p.loteId));

      const invLotesAll =
        prodsSocio.reduce((a, p) => a + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0), 0) +
        lotesSocio.reduce((a, l) => a + (Number(l.gastoEnvioProveedor) || 0), 0);
      const gastosPagadosAll = gastosGenerales
        .filter((g) => (g.pagadoPor || '').toLowerCase() === socio)
        .reduce((a, g) => a + (Number(g.importe) || 0), 0);

      const ventasSocioAll = ventas.filter((v) => {
        const l = lotesMap[v.loteId];
        return l ? (l.propietario || '').toLowerCase() === socio : (v.vendedor || '').toLowerCase() === socio;
      });
      const factAll = ventasSocioAll.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
      const netoAll = factAll - invLotesAll - gastosPagadosAll;

      // En el periodo seleccionado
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
        .filter((g) => (g.pagadoPor || '').toLowerCase() === socio)
        .reduce((a, g) => a + (Number(g.importe) || 0), 0);
      const netoPer = factPer - costePer - gastosPer;

      return {
        lotesCount: lotesSocio.length,
        invTotal: invLotes
