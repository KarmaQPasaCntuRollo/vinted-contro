import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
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
  KeyRound, Download, RefreshCw, LayoutDashboard, CreditCard, Clock,
  CheckCircle2, AlertTriangle, Activity, Menu
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';

// ============================================================================
// MOTOR CSS DE ANIMACIONES GPU A 60FPS, MOBILE BOTTOM-SHEETS Y ANTI-ZOOM
// ============================================================================
const MotionStyles = () => (
  <style>{`
    @keyframes viewEnter {
      0% { opacity: 0; transform: translateY(12px) scale(0.992); filter: blur(6px); }
      100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
    }
    @keyframes cardCascade {
      0% { opacity: 0; transform: translateY(16px) scale(0.985); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes modalSpring {
      0% { opacity: 0; transform: scale(0.92) translateY(14px); filter: blur(4px); }
      100% { opacity: 1; transform: scale(1) translateY(0); filter: blur(0); }
    }
    @keyframes sheetSlideUp {
      0% { opacity: 0; transform: translateY(100%); }
      100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes drawerSlideRight {
      0% { opacity: 0; transform: translateX(-100%); }
      100% { opacity: 1; transform: translateX(0); }
    }
    @keyframes backdropFade {
      0% { opacity: 0; }
      100% { opacity: 1; }
    }
    @keyframes toastSlide {
      0% { opacity: 0; transform: translateY(-20px) scale(0.94); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes shimmerSweep {
      0% { transform: translateX(-120%); }
      100% { transform: translateX(220%); }
    }
    @keyframes skeletonPulse {
      0%, 100% { opacity: 0.45; }
      50% { opacity: 0.9; }
    }
    @keyframes floatAurora {
      0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
      50% { transform: translate3d(18px, -16px, 0) scale(1.06); }
    }
    .animate-view {
      animation: viewEnter 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
      will-change: transform, opacity, filter;
    }
    .animate-cascade {
      animation: cardCascade 0.46s cubic-bezier(0.16, 1, 0.3, 1) both;
      will-change: transform, opacity;
    }
    .animate-modal-responsive {
      animation: sheetSlideUp 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @media (min-width: 640px) {
      .animate-modal-responsive {
        animation: modalSpring 0.34s cubic-bezier(0.34, 1.45, 0.64, 1) both;
      }
    }
    .animate-drawer {
      animation: drawerSlideRight 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .animate-backdrop {
      animation: backdropFade 0.22s ease-out both;
    }
    .animate-toast {
      animation: toastSlide 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .animate-aurora {
      animation: floatAurora 11s ease-in-out infinite;
    }
    .animate-skeleton {
      animation: skeletonPulse 1.5s ease-in-out infinite;
    }
    .shimmer-bar {
      position: relative;
      overflow: hidden;
    }
    .shimmer-bar::after {
      content: '';
      position: absolute;
      inset: 0;
      width: 55%;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent);
      animation: shimmerSweep 2.6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }
    .dash-card {
      transition: transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.24s ease, box-shadow 0.24s ease;
    }
    @media (min-width: 768px) {
      .dash-card:hover {
        transform: translateY(-2px);
      }
    }
    .btn-tactile {
      transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), filter 0.15s ease, background-color 0.2s ease;
      -webkit-tap-highlight-color: transparent;
    }
    .btn-tactile:active:not(:disabled) {
      transform: scale(0.95);
    }
    @media (max-width: 767px) {
      input, select, textarea {
        font-size: 16px !important;
      }
    }
    .safe-bottom {
      padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 0.5rem);
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.22); border-radius: 9999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.4); }
  `}</style>
);

const fmt = (n) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);

const ExtLinkIcon = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

const cleanSizeLabel = (rawKey) => String(rawKey || '').split(':')[0].trim();

const AnimatedCurrency = React.memo(({ value, prefix = '', className = '' }) => {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.005) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }
    const duration = 520;
    const startTime = performance.now();
    let rafId;

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startVal + diff * eased;
      setDisplay(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target]);

  return (
    <span className={className}>
      {prefix}
      {fmt(display)}
    </span>
  );
});

const BootLoader = ({ syncStatus, currentUser }) => {
  const steps = [
    { key: 'auth', label: 'Túnel seguro Firebase Auth' },
    { key: 'lotes', label: 'Estructura de Lotes y Socios' },
    { key: 'productos', label: 'Inventario, Tallas y Métricas Vinted' },
    { key: 'ventas', label: 'Libro Mayor de Ventas' },
    { key: 'gastos', label: 'Movimientos de Inversión y Saldo' },
    { key: 'cuentas', label: 'Bóveda Multicuentas DAC7' },
    { key: 'config', label: 'Preferencias del Ecosistema 50/50' }
  ];
  const doneCount = steps.filter((s) => syncStatus[s.key]).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-[#050811] text-white flex flex-col items-center justify-center p-4 sm:p-6 overflow-hidden">
      <div className="absolute -top-36 -left-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl animate-aurora" />
      <div className="absolute -bottom-36 -right-24 w-96 h-96 bg-cyan-500/20 rounded-full blur-3xl animate-aurora" />

      <div className="w-full max-w-md bg-[#0c1222]/90 border border-slate-800/90 backdrop-blur-2xl rounded-3xl p-6 sm:p-8 shadow-2xl relative z-10 space-y-5 animate-view">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <div className="w-13 h-13 sm:w-14 sm:h-14 p-3.5 rounded-2xl bg-gradient-to-br from-indigo-600 via-cyan-500 to-emerald-400 flex items-center justify-center font-black text-2xl text-white shadow-lg shadow-cyan-500/20">
              V
            </div>
            <div className="absolute -inset-1.5 rounded-2xl border border-cyan-400/40 animate-ping opacity-30" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
              Enterprise Cloud ERP + Extensión · vinted-2422a
            </div>
            <h1 className="text-xl font-black tracking-tight mt-0.5">VINTED CONTROL 50/50</h1>
            <p className="text-xs text-slate-400 capitalize">
              Sincronizando ecosistema{currentUser ? ` de ${currentUser}` : ''}...
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs font-black">
            <span className="text-slate-300 flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" /> Conectando módulos en vivo
            </span>
            <span className="text-cyan-400">{pct}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-900 border border-white/5 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-300 shimmer-bar"
              style={{ width: `${Math.max(12, pct)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1.5 pt-1">
          {steps.map((st) => {
            const ready = syncStatus[st.key];
            return (
              <div
                key={st.key}
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs border transition-all duration-300 ${
                  ready
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                    : 'bg-black/25 border-white/5 text-slate-500'
                }`}
              >
                <span className="font-semibold truncate pr-2">{st.label}</span>
                {ready ? (
                  <span className="text-[10px] font-black uppercase flex items-center gap-1 text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Listo
                  </span>
                ) : (
                  <span className="w-14 h-2 rounded-full bg-slate-800 animate-skeleton shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const WorkspaceSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {[1, 2, 3].map((n) => (
        <div key={n} className="h-32 rounded-2xl bg-slate-800/45 border border-white/5" />
      ))}
    </div>
    <div className="h-14 rounded-2xl bg-slate-800/40 border border-white/5" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {[1, 2, 3].map((n) => (
        <div key={n} className="h-40 rounded-2xl bg-slate-800/35 border border-white/5" />
      ))}
    </div>
  </div>
);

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
            <h2 className="text-xl font-black text-rose-400 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" /> Recuperación Automática del Sistema
            </h2>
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
              Reiniciar Caché y Recargar ERP
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// CONFIGURACIÓN FIREBASE (vinted-2422a)
// ============================================================================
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
  { id: 'compra_rapida', label: '⚡ Compra Rápida / Saldo', defaultDestino: 'saldo', badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30' },
  { id: 'moviles', label: '📱 Móviles y SIMs', defaultDestino: 'inversion', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30' },
  { id: 'embalaje', label: '📦 Embalaje / Bolsas', defaultDestino: 'inversion', badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  { id: 'otros', label: '⚙️ Otro Gasto', defaultDestino: 'saldo', badge: 'bg-slate-500/15 text-slate-300 border-slate-400/30' }
];

// Parser robusto que limpia dobles puntos accidentales como "37 1/3:1:1" -> clave "37 1/3", cantidad 1
const parseTallas = (txt) => {
  const res = {};
  if (!txt || !String(txt).trim()) return res;
  String(txt).split(',').forEach((part) => {
    const trozos = part.split(':').map((s) => s.trim()).filter(Boolean);
    if (trozos.length >= 2) {
      const k = trozos[0];
      const v = trozos[trozos.length - 1];
      if (k) res[k] = Math.max(0, parseInt(v, 10) || 0);
    } else if (trozos.length === 1 && trozos[0]) {
      res[trozos[0]] = 1;
    }
  });
  return res;
};

const stringifyTallas = (obj) => {
  if (!obj || typeof obj !== 'object') return '';
  return Object.entries(obj)
    .map(([k, v]) => `${cleanSizeLabel(k)}:${v}`)
    .join(', ');
};

const compressImg = (file) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const max = 380;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

// ============================================================================
// PANELES SECUNDARIOS: LA CAJA (CON ANALÍTICA FASE 4), MULTICUENTAS Y ADMIN
// ============================================================================
const VaultPanels = React.memo(function VaultPanels({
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
  onExportFiscal5050CSV,
  onExportJSON,
  onImportJSON,
  onSendAccountCommand,
  notify
}) {
  const [inspectCuenta, setInspectCuenta] = useState(null);
  const [inspectSubTab, setInspectSubTab] = useState('armario');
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
      if (!rankingMap[key]) rankingMap[key] = { nombre, foto: p?.foto || '', uds: 0, facturado: 0, limpio: 0 };
      rankingMap[key].uds += 1;
      rankingMap[key].facturado += Number(v.precioVenta) || 0;
      rankingMap[key].limpio += (Number(v.precioVenta) || 0) - coste;
    });
    const topArticulos = Object.values(rankingMap).sort((a, b) => b.limpio - a.limpio).slice(0, 5);

    // FASE 4: ANALÍTICA DE CICLO DE VIDA, FAVORITOS Y ROTACIÓN VINTED
    const ventasCountMap = {};
    ventas.forEach((v) => {
      if (v.productoId) ventasCountMap[v.productoId] = (ventasCountMap[v.productoId] || 0) + 1;
    });

    const nowMs = Date.now();
    const stockAnalitico = productos
      .map((p) => {
        const vend = ventasCountMap[p.id] ?? (Number(p.unidadesVendidas) || 0);
        const comp = Number(p.unidadesCompradas) || 0;
        const disp = Math.max(0, comp - vend);
        const refDate = p.lastRelistAt || p.creadoEn;
        const dias = refDate ? Math.floor((nowMs - new Date(refDate).getTime()) / 86400000) : 0;
        const likes = Number(p.favoritosVinted) || 0;
        const visitas = Number(p.visitasVinted) || 0;
        return { ...p, disp, vend, comp, dias, likes, visitas };
      })
      .filter((p) => p.disp > 0);

    const calientesConLikes = [...stockAnalitico]
      .filter((p) => p.likes > 0)
      .sort((a, b) => b.likes - a.likes)
      .slice(0, 5);

    const estancadosRotacion = [...stockAnalitico]
      .filter((p) => p.dias >= 7)
      .sort((a, b) => b.dias - a.dias)
      .slice(0, 5);

    const totalLikesVinted = stockAnalitico.reduce((a, p) => a + p.likes, 0);
    const totalVisitasVinted = stockAnalitico.reduce((a, p) => a + p.visitas, 0);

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
      calientesConLikes,
      estancadosRotacion,
      totalLikesVinted,
      totalVisitasVinted,
      benMesActual
    };
  }, [lotes, productos, ventas, gastosGenerales, periodRange, periodMode, selectedMonth, selectedYear, weekStart, lotesMap, prodMap, todayISO]);

  const panelCard = darkMode
    ? 'bg-[#0d1323]/95 border border-slate-800/90 shadow-lg rounded-2xl dash-card'
    : 'bg-white border border-slate-200 shadow-sm rounded-2xl dash-card';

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

    const filasLotesCalculadas = lotes.map((l) => {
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

      return { lote: l, invL, factL, netoMostrar, saldoActualLote, uds: ventasFuente.length };
    });

    return (
      <div className="space-y-4 sm:space-y-5 animate-view">
        {/* 4 KPIs GLOBALES */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <div className={`${panelCard} p-4 sm:p-5 border-l-4 border-l-slate-400 animate-cascade`} style={{ animationDelay: '0ms' }}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">Inversión Total</div>
            <div className="text-lg sm:text-2xl font-black mt-1">
              <AnimatedCurrency value={metrics.inversionTotalGlobal} />
            </div>
            <div className="text-[10px] sm:text-xs text-slate-500 mt-1 truncate">Prendas + envíos + extras</div>
          </div>

          <div className={`${panelCard} p-4 sm:p-5 border-l-4 border-l-cyan-400 animate-cascade`} style={{ animationDelay: '50ms' }}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-cyan-400">Facturación Total</div>
            <div className="text-lg sm:text-2xl font-black mt-1 text-cyan-400">
              <AnimatedCurrency value={metrics.facturacionGlobal} />
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 shimmer-bar transition-all duration-700"
                style={{ width: `${Math.min(100, metrics.breakEvenPctGlobal)}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-500 mt-1">{metrics.breakEvenPctGlobal.toFixed(0)}% Break-Even</div>
          </div>

          <div className={`${panelCard} p-4 sm:p-5 border-l-4 ${metrics.beneficioNetoGlobal >= 0 ? 'border-l-emerald-400' : 'border-l-amber-400'} animate-cascade`} style={{ animationDelay: '100ms' }}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-400">Limpio Histórico</div>
            <div className={`text-lg sm:text-2xl font-black mt-1 ${metrics.beneficioNetoGlobal >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
              <AnimatedCurrency value={metrics.beneficioNetoGlobal} />
            </div>
            <div className="text-[10px] sm:text-xs text-slate-500 mt-1 truncate">
              {faltaBreakEvenGlobal > 0 ? `Faltan ${fmt(faltaBreakEvenGlobal)}` : `+${fmt(superavitGlobal)} neto`}
            </div>
          </div>

          <div className={`${panelCard} p-4 sm:p-5 border-l-4 border-l-fuchsia-400 animate-cascade`} style={{ animationDelay: '150ms' }}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-fuchsia-400">💳 Saldo Global</div>
            <div className="text-lg sm:text-2xl font-black mt-1 text-fuchsia-300">
              <AnimatedCurrency value={metrics.saldoDisponibleGlobal} />
            </div>
            <div className="text-[10px] sm:text-xs text-slate-500 mt-1 truncate">
              Usado: -{fmt(metrics.gastosRestadosSaldoHist)}
            </div>
          </div>
        </div>

        {/* SELECTOR TEMPORAL MAESTRO + EXPORTACIÓN FISCAL 50/50 */}
        <div className={`${panelCard} p-3 sm:p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3`}>
          <div className="grid grid-cols-4 md:flex items-center gap-1 bg-black/25 p-1 rounded-xl border border-white/5">
            {[
              { id: 'semanal', label: 'Semanal' },
              { id: 'mensual', label: 'Mensual' },
              { id: 'anual', label: 'Anual' },
              { id: 'historico', label: 'Histórico' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setPeriodMode(t.id)}
                className={`py-2 md:py-1.5 px-2 md:px-3.5 rounded-lg text-xs font-bold text-center btn-tactile ${
                  periodMode === t.id ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between md:justify-end gap-2">
            {periodMode !== 'historico' && (
              <>
                <button onClick={() => shiftPeriod(-1)} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 btn-tactile">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {periodMode === 'mensual' ? (
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                    className="bg-black/30 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-bold text-cyan-300 outline-none text-center"
                  />
                ) : (
                  <div className="px-3.5 py-1.5 rounded-xl bg-black/30 border border-white/15 text-xs font-bold text-cyan-300 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{periodRange.label}</span>
                  </div>
                )}
                <button onClick={() => shiftPeriod(1)} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 btn-tactile">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              onClick={() => onExportFiscal5050CSV(metrics.ventasPeriodo, periodRange.label)}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 text-xs font-black flex items-center gap-1.5 btn-tactile"
              title="Descargar liquidación 50/50 e informe fiscal de este periodo"
            >
              <Download className="w-3.5 h-3.5" /> Informe 50/50 (.CSV)
            </button>
          </div>
        </div>

        {/* MÉTRICAS DEL PERIODO */}
        <div key={`per-${periodMode}-${periodRange.start}`} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 animate-view">
          <div className={`${panelCard} p-4 sm:p-5`}>
            <div className="text-xs font-bold text-slate-400">Facturado ({periodRange.label})</div>
            <div className="text-2xl font-black mt-1.5 text-cyan-300">
              <AnimatedCurrency value={metrics.facturacionPeriodo} />
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {metrics.ventasPeriodo.length} ventas · {metrics.lotesActivosEnPeriodo} lotes activos
            </div>
          </div>

          <div className={`${panelCard} p-4 sm:p-5`}>
            <div className="text-xs font-bold text-slate-400">Costes de Inversión ({periodMode})</div>
            <div className="text-2xl font-black mt-1.5 text-amber-300">
              <AnimatedCurrency
                value={
                  periodMode === 'historico'
                    ? metrics.inversionTotalGlobal
                    : metrics.costePrendasVendidasPeriodo + metrics.totalGastosExtraLotesPeriodo
                }
              />
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Extras inversión: {fmt(periodMode === 'historico' ? metrics.gastosExtraLotesHist : metrics.totalGastosExtraLotesPeriodo)}
            </div>
          </div>

          <div className={`${panelCard} p-4 sm:p-5`}>
            <div className="text-xs font-bold text-slate-400">Beneficio Limpio ({periodRange.label})</div>
            <div className={`text-2xl font-black mt-1.5 ${metrics.beneficioLimpioPeriodo >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              <AnimatedCurrency value={metrics.beneficioLimpioPeriodo} />
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Salidas del Saldo: <strong className="text-fuchsia-300">-{fmt(metrics.totalGastosSaldoPeriodo)}</strong>
            </div>
          </div>

          <div className={`${panelCard} p-4 sm:p-5`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-violet-300">🎯 Objetivo Mensual</span>
              <button
                onClick={() => {
                  if (editingMeta) {
                    onSaveMetaMensual(Number(metaInput) || 1000);
                    setEditingMeta(false);
                    notify && notify('Meta mensual actualizada');
                  } else {
                    setMetaInput(metaMensual || 1000);
                    setEditingMeta(true);
                  }
                }}
                className="text-xs px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-300 font-bold btn-tactile"
              >
                {editingMeta ? 'Guardar' : 'Editar'}
              </button>
            </div>
            {editingMeta ? (
              <input
                type="number"
                value={metaInput}
                onChange={(e) => setMetaInput(e.target.value)}
                className="mt-2 w-full bg-black/40 border border-violet-400/40 rounded-xl px-3 py-1.5 text-base font-black text-white"
              />
            ) : (
              <div className="text-xl font-black mt-1.5 text-violet-300">
                <AnimatedCurrency value={metrics.benMesActual} />{' '}
                <span className="text-xs text-slate-500 font-semibold">/ {fmt(metaMensual)}</span>
              </div>
            )}
            <div className="w-full h-2 rounded-full bg-slate-800 mt-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-400 shimmer-bar transition-all duration-700"
                style={{ width: `${pctMeta}%` }}
              />
            </div>
          </div>
        </div>

        {/* NUEVO BLOQUE FASE 4: ANALÍTICA DE CICLO DE VIDA, FAVORITOS Y ROTACIÓN VINTED */}
        <div className={`${panelCard} p-4 sm:p-5 border border-indigo-500/25`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-black text-xs sm:text-sm uppercase tracking-wider text-indigo-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-rose-400" /> Ciclo de Vida, Favoritos y Rotación Vinted (Sync Extensión v2.0)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Cruza likes reales de Vinted y días publicado para detectar qué pares ofertar hoy y cuáles republicar
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-black">
              <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-400/30">
                ♥ {metrics.totalLikesVinted} Likes activos
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                👁️ {metrics.totalVisitasVinted} Visitas
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-black/25 border border-white/5 space-y-2">
              <div className="text-xs font-black text-rose-300 uppercase">🔥 Alto Interés en Vinted (Lanzar Auto-Oferta)</div>
              {metrics.calientesConLikes.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  Abre tu perfil en Vinted y pulsa <strong>📊 Armario</strong> en la extensión para traer los ♥ favoritos reales.
                </p>
              ) : (
                metrics.calientesConLikes.map((p) => (
                  <div key={p.id} onClick={() => onOpenLote(p.loteId)} className="flex items-center justify-between text-xs p-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] cursor-pointer">
                    <span className="font-bold truncate pr-2">{p.nombre} ({p.disp} disp)</span>
                    <span className="font-black text-rose-300 shrink-0">♥ {p.likes} · {p.dias}d</span>
                  </div>
                ))
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-black/25 border border-white/5 space-y-2">
              <div className="text-xs font-black text-amber-300 uppercase">🧊 Stock Estancado +7 Días (Encolar Republicación)</div>
              {metrics.estancadosRotacion.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">Todo el stock activo tiene menos de 7 días desde su última subida.</p>
              ) : (
                metrics.estancadosRotacion.map((p) => (
                  <div key={p.id} onClick={() => onOpenLote(p.loteId)} className="flex items-center justify-between text-xs p-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] cursor-pointer">
                    <span className="font-bold truncate pr-2">{p.nombre} ({p.disp} disp)</span>
                    <span className="font-black text-amber-300 shrink-0">🕒 +{p.dias}d · ♥ {p.likes}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* GRÁFICA + RANKING TOP */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
          <div className={`${panelCard} lg:col-span-2 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" /> Curva Financiera · {periodRange.label}
              </h3>
              <div className="flex items-center gap-3 text-[11px] font-bold">
                <span className="flex items-center gap-1 text-cyan-300"><span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Ingresos</span>
                <span className="flex items-center gap-1 text-emerald-300"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Beneficio</span>
              </div>
            </div>
            <div className="h-56 sm:h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.chartData}>
                  <defs>
                    <linearGradient id="gradIng" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradBen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} width={38} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d1a',
                      borderRadius: '14px',
                      border: '1px solid rgba(255,255,255,0.12)',
                      boxShadow: '0 10px 30px rgba(0,0,0,0.45)'
                    }}
                  />
                  <Area type="monotone" dataKey="Ingresos" stroke="#22d3ee" strokeWidth={2.5} fill="url(#gradIng)" animationDuration={700} />
                  <Area type="monotone" dataKey="BeneficioLimpio" name="Beneficio Limpio" stroke="#10b981" strokeWidth={2.5} fill="url(#gradBen)" animationDuration={850} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`${panelCard} p-4 sm:p-5`}>
            <h3 className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-300 flex items-center gap-2 mb-4">
              <Award className="w-4 h-4 text-amber-400" /> Ranking Top Modelos
            </h3>
            {metrics.topArticulos.length === 0 ? (
              <div className="text-xs text-slate-500 py-10 text-center">Sin ventas registradas en este periodo.</div>
            ) : (
              <div className="space-y-2.5">
                {metrics.topArticulos.map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-xl bg-black/25 border border-white/5 animate-cascade"
                    style={{ animationDelay: `${idx * 45}ms` }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                      <span className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 ${
                        idx === 0 ? 'bg-amber-400 text-slate-950' : idx === 1 ? 'bg-slate-300 text-slate-950' : 'bg-amber-700/40 text-amber-200'
                      }`}>
                        #{idx + 1}
                      </span>
                      <div className="truncate">
                        <div className="font-bold text-xs truncate">{it.nombre}</div>
                        <div className="text-[11px] text-slate-500">{it.uds} uds · {fmt(it.facturado)}</div>
                      </div>
                    </div>
                    <span className="font-black text-xs text-emerald-400 shrink-0">+{fmt(it.limpio)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* COMPARATIVA DE SOCIOS + REPARTO 50/50 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`${panelCard} lg:col-span-5 p-4 sm:p-5 border-t-2 border-t-cyan-400`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="font-black text-sm sm:text-base text-cyan-300">Miguel ({metrics.miguel.lotesCount} lotes)</span>
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30">
                💳 Saldo: <AnimatedCurrency value={metrics.miguel.saldoAll} />
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Facturado</div>
                <div className="font-black text-xs sm:text-sm text-cyan-300 mt-0.5"><AnimatedCurrency value={metrics.miguel.factPer} /></div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Limpio</div>
                <div className="font-black text-xs sm:text-sm text-emerald-400 mt-0.5"><AnimatedCurrency value={metrics.miguel.netoPer} /></div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Neto Total</div>
                <div className="font-black text-xs sm:text-sm text-white mt-0.5"><AnimatedCurrency value={metrics.miguel.netoAll} /></div>
              </div>
            </div>
          </div>

          <div className={`${panelCard} lg:col-span-5 p-4 sm:p-5 border-t-2 border-t-emerald-400`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="font-black text-sm sm:text-base text-emerald-300">Esteban ({metrics.esteban.lotesCount} lotes)</span>
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30">
                💳 Saldo: <AnimatedCurrency value={metrics.esteban.saldoAll} />
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Facturado</div>
                <div className="font-black text-xs sm:text-sm text-emerald-300 mt-0.5"><AnimatedCurrency value={metrics.esteban.factPer} /></div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Limpio</div>
                <div className="font-black text-xs sm:text-sm text-emerald-400 mt-0.5"><AnimatedCurrency value={metrics.esteban.netoPer} /></div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25">
                <div className="text-[10px] text-slate-400 uppercase">Neto Total</div>
                <div className="font-black text-xs sm:text-sm text-white mt-0.5"><AnimatedCurrency value={metrics.esteban.netoAll} /></div>
              </div>
            </div>
          </div>

          <div className={`${panelCard} lg:col-span-2 p-4 sm:p-5 flex flex-row lg:flex-col items-center lg:items-start justify-between border-t-2 border-t-indigo-400`}>
            <div>
              <span className="text-[10px] font-black uppercase text-indigo-400">Reparto 50 / 50</span>
              <div className="text-lg font-black text-indigo-300 mt-0.5">
                <AnimatedCurrency value={metrics.beneficioLimpioPeriodo / 2} />
              </div>
              <span className="text-[10px] text-slate-500">c/u en este periodo</span>
            </div>
            <div className="lg:pt-2 lg:border-t lg:border-white/10 lg:w-full text-right lg:text-left">
              <div className="text-[10px] text-slate-500">50% Histórico:</div>
              <div className="text-sm font-black"><AnimatedCurrency value={metrics.beneficioNetoGlobal / 2} /></div>
            </div>
          </div>
        </div>

        {/* MATRIZ POR LOTES + ÚLTIMAS VENTAS */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
          <div className={`${panelCard} xl:col-span-7 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" /> Matriz Financiera por Lotes
              </h3>
              <div className="flex bg-black/30 p-1 rounded-lg border border-white/10 text-[11px] font-bold">
                <button
                  onClick={() => setLoteTableMode('periodo')}
                  className={`px-2.5 py-1 rounded btn-tactile ${loteTableMode === 'periodo' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Periodo
                </button>
                <button
                  onClick={() => setLoteTableMode('historico')}
                  className={`px-2.5 py-1 rounded btn-tactile ${loteTableMode === 'historico' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Histórico
                </button>
              </div>
            </div>

            <div className="md:hidden space-y-2.5">
              {filasLotesCalculadas.map(({ lote, invL, factL, netoMostrar, saldoActualLote }) => (
                <div
                  key={lote.id}
                  onClick={() => onOpenLote(lote.id)}
                  className="p-3.5 rounded-xl bg-black/25 border border-white/10 active:scale-[0.99] transition space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-sm text-cyan-300">{lote.nombre}</span>
                    <span className="text-[11px] uppercase font-bold text-slate-400">{lote.propietario || '—'}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                    <div className="p-1.5 rounded-lg bg-white/5">
                      <div className="text-[9px] text-slate-400">Inv.</div>
                      <div className="font-bold">{fmt(invL)}</div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-cyan-500/10">
                      <div className="text-[9px] text-cyan-300">Sacado</div>
                      <div className="font-bold text-cyan-300">{fmt(factL)}</div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-emerald-500/10">
                      <div className="text-[9px] text-emerald-300">Limpio</div>
                      <div className={`font-black ${netoMostrar >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{fmt(netoMostrar)}</div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-fuchsia-500/10">
                      <div className="text-[9px] text-fuchsia-300">Saldo</div>
                      <div className="font-black text-fuchsia-300">{fmt(saldoActualLote)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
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
                  {filasLotesCalculadas.map(({ lote, invL, factL, netoMostrar, saldoActualLote }) => (
                    <tr key={lote.id} onClick={() => onOpenLote(lote.id)} className="hover:bg-white/5 cursor-pointer transition-colors">
                      <td className="py-2.5 px-2 font-bold text-cyan-300">{lote.nombre}</td>
                      <td className="py-2.5 px-2 capitalize">{lote.propietario || '—'}</td>
                      <td className="py-2.5 px-2">{fmt(invL)}</td>
                      <td className="py-2.5 px-2 font-bold text-cyan-300">{fmt(factL)}</td>
                      <td className={`py-2.5 px-2 font-black ${netoMostrar >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{fmt(netoMostrar)}</td>
                      <td className="py-2.5 px-2 font-black text-fuchsia-300">{fmt(saldoActualLote)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={`${panelCard} xl:col-span-5 p-4 sm:p-5`}>
            <h3 className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-300 mb-4">
              Últimas Ventas ({metrics.ventasPeriodo.length})
            </h3>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {metrics.ventasPeriodo.slice(0, 50).map((v, idx) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/25 border border-white/5 text-xs animate-cascade"
                  style={{ animationDelay: `${Math.min(idx * 25, 300)}ms` }}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">
                      {v.productoNombre || prodMap[v.productoId]?.nombre || 'Prenda'}
                      {v.talla && <span className="ml-1.5 text-cyan-300">({cleanSizeLabel(v.talla)})</span>}
                    </div>
                    <div className="text-[11px] text-slate-500">{(v.fecha || '').slice(0, 10)} · {v.cuentaNombre || 'Manual'}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-black text-emerald-400">{fmt(v.precioVenta)}</span>
                    <button onClick={() => onEditVenta(v)} className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 font-bold btn-tactile">Editar</button>
                    <button onClick={() => onVoidVenta(v)} className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 font-bold btn-tactile">X</button>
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
    const conectadasCount = cuentas.filter((c) => c.vintedConnected).length;
    const saldoDispTotalVinted = cuentas.reduce((a, c) => a + (Number(c.saldoVintedDisponible) || 0), 0);
    const saldoPendTotalVinted = cuentas.reduce((a, c) => a + (Number(c.saldoVintedPendiente) || 0), 0);
    const anunciosTotalesVinted = cuentas.reduce((a, c) => a + (Number(c.anunciosActivosVinted) || 0), 0);
    const likesTotalesVinted = cuentas.reduce((a, c) => a + (Number(c.likesTotalesCuenta) || 0), 0);
    const mensajesSinLeerTotales = cuentas.reduce((a, c) => a + (Number(c.mensajesSinLeer) || 0), 0);

    return (
      <div className="space-y-4 sm:space-y-5 animate-view">
        {/* CABECERA Y RESUMEN GLOBAL DE CUENTAS CONECTADAS EN VIVO */}
        <div className={`${panelCard} p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h2 className="text-base sm:text-lg font-black flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-cyan-400" /> Centro de Control Multi-Cuenta Conectado a Vinted ({yearActual})
            </h2>
            <p className="text-xs text-slate-400">
              Conexión directa por perfil de navegador (Extensión v3.0) · Monedero real, armario vivo, buzón, órdenes remotas y DAC7
            </p>
          </div>
          <button
            onClick={() => { setEditingCuenta(null); setShowCuentaForm(!showCuentaForm); }}
            className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 btn-tactile"
          >
            <Plus className="w-4 h-4" /> Añadir Cuenta Manual
          </button>
        </div>

        {/* 4 KPIs EJECUTIVOS DE TODAS LAS CUENTAS VINTED */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <div className={`${panelCard} p-4 border-l-4 border-l-emerald-400`}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase text-emerald-400">Sesiones Vinted</div>
            <div className="text-lg sm:text-2xl font-black mt-1">
              {conectadasCount} <span className="text-xs text-slate-400 font-semibold">/ {cuentas.length} en vivo</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">1 Perfil Chrome = 1 Cuenta</div>
          </div>

          <div className={`${panelCard} p-4 border-l-4 border-l-cyan-400`}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase text-cyan-400">Monederos Vinted</div>
            <div className="text-lg sm:text-2xl font-black mt-1 text-cyan-300">
              <AnimatedCurrency value={saldoDispTotalVinted} />
            </div>
            <div className="text-[11px] text-amber-300 mt-1">En espera: {fmt(saldoPendTotalVinted)}</div>
          </div>

          <div className={`${panelCard} p-4 border-l-4 border-l-indigo-400`}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase text-indigo-300">Armarios Publicados</div>
            <div className="text-lg sm:text-2xl font-black mt-1">{anunciosTotalesVinted} anuncios</div>
            <div className="text-[11px] text-rose-300 mt-1">♥ {likesTotalesVinted} favoritos acumulados</div>
          </div>

          <div className={`${panelCard} p-4 border-l-4 border-l-fuchsia-400`}>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase text-fuchsia-300">Buzones Vinted</div>
            <div className="text-lg sm:text-2xl font-black mt-1 text-fuchsia-300">{mensajesSinLeerTotales} sin leer</div>
            <div className="text-[11px] text-slate-500 mt-1">Sincronizado vía puente nativo</div>
          </div>
        </div>

        {showCuentaForm && (
          <form onSubmit={handleSubmitCuenta} className={`${panelCard} p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-view`}>
            <input placeholder="Dispositivo / Perfil Chrome (ej: Perfil 1)" value={cForm.dispositivo} onChange={(e) => setCForm({ ...cForm, dispositivo: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <input placeholder="Usuario Vinted (sin @) *" required value={cForm.usuarioVinted} onChange={(e) => setCForm({ ...cForm, usuarioVinted: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <input placeholder="Contraseña Vinted" value={cForm.passwordVinted} onChange={(e) => setCForm({ ...cForm, passwordVinted: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <input placeholder="Email" value={cForm.email} onChange={(e) => setCForm({ ...cForm, email: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <input placeholder="Teléfono SIM" value={cForm.telefono} onChange={(e) => setCForm({ ...cForm, telefono: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <input placeholder="PIN / PUK SIM" value={cForm.pinSim} onChange={(e) => setCForm({ ...cForm, pinSim: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <input placeholder="IBAN" value={cForm.iban} onChange={(e) => setCForm({ ...cForm, iban: e.target.value })} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <div className="flex gap-2">
              <select value={cForm.tipo} onChange={(e) => setCForm({ ...cForm, tipo: e.target.value })} className="bg-[#0d1326] border border-white/15 rounded-xl px-2.5 py-2.5 text-xs w-1/2">
                <option value="Particular">Particular</option>
                <option value="Vinted Pro">Vinted Pro</option>
              </select>
              <select value={cForm.responsable} onChange={(e) => setCForm({ ...cForm, responsable: e.target.value })} className="bg-[#0d1326] border border-white/15 rounded-xl px-2.5 py-2.5 text-xs w-1/2">
                <option value="miguel">Miguel</option>
                <option value="esteban">Esteban</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCuentaForm(false)} className="px-4 py-2.5 rounded-xl bg-white/10 text-xs btn-tactile">Cancelar</button>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs btn-tactile">Guardar Cuenta</button>
            </div>
          </form>
        )}

        {/* TARJETAS DE CONTROL EN VIVO DE CADA CUENTA DE VINTED */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {cuentas.map((c, idx) => {
            const cleanLogin = String(c.usuarioVinted || '').replace(/^@/, '');
            const ventasC = ventas.filter(
              (v) =>
                (v.cuentaId === c.id || String(v.cuentaNombre || '').toLowerCase() === `@${cleanLogin.toLowerCase()}`) &&
                String(v.fecha || '').startsWith(yearActual)
            );
            const numV = ventasC.length;
            const eurV = ventasC.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
            const maxPct = Math.min(100, Math.max((numV / 30) * 100, (eurV / 2000) * 100));
            const isPro = c.tipo === 'Vinted Pro';
            const syncLabel = c.lastVintedSyncAt
              ? new Date(c.lastVintedSyncAt).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
              : null;

            return (
              <div
                key={c.id}
                className={`${panelCard} p-4 sm:p-5 space-y-3.5 animate-cascade ${c.vintedConnected ? 'border-emerald-500/35' : ''}`}
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                {/* Identidad Vinted + Estado de Conexión */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {c.avatarUrl ? (
                      <img src={c.avatarUrl} alt="" className="w-12 h-12 rounded-xl object-cover border border-emerald-400/40 shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center font-black text-indigo-300 shrink-0">
                        @{cleanLogin[0]?.toUpperCase() || 'V'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-black text-base truncate">@{cleanLogin}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${isPro ? 'bg-violet-500/20 text-violet-300' : 'bg-cyan-500/15 text-cyan-300'}`}>
                          {c.tipo || 'Particular'}
                        </span>
                        {c.vintedConnected ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                            🟢 Vinted Live
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/5 text-slate-400">
                            ⚪ Manual
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        📱 {c.dispositivo || 'Sin perfil asignado'} · Socio: <strong className="capitalize text-slate-200">{c.responsable}</strong>
                        {c.reputacionVinted ? ` · ★ ${c.reputacionVinted} (${c.valoracionesVinted || 0})` : ''}
                      </div>
                      {syncLabel && (
                        <div className="text-[10px] text-emerald-400/90 font-semibold">
                          Última sync directa con Vinted: {syncLabel}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-1.5 shrink-0">
                    {c.vintedUserId && (
                      <a
                        href={`https://www.vinted.es/member/${c.vintedUserId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 btn-tactile"
                        title="Abrir perfil en Vinted.es"
                      >
                        <ExtLinkIcon className="w-4 h-4" />
                      </a>
                    )}
                    <button onClick={() => { setEditingCuenta(c); setCForm({ ...c }); setShowCuentaForm(true); }} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile">
                      <Edit3 className="w-4 h-4 text-cyan-300" />
                    </button>
                    <button onClick={() => onDeleteCuenta(c.id)} className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 btn-tactile">
                      <Trash2 className="w-4 h-4 text-rose-400" />
                    </button>
                  </div>
                </div>

                {/* TELEMETRÍA EN VIVO DE LA CUENTA VINTED */}
                <div className="grid grid-cols-4 gap-2 text-center bg-black/25 p-2.5 rounded-xl border border-white/5">
                  <div>
                    <div className="text-[9px] uppercase text-slate-400 font-bold">Monedero</div>
                    <div className="text-xs sm:text-sm font-black text-emerald-400 mt-0.5">
                      {c.saldoVintedDisponible !== undefined && c.saldoVintedDisponible !== null ? fmt(c.saldoVintedDisponible) : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase text-slate-400 font-bold">En Curso</div>
                    <div className="text-xs sm:text-sm font-black text-amber-300 mt-0.5">
                      {c.saldoVintedPendiente !== undefined && c.saldoVintedPendiente !== null ? fmt(c.saldoVintedPendiente) : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase text-slate-400 font-bold">Anuncios</div>
                    <div className="text-xs sm:text-sm font-black text-cyan-300 mt-0.5">
                      {c.anunciosActivosVinted ?? '—'} <span className="text-[10px] text-rose-300">♥{c.likesTotalesCuenta || 0}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase text-slate-400 font-bold">Chats</div>
                    <div className={`text-xs sm:text-sm font-black mt-0.5 ${(c.mensajesSinLeer || 0) > 0 ? 'text-fuchsia-300' : 'text-slate-300'}`}>
                      {c.mensajesSinLeer ?? 0} sin leer
                    </div>
                  </div>
                </div>

                {/* BOTONERA DE MANDO REMOTO + INSPECTOR DE ARMARIO VIVO */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setInspectCuenta(c); setInspectSubTab('armario'); }}
                    className="px-2.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/35 text-[11px] font-black btn-tactile"
                  >
                    👁️ Armario ({Array.isArray(c.armarioSnapshot) ? c.armarioSnapshot.length : 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAccountCommand && onSendAccountCommand(cleanLogin, 'sync_cuenta', 'Sync Cuenta y Ventas')}
                    className="px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 text-[11px] font-black btn-tactile"
                  >
                    🔄 Sync Remoto
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAccountCommand && onSendAccountCommand(cleanLogin, 'scan_likes', 'Ofertar a Likes')}
                    className="px-2.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/30 text-[11px] font-black btn-tactile"
                  >
                    🎯 Ofertar Likes
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAccountCommand && onSendAccountCommand(cleanLogin, 'republish_stale', 'Resubir +7d')}
                    className="px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 text-[11px] font-black btn-tactile"
                  >
                    ♻️ Resubir +7d
                  </button>
                </div>

                {/* CREDENCIALES Y DATOS DE ACCESO */}
                <div className="text-[11px] text-slate-400 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-black/20 p-2.5 rounded-xl border border-white/5">
                  <div className="truncate">📧 {c.email || '—'}</div>
                  <div className="truncate">📞 {c.telefono || '—'} {c.pinSim ? `(${c.pinSim})` : ''}</div>
                </div>

                <div className="flex items-center justify-between text-xs bg-black/25 p-2.5 rounded-xl border border-white/5">
                  <span>Clave: <strong className="font-mono">{visiblePass[c.id] ? c.passwordVinted || '—' : '••••••••'}</strong></span>
                  <div className="flex gap-1.5">
                    <button onClick={() => setVisiblePass({ ...visiblePass, [c.id]: !visiblePass[c.id] })} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile">
                      {visiblePass[c.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(c.passwordVinted || '');
                        notify && notify(`Clave de @${cleanLogin} copiada`);
                      }}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {!isPro && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span>DAC7 ({yearActual}): {numV}/30 ventas · {fmt(eurV)} / 2.000 €</span>
                      <span className={maxPct >= 85 ? 'text-rose-400' : maxPct >= 65 ? 'text-amber-400' : 'text-emerald-400'}>{maxPct.toFixed(0)}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full shimmer-bar transition-all duration-700 ${maxPct >= 85 ? 'bg-rose-500' : maxPct >= 65 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                        style={{ width: `${maxPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* MODAL INSPECTOR DEL ARMARIO Y PEDIDOS EN VIVO DE UNA CUENTA VINTED */}
        {inspectCuenta && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
            <div className={`${panelCard} w-full max-w-3xl rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[88vh] flex flex-col animate-modal-responsive`}>
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  {inspectCuenta.avatarUrl && <img src={inspectCuenta.avatarUrl} alt="" className="w-10 h-10 rounded-xl object-cover" />}
                  <div>
                    <h3 className="font-black text-base sm:text-lg text-cyan-300">
                      Control en Vivo · @{String(inspectCuenta.usuarioVinted || '').replace(/^@/, '')}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Monedero: {inspectCuenta.saldoVintedDisponible !== undefined ? fmt(inspectCuenta.saldoVintedDisponible) : '—'} · En curso: {inspectCuenta.saldoVintedPendiente !== undefined ? fmt(inspectCuenta.saldoVintedPendiente) : '—'}
                    </p>
                  </div>
                </div>
                <button onClick={() => setInspectCuenta(null)} className="p-1.5 rounded-lg bg-white/5"><X className="w-5 h-5" /></button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setInspectSubTab('armario')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black btn-tactile ${inspectSubTab === 'armario' ? 'bg-indigo-600 text-white' : 'bg-white/5 text-slate-400'}`}
                >
                  👕 Armario Publicado ({Array.isArray(inspectCuenta.armarioSnapshot) ? inspectCuenta.armarioSnapshot.length : 0})
                </button>
                <button
                  onClick={() => setInspectSubTab('pedidos')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black btn-tactile ${inspectSubTab === 'pedidos' ? 'bg-indigo-600 text-white' : 'bg-white/5 text-slate-400'}`}
                >
                  📦 Ventas Detectadas en Vinted ({Array.isArray(inspectCuenta.pedidosSnapshot) ? inspectCuenta.pedidosSnapshot.length : 0})
                </button>
              </div>

              <div className="overflow-y-auto space-y-2 pr-1 flex-1">
                {inspectSubTab === 'armario' ? (
                  !Array.isArray(inspectCuenta.armarioSnapshot) || inspectCuenta.armarioSnapshot.length === 0 ? (
                    <div className="text-xs text-slate-400 py-12 text-center">
                      Esta cuenta aún no ha sincronizado su armario desde la Extensión v3.0.<br />
                      Abre Vinted con esta cuenta y pulsa <strong>🔄 Conectar y Sincronizar Cuenta</strong> en el icono V.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {inspectCuenta.armarioSnapshot.map((it) => (
                        <div key={it.id} className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/30 border border-white/10 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {it.img ? (
                              <img src={it.img} alt="" className="w-11 h-11 rounded-lg object-cover shrink-0" />
                            ) : (
                              <div className="w-11 h-11 rounded-lg bg-white/5 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="font-bold truncate">{it.t}</div>
                              <div className="text-[11px] text-slate-400">
                                <strong className="text-cyan-300">{fmt(it.p)}</strong> {it.sz ? `· T.${it.sz}` : ''} · ♥ {it.f || 0} · 👁️ {it.v || 0}
                              </div>
                            </div>
                          </div>
                          {it.u && (
                            <a href={it.u} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 shrink-0">
                              <ExtLinkIcon className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                ) : !Array.isArray(inspectCuenta.pedidosSnapshot) || inspectCuenta.pedidosSnapshot.length === 0 ? (
                  <div className="text-xs text-slate-400 py-12 text-center">
                    Sin pedidos recientes capturados en esta cuenta.
                  </div>
                ) : (
                  inspectCuenta.pedidosSnapshot.map((od, i) => (
                    <div key={od.tid || i} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-black/30 border border-white/10 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{od.t} {od.sz ? `(T.${od.sz})` : ''}</div>
                        <div className="text-[11px] text-slate-400">Comprador: @{od.b || '—'} · {od.dt}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-black text-emerald-400">{fmt(od.p)}</span>
                        <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-bold uppercase text-[10px]">{od.st}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 animate-view">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className={`${panelCard} p-4 sm:p-5 space-y-3`}>
          <h3 className="font-black text-base flex items-center gap-2"><KeyRound className="w-4 h-4 text-cyan-400" /> Credenciales de Socios</h3>
          <div className="flex flex-col sm:flex-row gap-2">
            <input placeholder="Nueva clave Miguel" value={newPassMiguel} onChange={(e) => setNewPassMiguel(e.target.value)} className="flex-1 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <button onClick={() => { if (newPassMiguel.trim()) { onChangePassword('miguel', newPassMiguel.trim()); setNewPassMiguel(''); } }} className="px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs btn-tactile">Actualizar Miguel</button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input placeholder="Nueva clave Esteban" value={newPassEsteban} onChange={(e) => setNewPassEsteban(e.target.value)} className="flex-1 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
            <button onClick={() => { if (newPassEsteban.trim()) { onChangePassword('esteban', newPassEsteban.trim()); setNewPassEsteban(''); } }} className="px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs btn-tactile">Actualizar Esteban</button>
          </div>
        </div>

        <div className={`${panelCard} p-4 sm:p-5 space-y-3`}>
          <h3 className="font-black text-base flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Exportación Fiscal 50/50 y Backups</h3>
          <div className="grid grid-cols-2 gap-2.5">
            <button onClick={() => onExportFiscal5050CSV(ventas, 'Historico_Completo')} className="col-span-2 justify-center px-3 py-2.5 rounded-xl bg-indigo-500/20 text-indigo-200 border border-indigo-400/35 font-black text-xs flex items-center gap-1.5 btn-tactile">
              <Download className="w-4 h-4" /> Descargar Informe Fiscal & Reparto 50/50 (.CSV)
            </button>
            <button onClick={onExportCSV} className="justify-center px-3 py-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold text-xs flex items-center gap-1.5 btn-tactile"><Download className="w-4 h-4" /> Ventas Simple</button>
            <button onClick={onExportJSON} className="justify-center px-3 py-2.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 font-bold text-xs flex items-center gap-1.5 btn-tactile"><Download className="w-4 h-4" /> Backup .JSON</button>
            <label className="justify-center px-3 py-2.5 rounded-xl bg-violet-500/20 text-violet-300 border border-violet-400/30 font-bold text-xs flex items-center gap-1.5 cursor-pointer btn-tactile">
              <Upload className="w-4 h-4" /> Restaurar .JSON
              <input type="file" accept=".json" onChange={onImportJSON} className="hidden" />
            </label>
            <button onClick={onCleanOrphanSales} className="justify-center px-3 py-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/30 font-bold text-xs flex items-center gap-1.5 btn-tactile"><RefreshCw className="w-4 h-4" /> Limpiar Huérfanas</button>
          </div>
        </div>
      </div>

      <div className={`${panelCard} p-4 sm:p-5`}>
        <h3 className="font-black text-base flex items-center gap-2 mb-3">
          <Activity className="w-4 h-4 text-indigo-400" /> Registro de Auditoría en Tiempo Real (Panel + Extensión Chrome)
        </h3>
        <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs pr-1">
          {logs.slice(0, 45).map((lg, idx) => (
            <div key={lg.id} className="flex flex-col sm:flex-row sm:justify-between gap-0.5 px-3 py-2 rounded-lg bg-black/25 border border-white/5 animate-cascade" style={{ animationDelay: `${Math.min(idx * 20, 240)}ms` }}>
              <span><strong className="uppercase text-cyan-300">{lg.usuario}:</strong> {lg.accion}</span>
              <span className="text-[11px] text-slate-500">{lg.fecha ? new Date(lg.fecha).toLocaleString('es-ES') : ''}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// APLICACIÓN PRINCIPAL DEL DASHBOARD ERP (FASES 1 A 4 INTEGRADAS)
// ============================================================================
function MainApp() {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [currentUser, setCurrentUser] = useState(() => localStorage.getItem('vc_partner') || null);
  const [loginUser, setLoginUser] = useState('miguel');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [darkMode, setDarkMode] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [syncStatus, setSyncStatus] = useState({
    auth: false,
    lotes: false,
    productos: false,
    ventas: false,
    cuentas: false,
    gastos: false,
    config: false
  });
  const [bootFinished, setBootFinished] = useState(false);
  const [viewSkeleton, setViewSkeleton] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const [toasts, setToasts] = useState([]);
  const notify = useCallback((msg, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const [activeTab, setActiveTab] = useState('lotes');
  const [selectedLoteId, setSelectedLoteId] = useState(null);
  const [loteSubTab, setLoteSubTab] = useState('activos');

  const [loteSearch, setLoteSearch] = useState('');
  const [onlyStale, setOnlyStale] = useState(false);
  const [showPlantillaFields, setShowPlantillaFields] = useState(false);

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
    const markReady = (k) => setSyncStatus((prev) => (prev[k] ? prev : { ...prev, [k]: true }));

    signInAnonymously(auth)
      .then(() => markReady('auth'))
      .catch(() => markReady('auth'));

    const unsubs = [
      onSnapshot(collection(db, 'lotes'), (s) => {
        setLotes(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        markReady('lotes');
      }),
      onSnapshot(collection(db, 'productos'), (s) => {
        setProductos(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        markReady('productos');
      }),
      onSnapshot(collection(db, 'ventas'), (s) => {
        setVentas(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
        );
        markReady('ventas');
      }),
      onSnapshot(collection(db, 'cuentas'), (s) => {
        setCuentas(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        markReady('cuentas');
      }),
      onSnapshot(collection(db, 'gastos_generales'), (s) => {
        setGastosGenerales(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
        );
        markReady('gastos');
      }),
      onSnapshot(collection(db, 'logs'), (s) =>
        setLogs(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
        )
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
        markReady('config');
      })
    ];

    const safetyTimer = setTimeout(() => setBootFinished(true), 2800);
    return () => {
      unsubs.forEach((u) => u());
      clearTimeout(safetyTimer);
    };
  }, []);

  useEffect(() => {
    const allDone = Object.values(syncStatus).every(Boolean);
    if (allDone && !bootFinished) {
      const t = setTimeout(() => setBootFinished(true), 360);
      return () => clearTimeout(t);
    }
  }, [syncStatus, bootFinished]);

  const navigateWithTransition = useCallback((nextTab, loteId = null) => {
    setMobileMenuOpen(false);
    setViewSkeleton(true);
    setActiveTab(nextTab);
    setSelectedLoteId(loteId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => setViewSkeleton(false), 150);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setSpotlightOpen(false);
        setMobileMenuOpen(false);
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
      notify(`Bienvenido, ${loginUser === 'miguel' ? 'Miguel' : 'Esteban'}`);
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

  const calcularMetricasLote = useCallback(
    (lote) => {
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
    },
    [productos, gastosPorLoteMap, ventasPorProd]
  );

  const misLotes = useMemo(
    () => lotes.filter((l) => (l.propietario || '').toLowerCase() === currentUser),
    [lotes, currentUser]
  );
  const lotesHuerfanos = useMemo(() => lotes.filter((l) => !l.propietario), [lotes]);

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
  }, [misLotes, calcularMetricasLote]);

  const selectedLote = useMemo(() => lotes.find((l) => l.id === selectedLoteId) || null, [lotes, selectedLoteId]);

  useEffect(() => {
    if (selectedLote) {
      setEnvioProvInput(String(selectedLote.gastoEnvioProveedor || 0));
      setTempLoteName(selectedLote.nombre || '');
      setLoteSearch('');
      setOnlyStale(false);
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
    const now = Date.now();
    const estancados = productos.filter((p) => {
      const st = ventasPorProd[p.id]?.uds || 0;
      if ((Number(p.unidadesCompradas) || 0) - st <= 0) return false;
      const ref = p.lastRelistAt || p.creadoEn;
      return ref && (now - new Date(ref).getTime()) / 86400000 >= 7;
    });
    if (estancados.length > 0) list.push(`🕒 ${estancados.length} prenda(s) llevan +7 días sin venderse (republicar en extensión)`);
    return list;
  }, [cuentas, ventas, productos, ventasPorProd]);

  const crearLote = async (e) => {
    e.preventDefault();
    if (!nuevoLoteNombre.trim() || busyAction) return;
    setBusyAction(true);
    try {
      const ref = await addDoc(collection(db, 'lotes'), {
        nombre: nuevoLoteNombre.trim(),
        propietario: currentUser,
        creadoPor: currentUser,
        archivado: false,
        gastoEnvioProveedor: 0,
        creadoEn: new Date().toISOString()
      });
      await addLog(`Creó el lote "${nuevoLoteNombre.trim()}"`);
      notify(`Lote "${nuevoLoteNombre.trim()}" creado`);
      setNuevoLoteNombre('');
      navigateWithTransition('lotes', ref.id);
    } finally {
      setBusyAction(false);
    }
  };

  const guardarGastoExtraLote = async (e) => {
    e.preventDefault();
    if (!selectedLote || !exConcepto.trim() || !exImporte || busyAction) return;
    setBusyAction(true);
    try {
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
        notify('Movimiento actualizado');
      } else {
        await addDoc(collection(db, 'gastos_generales'), payload);
        notify(exDestino === 'saldo' ? `-${fmt(payload.importe)} restados del Saldo` : `+${fmt(payload.importe)} añadidos a Inversión`);
      }
      setExConcepto('');
      setExImporte('');
    } finally {
      setBusyAction(false);
    }
  };

  const cambiarDestinoRapido = async (gasto) => {
    const nuevoDestino = gasto.destino === 'saldo' ? 'inversion' : 'saldo';
    await updateDoc(doc(db, 'gastos_generales', gasto.id), { destino: nuevoDestino });
    notify(nuevoDestino === 'saldo' ? 'Movido a Saldo del lote' : 'Movido a Total Invertido');
  };

  const crearProducto = async (e) => {
    e.preventDefault();
    if (!selectedLote || !pNombre.trim() || busyAction) return;
    setBusyAction(true);
    try {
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
      notify(`"${pNombre.trim()}" (${udsFinal} uds) añadido`);
      setPNombre('');
      setPUds('');
      setPCoste('');
      setPVentaObj('');
      setPTallas('');
      setPFoto('');
      setPTituloVinted('');
      setPDescVinted('');
    } finally {
      setBusyAction(false);
    }
  };

  const duplicarProducto = async (p) => {
    await addDoc(collection(db, 'productos'), {
      loteId: p.loteId,
      nombre: `${p.nombre} (Copia)`,
      unidadesCompradas: Number(p.unidadesCompradas) || 1,
      unidadesVendidas: 0,
      precioCompra: Number(p.precioCompra) || 0,
      precioVentaObjetivo: Number(p.precioVentaObjetivo) || 0,
      precioMinimoIA: Number(p.precioMinimoIA) || 0,
      ingresadoReal: 0,
      tallas: p.tallas || {},
      foto: p.foto || '',
      tituloVinted: p.tituloVinted || '',
      descripcionVinted: p.descripcionVinted || '',
      creadoPor: currentUser,
      creadoEn: new Date().toISOString(),
      lastRelistAt: new Date().toISOString()
    });
    notify(`"${p.nombre}" duplicado`);
  };

  const abrirVenta = (prod, preTallaKey = '') => {
    const tallasDisp = Object.entries(prod.tallas || {}).filter(([, q]) => Number(q) > 0);
    setVentaModal({ prod, quickMode: false });
    setVPrecio(String(prod.precioVentaObjetivo || ''));
    setVTalla(preTallaKey || (tallasDisp[0] ? tallasDisp[0][0] : ''));
    setVCuentaId(cuentas[0]?.id || '');
    setVFecha(todayISO);
  };

  const confirmarVenta = async (e) => {
    e.preventDefault();
    const prod = ventaModal?.prod;
    if (!prod || busyAction) return;
    setBusyAction(true);
    try {
      const precioFinal = Number(vPrecio) || 0;
      const cuentaObj = cuentas.find((c) => c.id === vCuentaId);

      const nuevasTallas = { ...(prod.tallas || {}) };
      if (vTalla && nuevasTallas[vTalla] !== undefined) {
        nuevasTallas[vTalla] = Math.max(0, Number(nuevasTallas[vTalla]) - 1);
      }

      const prevStat = ventasPorProd[prod.id] || { uds: 0, ingresado: 0 };
      const tallaLimpiaGuardar = cleanSizeLabel(vTalla);

      await addDoc(collection(db, 'ventas'), {
        productoId: prod.id,
        productoNombre: prod.nombre,
        loteId: prod.loteId,
        precioCompra: Number(prod.precioCompra) || 0,
        precioVenta: precioFinal,
        beneficioBruto: precioFinal - (Number(prod.precioCompra) || 0),
        talla: tallaLimpiaGuardar || '',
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

      await addLog(`Vendió "${prod.nombre}" por ${fmt(precioFinal)}`);
      notify(`¡Venta registrada! +${fmt(precioFinal)} al Saldo`);
      setVentaModal(null);
    } finally {
      setBusyAction(false);
    }
  };

  const guardarEdicionVenta = async (e) => {
    e.preventDefault();
    if (!editVentaModal || busyAction) return;
    setBusyAction(true);
    try {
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
        talla: cleanSizeLabel(nuevaTalla) || ''
      });

      if (p) {
        const otrasVentas = ventas.filter((v) => v.productoId === p.id && v.id !== orig.id);
        const nuevoIngresado = otrasVentas.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0) + precioNum;
        await updateDoc(doc(db, 'productos', p.id), {
          ingresadoReal: nuevoIngresado,
          unidadesVendidas: otrasVentas.length + 1
        });
      }
      notify('Venta editada y caja recalculada');
      setEditVentaModal(null);
    } finally {
      setBusyAction(false);
    }
  };

  const anularVenta = async (v) => {
    if (!window.confirm(`¿Anular la venta de "${v.productoNombre}" (${fmt(v.precioVenta)})?`)) return;
    const p = productos.find((x) => x.id === v.productoId);
    await deleteDoc(doc(db, 'ventas', v.id));
    if (p) {
      const nuevasTallas = { ...(p.tallas || {}) };
      const matchKey = Object.keys(nuevasTallas).find((k) => cleanSizeLabel(k) === cleanSizeLabel(v.talla));
      if (matchKey) nuevasTallas[matchKey] = Number(nuevasTallas[matchKey]) + 1;
      const restantes = ventas.filter((x) => x.productoId === p.id && x.id !== v.id);
      await updateDoc(doc(db, 'productos', p.id), {
        unidadesVendidas: restantes.length,
        ingresadoReal: restantes.reduce((a, x) => a + (Number(x.precioVenta) || 0), 0),
        tallas: nuevasTallas
      });
    }
    notify('Venta anulada y stock restaurado', 'info');
  };

  const guardarEdicionProducto = async (e) => {
    e.preventDefault();
    if (!editProdModal || busyAction) return;
    setBusyAction(true);
    try {
      const vendidasActuales = ventasPorProd[editProdModal.id]?.uds || 0;
      const udsManual = Math.max(vendidasActuales, parseInt(editProdModal.unidadesCompradas, 10) || 1);
      const tallasObj = parseTallas(editProdModal.tallasText || '');

      await updateDoc(doc(db, 'productos', editProdModal.id), {
        nombre: editProdModal.nombre.trim(),
        unidadesCompradas: udsManual,
        precioCompra: Number(editProdModal.precioCompra) || 0,
        precioVentaObjetivo: Number(editProdModal.precioVentaObjetivo) || 0,
        precioMinimoIA: Number(editProdModal.precioMinimoIA) || 0,
        tallas: tallasObj,
        tituloVinted: editProdModal.tituloVinted || '',
        descripcionVinted: editProdModal.descripcionVinted || ''
      });
      notify('Producto y suelo IA actualizados');
      setEditProdModal(null);
    } finally {
      setBusyAction(false);
    }
  };

  const exportarCSV = () => {
    const rows = [['Fecha', 'Producto', 'Talla', 'Compra', 'Venta', 'Beneficio', 'Cuenta', 'Socio']];
    ventas.forEach((v) => {
      rows.push([
        v.fecha || '',
        `"${String(v.productoNombre || '').replace(/"/g, '""')}"`,
        cleanSizeLabel(v.talla || ''),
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
    notify('Archivo Excel .CSV descargado');
  };

  // FASE 4: INFORME FISCAL Y LIQUIDACIÓN AUTOMÁTICA 50/50
  const exportarFiscal5050CSV = (listaVentas, etiquetaPeriodo = 'Periodo') => {
    const lotesMapLocal = {};
    lotes.forEach((l) => { lotesMapLocal[l.id] = l; });
    const prodsMapLocal = {};
    productos.forEach((p) => { prodsMapLocal[p.id] = p; });

    const rows = [
      ['Fecha', 'Lote', 'Propietario Lote', 'Modelo', 'Talla', 'Cuenta Vinted', 'Coste Prenda (€)', 'Precio Venta (€)', 'Beneficio Neto Par (€)', 'Cuota 50% Miguel (€)', 'Cuota 50% Esteban (€)', 'Estado Envio']
    ];

    let sumVenta = 0;
    let sumCoste = 0;
    let sumBen = 0;

    listaVentas.forEach((v) => {
      const l = lotesMapLocal[v.loteId];
      const p = prodsMapLocal[v.productoId];
      const coste = v.precioCompra !== undefined ? Number(v.precioCompra) : Number(p?.precioCompra || 0);
      const venta = Number(v.precioVenta) || 0;
      const neto = Number((venta - coste).toFixed(2));
      const mitad = Number((neto / 2).toFixed(2));

      sumVenta += venta;
      sumCoste += coste;
      sumBen += neto;

      rows.push([
        (v.fecha || '').slice(0, 10),
        `"${String(l?.nombre || 'Sin lote').replace(/"/g, '""')}"`,
        l?.propietario || v.vendedor || '—',
        `"${String(v.productoNombre || p?.nombre || '').replace(/"/g, '""')}"`,
        cleanSizeLabel(v.talla || ''),
        v.cuentaNombre || 'Manual',
        coste.toFixed(2).replace('.', ','),
        venta.toFixed(2).replace('.', ','),
        neto.toFixed(2).replace('.', ','),
        mitad.toFixed(2).replace('.', ','),
        mitad.toFixed(2).replace('.', ','),
        v.estadoEnvio || 'pendiente'
      ]);
    });

    rows.push([]);
    rows.push([
      'TOTALES PERIODO',
      `"${etiquetaPeriodo}"`,
      '',
      `${listaVentas.length} ventas`,
      '',
      '',
      sumCoste.toFixed(2).replace('.', ','),
      sumVenta.toFixed(2).replace('.', ','),
      sumBen.toFixed(2).replace('.', ','),
      (sumBen / 2).toFixed(2).replace('.', ','),
      (sumBen / 2).toFixed(2).replace('.', ','),
      ''
    ]);

    const blob = new Blob(['\uFEFF' + rows.map((r) => r.join(';')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `informe_fiscal_5050_${etiquetaPeriodo.replace(/\s+/g, '_')}_${todayISO}.csv`;
    a.click();
    notify('Informe Fiscal y Reparto 50/50 descargado');
  };

  const exportarJSON = () => {
    const backup = { lotes, productos, ventas, cuentas, gastosGenerales, exportadoEn: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup_vinted_${todayISO}.json`;
    a.click();
    notify('Copia de seguridad .JSON descargada');
  };

  const importarJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !window.confirm('¿Restaurar backup JSON sobre la base de datos?')) return;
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
    notify('Copia de seguridad restaurada');
  };

  if (!bootFinished) {
    return (
      <>
        <MotionStyles />
        <BootLoader syncStatus={syncStatus} currentUser={currentUser} />
      </>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#050811] text-white flex items-center justify-center p-4 relative overflow-hidden">
        <MotionStyles />
        <div className="absolute -top-32 -left-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl animate-aurora" />
        <div className="absolute -bottom-32 -right-24 w-96 h-96 bg-cyan-500/20 rounded-full blur-3xl animate-aurora" />

        <form onSubmit={handleLogin} className="w-full max-w-md bg-[#0d1323]/90 border border-slate-800 backdrop-blur-2xl rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 relative z-10 animate-view">
          <div className="text-center">
            <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-widest bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
              ERP + Extensión Chrome · 50 / 50
            </span>
            <h1 className="text-3xl font-black mt-3 tracking-tight">VINTED CONTROL</h1>
            <p className="text-xs text-slate-400 mt-1">Selecciona tu perfil ejecutivo para entrar</p>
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
                className={`p-4 rounded-2xl border font-black btn-tactile ${
                  loginUser === s.id
                    ? `bg-gradient-to-br ${s.color} text-white border-white/30 shadow-lg scale-[1.02]`
                    : 'bg-black/30 border-white/10 text-slate-400 hover:text-white'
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
              className="w-full bg-black/40 border border-white/15 rounded-2xl px-4 py-3.5 text-sm outline-none focus:border-cyan-400 transition"
              required
            />
            {loginErr && <p className="text-xs text-rose-400 mt-2 font-bold">{loginErr}</p>}
          </div>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-cyan-500 to-emerald-500 font-black text-sm text-white shadow-lg btn-tactile">
            Acceder al Dashboard ({loginUser === 'miguel' ? 'Miguel' : 'Esteban'})
          </button>
        </form>
      </div>
    );
  }

  const panel = darkMode
    ? 'bg-[#0d1323]/95 border border-slate-800/90 shadow-lg rounded-2xl dash-card'
    : 'bg-white border border-slate-200 shadow-sm rounded-2xl dash-card';

  const costeTotalCalc = (Number(calcCoste) || 0) + (Number(calcDestacar) || 0);
  const calcNetoSim = (Number(calcOferta) || 0) - costeTotalCalc;
  const calcRoiSim = costeTotalCalc > 0 ? (calcNetoSim / costeTotalCalc) * 100 : 0;

  const navItems = [
    { id: 'lotes', label: 'Mis Lotes', sub: `${misLotes.filter((l) => !l.archivado).length} activos`, icon: Package },
    { id: 'caja', label: 'La Caja & Rotación', sub: 'Métricas, Likes y 50/50', icon: LayoutDashboard },
    { id: 'multicuentas', label: 'Multicuentas', sub: `${cuentas.length} perfiles DAC7`, icon: Smartphone },
    { id: 'admin', label: 'Administración', sub: 'Informes y backups', icon: Shield }
  ];

  const sectionTitle =
    activeTab === 'lotes'
      ? selectedLote
        ? selectedLote.nombre
        : 'Mis Lotes e Inventario'
      : activeTab === 'caja'
      ? 'La Caja Global y Analítica Vinted'
      : activeTab === 'multicuentas'
      ? 'Multicuentas DAC7'
      : 'Administración';

  return (
    <div className={`min-h-screen flex ${darkMode ? 'bg-[#060913] text-white' : 'bg-slate-100 text-slate-900'}`}>
      <MotionStyles />

      <div className="fixed top-3 inset-x-4 sm:inset-x-auto sm:right-4 z-[70] space-y-2 pointer-events-none flex flex-col items-center sm:items-end">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto px-4 py-2.5 rounded-2xl bg-[#0e1528]/95 border border-cyan-400/40 backdrop-blur-xl shadow-2xl flex items-center gap-2 text-xs font-bold text-white animate-toast"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{t.msg}</span>
          </div>
        ))}
      </div>

      {/* DRAWER MÓVIL */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm animate-backdrop" onClick={() => setMobileMenuOpen(false)} />
          <div className={`relative w-76 max-w-[84vw] h-full flex flex-col justify-between p-5 z-10 border-r animate-drawer ${darkMode ? 'bg-[#090e1c] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <div className="space-y-5 overflow-y-auto">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center font-black text-white">V</div>
                  <div>
                    <div className="font-black text-sm">VINTED CONTROL</div>
                    <div className="text-[11px] text-emerald-400 font-bold capitalize">Socio: {currentUser}</div>
                  </div>
                </div>
                <button onClick={() => setMobileMenuOpen(false)} className="p-2 rounded-xl bg-white/5"><X className="w-5 h-5" /></button>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-fuchsia-500/20 via-indigo-500/10 to-transparent border border-fuchsia-400/35">
                <div className="text-[10px] font-black uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" /> Mi Saldo Disponible
                </div>
                <div className="text-2xl font-black mt-1"><AnimatedCurrency value={resumenSocio.saldoTotal} /></div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Beneficio limpio: <strong className="text-emerald-400"><AnimatedCurrency value={resumenSocio.limpio} /></strong>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => { setMobileMenuOpen(false); setVentaModal({ prod: null, quickMode: true }); setQuickSearch(''); setVCuentaId(cuentas[0]?.id || ''); setVFecha(todayISO); }}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow btn-tactile"
                >
                  <Zap className="w-4 h-4" /> Registrar Venta Rápida
                </button>
                <button onClick={() => { setMobileMenuOpen(false); setEnviosOpen(true); }} className="w-full py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-xs font-bold flex items-center justify-between btn-tactile">
                  <span className="flex items-center gap-2.5"><Truck className="w-4 h-4 text-amber-300" /> Cola de Envíos</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 text-amber-300 font-black">{enviosPendientes.length}</span>
                </button>
                <button onClick={() => { setMobileMenuOpen(false); setCalcOpen(true); }} className="w-full py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-xs font-bold flex items-center gap-2.5 btn-tactile">
                  <Calculator className="w-4 h-4 text-violet-300" /> Calculadora ROI
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/10">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button key={item.id} onClick={() => navigateWithTransition(item.id, null)} className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-xs font-black btn-tactile ${active ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>
                      <Icon className="w-4 h-4" /> {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-2">
              <button onClick={() => setDarkMode(!darkMode)} className="py-2.5 px-3 rounded-xl bg-white/5 border border-white/10 text-xs font-bold flex items-center justify-center gap-1.5 btn-tactile">
                {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-700" />} {darkMode ? 'Claro' : 'Oscuro'}
              </button>
              <button onClick={() => { localStorage.removeItem('vc_partner'); setCurrentUser(null); setMobileMenuOpen(false); }} className="py-2.5 px-3 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-400/25 text-xs font-bold flex items-center justify-center gap-1.5 btn-tactile">
                <LogOut className="w-4 h-4" /> Salir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIDEBAR ESCRITORIO */}
      <aside className={`hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col justify-between border-r sticky top-0 h-screen p-4 ${darkMode ? 'bg-[#090e1c] border-slate-800/90' : 'bg-white border-slate-200'}`}>
        <div className="space-y-5">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center font-black text-white text-lg shadow-md shadow-indigo-500/20">V</div>
            <div>
              <div className="font-black text-sm tracking-tight">VINTED CONTROL</div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> ERP + Extensión v2.0
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-fuchsia-500/15 via-indigo-500/10 to-transparent border border-fuchsia-400/30">
            <div className="text-[10px] font-black uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" /> Mi Saldo Disponible
            </div>
            <div className="text-xl font-black text-white mt-1"><AnimatedCurrency value={resumenSocio.saldoTotal} /></div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Limpio lotes: <strong className="text-emerald-400"><AnimatedCurrency value={resumenSocio.limpio} /></strong>
            </div>
          </div>

          <div className="space-y-1">
            <div className="px-2 text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Módulos Principales</div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateWithTransition(item.id, null)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left btn-tactile ${active ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-md shadow-indigo-600/25' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-black leading-tight">{item.label}</div>
                    <div className={`text-[10px] truncate ${active ? 'text-indigo-200' : 'text-slate-500'}`}>{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-800/80">
            <div className="px-2 text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Operativa Rápida</div>
            <button
              onClick={() => { setVentaModal({ prod: null, quickMode: true }); setQuickSearch(''); setVCuentaId(cuentas[0]?.id || ''); setVFecha(todayISO); }}
              className="w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-500/15 btn-tactile"
            >
              <Zap className="w-4 h-4" /> Registrar Venta Rápida
            </button>
            <button onClick={() => setEnviosOpen(true)} className="w-full py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold flex items-center justify-between btn-tactile">
              <span className="flex items-center gap-2"><Truck className="w-4 h-4 text-amber-300" /> Cola de Envíos</span>
              <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 text-[11px] font-black">{enviosPendientes.length}</span>
            </button>
            <button onClick={() => setCalcOpen(true)} className="w-full py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold flex items-center gap-2 btn-tactile">
              <Calculator className="w-4 h-4 text-violet-300" /> Calculadora ROI / Ofertas
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black uppercase text-sm ${currentUser === 'miguel' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'}`}>
              {currentUser[0]}
            </div>
            <div className="truncate">
              <div className="text-xs font-black capitalize">{currentUser}</div>
              <div className="text-[10px] text-slate-500">Socio 50/50</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile">
              {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            <button onClick={() => { localStorage.removeItem('vc_partner'); setCurrentUser(null); }} className="p-2 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 btn-tactile">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ÁREA DE TRABAJO */}
      <div className="flex-1 flex flex-col min-w-0 pb-28 md:pb-8">
        <header className={`sticky top-0 z-20 border-b px-3 sm:px-6 py-3 flex items-center justify-between gap-2 backdrop-blur-xl ${darkMode ? 'bg-[#060913]/88 border-slate-800/90' : 'bg-white/90 border-slate-200'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <button onClick={() => setMobileMenuOpen(true)} className="md:hidden relative p-2 rounded-xl bg-white/5 border border-white/10 btn-tactile shrink-0">
              <Menu className="w-5 h-5 text-cyan-300" />
              {enviosPendientes.length > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center">{enviosPendientes.length}</span>
              )}
            </button>
            <div className="min-w-0">
              <div className="hidden sm:block text-[10px] font-bold uppercase tracking-widest text-indigo-400">Vinted Control 50/50 · Suite Empresa</div>
              <h1 className="text-base sm:text-xl font-black tracking-tight truncate">{sectionTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button onClick={() => setSpotlightOpen(true)} className="p-2 sm:px-3.5 sm:py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold flex items-center gap-2 text-slate-300 btn-tactile">
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Buscar modelo o talla...</span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] rounded bg-black/40 text-slate-400">Ctrl+K</kbd>
            </button>
            <button onClick={() => { setVentaModal({ prod: null, quickMode: true }); setQuickSearch(''); setVCuentaId(cuentas[0]?.id || ''); setVFecha(todayISO); }} className="md:hidden px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1 shadow btn-tactile">
              <Zap className="w-3.5 h-3.5" /> Venta
            </button>
            <button onClick={() => setAlertsOpen(!alertsOpen)} className="relative p-2 rounded-xl bg-white/5 border border-white/10 btn-tactile">
              <Bell className="w-4 h-4 text-cyan-300" />
              {alertas.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">{alertas.length}</span>
              )}
            </button>
          </div>
        </header>

        {alertsOpen && (
          <div className={`${panel} mx-3 sm:ml-auto sm:mr-6 mt-2 sm:max-w-md p-4 space-y-2 z-40 animate-view`}>
            <div className="flex justify-between items-center">
              <span className="font-black text-xs uppercase text-cyan-400">Centro de Alertas ({alertas.length})</span>
              <button onClick={() => setAlertsOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            {alertas.length === 0 ? <p className="text-xs text-slate-400">Todo al día.</p> : alertas.map((a, i) => <div key={i} className="text-xs p-2.5 rounded-xl bg-black/30 border border-white/5">{a}</div>)}
          </div>
        )}

        <main className="p-3 sm:p-6 space-y-4 sm:space-y-5 max-w-[1440px] w-full mx-auto">
          {viewSkeleton ? (
            <WorkspaceSkeleton />
          ) : activeTab === 'lotes' ? (
            !selectedLote ? (
              <div key="lotes-root" className="space-y-4 sm:space-y-5 animate-view">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  <div className={`${panel} p-4 sm:p-5 border-t-2 border-t-amber-400 animate-cascade`}>
                    <div className="text-xs font-black uppercase text-amber-300 mb-2.5">1. Mi Inversión y Break-Even</div>
                    <table className="w-full text-xs sm:text-sm">
                      <tbody className="divide-y divide-white/10">
                        <tr><td className="py-2 text-slate-400">Total Invertido</td><td className="py-2 text-right font-black text-sm sm:text-base"><AnimatedCurrency value={resumenSocio.invertido} /></td></tr>
                        <tr><td className="py-2 text-slate-400">Extras a Inversión</td><td className="py-2 text-right font-bold text-violet-300"><AnimatedCurrency value={resumenSocio.extrasInversion} /></td></tr>
                        <tr>
                          <td className="py-2 text-slate-400">Queda Break-Even</td>
                          <td className="py-2 text-right font-black">
                            {resumenSocio.invertido > resumenSocio.recolectado ? (
                              <span className="text-amber-400">Faltan <AnimatedCurrency value={resumenSocio.invertido - resumenSocio.recolectado} /></span>
                            ) : (
                              <span className="text-emerald-400">0,00 € · ¡Recuperado!</span>
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className={`${panel} p-4 sm:p-5 border-t-2 border-t-cyan-400 animate-cascade`} style={{ animationDelay: '60ms' }}>
                    <div className="text-xs font-black uppercase text-cyan-300 mb-2.5">2. Recolección y Beneficio</div>
                    <table className="w-full text-xs sm:text-sm">
                      <tbody className="divide-y divide-white/10">
                        <tr><td className="py-2 text-slate-400">Total Sacado (Ventas)</td><td className="py-2 text-right font-black text-sm sm:text-base text-cyan-300"><AnimatedCurrency value={resumenSocio.recolectado} /></td></tr>
                        <tr><td className="py-2 text-slate-400">Beneficio Limpio</td><td className={`py-2 text-right font-black text-sm sm:text-base ${resumenSocio.limpio >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}><AnimatedCurrency value={resumenSocio.limpio} /></td></tr>
                        <tr><td className="py-2 text-slate-400">Proyección 100%</td><td className="py-2 text-right font-bold text-violet-300"><AnimatedCurrency value={resumenSocio.proyeccion} /></td></tr>
                      </tbody>
                    </table>
                  </div>

                  <div className={`${panel} p-4 sm:p-5 border-t-2 border-t-fuchsia-400 animate-cascade`} style={{ animationDelay: '120ms' }}>
                    <div className="text-xs font-black uppercase text-fuchsia-300 mb-2.5">3. 💳 Mi Saldo Disponible</div>
                    <table className="w-full text-xs sm:text-sm">
                      <tbody className="divide-y divide-white/10">
                        <tr><td className="py-2 text-slate-400">Total Sacado con Zapas</td><td className="py-2 text-right font-bold text-cyan-300"><AnimatedCurrency value={resumenSocio.recolectado} /></td></tr>
                        <tr><td className="py-2 text-slate-400">Gastos / Compras del Saldo</td><td className="py-2 text-right font-bold text-rose-400">-<AnimatedCurrency value={resumenSocio.gastosDelSaldo} /></td></tr>
                        <tr><td className="py-2 font-black text-white">SALDO ACTUAL</td><td className="py-2 text-right font-black text-base sm:text-lg text-fuchsia-300"><AnimatedCurrency value={resumenSocio.saldoTotal} /></td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {lotesHuerfanos.length > 0 && (
                  <div className={`${panel} p-4 border-amber-400/40 flex flex-wrap items-center justify-between gap-3`}>
                    <span className="text-xs font-bold text-amber-300">Hay {lotesHuerfanos.length} lote(s) sin socio asignado.</span>
                    <div className="flex flex-wrap gap-2">
                      {lotesHuerfanos.map((lh) => (
                        <button key={lh.id} onClick={() => updateDoc(doc(db, 'lotes', lh.id), { propietario: currentUser, creadoPor: currentUser })} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs btn-tactile">
                          Asignarme "{lh.nombre}"
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {gastosSinLote.length > 0 && lotes.length > 0 && (
                  <div className={`${panel} p-4 border-violet-400/40 space-y-2`}>
                    <div className="text-xs font-black uppercase text-violet-300">Gastos sin lote asignado:</div>
                    {gastosSinLote.map((g) => (
                      <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 bg-black/30 px-3.5 py-2 rounded-xl text-xs">
                        <span><strong>{g.concepto}</strong> ({fmt(g.importe)})</span>
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const lid = e.target.value;
                            const lObj = lotes.find((x) => x.id === lid);
                            if (lid && lObj) updateDoc(doc(db, 'gastos_generales', g.id), { loteId: lid, loteNombre: lObj.nombre, destino: g.destino || 'inversion' });
                          }}
                          className="bg-[#0d1326] border border-violet-400/40 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                        >
                          <option value="" disabled>Asignar a lote...</option>
                          {lotes.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                <div className={`${panel} p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3`}>
                  <div className="grid grid-cols-2 md:flex bg-black/30 p-1 rounded-xl border border-white/5">
                    <button onClick={() => setLoteSubTab('activos')} className={`py-2 md:py-1.5 px-4 rounded-lg text-xs font-bold btn-tactile ${loteSubTab === 'activos' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'}`}>
                      Activos ({misLotes.filter((l) => !l.archivado).length})
                    </button>
                    <button onClick={() => setLoteSubTab('archivados')} className={`py-2 md:py-1.5 px-4 rounded-lg text-xs font-bold btn-tactile ${loteSubTab === 'archivados' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'}`}>
                      Archivados ({misLotes.filter((l) => l.archivado).length})
                    </button>
                  </div>

                  <form onSubmit={crearLote} className="flex w-full md:w-auto gap-2">
                    <input placeholder="Nombre del nuevo lote..." value={nuevoLoteNombre} onChange={(e) => setNuevoLoteNombre(e.target.value)} className="flex-1 md:w-72 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 md:py-2 text-xs outline-none focus:border-indigo-400" />
                    <button type="submit" disabled={busyAction} className="px-4 py-2.5 md:py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center gap-1.5 shrink-0 btn-tactile">
                      <Plus className="w-4 h-4" /> Crear
                    </button>
                  </form>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {misLotes
                    .filter((l) => (loteSubTab === 'archivados' ? l.archivado : !l.archivado))
                    .map((l, idx) => {
                      const m = calcularMetricasLote(l);
                      const superado = m.recolectado >= m.invertidoTotal && m.invertidoTotal > 0;
                      return (
                        <div key={l.id} onClick={() => navigateWithTransition('lotes', l.id)} className={`${panel} p-4 sm:p-5 cursor-pointer hover:border-indigo-500/60 space-y-4 animate-cascade`} style={{ animationDelay: `${idx * 55}ms` }}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                                  [{String(l.creadoPor || l.propietario || 'M')[0].toUpperCase()}] {l.creadoPor || l.propietario}
                                </span>
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30">
                                  💳 Saldo: {fmt(m.saldoActual)}
                                </span>
                              </div>
                              <h3 className="text-lg font-black mt-2 truncate">{l.nombre}</h3>
                            </div>
                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 ${superado ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                              {superado ? '🔥 OK' : '⏳ CURSO'}
                            </span>
                          </div>

                          <div className="grid grid-cols-4 gap-1.5 text-center">
                            <div className="p-2 rounded-xl bg-black/25"><div className="text-[9px] text-slate-400 uppercase font-bold">Inv.</div><div className="font-black text-[11px] sm:text-xs mt-0.5">{fmt(m.invertidoTotal)}</div></div>
                            <div className="p-2 rounded-xl bg-cyan-500/10"><div className="text-[9px] text-cyan-300 uppercase font-bold">Sacado</div><div className="font-black text-[11px] sm:text-xs text-cyan-300 mt-0.5">{fmt(m.recolectado)}</div></div>
                            <div className="p-2 rounded-xl bg-emerald-500/10"><div className="text-[9px] text-emerald-300 uppercase font-bold">Limpio</div><div className="font-black text-[11px] sm:text-xs text-emerald-400 mt-0.5">{fmt(m.limpioReal)}</div></div>
                            <div className="p-2 rounded-xl bg-fuchsia-500/10"><div className="text-[9px] text-fuchsia-300 uppercase font-bold">Saldo</div><div className="font-black text-[11px] sm:text-xs text-fuchsia-300 mt-0.5">{fmt(m.saldoActual)}</div></div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[11px] font-semibold text-slate-400 mb-1">
                              <span>{m.faltaBreakEven > 0 ? `Faltan ${fmt(m.faltaBreakEven)}` : `¡+${fmt(m.limpioReal)} limpios!`}</span>
                              <span>{m.udsVendidas}/{m.udsCompradas} uds</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                              <div className={`h-full rounded-full shimmer-bar transition-all duration-700 ${superado ? 'bg-gradient-to-r from-emerald-500 to-cyan-400' : 'bg-gradient-to-r from-indigo-500 to-cyan-400'}`} style={{ width: `${Math.min(100, m.breakEvenPct)}%` }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : (
              (() => {
                const m = calcularMetricasLote(selectedLote);
                const superado = m.recolectado >= m.invertidoTotal && m.invertidoTotal > 0;
                const ventasDelLote = ventas.filter((v) => v.loteId === selectedLote.id);

                const staleCount = m.prods.filter((p) => {
                  const st = ventasPorProd[p.id]?.uds || 0;
                  if ((Number(p.unidadesCompradas) || 0) - st <= 0) return false;
                  const ref = p.lastRelistAt || p.creadoEn;
                  return ref && Math.floor((Date.now() - new Date(ref).getTime()) / 86400000) >= 7;
                }).length;

                const filteredProds = m.prods.filter((p) => {
                  const matchText = String(p.nombre || '').toLowerCase().includes(loteSearch.toLowerCase());
                  if (!matchText) return false;
                  if (!onlyStale) return true;
                  const st = ventasPorProd[p.id]?.uds || 0;
                  if ((Number(p.unidadesCompradas) || 0) - st <= 0) return false;
                  const ref = p.lastRelistAt || p.creadoEn;
                  return ref && Math.floor((Date.now() - new Date(ref).getTime()) / 86400000) >= 7;
                });

                return (
                  <div key={`lote-${selectedLote.id}`} className="space-y-4 sm:space-y-5 animate-view">
                    <div className={`${panel} p-4 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                      <div className="flex items-center justify-between sm:justify-start gap-2.5">
                        <button onClick={() => navigateWithTransition('lotes', null)} className="px-3.5 py-2 sm:py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold flex items-center gap-1.5 btn-tactile shrink-0">
                          <ArrowLeft className="w-4 h-4" /> Volver
                        </button>
                        {renamingLote ? (
                          <div className="flex items-center gap-2 flex-1">
                            <input value={tempLoteName} onChange={(e) => setTempLoteName(e.target.value)} className="w-full bg-black/40 border border-cyan-400 rounded-lg px-3 py-1.5 text-sm font-black" />
                            <button
                              onClick={async () => {
                                if (tempLoteName.trim()) await updateDoc(doc(db, 'lotes', selectedLote.id), { nombre: tempLoteName.trim() });
                                setRenamingLote(false);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs btn-tactile"
                            >
                              OK
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            <h2 className="text-base sm:text-xl font-black truncate">{selectedLote.nombre}</h2>
                            <button onClick={() => setRenamingLote(true)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile shrink-0"><Edit3 className="w-3.5 h-3.5 text-slate-400" /></button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                        <div className="flex items-center gap-1.5 bg-black/30 px-3 py-1.5 rounded-xl border border-white/10">
                          <span className="text-[11px] text-slate-400">Envío €:</span>
                          <input type="number" step="0.01" value={envioProvInput} onChange={(e) => setEnvioProvInput(e.target.value)} className="w-14 bg-black/40 border border-white/10 rounded-lg px-1.5 py-1 font-black text-xs text-center" />
                          <button onClick={() => { updateDoc(doc(db, 'lotes', selectedLote.id), { gastoEnvioProveedor: Number(envioProvInput) || 0 }); notify('Envío guardado'); }} className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold text-xs btn-tactile">OK</button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select value={selectedLote.propietario || currentUser} onChange={(e) => updateDoc(doc(db, 'lotes', selectedLote.id), { propietario: e.target.value })} className="bg-[#0d1326] border border-white/15 rounded-xl px-2.5 py-2 text-xs font-bold">
                            <option value="miguel">Miguel</option>
                            <option value="esteban">Esteban</option>
                          </select>
                          <button onClick={() => updateDoc(doc(db, 'lotes', selectedLote.id), { archivado: !selectedLote.archivado })} className="p-2 rounded-xl bg-white/5 border border-white/10 btn-tactile"><Archive className="w-4 h-4 text-slate-300" /></button>
                          <button onClick={async () => { if (!window.confirm(`¿Eliminar lote "${selectedLote.nombre}"?`)) return; await deleteDoc(doc(db, 'lotes', selectedLote.id)); navigateWithTransition('lotes', null); }} className="p-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-400/25 btn-tactile"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    </div>

                    {/* LOS 3 CUADROS FINANCIEROS DEL LOTE */}
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-3.5 sm:gap-4">
                      <div className={`${panel} overflow-hidden border-t-2 ${superado ? 'border-t-emerald-400' : 'border-t-amber-400'} animate-cascade`}>
                        <div className="px-4 py-3 bg-white/[0.02] border-b border-white/10 flex justify-between items-center">
                          <span className="text-xs font-black uppercase text-amber-300">1. Inversión y Break-Even</span>
                          <span className="text-xs font-black text-cyan-300">{m.breakEvenPct.toFixed(1)}%</span>
                        </div>
                        <table className="w-full text-xs sm:text-sm">
                          <tbody className="divide-y divide-white/10">
                            <tr><td className="py-2.5 px-4 text-slate-400">Prendas + Envío</td><td className="py-2.5 px-4 text-right font-bold"><AnimatedCurrency value={m.invPrendas + m.envio} /></td></tr>
                            <tr><td className="py-2.5 px-4 text-violet-300 font-semibold">Extras a Inversión ({m.gastosInversionLista.length})</td><td className="py-2.5 px-4 text-right font-black text-violet-300"><AnimatedCurrency value={m.extrasInversion} /></td></tr>
                            <tr><td className="py-2.5 px-4 font-black">Total Invertido</td><td className="py-2.5 px-4 text-right font-black text-sm sm:text-base"><AnimatedCurrency value={m.invertidoTotal} /></td></tr>
                            <tr>
                              <td className="py-2.5 px-4 text-slate-400 font-bold">Queda Break-Even</td>
                              <td className="py-2.5 px-4 text-right font-black">
                                {m.faltaBreakEven > 0 ? <span className="text-amber-400">Faltan <AnimatedCurrency value={m.faltaBreakEven} /></span> : <span className="text-emerald-400">0,00 € (¡Conseguido!)</span>}
                              </td>
                            </tr>
                            <tr className="bg-black/20">
                              <td colSpan={2} className="py-2.5 px-4">
                                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                                  <div className={`h-full rounded-full shimmer-bar transition-all duration-700 ${superado ? 'bg-gradient-to-r from-emerald-500 to-cyan-400' : 'bg-gradient-to-r from-amber-500 to-cyan-400'}`} style={{ width: `${Math.min(100, m.breakEvenPct)}%` }} />
                                </div>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div className={`${panel} overflow-hidden border-t-2 border-t-cyan-400 animate-cascade`} style={{ animationDelay: '60ms' }}>
                        <div className="px-4 py-3 bg-white/[0.02] border-b border-white/10 flex justify-between items-center">
                          <span className="text-xs font-black uppercase text-cyan-300">2. Recolección y Beneficio</span>
                          <span className="text-xs font-black text-cyan-300">ROI: {m.roi.toFixed(1)}%</span>
                        </div>
                        <table className="w-full text-xs sm:text-sm">
                          <tbody className="divide-y divide-white/10">
                            <tr><td className="py-2.5 px-4 text-slate-400">Total Recolectado ({m.udsVendidas}/{m.udsCompradas})</td><td className="py-2.5 px-4 text-right font-black text-sm sm:text-base text-cyan-300"><AnimatedCurrency value={m.recolectado} /></td></tr>
                            <tr><td className="py-2.5 px-4 text-slate-400">Total Invertido Restado</td><td className="py-2.5 px-4 text-right font-bold text-rose-400">-<AnimatedCurrency value={m.invertidoTotal} /></td></tr>
                            <tr><td className="py-2.5 px-4 font-black">Beneficio Obtenido</td><td className={`py-2.5 px-4 text-right font-black text-sm sm:text-base ${m.limpioReal >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}><AnimatedCurrency value={m.limpioReal} /></td></tr>
                            <tr><td className="py-2.5 px-4 text-xs font-bold text-violet-300">Proyección al 100% ({m.udsStock} disp.)</td><td className="py-2.5 px-4 text-right font-black text-violet-300"><AnimatedCurrency value={m.proyeccion100} /></td></tr>
                          </tbody>
                        </table>
                      </div>

                      <div className={`${panel} overflow-hidden border-t-2 border-t-fuchsia-400 flex flex-col justify-between animate-cascade`} style={{ animationDelay: '120ms' }}>
                        <div>
                          <div className="px-4 py-3 bg-fuchsia-500/10 border-b border-fuchsia-400/20 flex justify-between items-center">
                            <span className="text-xs font-black uppercase text-fuchsia-300">💳 3. SALDO DEL LOTE</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-fuchsia-500/20 text-fuchsia-200">Liquidez Real</span>
                          </div>
                          <table className="w-full text-xs sm:text-sm">
                            <tbody className="divide-y divide-white/10">
                              <tr><td className="py-2.5 px-4 text-slate-400">Total Sacado con Zapatillas</td><td className="py-2.5 px-4 text-right font-black text-cyan-300"><AnimatedCurrency value={m.recolectado} /></td></tr>
                              <tr><td className="py-2.5 px-4 text-rose-300">Gastos / Compras del Saldo ({m.gastosSaldoLista.length})</td><td className="py-2.5 px-4 text-right font-black text-rose-400">-<AnimatedCurrency value={m.gastosDelSaldo} /></td></tr>
                              <tr className="bg-fuchsia-500/10">
                                <td className="py-3.5 px-4 font-black text-white">SALDO DISPONIBLE</td>
                                <td className={`py-3.5 px-4 text-right font-black text-lg sm:text-xl ${m.saldoActual >= 0 ? 'text-fuchsia-300' : 'text-rose-400'}`}><AnimatedCurrency value={m.saldoActual} /></td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        <div className="px-4 py-2.5 bg-black/25 border-t border-white/10 flex justify-between items-center gap-2">
                          <span className="text-[11px] text-slate-400">¿Gasto rápido con tu saldo?</span>
                          <button
                            type="button"
                            onClick={() => { setExDestino('saldo'); setExCat('compra_rapida'); if (!exConcepto) setExConcepto('Compra rápida'); document.getElementById('gastos-extra-box')?.scrollIntoView({ behavior: 'smooth' }); }}
                            className="px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-black shrink-0 btn-tactile"
                          >
                            - Restar al Saldo
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* GASTOS EXTRA DEL LOTE */}
                    <div id="gastos-extra-box" className={`${panel} p-4 sm:p-5 space-y-3`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h3 className="text-xs font-black uppercase tracking-wider text-violet-300 flex items-center gap-2">
                          <Sparkles className="w-4 h-4 shrink-0" /> Gastos Extra (A Inversión o al Saldo)
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {CATS_EXTRA_LOTE.map((c) => (
                            <button key={c.id} type="button" onClick={() => { setExCat(c.id); setExDestino(c.defaultDestino); if (!exConcepto) setExConcepto(c.label.replace(/^[^\s]+\s/, '')); }} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border btn-tactile ${c.badge}`}>
                              + {c.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <form onSubmit={guardarGastoExtraLote} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                        <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-2 bg-black/40 p-1 rounded-xl border border-white/10">
                          <button type="button" onClick={() => setExDestino('inversion')} className={`py-2 sm:py-1.5 px-2 rounded-lg text-xs font-black btn-tactile ${exDestino === 'inversion' ? 'bg-violet-600 text-white shadow' : 'text-slate-400'}`}>📈 A Inversión</button>
                          <button type="button" onClick={() => setExDestino('saldo')} className={`py-2 sm:py-1.5 px-2 rounded-lg text-xs font-black btn-tactile ${exDestino === 'saldo' ? 'bg-fuchsia-600 text-white shadow' : 'text-slate-400'}`}>💳 Al Saldo</button>
                        </div>
                        <input placeholder={exDestino === 'saldo' ? 'Concepto compra con saldo...' : 'Concepto gasto inversión (ej: Destacar)...'} value={exConcepto} onChange={(e) => setExConcepto(e.target.value)} required className="sm:col-span-2 lg:col-span-4 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 sm:py-2 text-xs outline-none focus:border-violet-400" />
                        <input type="number" step="0.01" placeholder="Importe €" value={exImporte} onChange={(e) => setExImporte(e.target.value)} required className="lg:col-span-2 bg-black/35 border border-white/15 rounded-xl px-3 py-2.5 sm:py-2 text-xs font-bold" />
                        <input type="date" value={exFecha} onChange={(e) => setExFecha(e.target.value)} className="lg:col-span-2 bg-black/35 border border-white/15 rounded-xl px-3 py-2.5 sm:py-2 text-xs" />
                        <button type="submit" disabled={busyAction} className={`sm:col-span-2 lg:col-span-1 py-2.5 sm:py-2 px-3 rounded-xl text-white font-black text-xs btn-tactile ${exDestino === 'saldo' ? 'bg-fuchsia-600 hover:bg-fuchsia-500' : 'bg-violet-600 hover:bg-violet-500'}`}>
                          {editingExtraId ? 'Guardar' : '+ Añadir'}
                        </button>
                      </form>

                      {m.gastosLoteLista.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 max-h-52 overflow-y-auto pr-1">
                          {m.gastosLoteLista.map((gd) => {
                            const esSaldo = gd.destino === 'saldo';
                            return (
                              <div key={gd.id} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/25 border border-white/5 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <button type="button" onClick={() => cambiarDestinoRapido(gd)} className={`px-2 py-1 rounded-lg font-black border shrink-0 text-[10px] btn-tactile ${esSaldo ? 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40' : 'bg-violet-500/20 text-violet-300 border-violet-400/40'}`}>
                                    {esSaldo ? '💳 Saldo' : '📈 Inversión'}
                                  </button>
                                  <span className="font-bold truncate">{gd.concepto}</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-black text-rose-400">-{fmt(gd.importe)}</span>
                                  <button type="button" onClick={() => { setEditingExtraId(gd.id); setExConcepto(gd.concepto || ''); setExImporte(String(gd.importe || '')); setExDestino(gd.destino || 'inversion'); setExFecha((gd.fecha || todayISO).slice(0, 10)); }}><Edit3 className="w-4 h-4 text-cyan-300" /></button>
                                  <button type="button" onClick={async () => { if (window.confirm('¿Eliminar este gasto?')) await deleteDoc(doc(db, 'gastos_generales', gd.id)); }}><Trash2 className="w-4 h-4 text-rose-400" /></button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* ALTA DE STOCK */}
                    <form onSubmit={crearProducto} className={`${panel} p-4 sm:p-5 space-y-3`}>
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black uppercase tracking-wider text-indigo-300">+ Alta de Stock en Lote</span>
                        <button type="button" onClick={() => setShowPlantillaFields(!showPlantillaFields)} className="px-3 py-1.5 rounded-lg bg-white/5 text-xs font-bold btn-tactile">+ Plantilla Vinted</button>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                        <label className="col-span-2 lg:col-span-2 px-3 py-2.5 sm:py-2 rounded-xl bg-black/35 border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                          <Upload className="w-4 h-4 text-indigo-300" /> {pFoto ? 'Foto Lista ✓' : 'Subir Foto'}
                          <input type="file" accept="image/*" className="hidden" onChange={async (e) => { if (e.target.files?.[0]) setPFoto(await compressImg(e.target.files[0])); }} />
                        </label>
                        <input placeholder="Modelo (ej. Nike Vomero 18)" value={pNombre} onChange={(e) => setPNombre(e.target.value)} required className="col-span-2 lg:col-span-3 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 sm:py-2 text-xs" />
                        <input placeholder="Tallas (ej. 41:2, 42:3)" value={pTallas} onChange={(e) => setPTallas(e.target.value)} className="col-span-1 lg:col-span-2 bg-black/35 border border-white/15 rounded-xl px-3 py-2.5 sm:py-2 text-xs" />
                        <input type="number" min="1" placeholder="Uds" value={pUds} onChange={(e) => setPUds(e.target.value)} className="col-span-1 lg:col-span-1 bg-black/35 border border-white/15 rounded-xl px-2.5 py-2.5 sm:py-2 text-xs text-center" />
                        <input type="number" step="0.01" placeholder="Compra €" value={pCoste} onChange={(e) => setPCoste(e.target.value)} required className="col-span-1 lg:col-span-1 bg-black/35 border border-white/15 rounded-xl px-3 py-2.5 sm:py-2 text-xs" />
                        <input type="number" step="0.01" placeholder="Venta €" value={pVentaObj} onChange={(e) => setPVentaObj(e.target.value)} required className="col-span-1 lg:col-span-1 bg-black/35 border border-white/15 rounded-xl px-3 py-2.5 sm:py-2 text-xs" />
                        <button type="submit" disabled={busyAction} className="col-span-2 lg:col-span-2 py-2.5 sm:py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs btn-tactile">
                          + Añadir Stock
                        </button>
                      </div>
                      {showPlantillaFields && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 animate-view">
                          <input placeholder="Título anuncio Vinted (sin 'nuevo con etiquetas')..." value={pTituloVinted} onChange={(e) => setPTituloVinted(e.target.value)} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
                          <input placeholder="Descripción anuncio Vinted..." value={pDescVinted} onChange={(e) => setPDescVinted(e.target.value)} className="bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs" />
                        </div>
                      )}
                    </form>

                    {/* INVENTARIO + HISTORIAL */}
                    <div className="grid grid-cols-1 2xl:grid-cols-12 gap-4 sm:gap-5">
                      <div className={`${panel} 2xl:col-span-8 p-4 sm:p-5 space-y-3.5`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 flex-1">
                            <input placeholder="Filtrar artículo..." value={loteSearch} onChange={(e) => setLoteSearch(e.target.value)} className="bg-black/35 border border-white/10 rounded-xl px-3.5 py-2 sm:py-1.5 text-xs outline-none flex-1 sm:flex-initial sm:w-52 focus:border-cyan-400" />
                            <button type="button" onClick={() => setOnlyStale(!onlyStale)} className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 btn-tactile ${onlyStale ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-black/25 text-slate-400 border-white/10'}`}>
                              <Clock className="w-3.5 h-3.5" /> +7d ({staleCount})
                            </button>
                          </div>
                          <span className="text-xs text-slate-400 font-bold">{filteredProds.length} modelos</span>
                        </div>

                        {/* TARJETAS TÁCTILES MÓVILES */}
                        <div className="md:hidden space-y-3">
                          {filteredProds.map((p, idx) => {
                            const comp = Number(p.unidadesCompradas) || 0;
                            const st = ventasPorProd[p.id] || { uds: 0, ingresado: 0 };
                            const stock = Math.max(0, comp - st.uds);
                            const refDate = p.lastRelistAt || p.creadoEn;
                            const diasSinMov = refDate ? Math.floor((Date.now() - new Date(refDate).getTime()) / 86400000) : 0;
                            const estancado = stock > 0 && diasSinMov >= 7;

                            return (
                              <div key={p.id} className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-3 animate-cascade" style={{ animationDelay: `${Math.min(idx * 35, 280)}ms` }}>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    {p.foto ? <img src={p.foto} alt="" className="w-14 h-14 rounded-xl object-cover border border-white/15 shrink-0" /> : <div className="w-14 h-14 rounded-xl bg-white/5 flex items-center justify-center text-[10px] text-slate-500 shrink-0">IMG</div>}
                                    <div className="min-w-0">
                                      <div className="font-black text-sm leading-snug break-words">{p.nombre}</div>
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                        <button onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })} className="text-[11px] font-bold text-slate-400 bg-white/5 px-2 py-0.5 rounded-md">
                                          Comp: {comp} · Vend: {st.uds} ✏️
                                        </button>
                                        {Number(p.favoritosVinted) > 0 && (
                                          <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 text-[10px] font-black">♥ {p.favoritosVinted}</span>
                                        )}
                                        {estancado && (
                                          <button onClick={() => { updateDoc(doc(db, 'productos', p.id), { lastRelistAt: new Date().toISOString() }); notify('Temporizador reiniciado'); }} className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black">
                                            🕒 +{diasSinMov}d
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <span className={`px-2.5 py-1 rounded-full text-xs font-black shrink-0 ${stock > 0 ? 'bg-cyan-500/20 text-cyan-300' : 'bg-rose-500/20 text-rose-400'}`}>
                                    {stock > 0 ? `${stock} disp` : '0'}
                                  </span>
                                </div>

                                {Object.keys(p.tallas || {}).length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {Object.entries(p.tallas).map(([rawK, q]) => (
                                      <button key={rawK} disabled={Number(q) <= 0} onClick={() => abrirVenta(p, rawK)} className={`px-3 py-1.5 rounded-xl text-xs font-black border btn-tactile ${Number(q) > 0 ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35' : 'bg-white/5 text-slate-600 border-white/5 line-through'}`}>
                                        T.{cleanSizeLabel(rawK)} ({q})
                                      </button>
                                    ))}
                                  </div>
                                )}

                                <div className="grid grid-cols-3 gap-2 text-center bg-black/25 p-2 rounded-xl border border-white/5 text-xs">
                                  <div><div className="text-[10px] text-slate-500">Coste</div><div className="font-bold">{fmt(p.precioCompra)}</div></div>
                                  <div><div className="text-[10px] text-slate-500">Objetivo</div><div className="font-black text-white">{fmt(p.precioVentaObjetivo)}</div></div>
                                  <div><div className="text-[10px] text-cyan-400">Ingresado</div><div className="font-black text-cyan-300">{fmt(st.ingresado)}</div></div>
                                </div>

                                <div className="flex items-center gap-2 pt-0.5">
                                  {stock > 0 ? (
                                    <button onClick={() => abrirVenta(p)} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-400 text-slate-950 font-black text-xs shadow btn-tactile">⚡ Vender</button>
                                  ) : (
                                    <div className="flex-1 py-2.5 rounded-xl bg-white/5 text-slate-500 font-bold text-xs text-center">Agotado</div>
                                  )}
                                  {p.vintedUrl && (
                                    <a href={p.vintedUrl} target="_blank" rel="noreferrer" className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-400/30 text-indigo-300"><ExtLinkIcon className="w-4 h-4" /></a>
                                  )}
                                  <button onClick={() => setPlantillaModal(p)} className="p-2.5 rounded-xl bg-white/5 border border-white/10 btn-tactile"><Copy className="w-4 h-4" /></button>
                                  <button onClick={() => duplicarProducto(p)} className="p-2.5 rounded-xl bg-white/5 border border-white/10 btn-tactile"><Plus className="w-4 h-4" /></button>
                                  <button onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })} className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-400/25 btn-tactile"><Edit3 className="w-4 h-4 text-cyan-300" /></button>
                                  <button onClick={async () => { if (window.confirm(`¿Borrar "${p.nombre}"?`)) await deleteDoc(doc(db, 'productos', p.id)); }} className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/25 btn-tactile"><Trash2 className="w-4 h-4 text-rose-400" /></button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* TABLA ESCRITORIO */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-xs text-left">
                            <thead className="uppercase text-slate-400 border-b border-white/10">
                              <tr>
                                <th className="py-2.5 px-2">Artículo / Tallas / Vinted</th>
                                <th className="py-2.5 px-2">Coste</th>
                                <th className="py-2.5 px-2">Obj. / IA</th>
                                <th className="py-2.5 px-2 text-center">Comp/Vend</th>
                                <th className="py-2.5 px-2 text-center">Stock</th>
                                <th className="py-2.5 px-2">Ingresado</th>
                                <th className="py-2.5 px-2 text-right">Acciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {filteredProds.map((p, idx) => {
                                const comp = Number(p.unidadesCompradas) || 0;
                                const st = ventasPorProd[p.id] || { uds: 0, ingresado: 0 };
                                const stock = Math.max(0, comp - st.uds);
                                const refDate = p.lastRelistAt || p.creadoEn;
                                const diasSinMov = refDate ? Math.floor((Date.now() - new Date(refDate).getTime()) / 86400000) : 0;
                                const estancado = stock > 0 && diasSinMov >= 7;

                                return (
                                  <tr key={p.id} className="hover:bg-white/5 transition-colors animate-cascade" style={{ animationDelay: `${Math.min(idx * 30, 300)}ms` }}>
                                    <td className="py-3 px-2">
                                      <div className="flex items-center gap-2.5">
                                        {p.foto ? <img src={p.foto} alt="" className="w-10 h-10 rounded-xl object-cover border border-white/10" /> : <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-[10px] text-slate-500">IMG</div>}
                                        <div>
                                          <div className="font-black text-sm flex flex-wrap items-center gap-1.5">
                                            {p.nombre}
                                            {Number(p.favoritosVinted) > 0 && (
                                              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 text-[10px] font-black">♥ {p.favoritosVinted}</span>
                                            )}
                                            {Number(p.visitasVinted) > 0 && (
                                              <span className="px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-300 text-[10px] font-bold">👁️ {p.visitasVinted}</span>
                                            )}
                                            {estancado && (
                                              <button onClick={() => { updateDoc(doc(db, 'productos', p.id), { lastRelistAt: new Date().toISOString() }); notify('Temporizador reiniciado'); }} className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black btn-tactile">
                                                🕒 +{diasSinMov}d
                                              </button>
                                            )}
                                          </div>
                                          <div className="flex flex-wrap gap-1 mt-1">
                                            {Object.entries(p.tallas || {}).map(([rawK, q]) => (
                                              <button key={rawK} disabled={Number(q) <= 0} onClick={() => abrirVenta(p, rawK)} className={`px-1.5 py-0.5 rounded text-[10px] font-bold border btn-tactile ${Number(q) > 0 ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30 hover:bg-cyan-500/25' : 'bg-white/5 text-slate-500 line-through'}`}>
                                                T.{cleanSizeLabel(rawK)} ({q})
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3 px-2">{fmt(p.precioCompra)}</td>
                                    <td className="py-3 px-2">
                                      <div className="font-bold">{fmt(p.precioVentaObjetivo)}</div>
                                      {Number(p.precioMinimoIA) > 0 && (
                                        <div className="text-[10px] text-violet-300 font-bold">🤖 Suelo: {fmt(p.precioMinimoIA)}</div>
                                      )}
                                    </td>
                                    <td className="py-3 px-2 text-center">
                                      <button onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })} className="font-black hover:text-cyan-300 transition">
                                        {comp}/{st.uds} ✏️
                                      </button>
                                    </td>
                                    <td className="py-3 px-2 text-center">
                                      <span className={`px-2 py-0.5 rounded-full font-black ${stock > 0 ? 'bg-cyan-500/20 text-cyan-300' : 'bg-rose-500/20 text-rose-400'}`}>{stock}</span>
                                    </td>
                                    <td className="py-3 px-2 font-black text-cyan-400">{fmt(st.ingresado)}</td>
                                    <td className="py-3 px-2">
                                      <div className="flex items-center justify-end gap-1">
                                        {stock > 0 ? (
                                          <button onClick={() => abrirVenta(p)} className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black btn-tactile">Vender</button>
                                        ) : (
                                          <span className="px-2.5 py-1 rounded-lg bg-white/5 text-slate-500 font-bold">Agotado</span>
                                        )}
                                        {p.vintedUrl && (
                                          <a href={p.vintedUrl} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25" title="Abrir anuncio en Vinted"><ExtLinkIcon className="w-3.5 h-3.5" /></a>
                                        )}
                                        <button onClick={() => setPlantillaModal(p)} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile" title="Plantilla Vinted"><Copy className="w-3.5 h-3.5" /></button>
                                        <button onClick={() => duplicarProducto(p)} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile" title="Duplicar"><Plus className="w-3.5 h-3.5" /></button>
                                        <button onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 btn-tactile"><Edit3 className="w-3.5 h-3.5 text-cyan-300" /></button>
                                        <button onClick={async () => { if (window.confirm(`¿Borrar "${p.nombre}"?`)) await deleteDoc(doc(db, 'productos', p.id)); }} className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 btn-tactile"><Trash2 className="w-3.5 h-3.5 text-rose-400" /></button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className={`${panel} 2xl:col-span-4 p-4 sm:p-5`}>
                        <h3 className="text-xs font-black uppercase tracking-wider text-indigo-300 mb-3">Ventas del Lote ({ventasDelLote.length})</h3>
                        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                          {ventasDelLote.length === 0 ? (
                            <p className="text-xs text-slate-500 py-8 text-center">Sin ventas registradas todavía.</p>
                          ) : (
                            ventasDelLote.map((v, idx) => (
                              <div key={v.id} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/25 border border-white/5 text-xs animate-cascade" style={{ animationDelay: `${Math.min(idx * 25, 250)}ms` }}>
                                <div className="min-w-0">
                                  <div className="font-bold truncate">{v.productoNombre} {v.talla && <span className="text-cyan-300">({cleanSizeLabel(v.talla)})</span>}</div>
                                  <div className="text-[11px] text-slate-500">{v.cuentaNombre || 'Manual'} · {(v.fecha || '').slice(0, 10)}</div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="font-black text-cyan-400">{fmt(v.precioVenta)}</span>
                                  <button onClick={() => setEditVentaModal({ orig: v, nuevoPrecio: String(v.precioVenta), nuevaFecha: (v.fecha || '').slice(0, 10), nuevaCuentaId: v.cuentaId || '', nuevaTalla: cleanSizeLabel(v.talla || '') })} className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 font-bold btn-tactile">Editar</button>
                                  <button onClick={() => anularVenta(v)} className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 font-bold btn-tactile">X</button>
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
              onOpenLote={(id) => navigateWithTransition('lotes', id)}
              onEditVenta={(v) => setEditVentaModal({ orig: v, nuevoPrecio: String(v.precioVenta), nuevaFecha: (v.fecha || '').slice(0, 10), nuevaCuentaId: v.cuentaId || '', nuevaTalla: cleanSizeLabel(v.talla || '') })}
              onVoidVenta={anularVenta}
              onSaveCuenta={async (c, id) => {
                if (id) await updateDoc(doc(db, 'cuentas', id), c);
                else await addDoc(collection(db, 'cuentas'), c);
                notify('Multicuenta guardada');
              }}
              onDeleteCuenta={async (id) => {
                if (window.confirm('¿Eliminar multicuenta?')) {
                  await deleteDoc(doc(db, 'cuentas', id));
                  notify('Multicuenta eliminada', 'info');
                }
              }}
              onChangePassword={async (socio, pass) => {
                await setDoc(doc(db, 'config', 'accesos'), { [socio]: pass }, { merge: true });
                notify(`Contraseña de ${socio} actualizada`);
              }}
              onCleanOrphanSales={async () => {
                const validIds = new Set(productos.map((p) => p.id));
                let b = 0;
                for (const v of ventas) {
                  if (v.productoId && !validIds.has(v.productoId)) {
                    await deleteDoc(doc(db, 'ventas', v.id));
                    b++;
                  }
                }
                notify(`Limpieza completada (${b} huérfanas)`);
              }}
              onExportCSV={exportarCSV}
              onExportFiscal5050CSV={exportarFiscal5050CSV}
              onExportJSON={exportarJSON}
              onImportJSON={importarJSON}
              onSendAccountCommand={async (usuarioVinted, accion, etiqueta) => {
                await addDoc(collection(db, 'comandos_cuentas'), {
                  usuarioVinted: String(usuarioVinted || '').replace(/^@/, ''),
                  accion,
                  estado: 'pendiente',
                  solicitadoPor: currentUser,
                  creadoEn: new Date().toISOString()
                });
                await addLog(`Orden remota "${etiqueta}" enviada a @${usuarioVinted}`);
                notify(`Orden "${etiqueta}" enviada a @${usuarioVinted}`);
              }}
              notify={notify}
            />
          )}
        </main>
      </div>

      {/* DOCK MÓVIL */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0b1020]/95 border-t border-slate-800/90 backdrop-blur-2xl px-2 pt-2 safe-bottom grid grid-cols-5 gap-1 shadow-2xl">
        {[
          { id: 'lotes', label: 'Lotes', icon: Package },
          { id: 'caja', label: 'La Caja', icon: LayoutDashboard },
          { id: 'envios_trigger', label: 'Envíos', icon: Truck, badge: enviosPendientes.length },
          { id: 'multicuentas', label: 'Cuentas', icon: Smartphone },
          { id: 'admin', label: 'Admin', icon: Shield }
        ].map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => { if (t.id === 'envios_trigger') setEnviosOpen(true); else navigateWithTransition(t.id, null); }}
              className={`relative py-2 rounded-xl text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 btn-tactile ${isActive ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'}`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {t.badge > 0 && <span className="absolute top-1 right-2.5 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center">{t.badge}</span>}
            </button>
          );
        })}
      </nav>

      {/* MODALES */}
      {spotlightOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-start justify-center sm:p-4 sm:pt-20 animate-backdrop">
          <div className={`${panel} w-full max-w-2xl rounded-t-3xl sm:rounded-2xl p-5 space-y-4 max-h-[88vh] flex flex-col animate-modal-responsive`}>
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <Search className="w-5 h-5 text-cyan-400 shrink-0" />
              <input autoFocus placeholder="Buscar modelo o talla disponible (ej: 42)..." value={spotQuery} onChange={(e) => setSpotQuery(e.target.value)} className="flex-1 bg-transparent outline-none text-sm font-bold" />
              <button onClick={() => setSpotlightOpen(false)} className="p-1"><X className="w-5 h-5" /></button>
            </div>
            <div className="overflow-y-auto space-y-2 pr-1">
              {productos
                .filter((p) => {
                  const q = spotQuery.toLowerCase().trim();
                  if (!q) return true;
                  const byName = String(p.nombre || '').toLowerCase().includes(q);
                  const bySize = Object.entries(p.tallas || {}).some(([t, qty]) => cleanSizeLabel(t).toLowerCase().includes(q) && Number(qty) > 0);
                  return byName || bySize;
                })
                .slice(0, 22)
                .map((p) => {
                  const disp = Math.max(0, (Number(p.unidadesCompradas) || 0) - (ventasPorProd[p.id]?.uds || 0));
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-black/30 border border-white/10 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{p.nombre}</div>
                        <div className="text-slate-400">Stock: {disp} · {fmt(p.precioVentaObjetivo)} {stringifyTallas(p.tallas) ? `· [${stringifyTallas(p.tallas)}]` : ''}</div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        {disp > 0 && <button onClick={() => { setSpotlightOpen(false); abrirVenta(p); }} className="px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-black btn-tactile">⚡ Vender</button>}
                        <button onClick={() => { setSpotlightOpen(false); navigateWithTransition('lotes', p.loteId); }} className="px-3 py-2 rounded-lg bg-white/10 font-bold btn-tactile">Abrir</button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {ventaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
          <form onSubmit={confirmarVenta} className={`${panel} w-full max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto safe-bottom animate-modal-responsive`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-emerald-400">⚡ Confirmar Venta</h3>
              <button type="button" onClick={() => setVentaModal(null)} className="p-1"><X className="w-5 h-5" /></button>
            </div>
            {!ventaModal.prod ? (
              <div className="space-y-2">
                <input autoFocus placeholder="Buscar prenda con stock disponible..." value={quickSearch} onChange={(e) => setQuickSearch(e.target.value)} className="w-full bg-black/40 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-cyan-400" />
                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                  {productos
                    .filter((p) => (Number(p.unidadesCompradas) || 0) - (ventasPorProd[p.id]?.uds || 0) > 0 && String(p.nombre || '').toLowerCase().includes(quickSearch.toLowerCase()))
                    .map((p) => (
                      <button key={p.id} type="button" onClick={() => abrirVenta(p)} className="w-full text-left p-3 rounded-xl bg-black/30 hover:bg-cyan-500/15 border border-white/10 text-xs flex justify-between transition">
                        <span className="font-bold">{p.nombre}</span>
                        <span className="text-cyan-300 font-black">{fmt(p.precioVentaObjetivo)}</span>
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              <>
                <div className="p-3 rounded-xl bg-black/30 border border-white/10 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold truncate">{ventaModal.prod.nombre}</span>
                  <span className="text-xs font-black text-emerald-400 shrink-0">Margen: {fmt((Number(vPrecio) || 0) - (Number(ventaModal.prod.precioCompra) || 0))}</span>
                </div>
                {Object.keys(ventaModal.prod.tallas || {}).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(ventaModal.prod.tallas).map(([rawK, q]) => (
                      <button key={rawK} type="button" disabled={Number(q) <= 0} onClick={() => setVTalla(rawK)} className={`px-3.5 py-2 rounded-xl text-xs font-black border btn-tactile ${vTalla === rawK ? 'bg-cyan-500 text-slate-950 border-cyan-300' : 'bg-black/30 border-white/10'}`}>
                        T.{cleanSizeLabel(rawK)} ({q})
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-400 font-bold">Precio Final (€)</label>
                    <input type="number" step="0.01" required value={vPrecio} onChange={(e) => setVPrecio(e.target.value)} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 font-black" />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 font-bold">Fecha</label>
                    <input type="date" value={vFecha} onChange={(e) => setVFecha(e.target.value)} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm" />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-bold">Cuenta Vinted</label>
                  <select value={vCuentaId} onChange={(e) => setVCuentaId(e.target.value)} className="mt-1 w-full bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2.5 text-sm">
                    <option value="">Venta Manual</option>
                    {cuentas.map((c) => <option key={c.id} value={c.id}>@{c.usuarioVinted} ({c.dispositivo || c.tipo})</option>)}
                  </select>
                </div>
                <button type="submit" disabled={busyAction} className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm btn-tactile">
                  Confirmar y Sumar al Saldo
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {editProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
          <form onSubmit={guardarEdicionProducto} className={`${panel} w-full max-w-lg rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto safe-bottom animate-modal-responsive`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-cyan-300">Editar Producto, Tallas y Suelo IA</h3>
              <button type="button" onClick={() => setEditProdModal(null)} className="p-1"><X className="w-5 h-5" /></button>
            </div>
            <input value={editProdModal.nombre} onChange={(e) => setEditProdModal({ ...editProdModal, nombre: e.target.value })} className="w-full bg-black/40 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-bold" required />
            <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-black uppercase text-cyan-300 block">Unidades Compradas</span>
                <span className="text-[11px] text-slate-400">Vendidas: {ventasPorProd[editProdModal.id]?.uds || 0}</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditProdModal({ ...editProdModal, unidadesCompradas: Math.max(ventasPorProd[editProdModal.id]?.uds || 1, (parseInt(editProdModal.unidadesCompradas, 10) || 1) - 1) })} className="w-10 h-10 rounded-xl bg-white/10 font-black text-lg btn-tactile">-</button>
                <input type="number" value={editProdModal.unidadesCompradas} onChange={(e) => setEditProdModal({ ...editProdModal, unidadesCompradas: e.target.value })} className="w-16 text-center bg-black/50 border border-white/20 rounded-xl py-2 font-black" />
                <button type="button" onClick={() => setEditProdModal({ ...editProdModal, unidadesCompradas: (parseInt(editProdModal.unidadesCompradas, 10) || 0) + 1 })} className="w-10 h-10 rounded-xl bg-white/10 font-black text-lg btn-tactile">+</button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-[11px] text-slate-400">Coste Ud (€)</label>
                <input type="number" step="0.01" value={editProdModal.precioCompra} onChange={(e) => setEditProdModal({ ...editProdModal, precioCompra: e.target.value })} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Venta Obj. (€)</label>
                <input type="number" step="0.01" value={editProdModal.precioVentaObjetivo} onChange={(e) => setEditProdModal({ ...editProdModal, precioVentaObjetivo: e.target.value })} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-[11px] text-violet-300 font-bold flex items-center gap-1"><Sparkles className="w-3 h-3" /> Suelo Mín IA (€)</label>
                <input type="number" step="0.01" placeholder="Auto" value={editProdModal.precioMinimoIA || ''} onChange={(e) => setEditProdModal({ ...editProdModal, precioMinimoIA: e.target.value })} className="mt-1 w-full bg-black/40 border border-violet-400/35 rounded-xl px-3 py-2.5 text-sm text-violet-200 font-bold" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Tallas disponibles (ej: 37 1/3:1, 42:2)</span>
                <button
                  type="button"
                  onClick={() => {
                    const sum = Object.values(parseTallas(editProdModal.tallasText)).reduce((a, b) => a + b, 0);
                    const vend = ventasPorProd[editProdModal.id]?.uds || 0;
                    setEditProdModal({ ...editProdModal, unidadesCompradas: sum + vend });
                  }}
                  className="text-cyan-300 font-bold"
                >
                  Sincronizar con tallas
                </button>
              </div>
              <input value={editProdModal.tallasText} onChange={(e) => setEditProdModal({ ...editProdModal, tallasText: e.target.value })} className="w-full bg-black/40 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input placeholder="Título plantilla Vinted..." value={editProdModal.tituloVinted || ''} onChange={(e) => setEditProdModal({ ...editProdModal, tituloVinted: e.target.value })} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs" />
              <input placeholder="Descripción plantilla Vinted..." value={editProdModal.descripcionVinted || ''} onChange={(e) => setEditProdModal({ ...editProdModal, descripcionVinted: e.target.value })} className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs" />
            </div>
            <button type="submit" disabled={busyAction} className="w-full py-3.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-sm btn-tactile">
              Guardar Cambios
            </button>
          </form>
        </div>
      )}

      {editVentaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
          <form onSubmit={guardarEdicionVenta} className={`${panel} w-full max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 safe-bottom animate-modal-responsive`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-cyan-300">Editar Venta Realizada</h3>
              <button type="button" onClick={() => setEditVentaModal(null)} className="p-1"><X className="w-5 h-5" /></button>
            </div>
            <div className="text-xs font-bold text-slate-300">{editVentaModal.orig.productoNombre}</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400">Precio (€)</label>
                <input type="number" step="0.01" value={editVentaModal.nuevoPrecio} onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevoPrecio: e.target.value })} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 font-black" required />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Fecha</label>
                <input type="date" value={editVentaModal.nuevaFecha} onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevaFecha: e.target.value })} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400">Talla</label>
                <input value={editVentaModal.nuevaTalla} onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevaTalla: e.target.value })} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Cuenta Vinted</label>
                <select value={editVentaModal.nuevaCuentaId} onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevaCuentaId: e.target.value })} className="mt-1 w-full bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2.5 text-sm">
                  <option value="">Manual</option>
                  {cuentas.map((c) => <option key={c.id} value={c.id}>@{c.usuarioVinted}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" disabled={busyAction} className="w-full py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm btn-tactile">
              Guardar y Recalcular Caja
            </button>
          </form>
        </div>
      )}

      {enviosOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
          <div className={`${panel} w-full max-w-2xl rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[88vh] flex flex-col safe-bottom animate-modal-responsive`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base sm:text-lg text-amber-300">📦 Cola de Envíos ({enviosPendientes.length})</h3>
              <button onClick={() => setEnviosOpen(false)} className="p-1"><X className="w-5 h-5" /></button>
            </div>
            <div className="overflow-y-auto space-y-2 pr-1">
              {enviosPendientes.length === 0 ? (
                <p className="text-xs text-slate-400 py-10 text-center">Todos los paquetes han sido entregados.</p>
              ) : (
                enviosPendientes.map((v) => (
                  <div key={v.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-xl bg-black/30 border border-white/10 text-xs">
                    <div>
                      <div className="font-bold text-sm">{v.productoNombre} {v.talla && <span className="text-cyan-300">(Talla {cleanSizeLabel(v.talla)})</span>}</div>
                      <div className="text-slate-400 mt-0.5">{v.cuentaNombre || 'Manual'} · 📱 {v.dispositivo || '—'}</div>
                    </div>
                    <div className="grid grid-cols-3 sm:flex gap-1.5">
                      {['pendiente', 'enviado', 'entregado'].map((est) => (
                        <button key={est} onClick={() => { updateDoc(doc(db, 'ventas', v.id), { estadoEnvio: est }); notify(`Paquete marcado como ${est}`); }} className={`px-2.5 py-2 sm:py-1 rounded-lg font-bold capitalize text-center btn-tactile ${(v.estadoEnvio || 'pendiente') === est ? 'bg-emerald-500 text-slate-950' : 'bg-white/10'}`}>
                          {est}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {calcOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
          <div className={`${panel} w-full max-w-sm rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 safe-bottom animate-modal-responsive`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-violet-300">🧮 Simulador de Regateos / ROI</h3>
              <button onClick={() => setCalcOpen(false)} className="p-1"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-slate-400 uppercase font-bold">Coste (€)</label>
                <input type="number" value={calcCoste} onChange={(e) => setCalcCoste(e.target.value)} className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-2.5 py-2.5 font-black text-sm" />
              </div>
              <div>
                <label className="text-[10px] text-violet-300 uppercase font-bold">Extra (€)</label>
                <input type="number" value={calcDestacar} onChange={(e) => setCalcDestacar(e.target.value)} className="mt-1 w-full bg-black/40 border border-violet-400/30 rounded-xl px-2.5 py-2.5 font-black text-sm" />
              </div>
              <div>
                <label className="text-[10px] text-cyan-300 uppercase font-bold">Oferta (€)</label>
                <input type="number" value={calcOferta} onChange={(e) => setCalcOferta(e.target.value)} className="mt-1 w-full bg-black/40 border border-cyan-400/30 rounded-xl px-2.5 py-2.5 font-black text-sm" />
              </div>
            </div>
            <div className="p-4 rounded-xl bg-black/30 border border-white/10 text-sm space-y-1.5">
              <div className="flex justify-between"><span>Beneficio Limpio:</span><strong className={calcNetoSim >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{fmt(calcNetoSim)}</strong></div>
              <div className="flex justify-between"><span>ROI Operación:</span><strong className="text-cyan-300">{calcRoiSim.toFixed(1)}%</strong></div>
              <div className="text-[11px] text-slate-400 pt-2 border-t border-white/10">Objetivo x2 recomendado: <strong className="text-white">{fmt(costeTotalCalc * 2)}</strong></div>
            </div>
          </div>
        </div>
      )}

      {plantillaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
          <div className={`${panel} w-full max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 safe-bottom animate-modal-responsive`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-violet-300">📋 Plantilla Rápida Vinted</h3>
              <button onClick={() => setPlantillaModal(null)} className="p-1"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">Título:</span>
                <button onClick={() => { navigator.clipboard.writeText(plantillaModal.tituloVinted || plantillaModal.nombre); notify('Título copiado'); }} className="px-3 py-1.5 rounded-lg bg-violet-600 text-white font-bold btn-tactile">Copiar Título</button>
              </div>
              <div className="font-bold text-sm">{plantillaModal.tituloVinted || plantillaModal.nombre}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">Descripción:</span>
                <button onClick={() => { navigator.clipboard.writeText(plantillaModal.descripcionVinted || ''); notify('Descripción copiada'); }} className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold btn-tactile">Copiar Descripción</button>
              </div>
              <div className="whitespace-pre-wrap text-slate-300">{plantillaModal.descripcionVinted || 'Sin descripción guardada.'}</div>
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
