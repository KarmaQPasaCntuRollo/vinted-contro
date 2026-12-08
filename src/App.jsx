import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore, collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc
} from 'firebase/firestore';
import {
  Package, Wallet, Smartphone, Shield, Search, Zap, Truck, Calculator,
  Bell, Sun, Moon, LogOut, Plus, ArrowLeft, Edit3, Trash2, Copy,
  Archive, Sparkles, Upload, X, TrendingUp, Calendar,
  ChevronLeft, ChevronRight, Award, Layers, ShieldCheck, Eye, EyeOff,
  KeyRound, Download, RefreshCw, LayoutDashboard, CreditCard
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';

// Escudo Anti-Pantalla Blanca
class SafeBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#060913] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#0d1323] border border-rose-500/40 rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-black text-rose-400">Error detectado en el Dashboard</h2>
            <p className="text-xs text-slate-300 font-mono bg-black/40 p-3 rounded-xl overflow-auto">
              {String(this.state.error?.message || this.state.error)}
            </p>
            <button
              onClick={() => {
                localStorage.clear();
                window.location.reload();
              }}
              className="px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs"
            >
              Limpiar caché y recargar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const firebaseConfig = {
  apiKey: "AIzaSyDpaDFsG0slekmBfpAUP6HIuQSrzwvzBwo",
  authDomain: "vinted-2422a.firebaseapp.com",
  projectId: "vinted-2422a",
  storageBucket: "vinted-2422a.firebasestorage.app",
  messagingSenderId: "862622813674",
  appId: "1:862622813674:web:55663ff6a328c5ff1ef693",
  measurementId: "G-XDS120RGBG"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const fmt = (n) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);

const getMonday = (d) => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const mon = new Date(date.setDate(diff));
  mon.setHours(0, 0, 0, 0);
  return mon;
};

const CATS_EXTRA_LOTE = [
  { id: 'destacar', label: '✨ Destacar Vinted', defaultDestino: 'inversion', badge: 'bg-violet-500/15 text-violet-300 border-violet-400/30' },
  { id: 'compra_rapida', label: '⚡ Compra Rápida / Uso Saldo', defaultDestino: 'saldo', badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30' },
  { id: 'moviles', label: '📱 Móviles y SIMs', defaultDestino: 'inversion', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30' },
  { id: 'embalaje', label: '📦 Embalaje / Bolsas', defaultDestino: 'inversion', badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  { id: 'otros', label: '⚙️ Otro Gasto', defaultDestino: 'saldo', badge: 'bg-slate-500/15 text-slate-300 border-slate-400/30' }
];

const parseTallas = (txt) => {
  const res = {};
  if (!txt || !String(txt).trim()) return res;
  String(txt).split(',').forEach((part) => {
    const [k, v] = part.split(':').map((s) => s.trim());
    if (k) res[k] = Math.max(0, parseInt(v ?? '1', 10) || 0);
  });
  return res;
};

const stringifyTallas = (obj) => {
  if (!obj || typeof obj !== 'object') return '';
  return Object.entries(obj)
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');
};

const compressImg = (file) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const max = 360;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

// ============================================================================
// PANELES DEL DASHBOARD: LA CAJA, MULTICUENTAS Y ADMIN
// ============================================================================
function VaultPanels({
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
  onSaveCuenta,
  onDeleteCuenta,
  onChangePassword,
  onCleanOrphanSales,
  onExportCSV,
  onExportJSON,
  onImportJSON
}) {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [periodMode, setPeriodMode] = useState('mensual');
  const [selectedMonth, setSelectedMonth] = useState(todayISO.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [loteTableMode, setLoteTableMode] = useState('periodo');

  const [editingMeta, setEditingMeta] = useState(false);
  const [metaInput, setMetaInput] = useState(metaMensual || 1000);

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
      const parts = (selectedMonth || todayISO.slice(0, 7)).split('-').map(Number);
      const y = parts[0] || 2026;
      const m = parts[1] || 1;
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
  }, [periodMode, selectedMonth, selectedYear, weekStart, todayISO]);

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

  const metrics = useMemo(() => {
    const gastosInversionAll = gastosGenerales.filter((g) => (g.destino || 'inversion') !== 'saldo');
    const gastosSaldoAll = gastosGenerales.filter((g) => g.destino === 'saldo');

    const invPrendasHist = productos.reduce(
      (acc, p) => acc + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0),
      0
    );
    const invEnviosHist = lotes.reduce((acc, l) => acc + (Number(l.gastoEnvioProveedor) || 0), 0);
    const invDestacadosLegacyLote = lotes.reduce((acc, l) => acc + (Number(l.gastoDestacados) || 0), 0);
    const gastosExtraInvHist = gastosInversionAll.reduce((acc, g) => acc + (Number(g.importe) || 0), 0);
    const gastosRestadosSaldoHist = gastosSaldoAll.reduce((acc, g) => acc + (Number(g.importe) || 0), 0);

    const inversionTotalGlobal = invPrendasHist + invEnviosHist + invDestacadosLegacyLote + gastosExtraInvHist;
    const facturacionGlobal = ventas.reduce((acc, v) => acc + (Number(v.precioVenta) || 0), 0);
    const beneficioNetoGlobal = facturacionGlobal - inversionTotalGlobal;
    const saldoDisponibleGlobal = facturacionGlobal - gastosRestadosSaldoHist;
    const breakEvenPctGlobal = inversionTotalGlobal > 0 ? (facturacionGlobal / inversionTotalGlobal) * 100 : 0;

    const ventasPeriodo = ventas.filter((v) => {
      const f = (v.fecha || '').slice(0, 10);
      return f >= periodRange.start && f <= periodRange.end;
    });
    const gastosExtraInvPeriodo = gastosInversionAll.filter((g) => {
      const f = (g.fecha || '').slice(0, 10);
      return f >= periodRange.start && f <= periodRange.end;
    });
    const gastosSaldoPeriodo = gastosSaldoAll.filter((g) => {
      const f = (g.fecha || '').slice(0, 10);
      return f >= periodRange.start && f <= periodRange.end;
    });

    const facturacionPeriodo = ventasPeriodo.reduce((acc, v) => acc + (Number(v.precioVenta) || 0), 0);
    const costePrendasVendidasPeriodo = ventasPeriodo.reduce((acc, v) => {
      const p = prodMap[v.productoId];
      const coste = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
      return acc + coste;
    }, 0);
    const totalGastosExtraLotesPeriodo = gastosExtraInvPeriodo.reduce((acc, g) => acc + (Number(g.importe) || 0), 0);
    const totalGastosSaldoPeriodo = gastosSaldoPeriodo.reduce((acc, g) => acc + (Number(g.importe) || 0), 0);

    const beneficioLimpioPeriodo =
      periodMode === 'historico'
        ? beneficioNetoGlobal
        : facturacionPeriodo - costePrendasVendidasPeriodo - totalGastosExtraLotesPeriodo;

    const lotesActivosEnPeriodo = new Set(ventasPeriodo.map((v) => v.loteId).filter(Boolean)).size;

    const calcSocio = (socio) => {
      const lotesSocio = lotes.filter((l) => (l.propietario || '').toLowerCase() === socio);
      const loteIds = new Set(lotesSocio.map((l) => l.id));
      const prodsSocio = productos.filter((p) => loteIds.has(p.loteId));

      const invPrendasEnvioSocio =
        prodsSocio.reduce((a, p) => a + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0), 0) +
        lotesSocio.reduce((a, l) => a + (Number(l.gastoEnvioProveedor) || 0) + (Number(l.gastoDestacados) || 0), 0);

      const perteneceSocio = (g) => {
        if (g.loteId && lotesMap[g.loteId]) {
          return (lotesMap[g.loteId].propietario || '').toLowerCase() === socio;
        }
        return (g.pagadoPor || '').toLowerCase() === socio;
      };

      const gastosInvSocioAll = gastosInversionAll.filter(perteneceSocio).reduce((a, g) => a + (Number(g.importe) || 0), 0);
      const gastosSaldoSocioAll = gastosSaldoAll.filter(perteneceSocio).reduce((a, g) => a + (Number(g.importe) || 0), 0);

      const ventasSocioAll = ventas.filter((v) => {
        const l = lotesMap[v.loteId];
        return l ? (l.propietario || '').toLowerCase() === socio : (v.vendedor || '').toLowerCase() === socio;
      });
      const factAll = ventasSocioAll.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
      const netoAll = factAll - invPrendasEnvioSocio - gastosInvSocioAll;
      const saldoAll = factAll - gastosSaldoSocioAll;

      const ventasSocioPer = ventasPeriodo.filter((v) => {
        const l = lotesMap[v.loteId];
        return l ? (l.propietario || '').toLowerCase() === socio : (v.vendedor || '').toLowerCase() === socio;
      });
      const factPer = ventasSocioPer.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
      const costePer = ventasSocioPer.reduce((a, v) => {
        const p = prodMap[v.productoId];
        return a + (v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0));
      }, 0);
      const gastosPer = gastosExtraInvPeriodo.filter(perteneceSocio).reduce((a, g) => a + (Number(g.importe) || 0), 0);
      const netoPer = periodMode === 'historico' ? netoAll : factPer - costePer - gastosPer;

      return {
        lotesCount: lotesSocio.length,
        invTotal: invPrendasEnvioSocio + gastosInvSocioAll,
        factAll,
        netoAll,
        saldoAll,
        factPer,
        netoPer,
        udsPer: ventasSocioPer.length
      };
    };

    const miguel = calcSocio('miguel');
    const esteban = calcSocio('esteban');

    let chartData = [];
    if (periodMode === 'semanal') {
      const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        const iso = d.toISOString().slice(0, 10);
        const vDia = ventasPeriodo.filter((v) => (v.fecha || '').slice(0, 10) === iso);
        const gDia = gastosExtraInvPeriodo.filter((g) => (g.fecha || '').slice(0, 10) === iso);
        const ing = vDia.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
        const gastoD = gDia.reduce((a, g) => a + (Number(g.importe) || 0), 0);
        const ben = vDia.reduce((a, v) => {
          const p = prodMap[v.productoId];
          const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
          return a + ((Number(v.precioVenta) || 0) - c);
        }, 0) - gastoD;
        chartData.push({ name: `${dias[i]} ${d.getDate()}`, Ingresos: Number(ing.toFixed(2)), BeneficioLimpio: Number(ben.toFixed(2)) });
      }
    } else if (periodMode === 'mensual') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const totalDays = new Date(y || 2026, m || 1, 0).getDate();
      for (let day = 1; day <= totalDays; day++) {
        const iso = `${selectedMonth}-${String(day).padStart(2, '0')}`;
        const vDia = ventasPeriodo.filter((v) => (v.fecha || '').slice(0, 10) === iso);
        const gDia = gastosExtraInvPeriodo.filter((g) => (g.fecha || '').slice(0, 10) === iso);
        const ing = vDia.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
        const gastoD = gDia.reduce((a, g) => a + (Number(g.importe) || 0), 0);
        const ben = vDia.reduce((a, v) => {
          const p = prodMap[v.productoId];
          const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
          return a + ((Number(v.precioVenta) || 0) - c);
        }, 0) - gastoD;
        chartData.push({ name: String(day).padStart(2, '0'), Ingresos: Number(ing.toFixed(2)), BeneficioLimpio: Number(ben.toFixed(2)) });
      }
    } else if (periodMode === 'anual') {
      const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      meses.forEach((nom, idx) => {
        const pref = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
        const vMes = ventasPeriodo.filter((v) => (v.fecha || '').startsWith(pref));
        const gMes = gastosExtraInvPeriodo.filter((g) => (g.fecha || '').startsWith(pref));
        const ing = vMes.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
        const gastoM = gMes.reduce((a, g) => a + (Number(g.importe) || 0), 0);
        const ben = vMes.reduce((a, v) => {
          const p = prodMap[v.productoId];
          const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
          return a + ((Number(v.precioVenta) || 0) - c);
        }, 0) - gastoM;
        chartData.push({ name: nom, Ingresos: Number(ing.toFixed(2)), BeneficioLimpio: Number(ben.toFixed(2)) });
      });
    } else {
      const grouped = {};
      ventas.forEach((v) => {
        const ym = (v.fecha || todayISO).slice(0, 7);
        if (!grouped[ym]) grouped[ym] = { Ingresos: 0, BeneficioLimpio: 0 };
        const p = prodMap[v.productoId];
        const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
        grouped[ym].Ingresos += Number(v.precioVenta) || 0;
        grouped[ym].BeneficioLimpio += (Number(v.precioVenta) || 0) - c;
      });
      gastosInversionAll.forEach((g) => {
        const ym = (g.fecha || todayISO).slice(0, 7);
        if (!grouped[ym]) grouped[ym] = { Ingresos: 0, BeneficioLimpio: 0 };
        grouped[ym].BeneficioLimpio -= Number(g.importe) || 0;
      });
      chartData = Object.keys(grouped).sort().map((ym) => ({
        name: ym,
        Ingresos: Number(grouped[ym].Ingresos.toFixed(2)),
        BeneficioLimpio: Number(grouped[ym].BeneficioLimpio.toFixed(2))
      }));
    }

    const rankingMap = {};
    ventasPeriodo.forEach((v) => {
      const key = v.productoId || v.productoNombre || 'Item';
      const p = prodMap[v.productoId];
      const nombre = p?.nombre || v.productoNombre || 'Artículo';
      const coste = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
      if (!rankingMap[key]) rankingMap[key] = { nombre, uds: 0, facturado: 0, limpio: 0 };
      rankingMap[key].uds += 1;
      rankingMap[key].facturado += Number(v.precioVenta) || 0;
      rankingMap[key].limpio += (Number(v.precioVenta) || 0) - coste;
    });
    const topArticulos = Object.values(rankingMap).sort((a, b) => b.limpio - a.limpio).slice(0, 5);

    const currentYM = todayISO.slice(0, 7);
    const ventasMesActual = ventas.filter((v) => (v.fecha || '').startsWith(currentYM));
    const gastosMesActual = gastosInversionAll.filter((g) => (g.fecha || '').startsWith(currentYM));
    const benMesActual =
      ventasMesActual.reduce((a, v) => {
        const p = prodMap[v.productoId];
        const c = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
        return a + ((Number(v.precioVenta) || 0) - c);
      }, 0) - gastosMesActual.reduce((a, g) => a + (Number(g.importe) || 0), 0);

    return {
      inversionTotalGlobal,
      gastosExtraLotesHist: gastosExtraInvHist + invDestacadosLegacyLote,
      gastosRestadosSaldoHist,
      saldoDisponibleGlobal,
      facturacionGlobal,
      beneficioNetoGlobal,
      breakEvenPctGlobal,
      ventasPeriodo,
      gastosExtraInvPeriodo,
      facturacionPeriodo,
      costePrendasVendidasPeriodo,
      totalGastosExtraLotesPeriodo,
      totalGastosSaldoPeriodo,
      beneficioLimpioPeriodo,
      lotesActivosEnPeriodo,
      miguel,
      esteban,
      chartData,
      topArticulos,
      benMesActual
    };
  }, [lotes, productos, ventas, gastosGenerales, periodRange, periodMode, selectedMonth, selectedYear, weekStart, lotesMap, prodMap, todayISO]);

  const panelCard = darkMode
    ? 'bg-[#0d1323] border border-slate-800/90 shadow-lg rounded-2xl'
    : 'bg-white border border-slate-200 shadow-sm rounded-2xl';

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
      <div className="space-y-5">
        {/* FILA SUPERIOR EJECUTIVA DE 4 KPIs GLOBALES */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className={`${panelCard} p-5 border-l-4 border-l-slate-400`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Inversión Acumulada</div>
            <div className="text-2xl font-black mt-1.5">{fmt(metrics.inversionTotalGlobal)}</div>
            <div className="text-xs text-slate-500 mt-1">Prendas + envíos + extras inversión</div>
          </div>
          <div className={`${panelCard} p-5 border-l-4 border-l-cyan-400`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">Facturación Histórica</div>
            <div className="text-2xl font-black mt-1.5 text-cyan-400">{fmt(metrics.facturacionGlobal)}</div>
            <div className="text-xs text-slate-500 mt-1">{metrics.breakEvenPctGlobal.toFixed(1)}% del Break-Even Global</div>
          </div>
          <div className={`${panelCard} p-5 border-l-4 ${metrics.beneficioNetoGlobal >= 0 ? 'border-l-emerald-400' : 'border-l-amber-400'}`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Beneficio Neto Histórico</div>
            <div className={`text-2xl font-black mt-1.5 ${metrics.beneficioNetoGlobal >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {fmt(metrics.beneficioNetoGlobal)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {faltaBreakEvenGlobal > 0 ? `Faltan ${fmt(faltaBreakEvenGlobal)} Break-Even` : `+${fmt(superavitGlobal)} sobre Break-Even`}
            </div>
          </div>
          <div className={`${panelCard} p-5 border-l-4 border-l-fuchsia-400`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-400">💳 Saldo Líquido Global</div>
            <div className="text-2xl font-black mt-1.5 text-fuchsia-300">{fmt(metrics.saldoDisponibleGlobal)}</div>
            <div className="text-xs text-slate-500 mt-1">
              Restado del saldo: -{fmt(metrics.gastosRestadosSaldoHist)}
            </div>
          </div>
        </div>

        {/* BARRA DE FILTRO TEMPORAL DEL DASHBOARD */}
        <div className={`${panelCard} p-3.5 flex flex-col md:flex-row items-center justify-between gap-3`}>
          <div className="flex items-center gap-1.5 bg-black/25 p-1 rounded-xl border border-white/5">
            {[
              { id: 'semanal', label: 'Semanal' },
              { id: 'mensual', label: 'Mensual' },
              { id: 'anual', label: 'Anual' },
              { id: 'historico', label: 'Histórico' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setPeriodMode(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  periodMode === t.id ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {periodMode !== 'historico' && (
            <div className="flex items-center gap-2">
              <button onClick={() => shiftPeriod(-1)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10">
                <ChevronLeft className="w-4 h-4" />
              </button>
              {periodMode === 'mensual' ? (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                  className="bg-black/30 border border-white/15 rounded-lg px-3 py-1.5 text-xs font-bold text-cyan-300 outline-none"
                />
              ) : (
                <div className="px-3.5 py-1.5 rounded-lg bg-black/30 border border-white/15 text-xs font-bold text-cyan-300 flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5" /> {periodRange.label}
                </div>
              )}
              <button onClick={() => shiftPeriod(1)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* MÉTRICAS DEL PERIODO SELECCIONADO */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className={`${panelCard} p-5`}>
            <div className="text-xs font-bold text-slate-400">Facturado ({periodRange.label})</div>
            <div className="text-2xl font-black mt-2 text-cyan-300">{fmt(metrics.facturacionPeriodo)}</div>
            <div className="text-xs text-slate-500 mt-1">
              {metrics.ventasPeriodo.length} ventas · {metrics.lotesActivosEnPeriodo} lotes activos
            </div>
          </div>

          <div className={`${panelCard} p-5`}>
            <div className="text-xs font-bold text-slate-400">Costes de Inversión ({periodMode})</div>
            <div className="text-2xl font-black mt-2 text-amber-300">
              {periodMode === 'historico'
                ? fmt(metrics.inversionTotalGlobal)
                : fmt(metrics.costePrendasVendidasPeriodo + metrics.totalGastosExtraLotesPeriodo)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Extras inversión: {fmt(periodMode === 'historico' ? metrics.gastosExtraLotesHist : metrics.totalGastosExtraLotesPeriodo)}
            </div>
          </div>

          <div className={`${panelCard} p-5`}>
            <div className="text-xs font-bold text-slate-400">Beneficio Limpio ({periodRange.label})</div>
            <div className={`text-2xl font-black mt-2 ${metrics.beneficioLimpioPeriodo >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {fmt(metrics.beneficioLimpioPeriodo)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Salidas del Saldo: <strong className="text-fuchsia-300">-{fmt(metrics.totalGastosSaldoPeriodo)}</strong>
            </div>
          </div>

          <div className={`${panelCard} p-5`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-violet-300">🎯 Objetivo Mensual</span>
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
                className="text-[11px] px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 font-bold"
              >
                {editingMeta ? 'Guardar' : 'Editar'}
              </button>
            </div>
            {editingMeta ? (
              <input
                type="number"
                value={metaInput}
                onChange={(e) => setMetaInput(e.target.value)}
                className="mt-2 w-full bg-black/40 border border-violet-400/40 rounded-lg px-2.5 py-1 text-base font-black text-white"
              />
            ) : (
              <div className="text-xl font-black mt-2 text-violet-300">
                {fmt(metrics.benMesActual)} <span className="text-xs text-slate-500 font-semibold">/ {fmt(metaMensual)}</span>
              </div>
            )}
            <div className="w-full h-2 rounded-full bg-slate-800 mt-2.5 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-400" style={{ width: `${pctMeta}%` }} />
            </div>
          </div>
        </div>

        {/* GRÁFICA PRINCIPAL + RANKING TOP */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className={`${panelCard} lg:col-span-2 p-5`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-sm uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" /> Curva de Ingresos y Beneficio · {periodRange.label}
              </h3>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#090d1a', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <Area type="monotone" dataKey="Ingresos" stroke="#22d3ee" strokeWidth={2} fillOpacity={0.18} fill="#22d3ee" />
                  <Area type="monotone" dataKey="BeneficioLimpio" name="Beneficio Limpio" stroke="#10b981" strokeWidth={2} fillOpacity={0.18} fill="#10b981" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`${panelCard} p-5`}>
            <h3 className="font-black text-sm uppercase tracking-wider text-slate-300 flex items-center gap-2 mb-4">
              <Award className="w-4 h-4 text-amber-400" /> Ranking Top Modelos
            </h3>
            {metrics.topArticulos.length === 0 ? (
              <div className="text-xs text-slate-500 py-12 text-center">Sin ventas registradas en este periodo.</div>
            ) : (
              <div className="space-y-2.5">
                {metrics.topArticulos.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-black/25 border border-white/5">
                    <div className="truncate pr-2">
                      <div className="font-bold text-xs truncate">#{idx + 1} · {it.nombre}</div>
                      <div className="text-[11px] text-slate-500">{it.uds} uds · {fmt(it.facturado)}</div>
                    </div>
                    <span className="font-black text-xs text-emerald-400">+{fmt(it.limpio)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* COMPARATIVA DE SOCIOS EN PANELES EJECUTIVOS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`${panelCard} lg:col-span-5 p-5`}>
            <div className="flex items-center justify-between mb-3">
              <span className="font-black text-base text-cyan-300">Socio: Miguel ({metrics.miguel.lotesCount} lotes)</span>
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30">
                💳 Saldo: {fmt(metrics.miguel.saldoAll)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Facturado</div>
                <div className="font-black text-sm text-cyan-300 mt-0.5">{fmt(metrics.miguel.factPer)}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Limpio ({periodMode})</div>
                <div className="font-black text-sm text-emerald-400 mt-0.5">{fmt(metrics.miguel.netoPer)}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Neto Total</div>
                <div className="font-black text-sm text-white mt-0.5">{fmt(metrics.miguel.netoAll)}</div>
              </div>
            </div>
          </div>

          <div className={`${panelCard} lg:col-span-5 p-5`}>
            <div className="flex items-center justify-between mb-3">
              <span className="font-black text-base text-emerald-300">Socio: Esteban ({metrics.esteban.lotesCount} lotes)</span>
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30">
                💳 Saldo: {fmt(metrics.esteban.saldoAll)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Facturado</div>
                <div className="font-black text-sm text-emerald-300 mt-0.5">{fmt(metrics.esteban.factPer)}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Limpio ({periodMode})</div>
                <div className="font-black text-sm text-emerald-400 mt-0.5">{fmt(metrics.esteban.netoPer)}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Neto Total</div>
                <div className="font-black text-sm text-white mt-0.5">{fmt(metrics.esteban.netoAll)}</div>
              </div>
            </div>
          </div>

          <div className={`${panelCard} lg:col-span-2 p-5 flex flex-col justify-between`}>
            <div>
              <span className="text-[10px] font-black uppercase text-indigo-400">Reparto 50 / 50</span>
              <div className="text-lg font-black text-indigo-300 mt-1">{fmt(metrics.beneficioLimpioPeriodo / 2)}</div>
              <span className="text-[10px] text-slate-500">c/u en este periodo</span>
            </div>
            <div className="pt-2 border-t border-white/10">
              <div className="text-[10px] text-slate-500">50% Histórico:</div>
              <div className="text-sm font-black">{fmt(metrics.beneficioNetoGlobal / 2)}</div>
            </div>
          </div>
        </div>

        {/* TABLA DE RENDIMIENTO POR LOTES + HISTORIAL */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className={`${panelCard} xl:col-span-7 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-black text-sm uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" /> Matriz Financiera por Lotes
              </h3>
              <div className="flex bg-black/30 p-1 rounded-lg border border-white/10 text-[11px] font-bold">
                <button
                  onClick={() => setLoteTableMode('periodo')}
                  className={`px-2.5 py-1 rounded ${loteTableMode === 'periodo' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Periodo
                </button>
                <button
                  onClick={() => setLoteTableMode('historico')}
                  className={`px-2.5 py-1 rounded ${loteTableMode === 'historico' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Histórico
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="uppercase text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-2">Lote</th>
                    <th className="py-2.5 px-2">Socio</th>
                    <th className="py-2.5 px-2">Inv. Total</th>
                    <th className="py-2.5 px-2">Sacado</th>
                    <th className="py-2.5 px-2">Limpio</th>
                    <th className="py-2.5 px-2">💳 Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {lotes.map((l) => {
                    const prodsL = productos.filter((p) => p.loteId === l.id);
                    const gastosLoteAll = gastosGenerales.filter((g) => g.loteId === l.id);
                    const extrasInvHistLote =
                      (Number(l.gastoDestacados) || 0) +
                      gastosLoteAll.filter((g) => (g.destino || 'inversion') !== 'saldo').reduce((a, g) => a + (Number(g.importe) || 0), 0);
                    const gastosSaldoHistLote = gastosLoteAll.filter((g) => g.destino === 'saldo').reduce((a, g) => a + (Number(g.importe) || 0), 0);

                    const invL =
                      prodsL.reduce((a, p) => a + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0), 0) +
                      (Number(l.gastoEnvioProveedor) || 0) +
                      extrasInvHistLote;

                    const ventasAllLote = ventas.filter((v) => v.loteId === l.id);
                    const factTotalLote = ventasAllLote.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
                    const saldoActualLote = factTotalLote - gastosSaldoHistLote;

                    const ventasFuente = loteTableMode === 'periodo'
                      ? metrics.ventasPeriodo.filter((v) => v.loteId === l.id)
                      : ventasAllLote;

                    const extrasLotePeriodo = metrics.gastosExtraInvPeriodo
                      .filter((g) => g.loteId === l.id)
                      .reduce((a, g) => a + (Number(g.importe) || 0), 0);

                    const factL = ventasFuente.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
                    const costeVendL = ventasFuente.reduce((a, v) => {
                      const p = prodMap[v.productoId];
                      return a + (v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0));
                    }, 0);

                    const netoMostrar = loteTableMode === 'periodo'
                      ? (periodMode === 'historico' ? factL - invL : factL - costeVendL - extrasLotePeriodo)
                      : factL - invL;

                    return (
                      <tr key={l.id} onClick={() => onOpenLote(l.id)} className="hover:bg-white/5 cursor-pointer">
                        <td className="py-2.5 px-2 font-bold text-cyan-300">{l.nombre}</td>
                        <td className="py-2.5 px-2 capitalize">{l.propietario || '—'}</td>
                        <td className="py-2.5 px-2">{fmt(invL)}</td>
                        <td className="py-2.5 px-2 font-bold text-cyan-300">{fmt(factL)}</td>
                        <td className={`py-2.5 px-2 font-black ${netoMostrar >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{fmt(netoMostrar)}</td>
                        <td className="py-2.5 px-2 font-black text-fuchsia-300">{fmt(saldoActualLote)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className={`${panelCard} xl:col-span-5 p-5`}>
            <h3 className="font-black text-sm uppercase tracking-wider text-slate-300 mb-4">
              Últimas Ventas ({metrics.ventasPeriodo.length})
            </h3>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {metrics.ventasPeriodo.slice(0, 50).map((v) => (
                <div key={v.id} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/25 border border-white/5 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">
                      {v.productoNombre || prodMap[v.productoId]?.nombre || 'Prenda'}
                      {v.talla && <span className="ml-1.5 text-cyan-300">({v.talla})</span>}
                    </div>
                    <div className="text-[11px] text-slate-500">{(v.fecha || '').slice(0, 10)} · {v.cuentaNombre || 'Manual'}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-black text-emerald-400">{fmt(v.precioVenta)}</span>
                    <button onClick={() => onEditVenta(v)} className="px-2 py-1 rounded bg-cyan-500/15 text-cyan-300 font-bold">Editar</button>
                    <button onClick={() => onVoidVenta(v)} className="px-2 py-1 rounded bg-rose-500/15 text-rose-300 font-bold">X</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'multicuentas') {
    const yearActual = String(new Date().getFullYear());
    return (
      <div className="space-y-5">
        <div className={`${panelCard} p-5 flex flex-wrap items-center justify-between gap-4`}>
          <div>
            <h2 className="text-lg font-black flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-cyan-400" /> Panel de Multicuentas y Control DAC7 ({yearActual})
            </h2>
            <p className="text-xs text-slate-400">Umbral fiscal anual por cuenta Particular: 30 ventas o 2.000 €</p>
          </div>
          <button
            onClick={() => { setEditingCuenta(null); setShowCuentaForm(!showCuentaForm); }}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Añadir Cuenta
          </button>
        </div>

        {showCuentaForm && (
          <form onSubmit={handleSubmitCuenta} className={`${panelCard} p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`}>
            <input placeholder="Dispositivo (ej: iPhone 11)" value={cForm.dispositivo} onChange={(e) => setCForm({ ...cForm, dispositivo: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input placeholder="Usuario Vinted *" required value={cForm.usuarioVinted} onChange={(e) => setCForm({ ...cForm, usuarioVinted: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input placeholder="Contraseña Vinted" value={cForm.passwordVinted} onChange={(e) => setCForm({ ...cForm, passwordVinted: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input placeholder="Email" value={cForm.email} onChange={(e) => setCForm({ ...cForm, email: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input placeholder="Teléfono SIM" value={cForm.telefono} onChange={(e) => setCForm({ ...cForm, telefono: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input placeholder="PIN / PUK SIM" value={cForm.pinSim} onChange={(e) => setCForm({ ...cForm, pinSim: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input placeholder="IBAN" value={cForm.iban} onChange={(e) => setCForm({ ...cForm, iban: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <div className="flex gap-2">
              <select value={cForm.tipo} onChange={(e) => setCForm({ ...cForm, tipo: e.target.value })} className="bg-[#0d1326] border border-white/15 rounded-xl px-2.5 py-2 text-xs w-1/2">
                <option value="Particular">Particular</option>
                <option value="Vinted Pro">Vinted Pro</option>
              </select>
              <select value={cForm.responsable} onChange={(e) => setCForm({ ...cForm, responsable: e.target.value })} className="bg-[#0d1326] border border-white/15 rounded-xl px-2.5 py-2 text-xs w-1/2">
                <option value="miguel">Miguel</option>
                <option value="esteban">Esteban</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCuentaForm(false)} className="px-4 py-2 rounded-xl bg-white/10 text-xs">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">Guardar Cuenta</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {cuentas.map((c) => {
            const ventasC = ventas.filter((v) => v.cuentaId === c.id && (v.fecha || '').startsWith(yearActual));
            const numV = ventasC.length;
            const eurV = ventasC.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
            const maxPct = Math.min(100, Math.max((numV / 30) * 100, (eurV / 2000) * 100));
            const isPro = c.tipo === 'Vinted Pro';

            return (
              <div key={c.id} className={`${panelCard} p-5 space-y-3`}>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-black text-base">@{c.usuarioVinted}</span>
                    <div className="text-xs text-slate-400">📱 {c.dispositivo || '—'} · <span className="capitalize">{c.responsable}</span></div>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => { setEditingCuenta(c); setCForm({ ...c }); setShowCuentaForm(true); }} className="p-1.5 rounded-lg bg-white/5"><Edit3 className="w-3.5 h-3.5 text-cyan-300" /></button>
                    <button onClick={() => onDeleteCuenta(c.id)} className="p-1.5 rounded-lg bg-white/5"><Trash2 className="w-3.5 h-3.5 text-rose-400" /></button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs bg-black/25 p-2.5 rounded-xl border border-white/5">
                  <span>Clave: <strong>{visiblePass[c.id] ? c.passwordVinted || '—' : '••••••••'}</strong></span>
                  <div className="flex gap-1">
                    <button onClick={() => setVisiblePass({ ...visiblePass, [c.id]: !visiblePass[c.id] })} className="p-1 rounded bg-white/5">
                      {visiblePass[c.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => navigator.clipboard.writeText(c.passwordVinted || '')} className="p-1 rounded bg-white/5">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {!isPro && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span>DAC7: {numV}/30 · {fmt(eurV)} / 2.000 €</span>
                      <span>{maxPct.toFixed(0)}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${maxPct >= 85 ? 'bg-rose-500' : maxPct >= 65 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${maxPct}%` }} />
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
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`${panelCard} p-5 space-y-3`}>
          <h3 className="font-black text-base flex items-center gap-2"><KeyRound className="w-4 h-4 text-cyan-400" /> Credenciales de Socios</h3>
          <div className="flex gap-2">
            <input placeholder="Nueva clave Miguel" value={newPassMiguel} onChange={(e) => setNewPassMiguel(e.target.value)} className="flex-1 bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <button onClick={() => { if (newPassMiguel.trim()) { onChangePassword('miguel', newPassMiguel.trim()); setNewPassMiguel(''); } }} className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs">Actualizar Miguel</button>
          </div>
          <div className="flex gap-2">
            <input placeholder="Nueva clave Esteban" value={newPassEsteban} onChange={(e) => setNewPassEsteban(e.target.value)} className="flex-1 bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <button onClick={() => { if (newPassEsteban.trim()) { onChangePassword('esteban', newPassEsteban.trim()); setNewPassEsteban(''); } }} className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">Actualizar Esteban</button>
          </div>
        </div>

        <div className={`${panelCard} p-5 space-y-3`}>
          <h3 className="font-black text-base flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Backups y Base de Datos</h3>
          <div className="flex flex-wrap gap-2.5">
            <button onClick={onExportCSV} className="px-3.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold text-xs flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Exportar .CSV</button>
            <button onClick={onExportJSON} className="px-3.5 py-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 font-bold text-xs flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Backup .JSON</button>
            <label className="px-3.5 py-2 rounded-xl bg-violet-500/20 text-violet-300 border border-violet-400/30 font-bold text-xs flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Restaurar .JSON
              <input type="file" accept=".json" onChange={onImportJSON} className="hidden" />
            </label>
            <button onClick={onCleanOrphanSales} className="px-3.5 py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/30 font-bold text-xs flex items-center gap-1.5"><RefreshCw className="w-3.5 h-3.5" /> Limpiar Huérfanas</button>
          </div>
        </div>
      </div>

      <div className={`${panelCard} p-5`}>
        <h3 className="font-black text-base mb-3">Registro de Auditoría</h3>
        <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs">
          {logs.slice(0, 40).map((lg) => (
            <div key={lg.id} className="flex justify-between px-3 py-2 rounded-lg bg-black/25 border border-white/5">
              <span><strong className="uppercase text-cyan-300">{lg.usuario}:</strong> {lg.accion}</span>
              <span className="text-slate-500">{lg.fecha ? new Date(lg.fecha).toLocaleString('es-ES') : ''}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// DASHBOARD ERP PRINCIPAL CON SIDEBAR FIJO + TOPBAR EJECUTIVA
// ============================================================================
function MainApp() {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [currentUser, setCurrentUser] = useState(() => localStorage.getItem('vc_partner') || null);
  const [loginUser, setLoginUser] = useState('miguel');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [darkMode, setDarkMode] = useState(true);

  const [activeTab, setActiveTab] = useState('lotes');
  const [selectedLoteId, setSelectedLoteId] = useState(null);
  const [loteSubTab, setLoteSubTab] = useState('activos');

  const [loteSearch, setLoteSearch] = useState('');
  const [showPlantillaFields, setShowPlantillaFields] = useState(false);

  // Gastos Extra: 'inversion' o 'saldo'
  const [exConcepto, setExConcepto] = useState('');
  const [exImporte, setExImporte] = useState('');
  const [exCat, setExCat] = useState('destacar');
  const [exDestino, setExDestino] = useState('inversion');
  const [exFecha, setExFecha] = useState(todayISO);
  const [editingExtraId, setEditingExtraId] = useState(null);

  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [gastosGenerales, setGastosGenerales] = useState([]);
  const [logs, setLogs] = useState([]);
  const [customPasswords, setCustomPasswords] = useState({ miguel: 'Miguel#5050', esteban: 'Esteban#5050' });
  const [metaMensual, setMetaMensual] = useState(1000);

  const [nuevoLoteNombre, setNuevoLoteNombre] = useState('');
  const [renamingLote, setRenamingLote] = useState(false);
  const [tempLoteName, setTempLoteName] = useState('');
  const [envioProvInput, setEnvioProvInput] = useState('0');

  const [pNombre, setPNombre] = useState('');
  const [pUds, setPUds] = useState('');
  const [pCoste, setPCoste] = useState('');
  const [pVentaObj, setPVentaObj] = useState('');
  const [pTallas, setPTallas] = useState('');
  const [pFoto, setPFoto] = useState('');
  const [pTituloVinted, setPTituloVinted] = useState('');
  const [pDescVinted, setPDescVinted] = useState('');

  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotQuery, setSpotQuery] = useState('');
  const [ventaModal, setVentaModal] = useState(null);
  const [vPrecio, setVPrecio] = useState('');
  const [vTalla, setVTalla] = useState('');
  const [vCuentaId, setVCuentaId] = useState('');
  const [vFecha, setVFecha] = useState(todayISO);
  const [quickSearch, setQuickSearch] = useState('');

  const [editProdModal, setEditProdModal] = useState(null);
  const [editVentaModal, setEditVentaModal] = useState(null);
  const [plantillaModal, setPlantillaModal] = useState(null);
  const [enviosOpen, setEnviosOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const [calcCoste, setCalcCoste] = useState('18');
  const [calcOferta, setCalcOferta] = useState('40');
  const [calcDestacar, setCalcDestacar] = useState('0');

  useEffect(() => {
    signInAnonymously(auth).catch(console.error);
    const unsubs = [
      onSnapshot(collection(db, 'lotes'), (s) => setLotes(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
      onSnapshot(collection(db, 'productos'), (s) => setProductos(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
      onSnapshot(collection(db, 'ventas'), (s) =>
        setVentas(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))))
      ),
      onSnapshot(collection(db, 'cuentas'), (s) => setCuentas(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
      onSnapshot(collection(db, 'gastos_generales'), (s) =>
        setGastosGenerales(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))))
      ),
      onSnapshot(collection(db, 'logs'), (s) =>
        setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))))
      ),
      onSnapshot(doc(db, 'config', 'accesos'), (d) => {
        if (d.exists()) {
          const data = d.data();
          setCustomPasswords({
            miguel: data.miguel || 'Miguel#5050',
            esteban: data.esteban || 'Esteban#5050'
          });
          if (data.metaMensual) setMetaMensual(Number(data.metaMensual));
        }
      })
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setSpotlightOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const addLog = async (accion) => {
    try {
      await addDoc(collection(db, 'logs'), {
        usuario: currentUser || 'sistema',
        accion,
        fecha: new Date().toISOString()
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    const expected = customPasswords[loginUser] || (loginUser === 'miguel' ? 'Miguel#5050' : 'Esteban#5050');
    if (loginPass === expected) {
      localStorage.setItem('vc_partner', loginUser);
      setCurrentUser(loginUser);
      setLoginPass('');
      setLoginErr('');
    } else {
      setLoginErr('Contraseña incorrecta');
    }
  };

  const ventasPorProd = useMemo(() => {
    const map = {};
    ventas.forEach((v) => {
      if (!v.productoId) return;
      if (!map[v.productoId]) map[v.productoId] = { uds: 0, ingresado: 0 };
      map[v.productoId].uds += 1;
      map[v.productoId].ingresado += Number(v.precioVenta) || 0;
    });
    return map;
  }, [ventas]);

  const gastosPorLoteMap = useMemo(() => {
    const map = {};
    gastosGenerales.forEach((g) => {
      if (!g.loteId) return;
      if (!map[g.loteId]) map[g.loteId] = [];
      map[g.loteId].push(g);
    });
    return map;
  }, [gastosGenerales]);

  const gastosSinLote = useMemo(() => gastosGenerales.filter((g) => !g.loteId), [gastosGenerales]);

  const calcularMetricasLote = (lote) => {
    const prods = productos.filter((p) => p.loteId === lote.id);
    const invPrendas = prods.reduce((a, p) => a + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0), 0);
    const envio = Number(lote.gastoEnvioProveedor) || 0;
    const gastosLoteLista = gastosPorLoteMap[lote.id] || [];

    const gastosInversionLista = gastosLoteLista.filter((g) => (g.destino || 'inversion') !== 'saldo');
    const extrasInversion =
      gastosInversionLista.reduce((a, g) => a + (Number(g.importe) || 0), 0) + (Number(lote.gastoDestacados) || 0);

    const gastosSaldoLista = gastosLoteLista.filter((g) => g.destino === 'saldo');
    const gastosDelSaldo = gastosSaldoLista.reduce((a, g) => a + (Number(g.importe) || 0), 0);

    const invertidoTotal = invPrendas + envio + extrasInversion;

    let recolectado = 0;
    let udsCompradas = 0;
    let udsVendidas = 0;
    let valorStockVivo = 0;

    prods.forEach((p) => {
      const comp = Number(p.unidadesCompradas) || 0;
      const stat = ventasPorProd[p.id] || { uds: Number(p.unidadesVendidas) || 0, ingresado: Number(p.ingresadoReal) || 0 };
      const disp = Math.max(0, comp - stat.uds);
      udsCompradas += comp;
      udsVendidas += stat.uds;
      recolectado += stat.ingresado;
      valorStockVivo += disp * (Number(p.precioVentaObjetivo) || 0);
    });

    const saldoActual = recolectado - gastosDelSaldo;
    const limpioReal = recolectado - invertidoTotal;
    const proyeccion100 = recolectado + valorStockVivo - invertidoTotal;
    const breakEvenPct = invertidoTotal > 0 ? (recolectado / invertidoTotal) * 100 : 0;
    const faltaBreakEven = Math.max(0, invertidoTotal - recolectado);
    const roi = invertidoTotal > 0 ? (limpioReal / invertidoTotal) * 100 : 0;

    return {
      prods,
      gastosLoteLista,
      gastosInversionLista,
      gastosSaldoLista,
      invPrendas,
      envio,
      extrasInversion,
      gastosDelSaldo,
      saldoActual,
      invertidoTotal,
      recolectado,
      limpioReal,
      valorStockVivo,
      proyeccion100,
      udsCompradas,
      udsVendidas,
      udsStock: Math.max(0, udsCompradas - udsVendidas),
      breakEvenPct,
      faltaBreakEven,
      roi
    };
  };

  const misLotes = useMemo(
    () => lotes.filter((l) => (l.propietario || '').toLowerCase() === currentUser),
    [lotes, currentUser]
  );

  const resumenSocio = useMemo(() => {
    return misLotes.reduce(
      (acc, l) => {
        const m = calcularMetricasLote(l);
        acc.invertido += m.invertidoTotal;
        acc.extrasInversion += m.extrasInversion;
        acc.gastosDelSaldo += m.gastosDelSaldo;
        acc.saldoTotal += m.saldoActual;
        acc.recolectado += m.recolectado;
        acc.limpio += m.limpioReal;
        acc.proyeccion += m.proyeccion100;
        return acc;
      },
      { invertido: 0, extrasInversion: 0, gastosDelSaldo: 0, saldoTotal: 0, recolectado: 0, limpio: 0, proyeccion: 0 }
    );
  }, [misLotes, productos, ventasPorProd, gastosPorLoteMap]);

  const selectedLote = useMemo(() => lotes.find((l) => l.id === selectedLoteId) || null, [lotes, selectedLoteId]);

  useEffect(() => {
    if (selectedLote) {
      setEnvioProvInput(String(selectedLote.gastoEnvioProveedor || 0));
      setTempLoteName(selectedLote.nombre || '');
      setLoteSearch('');
      setEditingExtraId(null);
      setExConcepto('');
      setExImporte('');
      setExDestino('inversion');
    }
  }, [selectedLote]);

  const enviosPendientes = useMemo(() => ventas.filter((v) => (v.estadoEnvio || 'pendiente') !== 'entregado'), [ventas]);

  const alertas = useMemo(() => {
    const list = [];
    const yr = String(new Date().getFullYear());
    cuentas.forEach((c) => {
      if (c.tipo === 'Vinted Pro') return;
      const vc = ventas.filter((v) => v.cuentaId === c.id && String(v.fecha || '').startsWith(yr));
      const eur = vc.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
      if (vc.length >= 25 || eur >= 1700) {
        list.push(`⚠️ Cuenta @${c.usuarioVinted} cerca del tope DAC7 (${vc.length}/30 ventas · ${fmt(eur)})`);
      }
    });
    const pendientes = ventas.filter((v) => (v.estadoEnvio || 'pendiente') === 'pendiente');
    if (pendientes.length > 0) list.push(`📦 Tienes ${pendientes.length} paquete(s) pendientes de enviar`);
    return list;
  }, [cuentas, ventas]);

  const crearLote = async (e) => {
    e.preventDefault();
    if (!nuevoLoteNombre.trim()) return;
    const ref = await addDoc(collection(db, 'lotes'), {
      nombre: nuevoLoteNombre.trim(),
      propietario: currentUser,
      creadoPor: currentUser,
      archivado: false,
      gastoEnvioProveedor: 0,
      creadoEn: new Date().toISOString()
    });
    await addLog(`Creó el lote "${nuevoLoteNombre.trim()}"`);
    setNuevoLoteNombre('');
    setSelectedLoteId(ref.id);
  };

  const guardarGastoExtraLote = async (e) => {
    e.preventDefault();
    if (!selectedLote || !exConcepto.trim() || !exImporte) return;
    const payload = {
      concepto: exConcepto.trim(),
      importe: Number(exImporte) || 0,
      categoria: exCat,
      destino: exDestino,
      loteId: selectedLote.id,
      loteNombre: selectedLote.nombre,
      pagadoPor: selectedLote.propietario || currentUser,
      fecha: exFecha || todayISO
    };
    if (editingExtraId) {
      await updateDoc(doc(db, 'gastos_generales', editingExtraId), payload);
      setEditingExtraId(null);
    } else {
      await addDoc(collection(db, 'gastos_generales'), payload);
    }
    setExConcepto('');
    setExImporte('');
  };

  const cambiarDestinoRapido = async (gasto) => {
    const nuevoDestino = gasto.destino === 'saldo' ? 'inversion' : 'saldo';
    await updateDoc(doc(db, 'gastos_generales', gasto.id), { destino: nuevoDestino });
  };

  const crearProducto = async (e) => {
    e.preventDefault();
    if (!selectedLote || !pNombre.trim()) return;
    const tallasObj = parseTallas(pTallas);
    const sumaTallas = Object.values(tallasObj).reduce((a, b) => a + b, 0);
    const udsFinal = Object.keys(tallasObj).length > 0 ? sumaTallas : Math.max(1, parseInt(pUds, 10) || 1);

    await addDoc(collection(db, 'productos'), {
      loteId: selectedLote.id,
      nombre: pNombre.trim(),
      unidadesCompradas: udsFinal,
      unidadesVendidas: 0,
      precioCompra: Number(pCoste) || 0,
      precioVentaObjetivo: Number(pVentaObj) || 0,
      ingresadoReal: 0,
      tallas: tallasObj,
      foto: pFoto || '',
      tituloVinted: pTituloVinted || '',
      descripcionVinted: pDescVinted || '',
      creadoPor: currentUser,
      creadoEn: new Date().toISOString(),
      lastRelistAt: new Date().toISOString()
    });
    setPNombre('');
    setPUds('');
    setPCoste('');
    setPVentaObj('');
    setPTallas('');
    setPFoto('');
    setPTituloVinted('');
    setPDescVinted('');
  };

  const duplicarProducto = async (p) => {
    await addDoc(collection(db, 'productos'), {
      loteId: p.loteId,
      nombre: `${p.nombre} (Copia)`,
      unidadesCompradas: Number(p.unidadesCompradas) || 1,
      unidadesVendidas: 0,
      precioCompra: Number(p.precioCompra) || 0,
      precioVentaObjetivo: Number(p.precioVentaObjetivo) || 0,
      ingresadoReal: 0,
      tallas: p.tallas || {},
      foto: p.foto || '',
      tituloVinted: p.tituloVinted || '',
      descripcionVinted: p.descripcionVinted || '',
      creadoPor: currentUser,
      creadoEn: new Date().toISOString(),
      lastRelistAt: new Date().toISOString()
    });
  };

  const abrirVenta = (prod, preTalla = '') => {
    const tallasDisp = Object.entries(prod.tallas || {}).filter(([, q]) => Number(q) > 0);
    setVentaModal({ prod, quickMode: false });
    setVPrecio(String(prod.precioVentaObjetivo || ''));
    setVTalla(preTalla || (tallasDisp[0] ? tallasDisp[0][0] : ''));
    setVCuentaId(cuentas[0]?.id || '');
    setVFecha(todayISO);
  };

  const confirmarVenta = async (e) => {
    e.preventDefault();
    const prod = ventaModal?.prod;
    if (!prod) return;
    const precioFinal = Number(vPrecio) || 0;
    const cuentaObj = cuentas.find((c) => c.id === vCuentaId);

    const nuevasTallas = { ...(prod.tallas || {}) };
    if (vTalla && nuevasTallas[vTalla] !== undefined) {
      nuevasTallas[vTalla] = Math.max(0, Number(nuevasTallas[vTalla]) - 1);
    }

    const prevStat = ventasPorProd[prod.id] || { uds: 0, ingresado: 0 };

    await addDoc(collection(db, 'ventas'), {
      productoId: prod.id,
      productoNombre: prod.nombre,
      loteId: prod.loteId,
      precioCompra: Number(prod.precioCompra) || 0,
      precioVenta: precioFinal,
      beneficioBruto: precioFinal - (Number(prod.precioCompra) || 0),
      talla: vTalla || '',
      cuentaId: cuentaObj?.id || '',
      cuentaNombre: cuentaObj ? `@${cuentaObj.usuarioVinted}` : 'Manual',
      dispositivo: cuentaObj?.dispositivo || '',
      vendedor: currentUser,
      estadoEnvio: 'pendiente',
      fecha: vFecha || todayISO
    });

    await updateDoc(doc(db, 'productos', prod.id), {
      unidadesVendidas: prevStat.uds + 1,
      ingresadoReal: prevStat.ingresado + precioFinal,
      tallas: nuevasTallas,
      lastRelistAt: new Date().toISOString()
    });
    setVentaModal(null);
  };

  const guardarEdicionVenta = async (e) => {
    e.preventDefault();
    if (!editVentaModal) return;
    const { orig, nuevoPrecio, nuevaFecha, nuevaCuentaId, nuevaTalla } = editVentaModal;
    const p = productos.find((x) => x.id === orig.productoId);
    const cuentaObj = cuentas.find((c) => c.id === nuevaCuentaId);
    const precioNum = Number(nuevoPrecio) || 0;

    await updateDoc(doc(db, 'ventas', orig.id), {
      precioVenta: precioNum,
      beneficioBruto: precioNum - (Number(orig.precioCompra ?? p?.precioCompra) || 0),
      fecha: nuevaFecha,
      cuentaId: cuentaObj?.id || '',
      cuentaNombre: cuentaObj ? `@${cuentaObj.usuarioVinted}` : 'Manual',
      dispositivo: cuentaObj?.dispositivo || '',
      talla: nuevaTalla || ''
    });

    if (p) {
      const otrasVentas = ventas.filter((v) => v.productoId === p.id && v.id !== orig.id);
      const nuevoIngresado = otrasVentas.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0) + precioNum;
      await updateDoc(doc(db, 'productos', p.id), {
        ingresadoReal: nuevoIngresado,
        unidadesVendidas: otrasVentas.length + 1
      });
    }
    setEditVentaModal(null);
  };

  const anularVenta = async (v) => {
    if (!window.confirm(`¿Anular la venta de "${v.productoNombre}" (${fmt(v.precioVenta)})?`)) return;
    const p = productos.find((x) => x.id === v.productoId);
    await deleteDoc(doc(db, 'ventas', v.id));
    if (p) {
      const nuevasTallas = { ...(p.tallas || {}) };
      if (v.talla && nuevasTallas[v.talla] !== undefined) {
        nuevasTallas[v.talla] = Number(nuevasTallas[v.talla]) + 1;
      }
      const restantes = ventas.filter((x) => x.productoId === p.id && x.id !== v.id);
      await updateDoc(doc(db, 'productos', p.id), {
        unidadesVendidas: restantes.length,
        ingresadoReal: restantes.reduce((a, x) => a + (Number(x.precioVenta) || 0), 0),
        tallas: nuevasTallas
      });
    }
  };

  const guardarEdicionProducto = async (e) => {
    e.preventDefault();
    if (!editProdModal) return;
    const vendidasActuales = ventasPorProd[editProdModal.id]?.uds || 0;
    const udsManual = Math.max(vendidasActuales, parseInt(editProdModal.unidadesCompradas, 10) || 1);
    const tallasObj = parseTallas(editProdModal.tallasText || '');

    await updateDoc(doc(db, 'productos', editProdModal.id), {
      nombre: editProdModal.nombre.trim(),
      unidadesCompradas: udsManual,
      precioCompra: Number(editProdModal.precioCompra) || 0,
      precioVentaObjetivo: Number(editProdModal.precioVentaObjetivo) || 0,
      tallas: tallasObj
    });
    setEditProdModal(null);
  };

  const exportarCSV = () => {
    const rows = [['Fecha', 'Producto', 'Talla', 'Compra', 'Venta', 'Beneficio', 'Cuenta', 'Socio']];
    ventas.forEach((v) => {
      rows.push([
        v.fecha || '',
        `"${String(v.productoNombre || '').replace(/"/g, '""')}"`,
        v.talla || '',
        v.precioCompra || 0,
        v.precioVenta || 0,
        (Number(v.precioVenta) || 0) - (Number(v.precioCompra) || 0),
        v.cuentaNombre || '',
        v.vendedor || ''
      ]);
    });
    const blob = new Blob([rows.map((r) => r.join(';')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vinted_ventas_${todayISO}.csv`;
    a.click();
  };

  const exportarJSON = () => {
    const backup = { lotes, productos, ventas, cuentas, gastosGenerales, exportadoEn: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup_vinted_${todayISO}.json`;
    a.click();
  };

  const importarJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !window.confirm('¿Restaurar backup JSON?')) return;
    const data = JSON.parse(await file.text());
    const restoreCol = async (colName, arr) => {
      if (!Array.isArray(arr)) return;
      for (const item of arr) {
        const { id, ...rest } = item;
        if (id) await setDoc(doc(db, colName, id), rest, { merge: true });
      }
    };
    await restoreCol('lotes', data.lotes);
    await restoreCol('productos', data.productos);
    await restoreCol('ventas', data.ventas);
    await restoreCol('cuentas', data.cuentas);
    await restoreCol('gastos_generales', data.gastosGenerales);
    alert('Restaurado correctamente.');
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#060913] text-white flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="w-full max-w-md bg-[#0d1323] border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6">
          <div className="text-center">
            <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
              ERP Dashboard · 50 / 50
            </span>
            <h1 className="text-3xl font-black mt-3">VINTED CONTROL</h1>
            <p className="text-xs text-slate-400 mt-1">Selecciona perfil ejecutivo para iniciar sesión</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'miguel', label: 'Miguel', color: 'from-cyan-500 to-blue-600' },
              { id: 'esteban', label: 'Esteban', color: 'from-emerald-500 to-teal-600' }
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setLoginUser(s.id)}
                className={`p-4 rounded-xl border font-black transition ${
                  loginUser === s.id ? `bg-gradient-to-br ${s.color} text-white border-white/30` : 'bg-black/30 border-white/10 text-slate-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div>
            <input
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              placeholder="Contraseña de acceso..."
              className="w-full bg-black/40 border border-white/15 rounded-xl px-4 py-3 text-sm outline-none focus:border-indigo-500"
              required
            />
            {loginErr && <p className="text-xs text-rose-400 mt-2 font-bold">{loginErr}</p>}
          </div>
          <button type="submit" className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-black text-sm">
            Acceder al Dashboard ({loginUser === 'miguel' ? 'Miguel' : 'Esteban'})
          </button>
        </form>
      </div>
    );
  }

  const panel = darkMode
    ? 'bg-[#0d1323] border border-slate-800/90 shadow-lg rounded-2xl'
    : 'bg-white border border-slate-200 shadow-sm rounded-2xl';

  const costeTotalCalc = (Number(calcCoste) || 0) + (Number(calcDestacar) || 0);
  const calcNetoSim = (Number(calcOferta) || 0) - costeTotalCalc;
  const calcRoiSim = costeTotalCalc > 0 ? (calcNetoSim / costeTotalCalc) * 100 : 0;

  const navItems = [
    { id: 'lotes', label: 'Mis Lotes', sub: `${misLotes.filter((l) => !l.archivado).length} activos`, icon: Package },
    { id: 'caja', label: 'La Caja Global', sub: 'Métricas y socios', icon: LayoutDashboard },
    { id: 'multicuentas', label: 'Multicuentas', sub: `${cuentas.length} perfiles DAC7`, icon: Smartphone },
    { id: 'admin', label: 'Administración', sub: 'Backups y claves', icon: Shield }
  ];

  const sectionTitle =
    activeTab === 'lotes'
      ? selectedLote
        ? `Mis Lotes  /  ${selectedLote.nombre}`
        : 'Panel de Lotes e Inventario'
      : activeTab === 'caja'
      ? 'Dashboard Financiero · La Caja'
      : activeTab === 'multicuentas'
      ? 'Control de Multicuentas y DAC7'
      : 'Administración y Copias de Seguridad';

  return (
    <div className={`min-h-screen flex ${darkMode ? 'bg-[#060913] text-white' : 'bg-slate-100 text-slate-900'}`}>
      {/* =====================================================================
          SIDEBAR LATERAL FIJO (ESTILO DASHBOARD ERP)
      ====================================================================== */}
      <aside
        className={`hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col justify-between border-r sticky top-0 h-screen p-4 ${
          darkMode ? 'bg-[#0a0f1d] border-slate-800/90' : 'bg-white border-slate-200'
        }`}
      >
        <div className="space-y-6">
          {/* Logo ERP */}
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center font-black text-white text-lg shadow">
              V
            </div>
            <div>
              <div className="font-black text-sm tracking-tight">VINTED CONTROL</div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Firebase Online
              </div>
            </div>
          </div>

          {/* Resumen rápido de Saldo en Sidebar */}
          <div className="p-3.5 rounded-xl bg-gradient-to-br from-fuchsia-500/15 to-indigo-500/10 border border-fuchsia-400/25">
            <div className="text-[10px] font-black uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" /> Mi Saldo Disponible
            </div>
            <div className="text-xl font-black text-white mt-1">{fmt(resumenSocio.saldoTotal)}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Limpio lotes: <strong className="text-emerald-400">{fmt(resumenSocio.limpio)}</strong>
            </div>
          </div>

          {/* Menú de Navegación Vertical */}
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
              Módulos Principales
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'lotes') setSelectedLoteId(null);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-black leading-tight">{item.label}</div>
                    <div className={`text-[10px] truncate ${active ? 'text-indigo-200' : 'text-slate-500'}`}>
                      {item.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Accesos Directos Herramientas */}
          <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
            <div className="px-2 text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
              Operativa Rápida
            </div>
            <button
              onClick={() => {
                setVentaModal({ prod: null, quickMode: true });
                setQuickSearch('');
                setVCuentaId(cuentas[0]?.id || '');
                setVFecha(todayISO);
              }}
              className="w-full py-2.5 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow"
            >
              <Zap className="w-4 h-4" /> Registrar Venta Rápida
            </button>
            <button
              onClick={() => setEnviosOpen(true)}
              className="w-full py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold flex items-center justify-between"
            >
              <span className="flex items-center gap-2"><Truck className="w-4 h-4 text-amber-300" /> Cola de Envíos</span>
              <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 text-[11px] font-black">
                {enviosPendientes.length}
              </span>
            </button>
            <button
              onClick={() => setCalcOpen(true)}
              className="w-full py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold flex items-center gap-2"
            >
              <Calculator className="w-4 h-4 text-violet-300" /> Calculadora ROI / Ofertas
            </button>
          </div>
        </div>

        {/* Perfil Socio Abajo en Sidebar */}
        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black uppercase text-sm ${
              currentUser === 'miguel' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-emerald-500/20 text-emerald-300'
            }`}>
              {currentUser[0]}
            </div>
            <div className="truncate">
              <div className="text-xs font-black capitalize">{currentUser}</div>
              <div className="text-[10px] text-slate-500">Socio 50/50</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10">
              {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            <button
              onClick={() => { localStorage.removeItem('vc_partner'); setCurrentUser(null); }}
              className="p-2 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* =====================================================================
          ÁREA PRINCIPAL DEL DASHBOARD (TOPBAR + WORKSPACE)
      ====================================================================== */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-8">
        {/* TOPBAR EJECUTIVA */}
        <header
          className={`sticky top-0 z-20 border-b px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-xl ${
            darkMode ? 'bg-[#060913]/85 border-slate-800/90' : 'bg-white/90 border-slate-200'
          }`}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">
              Vinted Control ERP · Panel de Gestión
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight">{sectionTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSpotlightOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold flex items-center gap-2 text-slate-300"
            >
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Buscar modelo o talla...</span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] rounded bg-black/40 text-slate-400">Ctrl+K</kbd>
            </button>

            <button
              onClick={() => {
                setVentaModal({ prod: null, quickMode: true });
                setQuickSearch('');
                setVCuentaId(cuentas[0]?.id || '');
                setVFecha(todayISO);
              }}
              className="md:hidden px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1"
            >
              <Zap className="w-3.5 h-3.5" /> Venta
            </button>

            <button onClick={() => setAlertsOpen(!alertsOpen)} className="relative p-2 rounded-xl bg-white/5 border border-white/10">
              <Bell className="w-4 h-4 text-cyan-300" />
              {alertas.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                  {alertas.length}
                </span>
              )}
            </button>
          </div>
        </header>

        {alertsOpen && (
          <div className={`${panel} max-w-md ml-auto mr-6 mt-2 p-4 space-y-2 z-40`}>
            <div className="flex justify-between items-center">
              <span className="font-black text-xs uppercase text-cyan-400">Alertas Activas</span>
              <button onClick={() => setAlertsOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            {alertas.length === 0 ? (
              <p className="text-xs text-slate-400">Sin alertas pendientes.</p>
            ) : (
              alertas.map((a, i) => <div key={i} className="text-xs p-2.5 rounded-xl bg-black/30">{a}</div>)
            )}
          </div>
        )}

        {/* CONTENIDO DEL DASHBOARD */}
        <main className="p-4 sm:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
          {activeTab === 'lotes' ? (
            !selectedLote ? (
              // =======================================================
              // DASHBOARD GENERAL DE MIS LOTES
              // =======================================================
              <div className="space-y-5">
                {/* 3 TABLAS FINANCIERAS SUPERIORES */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className={`${panel} p-5 border-t-2 border-t-amber-400`}>
                    <div className="text-xs font-black uppercase text-amber-300 mb-3">1. Mi Inversión y Break-Even</div>
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-white/10">
                        <tr>
                          <td className="py-2 text-slate-400">Total Invertido</td>
                          <td className="py-2 text-right font-black text-base">{fmt(resumenSocio.invertido)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-slate-400">Extras a Inversión</td>
                          <td className="py-2 text-right font-bold text-violet-300">{fmt(resumenSocio.extrasInversion)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-slate-400">Queda Break-Even</td>
                          <td className="py-2 text-right font-black">
                            {resumenSocio.invertido > resumenSocio.recolectado ? (
                              <span className="text-amber-400">Faltan {fmt(resumenSocio.invertido - resumenSocio.recolectado)}</span>
                            ) : (
                              <span className="text-emerald-400">0,00 € · ¡Recuperado!</span>
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className={`${panel} p-5 border-t-2 border-t-cyan-400`}>
                    <div className="text-xs font-black uppercase text-cyan-300 mb-3">2. Recolección y Beneficio</div>
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-white/10">
                        <tr>
                          <td className="py-2 text-slate-400">Total Sacado (Ventas)</td>
                          <td className="py-2 text-right font-black text-base text-cyan-300">{fmt(resumenSocio.recolectado)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-slate-400">Beneficio Limpio</td>
                          <td className={`py-2 text-right font-black text-base ${resumenSocio.limpio >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {fmt(resumenSocio.limpio)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 text-slate-400">Proyección 100%</td>
                          <td className="py-2 text-right font-bold text-violet-300">{fmt(resumenSocio.proyeccion)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className={`${panel} p-5 border-t-2 border-t-fuchsia-400`}>
                    <div className="text-xs font-black uppercase text-fuchsia-300 mb-3">3. 💳 Mi Saldo Disponible</div>
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-white/10">
                        <tr>
                          <td className="py-2 text-slate-400">Total Sacado con Zapas</td>
                          <td className="py-2 text-right font-bold text-cyan-300">{fmt(resumenSocio.recolectado)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-slate-400">Gastos / Compras del Saldo</td>
                          <td className="py-2 text-right font-bold text-rose-400">-{fmt(resumenSocio.gastosDelSaldo)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 font-black text-white">SALDO ACTUAL</td>
                          <td className="py-2 text-right font-black text-lg text-fuchsia-300">{fmt(resumenSocio.saldoTotal)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {gastosSinLote.length > 0 && lotes.length > 0 && (
                  <div className={`${panel} p-4 border-violet-400/40 space-y-2`}>
                    <div className="text-xs font-black uppercase text-violet-300">
                      Gastos antiguos sin lote asignado — Elige a qué lote van:
                    </div>
                    {gastosSinLote.map((g) => (
                      <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 bg-black/30 px-3.5 py-2 rounded-xl text-xs">
                        <span><strong>{g.concepto}</strong> ({fmt(g.importe)})</span>
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const lid = e.target.value;
                            const lObj = lotes.find((x) => x.id === lid);
                            if (lid && lObj) {
                              updateDoc(doc(db, 'gastos_generales', g.id), { loteId: lid, loteNombre: lObj.nombre, destino: g.destino || 'inversion' });
                            }
                          }}
                          className="bg-[#0d1326] border border-violet-400/40 rounded-lg px-2.5 py-1 text-xs font-bold"
                        >
                          <option value="" disabled>Asignar a lote...</option>
                          {lotes.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                {/* BARRA DE CONTROL DE LOTES */}
                <div className={`${panel} p-3.5 flex flex-col md:flex-row items-center justify-between gap-3`}>
                  <div className="flex bg-black/30 p-1 rounded-xl border border-white/5">
                    <button onClick={() => setLoteSubTab('activos')} className={`px-4 py-1.5 rounded-lg text-xs font-bold ${loteSubTab === 'activos' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>
                      Activos ({misLotes.filter((l) => !l.archivado).length})
                    </button>
                    <button onClick={() => setLoteSubTab('archivados')} className={`px-4 py-1.5 rounded-lg text-xs font-bold ${loteSubTab === 'archivados' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>
                      Archivados ({misLotes.filter((l) => l.archivado).length})
                    </button>
                  </div>

                  <form onSubmit={crearLote} className="flex w-full md:w-auto gap-2">
                    <input
                      placeholder="Nombre del nuevo lote..."
                      value={nuevoLoteNombre}
                      onChange={(e) => setNuevoLoteNombre(e.target.value)}
                      className="flex-1 md:w-72 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2 text-xs"
                    />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center gap-1.5">
                      <Plus className="w-4 h-4" /> Nuevo Lote
                    </button>
                  </form>
                </div>

                {/* GRID DE TARJETAS DE LOTES ESTILO DASHBOARD */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {misLotes
                    .filter((l) => (loteSubTab === 'archivados' ? l.archivado : !l.archivado))
                    .map((l) => {
                      const m = calcularMetricasLote(l);
                      const superado = m.recolectado >= m.invertidoTotal && m.invertidoTotal > 0;
                      return (
                        <div
                          key={l.id}
                          onClick={() => setSelectedLoteId(l.id)}
                          className={`${panel} p-5 cursor-pointer hover:border-indigo-500/60 transition space-y-4`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30">
                                💳 Saldo: {fmt(m.saldoActual)}
                              </span>
                              <h3 className="text-lg font-black mt-2">{l.nombre}</h3>
                            </div>
                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${superado ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                              {superado ? 'AMORTIZADO' : 'EN CURSO'}
                            </span>
                          </div>

                          <div className="grid grid-cols-4 gap-1.5 text-center">
                            <div className="p-2 rounded-xl bg-black/25">
                              <div className="text-[9px] text-slate-400 uppercase font-bold">Inv.</div>
                              <div className="font-black text-xs mt-0.5">{fmt(m.invertidoTotal)}</div>
                            </div>
                            <div className="p-2 rounded-xl bg-cyan-500/10">
                              <div className="text-[9px] text-cyan-300 uppercase font-bold">Sacado</div>
                              <div className="font-black text-xs text-cyan-300 mt-0.5">{fmt(m.recolectado)}</div>
                            </div>
                            <div className="p-2 rounded-xl bg-emerald-500/10">
                              <div className="text-[9px] text-emerald-300 uppercase font-bold">Limpio</div>
                              <div className="font-black text-xs text-emerald-400 mt-0.5">{fmt(m.limpioReal)}</div>
                            </div>
                            <div className="p-2 rounded-xl bg-fuchsia-500/10">
                              <div className="text-[9px] text-fuchsia-300 uppercase font-bold">Saldo</div>
                              <div className="font-black text-xs text-fuchsia-300 mt-0.5">{fmt(m.saldoActual)}</div>
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[11px] font-semibold text-slate-400 mb-1">
                              <span>{m.faltaBreakEven > 0 ? `Faltan ${fmt(m.faltaBreakEven)}` : 'Break-Even completado'}</span>
                              <span>{m.udsVendidas}/{m.udsCompradas} uds</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                              <div className={`h-full rounded-full ${superado ? 'bg-emerald-400' : 'bg-indigo-500'}`} style={{ width: `${Math.min(100, m.breakEvenPct)}%` }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : (
              // =======================================================
              // DASHBOARD INTERNO DE UN LOTE
              // =======================================================
              (() => {
                const m = calcularMetricasLote(selectedLote);
                const superado = m.recolectado >= m.invertidoTotal && m.invertidoTotal > 0;
                const ventasDelLote = ventas.filter((v) => v.loteId === selectedLote.id);
                const filteredProds = m.prods.filter((p) =>
                  String(p.nombre || '').toLowerCase().includes(loteSearch.toLowerCase())
                );

                return (
                  <div className="space-y-5">
                    {/* BARRA DE HERRAMIENTAS DEL LOTE */}
                    <div className={`${panel} px-5 py-3.5 flex flex-wrap items-center justify-between gap-3`}>
                      <div className="flex flex-wrap items-center gap-3">
                        <button onClick={() => setSelectedLoteId(null)} className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold flex items-center gap-1.5">
                          <ArrowLeft className="w-4 h-4" /> Volver
                        </button>
                        {renamingLote ? (
                          <div className="flex items-center gap-2">
                            <input value={tempLoteName} onChange={(e) => setTempLoteName(e.target.value)} className="bg-black/40 border border-cyan-400 rounded-lg px-3 py-1 text-base font-black" />
                            <button
                              onClick={async () => {
                                if (tempLoteName.trim()) await updateDoc(doc(db, 'lotes', selectedLote.id), { nombre: tempLoteName.trim() });
                                setRenamingLote(false);
                              }}
                              className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs"
                            >
                              OK
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <h2 className="text-lg sm:text-xl font-black">{selectedLote.nombre}</h2>
                            <button onClick={() => setRenamingLote(true)} className="p-1.5 rounded-lg bg-white/5"><Edit3 className="w-3.5 h-3.5 text-slate-400" /></button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-2 bg-black/30 px-3 py-1.5 rounded-xl border border-white/10">
                          <span className="text-xs text-slate-400">Envío Prov (€):</span>
                          <input
                            type="number"
                            step="0.01"
                            value={envioProvInput}
                            onChange={(e) => setEnvioProvInput(e.target.value)}
                            className="w-16 bg-black/40 border border-white/10 rounded-lg px-2 py-1 font-black text-xs text-center"
                          />
                          <button
                            onClick={() => updateDoc(doc(db, 'lotes', selectedLote.id), { gastoEnvioProveedor: Number(envioProvInput) || 0 })}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold text-xs"
                          >
                            Guardar
                          </button>
                        </div>

                        <select
                          value={selectedLote.propietario || currentUser}
                          onChange={(e) => updateDoc(doc(db, 'lotes', selectedLote.id), { propietario: e.target.value })}
                          className="bg-[#0d1326] border border-white/15 rounded-xl px-3 py-1.5 text-xs font-bold"
                        >
                          <option value="miguel">Socio: Miguel</option>
                          <option value="esteban">Socio: Esteban</option>
                        </select>

                        <button onClick={() => updateDoc(doc(db, 'lotes', selectedLote.id), { archivado: !selectedLote.archivado })} className="p-2 rounded-xl bg-white/5 border border-white/10">
                          <Archive className="w-4 h-4 text-slate-300" />
                        </button>

                        <button
                          onClick={async () => {
                            if (!window.confirm(`¿Eliminar lote "${selectedLote.nombre}"?`)) return;
                            await deleteDoc(doc(db, 'lotes', selectedLote.id));
                            setSelectedLoteId(null);
                          }}
                          className="p-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-400/25"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* LOS 3 PANELES TABULARES DEL LOTE: INVERSIÓN + BENEFICIO + SALDO */}
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                      {/* 1. INVERSIÓN Y BREAK-EVEN */}
                      <div className={`${panel} overflow-hidden border-t-2 ${superado ? 'border-t-emerald-400' : 'border-t-amber-400'}`}>
                        <div className="px-4 py-3 bg-white/[0.02] border-b border-white/10 flex justify-between items-center">
                          <span className="text-xs font-black uppercase text-amber-300">1. Inversión y Break-Even</span>
                          <span className="text-xs font-black text-cyan-300">{m.breakEvenPct.toFixed(1)}%</span>
                        </div>
                        <table className="w-full text-sm">
                          <tbody className="divide-y divide-white/10">
                            <tr>
                              <td className="py-2.5 px-4 text-slate-400">Prendas + Envío</td>
                              <td className="py-2.5 px-4 text-right font-bold">{fmt(m.invPrendas + m.envio)}</td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-4 text-violet-300 font-semibold">Extras a Inversión ({m.gastosInversionLista.length})</td>
                              <td className="py-2.5 px-4 text-right font-black text-violet-300">{fmt(m.extrasInversion)}</td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-4 font-black">Total Invertido</td>
                              <td className="py-2.5 px-4 text-right font-black text-base">{fmt(m.invertidoTotal)}</td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-4 text-slate-400 font-bold">Queda Break-Even</td>
                              <td className="py-2.5 px-4 text-right font-black">
                                {m.faltaBreakEven > 0 ? <span className="text-amber-400">Faltan {fmt(m.faltaBreakEven)}</span> : <span className="text-emerald-400">0,00 € (¡OK!)</span>}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* 2. RECOLECCIÓN Y BENEFICIO */}
                      <div className={`${panel} overflow-hidden border-t-2 border-t-cyan-400`}>
                        <div className="px-4 py-3 bg-white/[0.02] border-b border-white/10 flex justify-between items-center">
                          <span className="text-xs font-black uppercase text-cyan-300">2. Recolección y Beneficio</span>
                          <span className="text-xs font-black text-cyan-300">ROI: {m.roi.toFixed(1)}%</span>
                        </div>
                        <table className="w-full text-sm">
                          <tbody className="divide-y divide-white/10">
                            <tr>
                              <td className="py-2.5 px-4 text-slate-400">Total Recolectado ({m.udsVendidas}/{m.udsCompradas})</td>
                              <td className="py-2.5 px-4 text-right font-black text-base text-cyan-300">{fmt(m.recolectado)}</td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-4 text-slate-400">Total Invertido Restado</td>
                              <td className="py-2.5 px-4 text-right font-bold text-rose-400">-{fmt(m.invertidoTotal)}</td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-4 font-black">Beneficio Obtenido</td>
                              <td className={`py-2.5 px-4 text-right font-black text-base ${m.limpioReal >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                                {fmt(m.limpioReal)}
                              </td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-4 text-xs font-bold text-violet-300">Proyección al 100% ({m.udsStock} disp.)</td>
                              <td className="py-2.5 px-4 text-right font-black text-violet-300">{fmt(m.proyeccion100)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* 3. CUADRO DE SALDO */}
                      <div className={`${panel} overflow-hidden border-t-2 border-t-fuchsia-400 flex flex-col justify-between`}>
                        <div>
                          <div className="px-4 py-3 bg-fuchsia-500/10 border-b border-fuchsia-400/20 flex justify-between items-center">
                            <span className="text-xs font-black uppercase text-fuchsia-300">💳 3. SALDO DEL LOTE</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-fuchsia-500/20 text-fuchsia-200">Liquidez Real</span>
                          </div>
                          <table className="w-full text-sm">
                            <tbody className="divide-y divide-white/10">
                              <tr>
                                <td className="py-2.5 px-4 text-slate-400">Total Sacado con Zapatillas</td>
                                <td className="py-2.5 px-4 text-right font-black text-cyan-300">{fmt(m.recolectado)}</td>
                              </tr>
                              <tr>
                                <td className="py-2.5 px-4 text-rose-300">Gastos / Compras del Saldo ({m.gastosSaldoLista.length})</td>
                                <td className="py-2.5 px-4 text-right font-black text-rose-400">-{fmt(m.gastosDelSaldo)}</td>
                              </tr>
                              <tr className="bg-fuchsia-500/10">
                                <td className="py-3.5 px-4 font-black text-white">SALDO DISPONIBLE</td>
                                <td className={`py-3.5 px-4 text-right font-black text-xl ${m.saldoActual >= 0 ? 'text-fuchsia-300' : 'text-rose-400'}`}>
                                  {fmt(m.saldoActual)}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        <div className="px-4 py-2.5 bg-black/25 border-t border-white/10 flex justify-between items-center">
                          <span className="text-[11px] text-slate-400">¿Gasto rápido usando tu saldo?</span>
                          <button
                            type="button"
                            onClick={() => {
                              setExDestino('saldo');
                              setExCat('compra_rapida');
                              if (!exConcepto) setExConcepto('Compra rápida');
                            }}
                            className="px-3 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-black"
                          >
                            - Restar al Saldo
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* MÓDULO DE GASTOS EXTRA (INVERSIÓN VS SALDO) */}
                    <div className={`${panel} p-5 space-y-3`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-black uppercase tracking-wider text-violet-300 flex items-center gap-2">
                          <Sparkles className="w-4 h-4" /> Gastos Extra del Lote (Destino: Inversión o Saldo)
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {CATS_EXTRA_LOTE.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setExCat(c.id);
                                setExDestino(c.defaultDestino);
                                if (!exConcepto) setExConcepto(c.label.replace(/^[^\s]+\s/, ''));
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${c.badge}`}
                            >
                              + {c.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <form onSubmit={guardarGastoExtraLote} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                        <div className="lg:col-span-3 flex bg-black/40 p-1 rounded-xl border border-white/10">
                          <button
                            type="button"
                            onClick={() => setExDestino('inversion')}
                            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-black ${exDestino === 'inversion' ? 'bg-violet-600 text-white' : 'text-slate-400'}`}
                          >
                            📈 A Inversión
                          </button>
                          <button
                            type="button"
                            onClick={() => setExDestino('saldo')}
                            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-black ${exDestino === 'saldo' ? 'bg-fuchsia-600 text-white' : 'text-slate-400'}`}
                          >
                            💳 Al Saldo
                          </button>
                        </div>

                        <input
                          placeholder={exDestino === 'saldo' ? 'Concepto compra/gasto del saldo...' : 'Concepto gasto inversión (ej: Destacar)...'}
                          value={exConcepto}
                          onChange={(e) => setExConcepto(e.target.value)}
                          required
                          className="lg:col-span-4 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2 text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Importe €"
                          value={exImporte}
                          onChange={(e) => setExImporte(e.target.value)}
                          required
                          className="lg:col-span-2 bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold"
                        />
                        <input
                          type="date"
                          value={exFecha}
                          onChange={(e) => setExFecha(e.target.value)}
                          className="lg:col-span-2 bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs"
                        />
                        <button
                          type="submit"
                          className={`lg:col-span-1 py-2 px-3 rounded-xl text-white font-black text-xs ${exDestino === 'saldo' ? 'bg-fuchsia-600' : 'bg-violet-600'}`}
                        >
                          {editingExtraId ? 'OK' : '+ Añadir'}
                        </button>
                      </form>

                      {m.gastosLoteLista.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 max-h-48 overflow-y-auto">
                          {m.gastosLoteLista.map((gd) => {
                            const esSaldo = gd.destino === 'saldo';
                            return (
                              <div key={gd.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/25 border border-white/5 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => cambiarDestinoRapido(gd)}
                                    className={`px-2 py-0.5 rounded font-black border shrink-0 text-[10px] ${
                                      esSaldo ? 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40' : 'bg-violet-500/20 text-violet-300 border-violet-400/40'
                                    }`}
                                    title="Clic para cambiar entre Inversión y Saldo"
                                  >
                                    {esSaldo ? '💳 Saldo' : '📈 Inversión'}
                                  </button>
                                  <span className="font-bold truncate">{gd.concepto}</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-black text-rose-400">-{fmt(gd.importe)}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingExtraId(gd.id);
                                      setExConcepto(gd.concepto || '');
                                      setExImporte(String(gd.importe || ''));
                                      setExDestino(gd.destino || 'inversion');
                                      setExFecha((gd.fecha || todayISO).slice(0, 10));
                                    }}
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-cyan-300" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (window.confirm('¿Eliminar este gasto?')) await deleteDoc(doc(db, 'gastos_generales', gd.id));
                                    }}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* FORMULARIO AÑADIR ARTÍCULO */}
                    <form onSubmit={crearProducto} className={`${panel} p-5 space-y-3`}>
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black uppercase tracking-wider text-indigo-300">+ Alta de Stock en Lote</span>
                        <button type="button" onClick={() => setShowPlantillaFields(!showPlantillaFields)} className="px-3 py-1 rounded-lg bg-white/5 text-xs font-bold">
                          + Plantilla Vinted
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                        <label className="lg:col-span-2 px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-indigo-300" /> {pFoto ? 'Foto ✓' : 'Subir Foto'}
                          <input type="file" accept="image/*" className="hidden" onChange={async (e) => { if (e.target.files?.[0]) setPFoto(await compressImg(e.target.files[0])); }} />
                        </label>
                        <input placeholder="Modelo (ej. Nike Vomero 5)" value={pNombre} onChange={(e) => setPNombre(e.target.value)} required className="lg:col-span-3 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2 text-xs" />
                        <input placeholder="Tallas (ej. 41:2, 42:3)" value={pTallas} onChange={(e) => setPTallas(e.target.value)} className="lg:col-span-2 bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs" />
                        <input type="number" min="1" placeholder="Uds" value={pUds} onChange={(e) => setPUds(e.target.value)} className="lg:col-span-1 bg-black/35 border border-white/15 rounded-xl px-2.5 py-2 text-xs text-center" />
                        <input type="number" step="0.01" placeholder="Compra €" value={pCoste} onChange={(e) => setPCoste(e.target.value)} required className="lg:col-span-1 bg-black/35 border border-white/15 rounded-xl px-2.5 py-2 text-xs" />
                        <input type="number" step="0.01" placeholder="Venta €" value={pVentaObj} onChange={(e) => setPVentaObj(e.target.value)} required className="lg:col-span-1 bg-black/35 border border-white/15 rounded-xl px-2.5 py-2 text-xs" />
                        <button type="submit" className="lg:col-span-2 py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs">
                          + Añadir Stock
                        </button>
                      </div>
                      {showPlantillaFields && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                          <input placeholder="Título anuncio Vinted..." value={pTituloVinted} onChange={(e) => setPTituloVinted(e.target.value)} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2 text-xs" />
                          <input placeholder="Descripción anuncio Vinted..." value={pDescVinted} onChange={(e) => setPDescVinted(e.target.value)} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2 text-xs" />
                        </div>
                      )}
                    </form>

                    {/* TABLA DE INVENTARIO + HISTORIAL EN 2 COLUMNAS DASHBOARD */}
                    <div className="grid grid-cols-1 2xl:grid-cols-12 gap-5">
                      <div className={`${panel} 2xl:col-span-8 p-5 space-y-3 overflow-x-auto`}>
                        <div className="flex items-center justify-between">
                          <input
                            placeholder="Filtrar modelo en este lote..."
                            value={loteSearch}
                            onChange={(e) => setLoteSearch(e.target.value)}
                            className="bg-black/35 border border-white/10 rounded-xl px-3.5 py-1.5 text-xs outline-none w-56"
                          />
                          <span className="text-xs text-slate-400 font-bold">{filteredProds.length} referencias</span>
                        </div>

                        <table className="w-full text-xs text-left">
                          <thead className="uppercase text-slate-400 border-b border-white/10">
                            <tr>
                              <th className="py-2.5 px-2">Artículo / Tallas</th>
                              <th className="py-2.5 px-2">Coste</th>
                              <th className="py-2.5 px-2">Obj.</th>
                              <th className="py-2.5 px-2 text-center">Comp/Vend</th>
                              <th className="py-2.5 px-2 text-center">Stock</th>
                              <th className="py-2.5 px-2">Ingresado</th>
                              <th className="py-2.5 px-2 text-right">Acciones</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {filteredProds.map((p) => {
                              const comp = Number(p.unidadesCompradas) || 0;
                              const st = ventasPorProd[p.id] || { uds: 0, ingresado: 0 };
                              const stock = Math.max(0, comp - st.uds);
                              return (
                                <tr key={p.id} className="hover:bg-white/5">
                                  <td className="py-3 px-2">
                                    <div className="flex items-center gap-2.5">
                                      {p.foto ? (
                                        <img src={p.foto} alt="" className="w-10 h-10 rounded-xl object-cover border border-white/10" />
                                      ) : (
                                        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-[10px] text-slate-500">IMG</div>
                                      )}
                                      <div>
                                        <div className="font-black text-sm">{p.nombre}</div>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {Object.entries(p.tallas || {}).map(([t, q]) => (
                                            <button
                                              key={t}
                                              disabled={Number(q) <= 0}
                                              onClick={() => abrirVenta(p, t)}
                                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                                Number(q) > 0 ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30' : 'bg-white/5 text-slate-500 line-through'
                                              }`}
                                            >
                                              {t}:{q}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 px-2">{fmt(p.precioCompra)}</td>
                                  <td className="py-3 px-2 font-bold">{fmt(p.precioVentaObjetivo)}</td>
                                  <td className="py-3 px-2 text-center">
                                    <button onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })} className="font-black">
                                      {comp}/{st.uds} ✏️
                                    </button>
                                  </td>
                                  <td className="py-3 px-2 text-center">
                                    <span className={`px-2 py-0.5 rounded-full font-black ${stock > 0 ? 'bg-cyan-500/20 text-cyan-300' : 'bg-rose-500/20 text-rose-400'}`}>
                                      {stock}
                                    </span>
                                  </td>
                                  <td className="py-3 px-2 font-black text-cyan-400">{fmt(st.ingresado)}</td>
                                  <td className="py-3 px-2">
                                    <div className="flex items-center justify-end gap-1">
                                      {stock > 0 ? (
                                        <button onClick={() => abrirVenta(p)} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black">
                                          Vender
                                        </button>
                                      ) : (
                                        <span className="px-2.5 py-1 rounded-lg bg-white/5 text-slate-500 font-bold">Agotado</span>
                                      )}
                                      <button onClick={() => setPlantillaModal(p)} className="p-1.5 rounded-lg bg-white/5"><Copy className="w-3.5 h-3.5" /></button>
                                      <button onClick={() => duplicarProducto(p)} className="p-1.5 rounded-lg bg-white/5"><Plus className="w-3.5 h-3.5" /></button>
                                      <button onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })} className="p-1.5 rounded-lg bg-white/5"><Edit3 className="w-3.5 h-3.5 text-cyan-300" /></button>
                                      <button onClick={async () => { if (window.confirm(`¿Borrar "${p.nombre}"?`)) await deleteDoc(doc(db, 'productos', p.id)); }} className="p-1.5 rounded-lg bg-rose-500/10"><Trash2 className="w-3.5 h-3.5 text-rose-400" /></button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* HISTORIAL LATERAL DEL LOTE */}
                      <div className={`${panel} 2xl:col-span-4 p-5`}>
                        <h3 className="text-xs font-black uppercase tracking-wider text-indigo-300 mb-3">
                          Ventas del Lote ({ventasDelLote.length})
                        </h3>
                        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                          {ventasDelLote.length === 0 ? (
                            <p className="text-xs text-slate-500 py-8 text-center">Sin ventas registradas todavía.</p>
                          ) : (
                            ventasDelLote.map((v) => (
                              <div key={v.id} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/25 border border-white/5 text-xs">
                                <div className="min-w-0">
                                  <div className="font-bold truncate">
                                    {v.productoNombre} {v.talla && <span className="text-cyan-300">({v.talla})</span>}
                                  </div>
                                  <div className="text-[11px] text-slate-500">{v.cuentaNombre || 'Manual'} · {(v.fecha || '').slice(0, 10)}</div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="font-black text-cyan-400">{fmt(v.precioVenta)}</span>
                                  <button
                                    onClick={() => setEditVentaModal({ orig: v, nuevoPrecio: String(v.precioVenta), nuevaFecha: (v.fecha || '').slice(0, 10), nuevaCuentaId: v.cuentaId || '', nuevaTalla: v.talla || '' })}
                                    className="px-2 py-1 rounded bg-white/5 font-bold"
                                  >
                                    Editar
                                  </button>
                                  <button onClick={() => anularVenta(v)} className="px-2 py-1 rounded bg-rose-500/15 text-rose-300 font-bold">
                                    X
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()
            )
          ) : (
            <VaultPanels
              activeTab={activeTab}
              darkMode={darkMode}
              currentUser={currentUser}
              lotes={lotes}
              productos={productos}
              ventas={ventas}
              cuentas={cuentas}
              gastosGenerales={gastosGenerales}
              logs={logs}
              metaMensual={metaMensual}
              onSaveMetaMensual={(val) => setDoc(doc(db, 'config', 'accesos'), { metaMensual: val }, { merge: true })}
              onOpenLote={(id) => { setSelectedLoteId(id); setActiveTab('lotes'); }}
              onEditVenta={(v) => setEditVentaModal({ orig: v, nuevoPrecio: String(v.precioVenta), nuevaFecha: (v.fecha || '').slice(0, 10), nuevaCuentaId: v.cuentaId || '', nuevaTalla: v.talla || '' })}
              onVoidVenta={anularVenta}
              onSaveCuenta={async (c, id) => { if (id) await updateDoc(doc(db, 'cuentas', id), c); else await addDoc(collection(db, 'cuentas'), c); }}
              onDeleteCuenta={async (id) => { if (window.confirm('¿Eliminar multicuenta?')) await deleteDoc(doc(db, 'cuentas', id)); }}
              onChangePassword={async (socio, pass) => { await setDoc(doc(db, 'config', 'accesos'), { [socio]: pass }, { merge: true }); alert('Contraseña actualizada.'); }}
              onCleanOrphanSales={async () => {
                const validIds = new Set(productos.map((p) => p.id));
                let b = 0;
                for (const v of ventas) { if (v.productoId && !validIds.has(v.productoId)) { await deleteDoc(doc(db, 'ventas', v.id)); b++; } }
                alert(`Ventas huérfanas limpiadas: ${b}`);
              }}
              onExportCSV={exportarCSV}
              onExportJSON={exportarJSON}
              onImportJSON={importarJSON}
            />
          )}
        </main>
      </div>

      {/* DOCK INFERIOR MÓVIL */}
      <nav className="md:hidden fixed bottom-3 inset-x-4 z-40 bg-[#0d1323]/95 border border-slate-800 rounded-2xl p-2 flex justify-around shadow-2xl">
        {[
          { id: 'lotes', label: 'Lotes', icon: Package },
          { id: 'caja', label: 'La Caja', icon: LayoutDashboard },
          { id: 'multicuentas', label: 'Cuentas', icon: Smartphone },
          { id: 'admin', label: 'Admin', icon: Shield }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex flex-col items-center ${activeTab === t.id ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </nav>

      {/* MODALES */}
      {spotlightOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 pt-20">
          <div className={`${panel} w-full max-w-2xl p-5 space-y-4`}>
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <Search className="w-5 h-5 text-cyan-400" />
              <input autoFocus placeholder="Buscar prenda o talla..." value={spotQuery} onChange={(e) => setSpotQuery(e.target.value)} className="flex-1 bg-transparent outline-none text-sm font-bold" />
              <button onClick={() => setSpotlightOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {productos
                .filter((p) => String(p.nombre || '').toLowerCase().includes(spotQuery.toLowerCase()))
                .slice(0, 20)
                .map((p) => {
                  const disp = Math.max(0, (Number(p.unidadesCompradas) || 0) - (ventasPorProd[p.id]?.uds || 0));
                  return (
                    <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-black/30 border border-white/10 text-xs">
                      <div>
                        <div className="font-bold text-sm">{p.nombre}</div>
                        <div className="text-slate-400">Stock: {disp} · {fmt(p.precioVentaObjetivo)}</div>
                      </div>
                      <div className="flex gap-2">
                        {disp > 0 && <button onClick={() => { setSpotlightOpen(false); abrirVenta(p); }} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black">Vender</button>}
                        <button onClick={() => { setSpotlightOpen(false); setSelectedLoteId(p.loteId); setActiveTab('lotes'); }} className="px-3 py-1.5 rounded-lg bg-white/10 font-bold">Abrir Lote</button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {ventaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={confirmarVenta} className={`${panel} w-full max-w-md p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-emerald-400">⚡ Confirmar Venta</h3>
              <button type="button" onClick={() => setVentaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            {!ventaModal.prod ? (
              <div className="space-y-2">
                <input placeholder="Buscar prenda con stock..." value={quickSearch} onChange={(e) => setQuickSearch(e.target.value)} className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm" />
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {productos
                    .filter((p) => (Number(p.unidadesCompradas) || 0) - (ventasPorProd[p.id]?.uds || 0) > 0 && String(p.nombre || '').toLowerCase().includes(quickSearch.toLowerCase()))
                    .map((p) => (
                      <button key={p.id} type="button" onClick={() => abrirVenta(p)} className="w-full text-left p-2.5 rounded-xl bg-black/30 border border-white/10 text-xs flex justify-between">
                        <span className="font-bold">{p.nombre}</span>
                        <span className="text-cyan-300 font-black">{fmt(p.precioVentaObjetivo)}</span>
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              <>
                <div className="p-3 rounded-xl bg-black/30 border border-white/10 text-sm font-bold">{ventaModal.prod.nombre}</div>
                {Object.keys(ventaModal.prod.tallas || {}).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(ventaModal.prod.tallas).map(([t, q]) => (
                      <button key={t} type="button" disabled={Number(q) <= 0} onClick={() => setVTalla(t)} className={`px-3 py-1 rounded-lg text-xs font-bold border ${vTalla === t ? 'bg-cyan-500 text-slate-950' : 'bg-black/30 border-white/10'}`}>
                        {t} ({q})
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" step="0.01" required value={vPrecio} onChange={(e) => setVPrecio(e.target.value)} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 font-black" />
                  <input type="date" value={vFecha} onChange={(e) => setVFecha(e.target.value)} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm" />
                </div>
                <select value={vCuentaId} onChange={(e) => setVCuentaId(e.target.value)} className="w-full bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2 text-sm">
                  <option value="">Venta Manual</option>
                  {cuentas.map((c) => <option key={c.id} value={c.id}>@{c.usuarioVinted}</option>)}
                </select>
                <button type="submit" className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm">Registrar Venta</button>
              </>
            )}
          </form>
        </div>
      )}

      {editProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={guardarEdicionProducto} className={`${panel} w-full max-w-lg p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-cyan-300">Editar Producto y Unidades</h3>
              <button type="button" onClick={() => setEditProdModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <input value={editProdModal.nombre} onChange={(e) => setEditProdModal({ ...editProdModal, nombre: e.target.value })} className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold" required />
            <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-between">
              <span className="text-xs font-black uppercase text-cyan-300">Unidades Compradas</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditProdModal({ ...editProdModal, unidadesCompradas: Math.max(1, (parseInt(editProdModal.unidadesCompradas, 10) || 1) - 1) })} className="w-8 h-8 rounded-lg bg-white/10 font-black">-</button>
                <input type="number" value={editProdModal.unidadesCompradas} onChange={(e) => setEditProdModal({ ...editProdModal, unidadesCompradas: e.target.value })} className="w-16 text-center bg-black/50 border border-white/20 rounded-lg py-1 font-black" />
                <button type="button" onClick={() => setEditProdModal({ ...editProdModal, unidadesCompradas: (parseInt(editProdModal.unidadesCompradas, 10) || 0) + 1 })} className="w-8 h-8 rounded-lg bg-white/10 font-black">+</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" step="0.01" value={editProdModal.precioCompra} onChange={(e) => setEditProdModal({ ...editProdModal, precioCompra: e.target.value })} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm" />
              <input type="number" step="0.01" value={editProdModal.precioVentaObjetivo} onChange={(e) => setEditProdModal({ ...editProdModal, precioVentaObjetivo: e.target.value })} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            </div>
            <input value={editProdModal.tallasText} onChange={(e) => setEditProdModal({ ...editProdModal, tallasText: e.target.value })} placeholder="Tallas ej: 41:2, 42:1" className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            <button type="submit" className="w-full py-3 rounded-xl bg-cyan-500 text-slate-950 font-black text-sm">Guardar Cambios</button>
          </form>
        </div>
      )}

      {editVentaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={guardarEdicionVenta} className={`${panel} w-full max-w-md p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-cyan-300">Editar Venta</h3>
              <button type="button" onClick={() => setEditVentaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" step="0.01" value={editVentaModal.nuevoPrecio} onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevoPrecio: e.target.value })} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 font-black" required />
              <input type="date" value={editVentaModal.nuevaFecha} onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevaFecha: e.target.value })} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm">Guardar</button>
          </form>
        </div>
      )}

      {enviosOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`${panel} w-full max-w-2xl p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-amber-300">📦 Cola de Envíos ({enviosPendientes.length})</h3>
              <button onClick={() => setEnviosOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {enviosPendientes.map((v) => (
                <div key={v.id} className="flex items-center justify-between p-3 rounded-xl bg-black/30 border border-white/10 text-xs">
                  <div>
                    <div className="font-bold">{v.productoNombre}</div>
                    <div className="text-slate-400">{v.cuentaNombre}</div>
                  </div>
                  <div className="flex gap-1.5">
                    {['pendiente', 'enviado', 'entregado'].map((est) => (
                      <button key={est} onClick={() => updateDoc(doc(db, 'ventas', v.id), { estadoEnvio: est })} className={`px-2.5 py-1 rounded-lg font-bold capitalize ${(v.estadoEnvio || 'pendiente') === est ? 'bg-emerald-500 text-slate-950' : 'bg-white/10'}`}>
                        {est}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {calcOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`${panel} w-full max-w-sm p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-violet-300">🧮 Calculadora ROI</h3>
              <button onClick={() => setCalcOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={calcCoste} onChange={(e) => setCalcCoste(e.target.value)} placeholder="Coste" className="bg-black/40 border border-white/15 rounded-xl px-2.5 py-2 font-black text-sm" />
              <input type="number" value={calcDestacar} onChange={(e) => setCalcDestacar(e.target.value)} placeholder="Extra" className="bg-black/40 border border-white/15 rounded-xl px-2.5 py-2 font-black text-sm" />
              <input type="number" value={calcOferta} onChange={(e) => setCalcOferta(e.target.value)} placeholder="Oferta" className="bg-black/40 border border-white/15 rounded-xl px-2.5 py-2 font-black text-sm" />
            </div>
            <div className="p-4 rounded-xl bg-black/30 border border-white/10 text-sm space-y-1">
              <div className="flex justify-between"><span>Beneficio:</span><strong className="text-emerald-400">{fmt(calcNetoSim)}</strong></div>
              <div className="flex justify-between"><span>ROI:</span><strong className="text-cyan-300">{calcRoiSim.toFixed(1)}%</strong></div>
            </div>
          </div>
        </div>
      )}

      {plantillaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`${panel} w-full max-w-md p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-violet-300">📋 Plantilla Vinted</h3>
              <button onClick={() => setPlantillaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-3 rounded-xl bg-black/30 text-xs space-y-2">
              <div className="font-bold">{plantillaModal.tituloVinted || plantillaModal.nombre}</div>
              <div className="whitespace-pre-wrap text-slate-300">{plantillaModal.descripcionVinted || '—'}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <SafeBoundary>
      <MainApp />
    </SafeBoundary>
  );
}
