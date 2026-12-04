import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import {
  LayoutDashboard,
  FolderKanban,
  Smartphone,
  ShieldCheck,
  Plus,
  Minus,
  Trash2,
  Sun,
  Moon,
  Copy,
  Check,
  Eye,
  EyeOff,
  Download,
  Upload,
  Search,
  ArrowLeft,
  Sparkles,
  ShoppingBag,
  AlertTriangle,
  RefreshCw,
  Edit3,
  X,
  Lock,
  LogOut,
  Archive,
  ArchiveRestore,
  Clock,
  FileText,
  Receipt,
  TrendingUp,
  User,
  Users,
  Layers,
  Tag,
  CheckCircle2,
  ChevronRight,
  Filter,
  Calendar
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';

// ============================================================================
// 1. FIREBASE PRODUCTION CONFIG (vinted-2422a)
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

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const auth = getAuth(app);
const db = getFirestore(app);

const INITIAL_CREDENTIALS = {
  esteban: { username: 'esteban', pass: 'Esteban#5050', displayName: 'Esteban' },
  miguel: { username: 'miguel', pass: 'Miguel#5050', displayName: 'Miguel' }
};

const STAGNANT_DAYS = 12;
const DAY_MS = 86400000;

// ============================================================================
// 2. HELPERS: NUMBERS, DATES, SIZES & IMAGE COMPRESSION
// ============================================================================
const safeNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fmt = (n) =>
  new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(safeNum(n));

const calcPct = (num, den) => {
  const d = safeNum(den);
  if (d <= 0) return 0;
  return Math.min(100, Math.max(0, (safeNum(num) / d) * 100));
};

const toLocalYMD = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseVentaDate = (v) => {
  if (typeof v?.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.fecha)) {
    return new Date(`${v.fecha}T12:00:00`);
  }
  if (v?.fechaMs && Number.isFinite(Number(v.fechaMs))) {
    return new Date(Number(v.fechaMs));
  }
  return new Date();
};

const getLotOwner = (lote) => {
  const raw = lote?.propietario || lote?.creadoPor || '';
  return raw === 'Esteban' || raw === 'Miguel' ? raw : null;
};

const getLotShipping = (lote) =>
  safeNum(lote?.gastoEnvioProveedor ?? lote?.gastoEnvio ?? 0);

const parseSizesInput = (text) => {
  if (!text || typeof text !== 'string') return {};
  const res = {};
  text
    .split(/[,;|]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .forEach((tok) => {
      const m = tok.match(/^([A-Za-z0-9./-]+?)\s*(?:[:=xX]|\s+)\s*(\d+)$/);
      if (m) {
        const k = m[1].trim().toUpperCase();
        const q = Math.max(0, parseInt(m[2], 10) || 0);
        if (k) res[k] = (res[k] || 0) + q;
      } else {
        const k = tok.toUpperCase();
        if (k) res[k] = (res[k] || 0) + 1;
      }
    });
  return res;
};

const stringifySizesMap = (obj) => {
  if (!obj || typeof obj !== 'object') return '';
  return Object.entries(obj)
    .map(([k, v]) => `${k}:${safeNum(v)}`)
    .join(', ');
};

const sumSizesAvailable = (obj) =>
  !obj || typeof obj !== 'object'
    ? 0
    : Object.values(obj).reduce((acc, q) => acc + Math.max(0, safeNum(q)), 0);

const hasConfiguredSizes = (p) =>
  Boolean(p?.tallas && typeof p.tallas === 'object' && Object.keys(p.tallas).length > 0);

const getProdTitle = (p) => p?.tituloVinted ?? p?.tituloAnuncio ?? '';
const getProdDesc = (p) => p?.descripcionVinted ?? p?.descripcionAnuncio ?? '';

const compressImage = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Sin archivo'));
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX = 340;
        let w = img.width;
        let h = img.height;
        if (w > h && w > MAX) {
          h = Math.round((h * MAX) / w);
          w = MAX;
        } else if (h > MAX) {
          w = Math.round((w * MAX) / h);
          h = MAX;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.76));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// Volumetric Spatial Pill for Partner Attribution
const PartnerBadge = ({ partner, prefix = '', compact = false }) => {
  if (partner === 'Conjunto 50/50') {
    return (
      <span
        className={`inline-flex items-center gap-1 font-bold border ${
          compact ? 'px-2 py-0.5 text-[10px] rounded-lg' : 'px-3 py-1 text-[11px] rounded-full'
        } bg-violet-500/15 text-violet-300 border-violet-400/30`}
      >
        <Users size={compact ? 10 : 12} /> 50/50
      </span>
    );
  }
  const norm = partner === 'Miguel' ? 'Miguel' : partner === 'Esteban' ? 'Esteban' : null;
  if (!norm) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
        Sin asignar
      </span>
    );
  }
  const isMiguel = norm === 'Miguel';
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-bold border ${
        compact ? 'px-2 py-0.5 text-[10px] rounded-lg' : 'px-3 py-1 text-[11px] rounded-full'
      } ${
        isMiguel
          ? 'bg-sky-500/15 text-sky-300 border-sky-400/30'
          : 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30'
      }`}
    >
      <span
        className={`w-4 h-4 rounded-md text-[9px] font-black flex items-center justify-center text-white ${
          isMiguel ? 'bg-sky-500' : 'bg-indigo-500'
        }`}
      >
        {norm[0]}
      </span>
      <span>{prefix ? `${prefix} ${norm}` : norm}</span>
    </span>
  );
};

// ============================================================================
// 3. MAIN APPLICATION COMPONENT (SPATIAL BENTO ARCHITECTURE)
// ============================================================================
export default function App() {
  // --- Auth, Sync & Theme ---
  const [fbUser, setFbUser] = useState(null);
  const [fbError, setFbError] = useState('');
  const [syncReady, setSyncReady] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return window.localStorage?.getItem('vinted_spatial_theme') !== 'light';
    } catch {
      return true;
    }
  });

  // --- Dual Partner Access ---
  const [partnerCreds, setPartnerCreds] = useState(INITIAL_CREDENTIALS);
  const [activePartner, setActivePartner] = useState(() => {
    try {
      const s = window.localStorage?.getItem('vinted_control_active_partner');
      return s === 'Esteban' || s === 'Miguel' ? s : null;
    } catch {
      return null;
    }
  });
  const [loginUsername, setLoginUsername] = useState('miguel');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState('');

  // --- Navigation ---
  const [activeTab, setActiveTab] = useState('mis-lotes');
  const [loteSubTab, setLoteSubTab] = useState('activos');
  const [selectedLoteId, setSelectedLoteId] = useState(null);
  const [evolucionPeriodo, setEvolucionPeriodo] = useState('semanal');
  const [cajaVentasSearch, setCajaVentasSearch] = useState('');

  // --- Firestore Collections ---
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [gastosGenerales, setGastosGenerales] = useState([]);
  const [logs, setLogs] = useState([]);

  // --- Lot & Product Forms ---
  const [nuevoLoteNombre, setNuevoLoteNombre] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyStagnant, setOnlyStagnant] = useState(false);
  const [showTplFields, setShowTplFields] = useState(false);
  const [gastoEnvioInput, setGastoEnvioInput] = useState('0');
  const [prodForm, setProdForm] = useState({
    nombre: '',
    foto: '',
    unidadesCompradas: '',
    precioCompra: '',
    precioVenta: '',
    tallasInput: '',
    tituloVinted: '',
    descripcionVinted: ''
  });

  // --- General Expenses Form (`gastos_generales`) ---
  const [gastoGenForm, setGastoGenForm] = useState({
    concepto: '',
    categoria: 'Destacados Vinted',
    importe: '',
    pagadoPor: 'Miguel',
    fecha: toLocalYMD()
  });
  const [gastoGenFilter, setGastoGenFilter] = useState('ALL');
  const [editGastoGenModal, setEditGastoGenModal] = useState(null);

  // --- Modals ---
  const [ventaModalProd, setVentaModalProd] = useState(null);
  const [precioVentaReal, setPrecioVentaReal] = useState('');
  const [cuentaVentaId, setCuentaVentaId] = useState('');
  const [tallaVenta, setTallaVenta] = useState('');
  const [editVentaModal, setEditVentaModal] = useState(null);
  const [editProdModal, setEditProdModal] = useState(null);
  const [templateModalProd, setTemplateModalProd] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);

  // --- Multicuentas & Admin ---
  const [showCuentaForm, setShowCuentaForm] = useState(false);
  const [editingCuentaId, setEditingCuentaId] = useState(null);
  const [cuentaSearch, setCuentaSearch] = useState('');
  const [cuentaForm, setCuentaForm] = useState({
    dispositivo: '',
    correo: '',
    usuarioVinted: '',
    passVinted: '',
    pinSim: '',
    pukSim: '',
    telefono: '',
    iban: '',
    tipo: 'Particular',
    estado: 'Abierta',
    responsable: 'Miguel'
  });
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [copiedKey, setCopiedKey] = useState('');
  const [passTargetPartner, setPassTargetPartner] = useState('Miguel');
  const [newPersonalPass, setNewPersonalPass] = useState('');
  const [confirmPersonalPass, setConfirmPersonalPass] = useState('');
  const [logFilter, setLogFilter] = useState('ALL');
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    const id = Date.now();
    setToast({ id, msg, type });
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 3000);
  };

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    try {
      window.localStorage?.setItem('vinted_spatial_theme', next ? 'dark' : 'light');
    } catch {}
  };

  useEffect(() => {
    if (activePartner) {
      setPassTargetPartner(activePartner);
      setCuentaForm((p) => ({ ...p, responsable: activePartner }));
      setGastoGenForm((p) => ({ ...p, pagadoPor: activePartner }));
    }
  }, [activePartner]);

  // --- Firebase Connection & Realtime Listeners ---
  const initConnection = async () => {
    setFbError('');
    try {
      await signInAnonymously(auth);
    } catch (err) {
      setFbError(`Activa Auth Anónimo en Firebase (${err?.code || 'error'})`);
    }
  };

  useEffect(() => {
    initConnection();
    return onAuthStateChanged(auth, (u) => setFbUser(u));
  }, []);

  useEffect(() => {
    if (!fbUser) return;
    const onErr = (e) => setFbError(`Error Firestore: ${e?.code || 'permisos'}`);

    const applyCreds = (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setPartnerCreds((prev) => ({
          esteban: { ...INITIAL_CREDENTIALS.esteban, ...prev.esteban, ...(d.esteban || {}) },
          miguel: { ...INITIAL_CREDENTIALS.miguel, ...prev.miguel, ...(d.miguel || {}) }
        }));
      }
    };

    const u1 = onSnapshot(doc(db, 'config', 'accesos'), applyCreds, () => {});
    const u2 = onSnapshot(
      collection(db, 'lotes'),
      (s) => {
        const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        arr.sort((a, b) => safeNum(b.createdAt) - safeNum(a.createdAt));
        setLotes(arr);
        setSyncReady(true);
      },
      onErr
    );
    const u3 = onSnapshot(
      collection(db, 'productos'),
      (s) => {
        const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        arr.sort((a, b) => safeNum(b.createdAt) - safeNum(a.createdAt));
        setProductos(arr);
      },
      onErr
    );
    const u4 = onSnapshot(
      collection(db, 'ventas'),
      (s) => {
        const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        arr.sort((a, b) => safeNum(b.fechaMs) - safeNum(a.fechaMs));
        setVentas(arr);
      },
      onErr
    );
    const u5 = onSnapshot(
      collection(db, 'cuentas'),
      (s) => {
        const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        arr.sort((a, b) => safeNum(b.createdAt) - safeNum(a.createdAt));
        setCuentas(arr);
      },
      onErr
    );
    const u6 = onSnapshot(
      collection(db, 'gastos_generales'),
      (s) => {
        const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        arr.sort((a, b) => safeNum(b.fechaMs || b.createdAt) - safeNum(a.fechaMs || a.createdAt));
        setGastosGenerales(arr);
      },
      onErr
    );
    const u7 = onSnapshot(
      collection(db, 'logs'),
      (s) => {
        const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        arr.sort((a, b) => safeNum(b.fechaMs) - safeNum(a.fechaMs));
        setLogs(arr.slice(0, 120));
      },
      onErr
    );

    return () => {
      u1(); u2(); u3(); u4(); u5(); u6(); u7();
    };
  }, [fbUser]);

  const selectedLote = useMemo(
    () => lotes.find((l) => l.id === selectedLoteId) || null,
    [lotes, selectedLoteId]
  );

  useEffect(() => {
    if (selectedLote) {
      setGastoEnvioInput(String(getLotShipping(selectedLote)));
      setSearchQuery('');
      setOnlyStagnant(false);
    }
  }, [selectedLoteId, selectedLote?.gastoEnvioProveedor, selectedLote?.gastoEnvio]);

  const registrarLog = async (accion, detalle, who = null) => {
    try {
      await addDoc(collection(db, 'logs'), {
        admin: who || activePartner || 'Sistema',
        accion,
        detalle,
        fecha: new Date().toLocaleString('es-ES'),
        fechaMs: Date.now()
      });
    } catch {}
  };

  // ==========================================================================
  // AUTHENTICATION HANDLERS
  // ==========================================================================
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const u = loginUsername.trim().toLowerCase();
    const target = u === 'esteban' ? partnerCreds.esteban : u === 'miguel' ? partnerCreds.miguel : null;
    if (!target || loginPassword !== target.pass) {
      setLoginError('Usuario o contraseña incorrectos.');
      return;
    }
    setActivePartner(target.displayName);
    setSelectedLoteId(null);
    setLoginPassword('');
    try {
      window.localStorage?.setItem('vinted_control_active_partner', target.displayName);
    } catch {}
    await registrarLog('Acceso', `${target.displayName} desbloqueó Spatial Bento`, target.displayName);
    showToast(`Bienvenido, ${target.displayName}`);
  };

  const handleLogout = async () => {
    const prev = activePartner;
    setActivePartner(null);
    setSelectedLoteId(null);
    try {
      window.localStorage?.removeItem('vinted_control_active_partner');
    } catch {}
    if (prev) await registrarLog('Salida', `${prev} cerró sesión`, prev);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPersonalPass.trim().length < 5) {
      showToast('Mínimo 5 caracteres', 'error');
      return;
    }
    if (newPersonalPass !== confirmPersonalPass) {
      showToast('Las contraseñas no coinciden', 'error');
      return;
    }
    const key = passTargetPartner.toLowerCase();
    const updated = {
      ...partnerCreds,
      [key]: { ...partnerCreds[key], pass: newPersonalPass.trim() }
    };
    try {
      await setDoc(doc(db, 'config', 'accesos'), updated, { merge: true });
      setNewPersonalPass('');
      setConfirmPersonalPass('');
      await registrarLog('Seguridad', `Cambió clave de ${passTargetPartner}`);
      showToast(`Clave de ${passTargetPartner} actualizada`);
    } catch {
      showToast('Error al guardar contraseña', 'error');
    }
  };

  // ==========================================================================
  // LOT, PRODUCT & SALES CRUD
  // ==========================================================================
  const crearLote = async (e) => {
    e.preventDefault();
    if (!nuevoLoteNombre.trim() || !activePartner) return;
    const now = Date.now();
    const nombre = nuevoLoteNombre.trim();
    try {
      const ref = await addDoc(collection(db, 'lotes'), {
        nombre,
        propietario: activePartner,
        creadoPor: activePartner,
        archivado: false,
        fechaCreacion: new Date(now).toLocaleDateString('es-ES'),
        gastoEnvioProveedor: 0,
        gastoEnvio: 0,
        gastoDestacados: 0,
        createdAt: now
      });
      await registrarLog('Nuevo Lote', `Creó "${nombre}"`);
      setNuevoLoteNombre('');
      setLoteSubTab('activos');
      setSelectedLoteId(ref.id);
      showToast(`Lote "${nombre}" creado`);
    } catch {
      showToast('Error al crear lote', 'error');
    }
  };

  const toggleArchivarLote = async (lote, e = null) => {
    if (e) e.stopPropagation();
    const next = !Boolean(lote.archivado);
    try {
      await updateDoc(doc(db, 'lotes', lote.id), { archivado: next });
      await registrarLog(next ? 'Archivar Lote' : 'Restaurar Lote', `Lote "${lote.nombre}"`);
      showToast(next ? 'Lote archivado' : 'Lote restaurado a Activos');
    } catch {
      showToast('Error al actualizar lote', 'error');
    }
  };

  const asignarSocioALote = async (lote, socio) => {
    try {
      await updateDoc(doc(db, 'lotes', lote.id), { propietario: socio, creadoPor: socio });
      await registrarLog('Propietario Lote', `"${lote.nombre}" asignado a ${socio}`);
      if (selectedLoteId === lote.id && socio !== activePartner) setSelectedLoteId(null);
      showToast(`Asignado a ${socio}`);
    } catch {
      showToast('Error asignando propietario', 'error');
    }
  };

  const guardarEnvioLote = async () => {
    if (!selectedLote) return;
    const env = Math.max(0, parseFloat(gastoEnvioInput) || 0);
    try {
      await updateDoc(doc(db, 'lotes', selectedLote.id), {
        gastoEnvioProveedor: env,
        gastoEnvio: env
      });
      await registrarLog('Envío Proveedor', `${fmt(env)} en "${selectedLote.nombre}"`);
      showToast('Envío de proveedor actualizado');
    } catch {
      showToast('Error guardando envío', 'error');
    }
  };

  const eliminarLote = (lote) => {
    const pLote = productos.filter((p) => p.loteId === lote.id);
    const vLote = ventas.filter((v) => v.loteId === lote.id);
    setConfirmModal({
      title: `¿Eliminar lote "${lote.nombre}"?`,
      message: `Se borrarán ${pLote.length} artículos y ${vLote.length} ventas asociadas. Si solo quieres ocultarlo conservando ganancias, usa "Archivar".`,
      onConfirm: async () => {
        for (const v of vLote) await deleteDoc(doc(db, 'ventas', v.id));
        for (const p of pLote) await deleteDoc(doc(db, 'productos', p.id));
        await deleteDoc(doc(db, 'lotes', lote.id));
        if (selectedLoteId === lote.id) setSelectedLoteId(null);
        await registrarLog('Borrar Lote', `Eliminó "${lote.nombre}"`);
        showToast('Lote eliminado');
      }
    });
  };

  const handleFotoUpload = async (e, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await compressImage(file);
      if (isEdit && editProdModal) setEditProdModal({ ...editProdModal, foto: b64 });
      else setProdForm({ ...prodForm, foto: b64 });
      showToast('Foto comprimida lista');
    } catch {
      showToast('Error con la imagen', 'error');
    }
  };

  const agregarProducto = async (e) => {
    e.preventDefault();
    if (!selectedLote || !prodForm.nombre.trim()) return;
    const parsedSizes = parseSizesInput(prodForm.tallasInput);
    const sizesSum = sumSizesAvailable(parsedSizes);
    const manualUds = parseInt(prodForm.unidadesCompradas, 10) || 0;
    const uds = manualUds > 0 ? manualUds : sizesSum > 0 ? sizesSum : 1;
    const pCompra = Math.max(0, parseFloat(prodForm.precioCompra) || 0);
    const pVenta = Math.max(0, parseFloat(prodForm.precioVenta) || 0);
    const nombre = prodForm.nombre.trim();

    try {
      await addDoc(collection(db, 'productos'), {
        loteId: selectedLote.id,
        nombre,
        foto: prodForm.foto || '',
        unidadesCompradas: uds,
        unidadesVendidas: 0,
        tallas: Object.keys(parsedSizes).length > 0 ? parsedSizes : null,
        tituloVinted: prodForm.tituloVinted.trim(),
        descripcionVinted: prodForm.descripcionVinted.trim(),
        precioCompra: pCompra,
        precioVentaObjetivo: pVenta,
        ingresadoReal: 0,
        creadoPor: activePartner,
        lastRelistAt: null,
        createdAt: Date.now()
      });
      await registrarLog('Alta Producto', `${uds}x "${nombre}" en "${selectedLote.nombre}"`);
      setProdForm({
        nombre: '',
        foto: '',
        unidadesCompradas: '',
        precioCompra: '',
        precioVenta: '',
        tallasInput: '',
        tituloVinted: '',
        descripcionVinted: ''
      });
      setShowTplFields(false);
      showToast(`"${nombre}" añadido (${uds} uds)`);
    } catch {
      showToast('Error guardando producto', 'error');
    }
  };

  const abrirModalEditarProducto = (prod) => {
    setEditProdModal({
      ...prod,
      unidadesCompradas: String(Math.max(1, safeNum(prod.unidadesCompradas) || 1)),
      precioCompra: String(safeNum(prod.precioCompra)),
      precioVentaObjetivo: String(safeNum(prod.precioVentaObjetivo)),
      tallasText: stringifySizesMap(prod.tallas),
      tituloVinted: getProdTitle(prod),
      descripcionVinted: getProdDesc(prod)
    });
  };

  const guardarEdicionProducto = async (e) => {
    e.preventDefault();
    if (!editProdModal) return;
    const vendidas = safeNum(editProdModal.unidadesVendidas);
    const compradas = parseInt(editProdModal.unidadesCompradas, 10);
    if (!Number.isFinite(compradas) || compradas < 1) {
      showToast('Unidades compradas mínimas: 1', 'error');
      return;
    }
    if (compradas < vendidas) {
      showToast(`Ya hay ${vendidas} uds vendidas, no puedes bajar de ${vendidas}`, 'error');
      return;
    }

    const parsedSizes = parseSizesInput(editProdModal.tallasText);
    const hasSizes = Object.keys(parsedSizes).length > 0;
    const pCompra = Math.max(0, parseFloat(editProdModal.precioCompra) || 0);
    const pVenta = Math.max(0, parseFloat(editProdModal.precioVentaObjetivo) || 0);
    const nombre = (editProdModal.nombre || '').trim();

    try {
      await updateDoc(doc(db, 'productos', editProdModal.id), {
        nombre,
        foto: editProdModal.foto || '',
        unidadesCompradas: compradas,
        tallas: hasSizes ? parsedSizes : null,
        tituloVinted: (editProdModal.tituloVinted || '').trim(),
        descripcionVinted: (editProdModal.descripcionVinted || '').trim(),
        precioCompra: pCompra,
        precioVentaObjetivo: pVenta
      });

      const ventasProd = ventas.filter((v) => v.productoId === editProdModal.id);
      for (const v of ventasProd) {
        await updateDoc(doc(db, 'ventas', v.id), {
          productoNombre: nombre,
          precioCompra: pCompra,
          beneficioBruto: safeNum(v.precioVentaReal) - pCompra
        });
      }

      await registrarLog('Editar Producto', `"${nombre}" (${compradas} uds compradas)`);
      setEditProdModal(null);
      showToast('Artículo actualizado');
    } catch {
      showToast('Error al editar artículo', 'error');
    }
  };

  const marcarResubidoHoy = async (prod) => {
    try {
      await updateDoc(doc(db, 'productos', prod.id), { lastRelistAt: Date.now() });
      showToast(`"${prod.nombre}" marcado resubido hoy`);
    } catch {
      showToast('Error actualizando resubida', 'error');
    }
  };

  const abrirModalVenta = (prod) => {
    setVentaModalProd(prod);
    setPrecioVentaReal(String(prod.precioVentaObjetivo ?? ''));
    if (hasConfiguredSizes(prod)) {
      const avail = Object.entries(prod.tallas).find(([, q]) => safeNum(q) > 0);
      setTallaVenta(avail ? avail[0] : '');
    } else {
      setTallaVenta('');
    }
    const prop = cuentas.find((c) => c.estado === 'Abierta' && c.responsable === activePartner);
    const fallback = prop || cuentas.find((c) => c.estado === 'Abierta');
    setCuentaVentaId(fallback ? fallback.id : '');
  };

  const confirmarVenta = async (e) => {
    e.preventDefault();
    if (!ventaModalProd) return;
    const precio = parseFloat(precioVentaReal);
    if (isNaN(precio) || precio < 0) return;

    const usaTallas = hasConfiguredSizes(ventaModalProd);
    const conStock = usaTallas
      ? Object.entries(ventaModalProd.tallas).filter(([, q]) => safeNum(q) > 0)
      : [];
    if (usaTallas && conStock.length > 0 && !tallaVenta) {
      showToast('Elige la talla vendida', 'error');
      return;
    }

    const coste = safeNum(ventaModalProd.precioCompra);
    const cuentaObj = cuentas.find((c) => c.id === cuentaVentaId);
    const cuentaNombre = cuentaObj
      ? cuentaObj.usuarioVinted
        ? `@${cuentaObj.usuarioVinted}`
        : cuentaObj.dispositivo
      : 'Sin cuenta';

    const prevVentas = ventas.filter((v) => v.productoId === ventaModalProd.id);
    const sumPrev = prevVentas.reduce((a, v) => a + safeNum(v.precioVentaReal), 0);
    const upd = {
      unidadesVendidas: Math.max(safeNum(ventaModalProd.unidadesVendidas) + 1, prevVentas.length + 1),
      ingresadoReal: Math.max(0, sumPrev + precio)
    };

    if (usaTallas && tallaVenta) {
      upd.tallas = {
        ...ventaModalProd.tallas,
        [tallaVenta]: Math.max(0, safeNum(ventaModalProd.tallas[tallaVenta]) - 1)
      };
    }

    const now = new Date();
    try {
      await updateDoc(doc(db, 'productos', ventaModalProd.id), upd);
      await addDoc(collection(db, 'ventas'), {
        productoId: ventaModalProd.id,
        productoNombre: ventaModalProd.nombre,
        tallaVendida: tallaVenta || null,
        loteId: ventaModalProd.loteId,
        precioCompra: coste,
        precioVentaReal: precio,
        beneficioBruto: precio - coste,
        cuentaId: cuentaObj ? cuentaObj.id : '',
        cuentaNombre,
        admin: activePartner,
        creadoPor: activePartner,
        fecha: toLocalYMD(now),
        fechaHora: now.toLocaleString('es-ES'),
        fechaMs: now.getTime()
      });
      await registrarLog(
        'Venta',
        `1x "${ventaModalProd.nombre}"${tallaVenta ? ` (${tallaVenta})` : ''} por ${fmt(precio)}`
      );
      setVentaModalProd(null);
      showToast(`Venta registrada: ${fmt(precio)}`);
    } catch {
      showToast('Error al registrar venta', 'error');
    }
  };

  const abrirModalEditarVenta = (v) => {
    const fYMD =
      typeof v.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.fecha)
        ? v.fecha
        : toLocalYMD(parseVentaDate(v));
    setEditVentaModal({
      id: v.id,
      productoId: v.productoId,
      productoNombre: v.productoNombre,
      precioAnterior: safeNum(v.precioVentaReal),
      precioVentaReal: String(safeNum(v.precioVentaReal)),
      precioCompra: safeNum(v.precioCompra),
      cuentaId: v.cuentaId || '',
      tallaAnterior: v.tallaVendida || '',
      tallaVendida: v.tallaVendida || '',
      fechaAnterior: fYMD,
      fecha: fYMD,
      fechaMsOriginal: safeNum(v.fechaMs)
    });
  };

  const guardarEdicionVenta = async (e) => {
    e.preventDefault();
    if (!editVentaModal) return;
    const nuevoPrecio = parseFloat(editVentaModal.precioVentaReal);
    if (!Number.isFinite(nuevoPrecio) || nuevoPrecio < 0) return;

    const prod = productos.find((p) => p.id === editVentaModal.productoId) || null;
    const coste = prod ? safeNum(prod.precioCompra) : safeNum(editVentaModal.precioCompra);
    const cuentaObj = cuentas.find((c) => c.id === editVentaModal.cuentaId) || null;
    const cuentaNombre = cuentaObj
      ? cuentaObj.usuarioVinted
        ? `@${cuentaObj.usuarioVinted}`
        : cuentaObj.dispositivo
      : 'Sin cuenta';

    const tAnt = (editVentaModal.tallaAnterior || '').trim();
    const tNueva = (editVentaModal.tallaVendida || '').trim();
    let nextTallas = null;

    if (prod && hasConfiguredSizes(prod) && tAnt !== tNueva) {
      const copy = { ...prod.tallas };
      if (tNueva && safeNum(copy[tNueva]) <= 0) {
        showToast(`Talla ${tNueva} sin unidades disponibles`, 'error');
        return;
      }
      if (tAnt) copy[tAnt] = safeNum(copy[tAnt]) + 1;
      if (tNueva) copy[tNueva] = Math.max(0, safeNum(copy[tNueva]) - 1);
      nextTallas = copy;
    }

    const nuevaFecha = editVentaModal.fecha || editVentaModal.fechaAnterior;
    let nuevoMs = editVentaModal.fechaMsOriginal || Date.now();
    if (nuevaFecha !== editVentaModal.fechaAnterior) {
      const d = new Date(`${nuevaFecha}T12:00:00`);
      if (!isNaN(d.getTime())) nuevoMs = d.getTime();
    }

    try {
      await updateDoc(doc(db, 'ventas', editVentaModal.id), {
        precioVentaReal: nuevoPrecio,
        precioCompra: coste,
        beneficioBruto: nuevoPrecio - coste,
        cuentaId: cuentaObj ? cuentaObj.id : '',
        cuentaNombre,
        tallaVendida: tNueva || null,
        fecha: nuevaFecha,
        fechaMs: nuevoMs
      });

      if (prod) {
        const todas = ventas.filter((v) => v.productoId === prod.id);
        const recalc = todas.reduce(
          (acc, v) => acc + (v.id === editVentaModal.id ? nuevoPrecio : safeNum(v.precioVentaReal)),
          0
        );
        const pUpd = { ingresadoReal: Math.max(0, recalc) };
        if (nextTallas) pUpd.tallas = nextTallas;
        await updateDoc(doc(db, 'productos', prod.id), pUpd);
      }

      await registrarLog(
        'Editar Venta',
        `"${editVentaModal.productoNombre}": ${fmt(editVentaModal.precioAnterior)} → ${fmt(nuevoPrecio)}`
      );
      setEditVentaModal(null);
      showToast(`Venta actualizada a ${fmt(nuevoPrecio)}`);
    } catch {
      showToast('Error editando venta', 'error');
    }
  };

  const anularVenta = (v) => {
    setConfirmModal({
      title: '¿Anular esta venta?',
      message: `Se restarán ${fmt(v.precioVentaReal)} y volverá 1 ud al stock disponible.`,
      onConfirm: async () => {
        const prod = productos.find((p) => p.id === v.productoId);
        if (prod) {
          const rest = ventas.filter((x) => x.productoId === prod.id && x.id !== v.id);
          const sumRest = rest.reduce((a, x) => a + safeNum(x.precioVentaReal), 0);
          const pUpd = {
            unidadesVendidas: Math.max(0, safeNum(prod.unidadesVendidas) - 1),
            ingresadoReal: Math.max(0, sumRest)
          };
          if (v.tallaVendida && prod.tallas && typeof prod.tallas === 'object') {
            pUpd.tallas = {
              ...prod.tallas,
              [v.tallaVendida]: safeNum(prod.tallas[v.tallaVendida]) + 1
            };
          }
          await updateDoc(doc(db, 'productos', prod.id), pUpd);
        }
        await deleteDoc(doc(db, 'ventas', v.id));
        await registrarLog('Anular Venta', `"${v.productoNombre}" (${fmt(v.precioVentaReal)})`);
        showToast('Venta anulada y stock devuelto');
      }
    });
  };

  // ==========================================================================
  // GENERAL EXPENSES (`gastos_generales`) & MULTICUENTAS
  // ==========================================================================
  const agregarGastoGeneral = async (e) => {
    e.preventDefault();
    const imp = parseFloat(gastoGenForm.importe);
    if (!gastoGenForm.concepto.trim() || isNaN(imp) || imp <= 0) return;
    const fStr = gastoGenForm.fecha || toLocalYMD();
    try {
      await addDoc(collection(db, 'gastos_generales'), {
        concepto: gastoGenForm.concepto.trim(),
        categoria: gastoGenForm.categoria,
        importe: imp,
        pagadoPor: gastoGenForm.pagadoPor,
        registradoPor: activePartner,
        fecha: fStr,
        fechaMs: new Date(`${fStr}T12:00:00`).getTime() || Date.now(),
        createdAt: Date.now()
      });
      await registrarLog('Gasto a Parte', `${gastoGenForm.concepto} (${fmt(imp)}) · ${gastoGenForm.pagadoPor}`);
      setGastoGenForm((p) => ({ ...p, concepto: '', importe: '' }));
      showToast('Gasto registrado');
    } catch {
      showToast('Error guardando gasto', 'error');
    }
  };

  const guardarEdicionGastoGen = async (e) => {
    e.preventDefault();
    if (!editGastoGenModal) return;
    const imp = parseFloat(editGastoGenModal.importe);
    if (!editGastoGenModal.concepto?.trim() || isNaN(imp) || imp <= 0) return;
    const fStr = editGastoGenModal.fecha || toLocalYMD();
    try {
      await updateDoc(doc(db, 'gastos_generales', editGastoGenModal.id), {
        concepto: editGastoGenModal.concepto.trim(),
        categoria: editGastoGenModal.categoria,
        importe: imp,
        pagadoPor: editGastoGenModal.pagadoPor,
        fecha: fStr,
        fechaMs: new Date(`${fStr}T12:00:00`).getTime() || Date.now()
      });
      setEditGastoGenModal(null);
      showToast('Gasto actualizado');
    } catch {
      showToast('Error editando gasto', 'error');
    }
  };

  const guardarCuenta = async (e) => {
    e.preventDefault();
    const payload = {
      ...cuentaForm,
      usuarioVinted: (cuentaForm.usuarioVinted || '').trim().replace(/^@/, '')
    };
    try {
      if (editingCuentaId) {
        const { id: _i, ...clean } = payload;
        await updateDoc(doc(db, 'cuentas', editingCuentaId), clean);
        showToast('Multicuenta actualizada');
      } else {
        await addDoc(collection(db, 'cuentas'), { ...payload, createdAt: Date.now() });
        showToast('Multicuenta añadida');
      }
      setShowCuentaForm(false);
      setEditingCuentaId(null);
    } catch {
      showToast('Error en multicuenta', 'error');
    }
  };

  const copiarTexto = async (key, txt, label = 'Copiado') => {
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(String(txt));
    } catch {}
    setCopiedKey(key);
    showToast(`${label} copiado`);
    setTimeout(() => setCopiedKey((k) => (k === key ? '' : k)), 1600);
  };

  // ==========================================================================
  // 4. FINANCIAL & ANALYTICS ENGINE
  // ==========================================================================
  const validLoteIds = useMemo(() => new Set(lotes.map((l) => l.id)), [lotes]);
  const activeProductos = useMemo(
    () => productos.filter((p) => validLoteIds.has(p.loteId)),
    [productos, validLoteIds]
  );
  const activeVentas = useMemo(
    () => ventas.filter((v) => validLoteIds.has(v.loteId)),
    [ventas, validLoteIds]
  );
  const orphanVentas = useMemo(
    () => (syncReady ? ventas.filter((v) => !validLoteIds.has(v.loteId)) : []),
    [ventas, validLoteIds, syncReady]
  );

  const salesSumByProduct = useMemo(() => {
    const m = {};
    activeVentas.forEach((v) => {
      if (v.productoId) m[v.productoId] = (m[v.productoId] || 0) + safeNum(v.precioVentaReal);
    });
    return m;
  }, [activeVentas]);

  const lastSaleMsByProduct = useMemo(() => {
    const m = {};
    activeVentas.forEach((v) => {
      const ms = safeNum(v.fechaMs);
      if (v.productoId && ms > (m[v.productoId] || 0)) m[v.productoId] = ms;
    });
    return m;
  }, [activeVentas]);

  const getStagnantInfo = (p) => {
    const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
    if (disp <= 0) return { isStagnant: false, days: 0 };
    const ref = Math.max(
      lastSaleMsByProduct[p.id] || 0,
      safeNum(p.lastRelistAt),
      safeNum(p.createdAt)
    );
    if (!ref) return { isStagnant: false, days: 0 };
    const days = Math.max(0, Math.floor((Date.now() - ref) / DAY_MS));
    return { isStagnant: days >= STAGNANT_DAYS, days };
  };

  const calcularMetricas = (subsetLotes, extraGastos = 0) => {
    const ids = new Set(subsetLotes.map((l) => l.id));
    const prods = activeProductos.filter((p) => ids.has(p.loteId));
    const vts = activeVentas.filter((v) => ids.has(v.loteId));

    const costePrendas = prods.reduce(
      (a, p) => a + safeNum(p.precioCompra) * safeNum(p.unidadesCompradas),
      0
    );
    const envioProv = subsetLotes.reduce((a, l) => a + getLotShipping(l), 0);
    const destacadosAntiguos = subsetLotes.reduce((a, l) => a + safeNum(l.gastoDestacados), 0);
    const inversionLotes = costePrendas + envioProv + destacadosAntiguos;
    const inversionTotal = inversionLotes + safeNum(extraGastos);

    const udsCompradas = prods.reduce((a, p) => a + safeNum(p.unidadesCompradas), 0);
    const udsVendidas = prods.reduce((a, p) => a + safeNum(p.unidadesVendidas), 0);
    const stockDisponible = Math.max(0, udsCompradas - udsVendidas);
    const valorStock = prods.reduce((a, p) => {
      const d = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
      return a + d * safeNum(p.precioVentaObjetivo);
    }, 0);

    const recoleccion = vts.reduce((a, v) => a + safeNum(v.precioVentaReal), 0);
    const netoReal = recoleccion - inversionTotal;
    const limpioPositivo = Math.max(0, netoReal);
    const potencial100 = recoleccion + valorStock - inversionTotal;

    return {
      numLotes: subsetLotes.length,
      costePrendas,
      envioProv,
      inversionLotes,
      inversionTotal,
      udsCompradas,
      udsVendidas,
      stockDisponible,
      recoleccion,
      netoReal,
      limpioPositivo,
      potencial100,
      pctRecup: calcPct(recoleccion, inversionTotal)
    };
  };

  const resumenGastosGen = useMemo(() => {
    let total = 0, esteban = 0, miguel = 0;
    let destacados = 0, moviles = 0, embalaje = 0, otros = 0;
    gastosGenerales.forEach((g) => {
      const imp = safeNum(g.importe);
      const cat = g.categoria || '';
      total += imp;
      if (g.pagadoPor === 'Esteban') esteban += imp;
      else if (g.pagadoPor === 'Miguel') miguel += imp;
      else {
        esteban += imp / 2;
        miguel += imp / 2;
      }
      if (cat === 'Destacados Vinted') destacados += imp;
      else if (cat.includes('Móviles') || cat.includes('SIM')) moviles += imp;
      else if (cat.includes('Embalaje')) embalaje += imp;
      else otros += imp;
    });
    return { total, esteban, miguel, destacados, moviles, embalaje, otros };
  }, [gastosGenerales]);

  const lotesEsteban = useMemo(() => lotes.filter((l) => getLotOwner(l) === 'Esteban'), [lotes]);
  const lotesMiguel = useMemo(() => lotes.filter((l) => getLotOwner(l) === 'Miguel'), [lotes]);
  const lotesSinAsignar = useMemo(() => lotes.filter((l) => !getLotOwner(l)), [lotes]);

  const misLotes = activePartner === 'Esteban' ? lotesEsteban : lotesMiguel;
  const misLotesActivos = misLotes.filter((l) => !l.archivado);
  const misLotesArchivados = misLotes.filter((l) => Boolean(l.archivado));
  const misLotesVisibles = loteSubTab === 'activos' ? misLotesActivos : misLotesArchivados;

  const misMetricas = useMemo(
    () => calcularMetricas(misLotes, 0),
    [misLotes, activeProductos, activeVentas]
  );
  const cajaEsteban = useMemo(
    () => calcularMetricas(lotesEsteban, resumenGastosGen.esteban),
    [lotesEsteban, activeProductos, activeVentas, resumenGastosGen.esteban]
  );
  const cajaMiguel = useMemo(
    () => calcularMetricas(lotesMiguel, resumenGastosGen.miguel),
    [lotesMiguel, activeProductos, activeVentas, resumenGastosGen.miguel]
  );
  const cajaGlobal = useMemo(
    () => calcularMetricas(lotes, resumenGastosGen.total),
    [lotes, activeProductos, activeVentas, resumenGastosGen.total]
  );
  const loteAbiertoMetrics = useMemo(
    () => (selectedLote ? calcularMetricas([selectedLote], 0) : null),
    [selectedLote, activeProductos, activeVentas]
  );

  const productosLote = useMemo(() => {
    if (!selectedLote) return [];
    return activeProductos
      .filter((p) => p.loteId === selectedLote.id)
      .map((p) => {
        const st = getStagnantInfo(p);
        const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
        const ing = Object.prototype.hasOwnProperty.call(salesSumByProduct, p.id)
          ? salesSumByProduct[p.id]
          : safeNum(p.ingresadoReal);
        const ben = ing - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);
        return { ...p, disp, ingresadoReal: ing, benReal: ben, ...st };
      });
  }, [selectedLote, activeProductos, salesSumByProduct, lastSaleMsByProduct]);

  const productosFiltrados = useMemo(
    () =>
      productosLote.filter(
        (p) =>
          (p.nombre || '').toLowerCase().includes(searchQuery.trim().toLowerCase()) &&
          (onlyStagnant ? p.isStagnant : true)
      ),
    [productosLote, searchQuery, onlyStagnant]
  );

  // Evolution Chart Data (Semanal / Mensual / Anual)
  const chartEvolucion = useMemo(() => {
    const now = new Date();
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    if (evolucionPeriodo === 'semanal' || evolucionPeriodo === 'mensual') {
      const span = evolucionPeriodo === 'semanal' ? 7 : 30;
      const pts = [];
      const map = {};
      for (let i = span - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const k = toLocalYMD(d);
        const etiqueta =
          span === 7
            ? `${dias[d.getDay()]} ${d.getDate()}`
            : `${String(d.getDate()).padStart(2, '0')} ${meses[d.getMonth()]}`;
        const obj = { etiqueta, recoleccion: 0, beneficio: 0 };
        pts.push(obj);
        map[k] = obj;
      }
      activeVentas.forEach((v) => {
        const k = toLocalYMD(parseVentaDate(v));
        if (map[k]) {
          map[k].recoleccion += safeNum(v.precioVentaReal);
          map[k].beneficio += safeNum(v.beneficioBruto);
        }
      });
      return pts;
    }

    const yr = now.getFullYear();
    const pts = meses.map((m) => ({ etiqueta: m, recoleccion: 0, beneficio: 0 }));
    activeVentas.forEach((v) => {
      const d = parseVentaDate(v);
      if (d.getFullYear() === yr) {
        pts[d.getMonth()].recoleccion += safeNum(v.precioVentaReal);
        pts[d.getMonth()].beneficio += safeNum(v.beneficioBruto);
      }
    });
    return pts;
  }, [activeVentas, evolucionPeriodo]);

  const cuentasDAC7 = useMemo(
    () =>
      cuentas.map((c) => {
        const vts = activeVentas.filter((v) => v.cuentaId === c.id);
        const numVentas = vts.length;
        const euros = vts.reduce((a, v) => a + safeNum(v.precioVentaReal), 0);
        const ratio = c.tipo === 'Pro' ? 0 : Math.max((numVentas / 30) * 100, (euros / 2000) * 100);
        return { ...c, numVentas, euros, ratio };
      }),
    [cuentas, activeVentas]
  );

  const exportarCSV = () => {
    const head = 'Lote;Propietario;Articulo;Tallas;Compradas;Vendidas;Disp;CompraEUR;VentaObjEUR;IngresadoEUR';
    const rows = activeProductos.map((p) => {
      const l = lotes.find((x) => x.id === p.loteId);
      const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
      const ing = salesSumByProduct[p.id] ?? safeNum(p.ingresadoReal);
      return [
        `"${l?.nombre || ''}"`,
        getLotOwner(l) || '',
        `"${p.nombre || ''}"`,
        `"${stringifySizesMap(p.tallas)}"`,
        safeNum(p.unidadesCompradas),
        safeNum(p.unidadesVendidas),
        disp,
        safeNum(p.precioCompra).toFixed(2),
        safeNum(p.precioVentaObjetivo).toFixed(2),
        ing.toFixed(2)
      ].join(';');
    });
    const blob = new Blob(['\uFEFF' + [head, ...rows].join('\r\n')], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vinted_Spatial_${toLocalYMD()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exportado');
  };

  // ==========================================================================
  // 5. SPATIAL BENTO DESIGN TOKENS (APPLE VISION-OS LIQUID GLASS)
  // ==========================================================================
  const ui = {
    page: darkMode ? 'bg-[#090b16] text-slate-100' : 'bg-[#eef2ff] text-slate-900',
    capsule: darkMode
      ? 'backdrop-blur-2xl bg-white/[0.05] border border-white/[0.12] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.65)]'
      : 'backdrop-blur-2xl bg-white/80 border border-indigo-200/80 shadow-lg shadow-indigo-500/5',
    bento: darkMode
      ? 'rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/[0.10] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_20px_42px_-16px_rgba(4,6,18,0.75)]'
      : 'rounded-3xl backdrop-blur-2xl bg-white/85 border border-indigo-100 shadow-md shadow-indigo-900/5',
    bentoHover: darkMode
      ? 'hover:bg-white/[0.065] hover:border-indigo-400/40 hover:-translate-y-0.5 transition-all duration-300'
      : 'hover:bg-white hover:border-indigo-300 hover:-translate-y-0.5 transition-all duration-300',
    tile: darkMode
      ? 'rounded-2xl bg-white/[0.035] border border-white/[0.08]'
      : 'rounded-2xl bg-indigo-50/70 border border-indigo-100',
    input: darkMode
      ? 'rounded-2xl bg-black/30 border border-white/[0.12] text-white placeholder-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/25 outline-none'
      : 'rounded-2xl bg-white border border-indigo-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none',
    btnPrimary:
      'rounded-2xl bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400 hover:brightness-110 text-white font-bold shadow-lg shadow-indigo-500/25 transition cursor-pointer',
    muted: darkMode ? 'text-slate-400' : 'text-slate-500',
    divider: darkMode ? 'border-white/[0.08]' : 'border-indigo-100'
  };

  const ambientOrbs = darkMode && (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      <div className="absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-indigo-600/20 blur-[140px]" />
      <div className="absolute top-1/3 -right-24 w-[440px] h-[440px] rounded-full bg-sky-500/15 blur-[140px]" />
      <div className="absolute -bottom-32 left-1/3 w-[480px] h-[480px] rounded-full bg-violet-600/15 blur-[150px]" />
    </div>
  );

  // ==========================================================================
  // LOCK SCREEN: SPATIAL BENTO PARTNER PORTAL
  // ==========================================================================
  if (!activePartner) {
    return (
      <div className={`min-h-screen relative flex items-center justify-center p-4 ${ui.page}`}>
        {ambientOrbs}
        <button
          onClick={toggleTheme}
          className={`fixed top-5 right-5 p-3 rounded-2xl z-20 cursor-pointer ${ui.capsule}`}
        >
          {darkMode ? <Sun size={18} className="text-amber-300" /> : <Moon size={18} />}
        </button>

        <div className={`w-full max-w-md p-8 relative z-10 ${ui.bento}`}>
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-14 h-14 rounded-3xl bg-gradient-to-tr from-indigo-500 via-violet-500 to-sky-400 flex items-center justify-center text-white font-black text-2xl shadow-xl shadow-indigo-500/30 mb-4">
              V
            </div>
            <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-indigo-500/15 text-indigo-300 border border-indigo-400/30 mb-2">
              Spatial Bento Edition
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">Vinted Control</h1>
            <p className={`text-xs mt-1 ${ui.muted}`}>
              Selecciona tu perfil de socio para entrar al espacio sincronizado
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-6">
            {[
              { id: 'miguel', name: 'Miguel', badge: 'M', color: 'sky' },
              { id: 'esteban', name: 'Esteban', badge: 'E', color: 'indigo' }
            ].map((s) => {
              const active = loginUsername.trim().toLowerCase() === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setLoginUsername(s.id);
                    setLoginError('');
                  }}
                  className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-indigo-500/20 border-indigo-400 shadow-lg shadow-indigo-500/15'
                      : `${ui.tile} opacity-75 hover:opacity-100`
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`w-8 h-8 rounded-xl font-black text-xs text-white flex items-center justify-center ${
                        s.color === 'sky' ? 'bg-sky-500' : 'bg-indigo-500'
                      }`}
                    >
                      {s.badge}
                    </span>
                    {active && <CheckCircle2 size={16} className="text-indigo-300" />}
                  </div>
                  <p className="font-bold text-sm">{s.name}</p>
                  <p className={`text-[10px] ${ui.muted}`}>Socio 50/50</p>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className={`block text-[11px] font-semibold mb-1.5 ${ui.muted}`}>Usuario</label>
              <input
                type="text"
                required
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className={`w-full px-4 py-3 text-sm font-semibold ${ui.input}`}
              />
            </div>

            <div>
              <label className={`block text-[11px] font-semibold mb-1.5 ${ui.muted}`}>
                Contraseña
              </label>
              <div className="relative">
                <input
                  type={showLoginPass ? 'text' : 'password'}
                  required
                  placeholder="••••••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className={`w-full px-4 pr-11 py-3 text-sm font-semibold ${ui.input}`}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass(!showLoginPass)}
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 ${ui.muted} cursor-pointer`}
                >
                  {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle size={15} /> {loginError}
              </div>
            )}

            <button type="submit" className={`w-full py-3.5 text-sm flex items-center justify-center gap-2 ${ui.btnPrimary}`}>
              <span>Entrar como {loginUsername.trim().toLowerCase() === 'esteban' ? 'Esteban' : 'Miguel'}</span>
              <ChevronRight size={16} />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // UNLOCKED WORKSPACE: TOP FLOATING CAPSULE + BENTO VIEWS + MOBILE DOCK
  // ==========================================================================
  const navItems = [
    { id: 'mis-lotes', label: 'Mis Lotes', icon: FolderKanban },
    { id: 'caja', label: 'La Caja', icon: LayoutDashboard },
    { id: 'cuentas', label: 'Multicuentas', icon: Smartphone },
    { id: 'admin', label: 'Admin', icon: ShieldCheck }
  ];

  const prodForEditSale = editVentaModal
    ? productos.find((p) => p.id === editVentaModal.productoId) || null
    : null;

  return (
    <div className={`min-h-screen relative pb-24 md:pb-12 transition-colors ${ui.page}`}>
      {ambientOrbs}

      {toast && (
        <div
          className={`fixed bottom-24 md:bottom-6 right-5 z-50 px-4 py-3 rounded-2xl backdrop-blur-2xl border text-xs font-bold shadow-2xl flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-400/40 text-rose-200'
              : 'bg-indigo-950/90 border-indigo-400/40 text-white'
          }`}
        >
          <CheckCircle2 size={15} className="text-sky-400" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* TOP SPATIAL GLASS CAPSULE */}
      <header className="sticky top-3 z-30 max-w-7xl mx-auto px-4 sm:px-6 pt-2">
        <div className={`rounded-3xl px-4 sm:px-6 py-3 flex items-center justify-between gap-3 ${ui.capsule}`}>
          <button
            onClick={() => {
              setActiveTab('mis-lotes');
              setSelectedLoteId(null);
            }}
            className="flex items-center gap-3 cursor-pointer text-left"
          >
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-indigo-500 via-violet-500 to-sky-400 flex items-center justify-center text-white font-black text-sm shadow-md">
              V
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight">Vinted Control</span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                  ● Sync
                </span>
              </div>
              <p className={`text-[11px] leading-none mt-0.5 ${ui.muted}`}>Spatial Bento · {activePartner}</p>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-black/20 border border-white/[0.07]">
            {navItems.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveTab(t.id);
                    if (t.id !== 'mis-lotes') setSelectedLoteId(null);
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-indigo-500 to-sky-400 text-white shadow-md shadow-indigo-500/25'
                      : `${ui.muted} hover:text-current`
                  }`}
                >
                  <Icon size={15} /> {t.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <PartnerBadge partner={activePartner} />
            <button onClick={toggleTheme} className={`p-2 rounded-xl ${ui.tile} cursor-pointer`}>
              {darkMode ? <Sun size={16} className="text-amber-300" /> : <Moon size={16} />}
            </button>
            <button
              onClick={handleLogout}
              className={`p-2 rounded-xl ${ui.tile} text-rose-400 hover:bg-rose-500/15 cursor-pointer`}
              title="Cerrar sesión"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {fbError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4 relative z-10">
          <div className="p-4 rounded-3xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs flex items-center justify-between">
            <span>{fbError}</span>
            <button onClick={initConnection} className="px-3 py-1.5 rounded-xl bg-amber-400 text-black font-bold cursor-pointer">
              Reintentar
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 relative z-10">
        {/* ==================================================================
            VIEW 1A: MIS LOTES (INDIVIDUAL BENTO OVERVIEW)
           ================================================================== */}
        {activeTab === 'mis-lotes' && !selectedLote && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`p-5 ${ui.bento}`}>
                <span className={`text-xs font-semibold ${ui.muted}`}>Mi Inversión</span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">{fmt(misMetricas.inversionTotal)}</p>
                <span className={`text-[11px] ${ui.muted}`}>{misLotes.length} lotes propios</span>
              </div>
              <div className={`p-5 ${ui.bento}`}>
                <span className={`text-xs font-semibold ${ui.muted}`}>Mi Recolección</span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-sky-400">{fmt(misMetricas.recoleccion)}</p>
                <span className={`text-[11px] ${ui.muted}`}>{misMetricas.udsVendidas} ventas cerradas</span>
              </div>
              <div className={`p-5 ${ui.bento}`}>
                <span className={`text-xs font-semibold ${ui.muted}`}>Mi Beneficio Limpio</span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-emerald-400">
                  {fmt(misMetricas.limpioPositivo)}
                </p>
                <span className={`text-[11px] ${ui.muted}`}>Potencial 100%: {fmt(misMetricas.potencial100)}</span>
              </div>
              <div className={`p-5 ${ui.bento}`}>
                <span className={`text-xs font-semibold ${ui.muted}`}>Stock Disponible</span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">
                  {misMetricas.stockDisponible}{' '}
                  <span className={`text-sm font-normal ${ui.muted}`}>/ {misMetricas.udsCompradas}</span>
                </p>
                <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-sky-400"
                    style={{ width: `${misMetricas.pctRecup}%` }}
                  />
                </div>
              </div>
            </div>

            {lotesSinAsignar.length > 0 && (
              <div className="p-4 rounded-3xl bg-amber-500/15 border border-amber-400/30 space-y-2">
                <p className="text-xs font-bold text-amber-200">
                  Lotes antiguos sin socio asignado ({lotesSinAsignar.length})
                </p>
                {lotesSinAsignar.map((l) => (
                  <div key={l.id} className={`p-3 flex items-center justify-between text-xs ${ui.tile}`}>
                    <span className="font-bold">{l.nombre}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => asignarSocioALote(l, 'Miguel')}
                        className="px-3 py-1 rounded-xl bg-sky-500/20 text-sky-300 font-bold cursor-pointer"
                      >
                        Asignar Miguel
                      </button>
                      <button
                        onClick={() => asignarSocioALote(l, 'Esteban')}
                        className="px-3 py-1 rounded-xl bg-indigo-500/20 text-indigo-300 font-bold cursor-pointer"
                      >
                        Asignar Esteban
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={crearLote} className={`p-5 flex flex-col sm:flex-row gap-3 ${ui.bento}`}>
              <input
                type="text"
                placeholder={`Nuevo lote de ${activePartner} (ej. Lote #04 Sneakers Invierno)...`}
                value={nuevoLoteNombre}
                onChange={(e) => setNuevoLoteNombre(e.target.value)}
                className={`flex-1 px-4 py-3 text-sm ${ui.input}`}
              />
              <button type="submit" className={`px-6 py-3 text-sm flex items-center justify-center gap-2 ${ui.btnPrimary}`}>
                <Plus size={17} /> Crear Lote
              </button>
            </form>

            <div className="flex items-center gap-2">
              {[
                { id: 'activos', label: `Activos (${misLotesActivos.length})` },
                { id: 'archivados', label: `Archivados (${misLotesArchivados.length})` }
              ].map((st) => (
                <button
                  key={st.id}
                  onClick={() => setLoteSubTab(st.id)}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                    loteSubTab === st.id
                      ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/25'
                      : `${ui.tile} ${ui.muted}`
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {misLotesVisibles.length === 0 ? (
              <div className={`p-12 text-center ${ui.bento}`}>
                <ShoppingBag size={28} className="mx-auto mb-3 text-indigo-400" />
                <p className="font-bold text-sm">No hay lotes en esta bandeja</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {misLotesVisibles.map((l) => {
                  const m = calcularMetricas([l], 0);
                  const stagCount = activeProductos
                    .filter((p) => p.loteId === l.id)
                    .filter((p) => getStagnantInfo(p).isStagnant).length;

                  return (
                    <div
                      key={l.id}
                      onClick={() => setSelectedLoteId(l.id)}
                      className={`p-5 cursor-pointer flex flex-col justify-between gap-4 ${ui.bento} ${ui.bentoHover}`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-1.5">
                            <PartnerBadge partner={getLotOwner(l)} compact />
                            {stagCount > 0 && !l.archivado && (
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                                🕒 {stagCount} +12d
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={(e) => toggleArchivarLote(l, e)}
                              className={`p-1.5 rounded-xl ${ui.tile} ${ui.muted} hover:text-indigo-300 cursor-pointer`}
                              title={l.archivado ? 'Restaurar' : 'Archivar'}
                            >
                              {l.archivado ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                eliminarLote(l);
                              }}
                              className={`p-1.5 rounded-xl ${ui.tile} ${ui.muted} hover:text-rose-400 cursor-pointer`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <h3 className="font-extrabold text-base truncate">{l.nombre}</h3>
                        <p className={`text-xs mt-0.5 ${ui.muted}`}>
                          {m.stockDisponible} disp. de {m.udsCompradas} uds
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className={`p-2.5 ${ui.tile}`}>
                          <span className={`text-[10px] block ${ui.muted}`}>Inversión</span>
                          <span className="font-bold tabular-nums">{fmt(m.inversionTotal)}</span>
                        </div>
                        <div className={`p-2.5 ${ui.tile}`}>
                          <span className={`text-[10px] block ${ui.muted}`}>Caja</span>
                          <span className="font-bold text-sky-400 tabular-nums">{fmt(m.recoleccion)}</span>
                        </div>
                        <div className={`p-2.5 ${ui.tile}`}>
                          <span className={`text-[10px] block ${ui.muted}`}>Limpio</span>
                          <span className="font-bold text-emerald-400 tabular-nums">{fmt(m.limpioPositivo)}</span>
                        </div>
                      </div>

                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 via-violet-400 to-sky-400"
                          style={{ width: `${m.pctRecup}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================
            VIEW 1B: INSIDE A LOT (PRODUCTS, SIZES, STAGNANT BADGE & SALES)
           ================================================================== */}
        {activeTab === 'mis-lotes' && selectedLote && loteAbiertoMetrics && (
          <div className="space-y-5">
            <div className={`p-5 flex flex-wrap items-center justify-between gap-3 ${ui.bento}`}>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedLoteId(null)}
                  className={`px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer ${ui.tile}`}
                >
                  <ArrowLeft size={14} /> Volver
                </button>
                <div>
                  <h2 className="text-lg font-extrabold">{selectedLote.nombre}</h2>
                  <p className={`text-xs ${ui.muted}`}>
                    Invertido: {fmt(loteAbiertoMetrics.inversionTotal)} · Recolectado:{' '}
                    <strong className="text-sky-400">{fmt(loteAbiertoMetrics.recoleccion)}</strong> · Limpio:{' '}
                    <strong className="text-emerald-400">{fmt(loteAbiertoMetrics.limpioPositivo)}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs ${ui.muted}`}>Envío Prov (€):</span>
                  <input
                    type="number"
                    step="0.01"
                    value={gastoEnvioInput}
                    onChange={(e) => setGastoEnvioInput(e.target.value)}
                    className={`w-24 px-3 py-1.5 text-xs font-bold ${ui.input}`}
                  />
                  <button
                    onClick={guardarEnvioLote}
                    className="px-3 py-1.5 rounded-xl bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Guardar
                  </button>
                </div>

                <select
                  value={getLotOwner(selectedLote) || activePartner}
                  onChange={(e) => asignarSocioALote(selectedLote, e.target.value)}
                  className={`px-3 py-1.5 text-xs font-bold ${ui.input}`}
                >
                  <option value="Miguel">Socio: Miguel</option>
                  <option value="Esteban">Socio: Esteban</option>
                </select>
              </div>
            </div>

            {/* Add Product Form */}
            <form onSubmit={agregarProducto} className={`p-5 space-y-3 ${ui.bento}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-300">+ Añadir Artículo al Lote</span>
                <button
                  type="button"
                  onClick={() => setShowTplFields(!showTplFields)}
                  className={`px-3 py-1 text-[11px] font-bold cursor-pointer ${ui.tile}`}
                >
                  {showTplFields ? 'Ocultar Plantilla Vinted' : '+ Plantilla Título/Descripción'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <label className={`lg:col-span-2 px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${ui.tile}`}>
                  <Upload size={14} className="text-indigo-400" />
                  <span className="truncate">{prodForm.foto ? 'Foto lista ✓' : 'Subir Foto'}</span>
                  <input type="file" accept="image/*" onChange={(e) => handleFotoUpload(e, false)} className="hidden" />
                </label>

                <input
                  type="text"
                  required
                  placeholder="Modelo (ej. Nike Vomero 5)"
                  value={prodForm.nombre}
                  onChange={(e) => setProdForm({ ...prodForm, nombre: e.target.value })}
                  className={`lg:col-span-3 px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <input
                  type="text"
                  placeholder="Tallas (ej. 41:2, 42:3)"
                  value={prodForm.tallasInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    const sum = sumSizesAvailable(parseSizesInput(val));
                    setProdForm((p) => ({
                      ...p,
                      tallasInput: val,
                      unidadesCompradas: sum > 0 ? String(sum) : p.unidadesCompradas
                    }));
                  }}
                  className={`lg:col-span-2 px-3 py-2.5 text-xs font-mono ${ui.input}`}
                />
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="Uds"
                  value={prodForm.unidadesCompradas}
                  onChange={(e) => setProdForm({ ...prodForm, unidadesCompradas: e.target.value })}
                  className={`lg:col-span-1 px-2.5 py-2.5 text-xs text-center font-bold ${ui.input}`}
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Compra €"
                  value={prodForm.precioCompra}
                  onChange={(e) => setProdForm({ ...prodForm, precioCompra: e.target.value })}
                  className={`lg:col-span-1 px-2.5 py-2.5 text-xs ${ui.input}`}
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Venta €"
                  value={prodForm.precioVenta}
                  onChange={(e) => setProdForm({ ...prodForm, precioVenta: e.target.value })}
                  className={`lg:col-span-1 px-2.5 py-2.5 text-xs ${ui.input}`}
                />
                <button type="submit" className={`lg:col-span-2 py-2.5 text-xs ${ui.btnPrimary}`}>
                  + Subir Stock
                </button>
              </div>

              {showTplFields && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <input
                    type="text"
                    placeholder="Título anuncio Vinted..."
                    value={prodForm.tituloVinted}
                    onChange={(e) => setProdForm({ ...prodForm, tituloVinted: e.target.value })}
                    className={`px-3.5 py-2 text-xs ${ui.input}`}
                  />
                  <input
                    type="text"
                    placeholder="Descripción base Vinted..."
                    value={prodForm.descripcionVinted}
                    onChange={(e) => setProdForm({ ...prodForm, descripcionVinted: e.target.value })}
                    className={`px-3.5 py-2 text-xs ${ui.input}`}
                  />
                </div>
              )}
            </form>

            {/* Stock Bento Container (Desktop Table + Mobile Cards) */}
            <div className={`overflow-hidden ${ui.bento}`}>
              <div className={`p-4 border-b ${ui.divider} flex flex-wrap items-center justify-between gap-2`}>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${ui.muted}`} />
                    <input
                      type="text"
                      placeholder="Filtrar artículo..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={`pl-8 pr-3 py-1.5 text-xs ${ui.input}`}
                    />
                  </div>
                  <button
                    onClick={() => setOnlyStagnant(!onlyStagnant)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      onlyStagnant ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40' : `${ui.tile} ${ui.muted}`
                    }`}
                  >
                    🕒 +12d Resubir ({productosLote.filter((p) => p.isStagnant).length})
                  </button>
                </div>
                <span className={`text-xs ${ui.muted}`}>{productosFiltrados.length} modelos</span>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`uppercase border-b ${ui.divider} ${ui.muted}`}>
                    <tr>
                      <th className="py-3 px-4">Artículo / Tallas</th>
                      <th className="py-3 px-3 text-right">Compra</th>
                      <th className="py-3 px-3 text-right">Objetivo</th>
                      <th className="py-3 px-3 text-center">Comp / Vend</th>
                      <th className="py-3 px-3 text-center">Disp</th>
                      <th className="py-3 px-3 text-right">Ingresado</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {productosFiltrados.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {p.foto ? (
                              <img
                                src={p.foto}
                                alt={p.nombre}
                                onClick={() => setPreviewPhoto({ url: p.foto, name: p.nombre })}
                                className="w-10 h-10 rounded-xl object-cover cursor-pointer border border-white/10"
                              />
                            ) : (
                              <div className={`w-10 h-10 flex items-center justify-center text-[10px] ${ui.tile}`}>
                                Foto
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm">{p.nombre}</span>
                                {p.isStagnant && (
                                  <button
                                    onClick={() => marcarResubidoHoy(p)}
                                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30 cursor-pointer"
                                    title="Clic para marcar como resubido hoy"
                                  >
                                    🕒 +{p.days}d · Resubir ↻
                                  </button>
                                )}
                              </div>
                              {hasConfiguredSizes(p) && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {Object.entries(p.tallas).map(([sz, q]) => (
                                    <span
                                      key={sz}
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                                        safeNum(q) > 0
                                          ? 'bg-indigo-500/20 text-indigo-200'
                                          : 'bg-white/5 text-slate-500 line-through'
                                      }`}
                                    >
                                      {sz}:{safeNum(q)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">{fmt(p.precioCompra)}</td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">{fmt(p.precioVentaObjetivo)}</td>
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => abrirModalEditarProducto(p)}
                            className="px-2 py-1 rounded-lg hover:bg-indigo-500/20 font-bold tabular-nums inline-flex items-center gap-1 cursor-pointer"
                          >
                            {p.unidadesCompradas} / {safeNum(p.unidadesVendidas)} <Edit3 size={11} className="text-indigo-400" />
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold ${
                              p.disp > 0 ? 'bg-sky-500/20 text-sky-300' : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {p.disp}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-sky-400 tabular-nums">
                          {fmt(p.ingresadoReal)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              disabled={p.disp <= 0}
                              onClick={() => abrirModalVenta(p)}
                              className={`px-3 py-1.5 text-xs ${
                                p.disp > 0 ? ui.btnPrimary : 'rounded-xl bg-white/5 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {p.disp > 0 ? 'Vender' : 'Agotado'}
                            </button>
                            <button
                              onClick={() =>
                                setTemplateModalProd({
                                  ...p,
                                  tituloVinted: getProdTitle(p),
                                  descripcionVinted: getProdDesc(p)
                                })
                              }
                              className={`p-1.5 ${ui.tile} cursor-pointer`}
                              title="Plantilla Vinted"
                            >
                              <FileText size={14} />
                            </button>
                            <button
                              onClick={() => abrirModalEditarProducto(p)}
                              className={`p-1.5 ${ui.tile} text-indigo-300 cursor-pointer`}
                              title="Editar unidades y precios"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={() =>
                                setConfirmModal({
                                  title: `¿Eliminar "${p.nombre}"?`,
                                  message: 'Se borrará el artículo y sus ventas asociadas.',
                                  onConfirm: async () => {
                                    for (const v of ventas.filter((x) => x.productoId === p.id)) {
                                      await deleteDoc(doc(db, 'ventas', v.id));
                                    }
                                    await deleteDoc(doc(db, 'productos', p.id));
                                    showToast('Artículo eliminado');
                                  }
                                })
                              }
                              className={`p-1.5 ${ui.tile} text-rose-400 cursor-pointer`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Vertical Cards */}
              <div className="md:hidden divide-y divide-white/[0.06]">
                {productosFiltrados.map((p) => (
                  <div key={p.id} className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm">{p.nombre}</p>
                        <p className={`text-xs ${ui.muted}`}>
                          Uds: {p.unidadesCompradas} comp · {p.disp} disp · Obj {fmt(p.precioVentaObjetivo)}
                        </p>
                      </div>
                      <button
                        disabled={p.disp <= 0}
                        onClick={() => abrirModalVenta(p)}
                        className={`px-4 py-2 text-xs ${p.disp > 0 ? ui.btnPrimary : 'rounded-xl bg-white/5 text-slate-500'}`}
                      >
                        {p.disp > 0 ? 'Vender' : 'Agotado'}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => abrirModalEditarProducto(p)}
                        className={`flex-1 py-1.5 text-xs font-bold flex items-center justify-center gap-1 ${ui.tile}`}
                      >
                        <Edit3 size={13} /> Editar Uds / Precio
                      </button>
                      <button
                        onClick={() =>
                          setTemplateModalProd({
                            ...p,
                            tituloVinted: getProdTitle(p),
                            descripcionVinted: getProdDesc(p)
                          })
                        }
                        className={`px-3 py-1.5 text-xs ${ui.tile}`}
                      >
                        <FileText size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Lot Sales History (Editable) */}
            {activeVentas.some((v) => v.loteId === selectedLote.id) && (
              <div className={`p-5 space-y-3 ${ui.bento}`}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Historial de Ventas del Lote
                </h3>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {activeVentas
                    .filter((v) => v.loteId === selectedLote.id)
                    .map((v) => (
                      <div key={v.id} className={`p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${ui.tile}`}>
                        <div>
                          <span className="font-bold">{v.productoNombre}</span>
                          {v.tallaVendida && <span className="ml-2 text-indigo-300 font-mono">Talla {v.tallaVendida}</span>}
                          <span className={`ml-2 ${ui.muted}`}>· {v.cuentaNombre} · {v.fecha}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sky-400 tabular-nums">{fmt(v.precioVentaReal)}</span>
                          <button
                            onClick={() => abrirModalEditarVenta(v)}
                            className="px-2.5 py-1 rounded-xl bg-indigo-500/20 text-indigo-200 font-bold cursor-pointer"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => anularVenta(v)}
                            className="px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-300 font-bold cursor-pointer"
                          >
                            Anular
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================
            VIEW 2: LA CAJA (GLOBAL SPATIAL BENTO DASHBOARD)
           ================================================================== */}
        {activeTab === 'caja' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`md:col-span-2 p-6 flex flex-col justify-between ${ui.bento}`}>
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                    La Caja · Consolidado Global
                  </span>
                  <span className="text-xs font-bold text-emerald-300">
                    {cajaGlobal.udsVendidas} ventas totales
                  </span>
                </div>
                <div className="my-5">
                  <p className={`text-xs ${ui.muted}`}>Beneficio Limpio Neto (descontando Gastos a Parte)</p>
                  <p className="text-4xl sm:text-5xl font-extrabold tracking-tight text-emerald-400 mt-1 tabular-nums">
                    {fmt(cajaGlobal.limpioPositivo)}
                  </p>
                  <p className={`text-xs mt-2 ${ui.muted}`}>
                    Recolectado Bruto: <strong className="text-sky-400">{fmt(cajaGlobal.recoleccion)}</strong> · Inversión Total:{' '}
                    <strong>{fmt(cajaGlobal.inversionTotal)}</strong>
                  </p>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className={ui.muted}>Amortización Global</span>
                    <span className="font-bold text-indigo-300">{cajaGlobal.pctRecup.toFixed(1)}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400"
                      style={{ width: `${cajaGlobal.pctRecup}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {[
                  { name: 'Cuenta de Miguel', m: cajaMiguel, badge: 'M', color: 'text-sky-400' },
                  { name: 'Cuenta de Esteban', m: cajaEsteban, badge: 'E', color: 'text-indigo-400' }
                ].map((s) => (
                  <div key={s.name} className={`p-5 flex-1 flex flex-col justify-between ${ui.bento}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{s.name}</span>
                      <PartnerBadge partner={s.badge === 'M' ? 'Miguel' : 'Esteban'} compact />
                    </div>
                    <div className="my-2">
                      <p className={`text-2xl font-extrabold tabular-nums ${s.color}`}>{fmt(s.m.recoleccion)}</p>
                      <p className="text-xs text-emerald-400 font-bold">Limpio: {fmt(s.m.limpioPositivo)}</p>
                    </div>
                    <span className={`text-[11px] ${ui.muted}`}>
                      Invertido: {fmt(s.m.inversionTotal)} · {s.m.numLotes} lotes
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Evolution AreaChart (Semanal / Mensual / Anual) */}
            <div className={`p-6 space-y-4 ${ui.bento}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Evolución de Recolección y Margen
                </span>
                <div className="flex gap-1 p-1 rounded-2xl bg-black/20 border border-white/10">
                  {['semanal', 'mensual', 'anual'].map((p) => (
                    <button
                      key={p}
                      onClick={() => setEvolucionPeriodo(p)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                        evolucionPeriodo === p ? 'bg-indigo-500 text-white' : ui.muted
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartEvolucion}>
                    <defs>
                      <linearGradient id="spRec" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="spBen" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="etiqueta" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f1326',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '16px',
                        fontSize: '12px'
                      }}
                    />
                    <Area type="monotone" dataKey="recoleccion" name="Recolectado (€)" stroke="#818cf8" strokeWidth={2.5} fill="url(#spRec)" />
                    <Area type="monotone" dataKey="beneficio" name="Margen (€)" stroke="#38bdf8" strokeWidth={2} fill="url(#spBen)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* GASTOS A PARTE (4 SPATIAL BENTO CATEGORY CARDS) */}
            <div className={`p-6 space-y-5 ${ui.bento}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold">Gastos a Parte (Destacados, Móviles y Operativa)</h3>
                  <p className={`text-xs ${ui.muted}`}>Se descuentan automáticamente del beneficio neto global</p>
                </div>
                <span className="text-lg font-extrabold text-rose-400 tabular-nums">
                  -{fmt(resumenGastosGen.total)}
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: '✨ Gastos al Destacar', val: resumenGastosGen.destacados, cat: 'Destacados Vinted' },
                  { label: '📱 Móviles y SIMs', val: resumenGastosGen.moviles, cat: 'Compra de Móviles / SIMs' },
                  { label: '📦 Embalaje y Envíos', val: resumenGastosGen.embalaje, cat: 'Embalaje y Envíos' },
                  { label: '⚙️ Otros', val: resumenGastosGen.otros, cat: 'Otros' }
                ].map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => setGastoGenForm((p) => ({ ...p, categoria: c.cat }))}
                    className={`p-4 text-left cursor-pointer transition ${ui.tile} hover:border-indigo-400/50`}
                  >
                    <span className="text-xs font-bold block">{c.label}</span>
                    <span className="text-lg font-extrabold text-rose-400 tabular-nums mt-1 block">
                      -{fmt(c.val)}
                    </span>
                  </button>
                ))}
              </div>

              <form onSubmit={agregarGastoGeneral} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Concepto (ej. Destacar armario / iPhone multicuenta)"
                  value={gastoGenForm.concepto}
                  onChange={(e) => setGastoGenForm({ ...gastoGenForm, concepto: e.target.value })}
                  className={`lg:col-span-4 px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <select
                  value={gastoGenForm.categoria}
                  onChange={(e) => setGastoGenForm({ ...gastoGenForm, categoria: e.target.value })}
                  className={`lg:col-span-3 px-3 py-2.5 text-xs font-bold ${ui.input}`}
                >
                  <option value="Destacados Vinted">✨ Gastos al Destacar</option>
                  <option value="Compra de Móviles / SIMs">📱 Móviles y SIMs</option>
                  <option value="Embalaje y Envíos">📦 Embalaje y Envíos</option>
                  <option value="Otros">⚙️ Otros</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Importe €"
                  value={gastoGenForm.importe}
                  onChange={(e) => setGastoGenForm({ ...gastoGenForm, importe: e.target.value })}
                  className={`lg:col-span-2 px-3 py-2.5 text-xs font-bold ${ui.input}`}
                />
                <select
                  value={gastoGenForm.pagadoPor}
                  onChange={(e) => setGastoGenForm({ ...gastoGenForm, pagadoPor: e.target.value })}
                  className={`lg:col-span-1 px-2.5 py-2.5 text-xs font-bold ${ui.input}`}
                >
                  <option value="Miguel">Miguel</option>
                  <option value="Esteban">Esteban</option>
                  <option value="Conjunto 50/50">50/50</option>
                </select>
                <button type="submit" className={`lg:col-span-2 py-2.5 text-xs ${ui.btnPrimary}`}>
                  + Añadir Gasto
                </button>
              </form>

              {gastosGenerales.length > 0 && (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {gastosGenerales.map((g) => (
                    <div key={g.id} className={`p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${ui.tile}`}>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold">{g.concepto}</span>
                        <span className={`px-2 py-0.5 rounded-lg bg-white/5 ${ui.muted}`}>{g.categoria}</span>
                        <PartnerBadge partner={g.pagadoPor} compact />
                        <span className={ui.muted}>{g.fecha}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-rose-400 tabular-nums">-{fmt(g.importe)}</span>
                        <button
                          onClick={() => setEditGastoGenModal({ ...g, importe: String(safeNum(g.importe)) })}
                          className="px-2 py-1 rounded-lg bg-indigo-500/20 text-indigo-200 font-bold cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          onClick={async () => {
                            await deleteDoc(doc(db, 'gastos_generales', g.id));
                            showToast('Gasto eliminado');
                          }}
                          className="text-rose-400 p-1 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Summary Table of All Lots & Global Recent Sales */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className={`p-5 space-y-3 ${ui.bento}`}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Resumen de Todos los Lotes ({lotes.length})
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {lotes.map((l) => {
                    const m = calcularMetricas([l], 0);
                    return (
                      <div key={l.id} className={`p-3 flex items-center justify-between text-xs ${ui.tile}`}>
                        <div>
                          <p className="font-bold">{l.nombre}</p>
                          <PartnerBadge partner={getLotOwner(l)} compact />
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-bold text-sky-400">{fmt(m.recoleccion)}</p>
                          <p className="text-emerald-400 font-semibold">Neto: {fmt(m.limpioPositivo)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className={`p-5 space-y-3 ${ui.bento}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                    Ventas Globales Recientes
                  </h3>
                  <input
                    type="text"
                    placeholder="Buscar venta..."
                    value={cajaVentasSearch}
                    onChange={(e) => setCajaVentasSearch(e.target.value)}
                    className={`px-3 py-1 text-xs ${ui.input}`}
                  />
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {activeVentas
                    .filter((v) =>
                      (v.productoNombre || '').toLowerCase().includes(cajaVentasSearch.toLowerCase())
                    )
                    .slice(0, 40)
                    .map((v) => (
                      <div key={v.id} className={`p-3 flex items-center justify-between gap-2 text-xs ${ui.tile}`}>
                        <div>
                          <p className="font-bold">
                            {v.productoNombre}{' '}
                            {v.tallaVendida && <span className="text-indigo-300">({v.tallaVendida})</span>}
                          </p>
                          <span className={ui.muted}>{v.cuentaNombre} · {v.fecha}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-sky-400 tabular-nums">{fmt(v.precioVentaReal)}</span>
                          <button
                            onClick={() => abrirModalEditarVenta(v)}
                            className="px-2 py-1 rounded-lg bg-indigo-500/20 text-indigo-200 font-bold cursor-pointer"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => anularVenta(v)}
                            className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-300 font-bold cursor-pointer"
                          >
                            Anular
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================
            VIEW 3: MULTICUENTAS (SPATIAL BENTO CARDS + DAC7)
           ================================================================== */}
        {activeTab === 'cuentas' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">Multicuentas & Semáforo DAC7</h2>
                <p className={`text-xs ${ui.muted}`}>Control fiscal (30 ventas / 2.000 €), SIM e IBAN</p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Buscar cuenta..."
                  value={cuentaSearch}
                  onChange={(e) => setCuentaSearch(e.target.value)}
                  className={`px-3.5 py-2 text-xs ${ui.input}`}
                />
                <button
                  onClick={() => {
                    setEditingCuentaId(null);
                    setShowCuentaForm(!showCuentaForm);
                  }}
                  className={`px-4 py-2 text-xs flex items-center gap-1.5 ${ui.btnPrimary}`}
                >
                  <Plus size={15} /> Nueva Cuenta
                </button>
              </div>
            </div>

            {showCuentaForm && (
              <form onSubmit={guardarCuenta} className={`p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 ${ui.bento}`}>
                <input
                  required
                  placeholder="Dispositivo (ej. iPhone 13 #1)"
                  value={cuentaForm.dispositivo}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, dispositivo: e.target.value })}
                  className={`px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <input
                  placeholder="Usuario Vinted"
                  value={cuentaForm.usuarioVinted}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, usuarioVinted: e.target.value })}
                  className={`px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <input
                  placeholder="Contraseña Vinted"
                  value={cuentaForm.passVinted}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, passVinted: e.target.value })}
                  className={`px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <input
                  placeholder="Email"
                  value={cuentaForm.correo}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, correo: e.target.value })}
                  className={`px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <input
                  placeholder="Teléfono SIM"
                  value={cuentaForm.telefono}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, telefono: e.target.value })}
                  className={`px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <div className="flex gap-2">
                  <input
                    placeholder="PIN"
                    value={cuentaForm.pinSim}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, pinSim: e.target.value })}
                    className={`w-1/2 px-3 py-2.5 text-xs ${ui.input}`}
                  />
                  <input
                    placeholder="PUK"
                    value={cuentaForm.pukSim}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, pukSim: e.target.value })}
                    className={`w-1/2 px-3 py-2.5 text-xs ${ui.input}`}
                  />
                </div>
                <input
                  placeholder="IBAN"
                  value={cuentaForm.iban}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, iban: e.target.value })}
                  className={`px-3.5 py-2.5 text-xs ${ui.input}`}
                />
                <div className="flex gap-2">
                  <select
                    value={cuentaForm.tipo}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, tipo: e.target.value })}
                    className={`w-1/2 px-2 py-2.5 text-xs ${ui.input}`}
                  >
                    <option value="Particular">Particular</option>
                    <option value="Pro">Pro</option>
                  </select>
                  <select
                    value={cuentaForm.responsable}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, responsable: e.target.value })}
                    className={`w-1/2 px-2 py-2.5 text-xs ${ui.input}`}
                  >
                    <option value="Miguel">Miguel</option>
                    <option value="Esteban">Esteban</option>
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
                  <button type="button" onClick={() => setShowCuentaForm(false)} className={`px-4 py-2 text-xs font-bold ${ui.tile}`}>
                    Cancelar
                  </button>
                  <button type="submit" className={`px-5 py-2 text-xs ${ui.btnPrimary}`}>
                    Guardar Multicuenta
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {cuentasDAC7
                .filter((c) =>
                  `${c.dispositivo} ${c.usuarioVinted} ${c.correo}`.toLowerCase().includes(cuentaSearch.toLowerCase())
                )
                .map((c) => (
                  <div key={c.id} className={`p-5 space-y-3 ${ui.bento}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-extrabold text-base">{c.dispositivo}</p>
                        <p className={`text-xs ${ui.muted}`}>@{c.usuarioVinted || 'sin_usuario'} · {c.tipo}</p>
                      </div>
                      <PartnerBadge partner={c.responsable} compact />
                    </div>

                    <div className={`p-3 space-y-1.5 text-xs ${ui.tile}`}>
                      <p className="truncate">📧 {c.correo || '—'}</p>
                      <div className="flex items-center justify-between">
                        <span className="font-mono">
                          🔑 {visiblePasswords[c.id] ? c.passVinted || '—' : '••••••••'}
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => setVisiblePasswords({ ...visiblePasswords, [c.id]: !visiblePasswords[c.id] })}
                            className="cursor-pointer"
                          >
                            {visiblePasswords[c.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                          <button onClick={() => copiarTexto(c.id, c.passVinted, 'Clave')} className="cursor-pointer">
                            {copiedKey === c.id ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                          </button>
                        </div>
                      </div>
                      <p>📱 {c.telefono || '—'} · PIN {c.pinSim || '—'} · PUK {c.pukSim || '—'}</p>
                      <p className="font-mono text-[11px] truncate">🏦 {c.iban || '—'}</p>
                    </div>

                    {c.tipo === 'Pro' ? (
                      <div className="px-3 py-2 rounded-2xl bg-indigo-500/15 text-indigo-200 text-xs font-bold">
                        Cuenta Pro sin tope DAC7 · {c.numVentas} ventas ({fmt(c.euros)})
                      </div>
                    ) : (
                      <div>
                        <div className="flex justify-between text-[11px] mb-1 tabular-nums">
                          <span>DAC7: {c.numVentas}/30 ventas</span>
                          <span>{fmt(c.euros)} / 2.000 €</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className={`h-full ${
                              c.ratio >= 85 ? 'bg-rose-500' : c.ratio >= 65 ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${Math.min(100, c.ratio)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => {
                          setEditingCuentaId(c.id);
                          setCuentaForm(c);
                          setShowCuentaForm(true);
                        }}
                        className={`px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer ${ui.tile}`}
                      >
                        <Edit3 size={12} /> Editar
                      </button>
                      <button
                        onClick={async () => {
                          await deleteDoc(doc(db, 'cuentas', c.id));
                          showToast('Cuenta eliminada');
                        }}
                        className={`p-1.5 text-rose-400 cursor-pointer ${ui.tile}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ==================================================================
            VIEW 4: ADMIN, PASSWORD, CSV EXPORT & AUDIT LOGS
           ================================================================== */}
        {activeTab === 'admin' && (
          <div className="space-y-5">
            {orphanVentas.length > 0 && (
              <div className="p-4 rounded-3xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-between text-xs">
                <span className="font-bold text-amber-200">
                  {orphanVentas.length} venta(s) huérfanas de lotes antiguos borrados
                </span>
                <button
                  onClick={async () => {
                    for (const v of orphanVentas) await deleteDoc(doc(db, 'ventas', v.id));
                    showToast('Ventas huérfanas limpiadas');
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-400 text-black font-bold cursor-pointer"
                >
                  Limpiar ahora
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <form onSubmit={handleChangePassword} className={`p-6 space-y-4 ${ui.bento}`}>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Lock size={15} className="text-indigo-400" /> Cambiar Contraseña de Socio
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={passTargetPartner}
                    onChange={(e) => setPassTargetPartner(e.target.value)}
                    className={`px-3 py-2.5 text-xs font-bold ${ui.input}`}
                  >
                    <option value="Miguel">Miguel</option>
                    <option value="Esteban">Esteban</option>
                  </select>
                  <input
                    type="password"
                    required
                    placeholder="Nueva clave"
                    value={newPersonalPass}
                    onChange={(e) => setNewPersonalPass(e.target.value)}
                    className={`px-3 py-2.5 text-xs ${ui.input}`}
                  />
                  <input
                    type="password"
                    required
                    placeholder="Confirmar"
                    value={confirmPersonalPass}
                    onChange={(e) => setConfirmPersonalPass(e.target.value)}
                    className={`px-3 py-2.5 text-xs ${ui.input}`}
                  />
                </div>
                <button type="submit" className={`px-5 py-2.5 text-xs ${ui.btnPrimary}`}>
                  Guardar Contraseña
                </button>
              </form>

              <div className={`p-6 flex flex-col justify-between gap-4 ${ui.bento}`}>
                <div>
                  <h3 className="text-sm font-extrabold">Exportar Inventario Excel (.CSV)</h3>
                  <p className={`text-xs mt-1 ${ui.muted}`}>
                    Descarga todos los lotes, tallas, unidades compradas y facturación actual.
                  </p>
                </div>
                <button onClick={exportarCSV} className={`self-start px-5 py-2.5 text-xs flex items-center gap-2 ${ui.btnPrimary}`}>
                  <Download size={15} /> Descargar CSV
                </button>
              </div>
            </div>

            <div className={`p-6 space-y-3 ${ui.bento}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold">Registro de Auditoría</h3>
                <div className="flex gap-1">
                  {['ALL', 'Miguel', 'Esteban'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setLogFilter(f)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                        logFilter === f ? 'bg-indigo-500 text-white' : `${ui.tile} ${ui.muted}`
                      }`}
                    >
                      {f === 'ALL' ? 'Todos' : f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {logs
                  .filter((l) => (logFilter === 'ALL' ? true : l.admin === logFilter))
                  .map((l) => (
                    <div key={l.id} className={`p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${ui.tile}`}>
                      <div className="flex items-center gap-2">
                        <PartnerBadge partner={l.admin} compact />
                        <span className="font-bold">{l.accion}:</span>
                        <span className={ui.muted}>{l.detalle}</span>
                      </div>
                      <span className={`text-[11px] ${ui.muted}`}>{l.fecha}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MOBILE FLOATING LIQUID GLASS DOCK */}
      <nav className={`md:hidden fixed bottom-3 inset-x-4 z-40 p-1.5 rounded-3xl grid grid-cols-4 gap-1 ${ui.capsule}`}>
        {navItems.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setActiveTab(t.id);
                if (t.id !== 'mis-lotes') setSelectedLoteId(null);
              }}
              className={`py-2 rounded-2xl flex flex-col items-center text-[10px] font-bold cursor-pointer ${
                active ? 'bg-gradient-to-r from-indigo-500 to-sky-400 text-white' : ui.muted
              }`}
            >
              <Icon size={16} />
              <span className="mt-0.5">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ==================================================================
          MODALS: VENDER, EDITAR VENTA, EDITAR PRODUCTO, PLANTILLA, GASTO, CONFIRM
         ================================================================== */}
      {ventaModalProd && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={confirmarVenta} className={`w-full max-w-md p-6 space-y-4 ${ui.bento}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Registrar Venta · {ventaModalProd.nombre}</h3>
              <button type="button" onClick={() => setVentaModalProd(null)} className="cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Precio de Venta Real (€)</label>
              <input
                type="number"
                step="0.01"
                required
                autoFocus
                value={precioVentaReal}
                onChange={(e) => setPrecioVentaReal(e.target.value)}
                className={`w-full px-4 py-3 text-lg font-extrabold ${ui.input}`}
              />
            </div>
            {hasConfiguredSizes(ventaModalProd) && (
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${ui.muted}`}>Talla Vendida</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(ventaModalProd.tallas).map(([sz, q]) => (
                    <button
                      key={sz}
                      type="button"
                      disabled={safeNum(q) <= 0}
                      onClick={() => setTallaVenta(sz)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer ${
                        safeNum(q) <= 0
                          ? 'opacity-35 cursor-not-allowed bg-white/5'
                          : tallaVenta === sz
                          ? 'bg-indigo-500 text-white'
                          : ui.tile
                      }`}
                    >
                      {sz} ({safeNum(q)})
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Cuenta Vinted</label>
              <select
                value={cuentaVentaId}
                onChange={(e) => setCuentaVentaId(e.target.value)}
                className={`w-full px-3.5 py-2.5 text-xs font-bold ${ui.input}`}
              >
                <option value="">-- Sin cuenta --</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.dispositivo} (@{c.usuarioVinted || 'user'}) · {c.responsable}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setVentaModalProd(null)} className={`px-4 py-2 text-xs font-bold ${ui.tile}`}>
                Cancelar
              </button>
              <button type="submit" className={`px-5 py-2 text-xs ${ui.btnPrimary}`}>
                Confirmar Venta
              </button>
            </div>
          </form>
        </div>
      )}

      {editVentaModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={guardarEdicionVenta} className={`w-full max-w-md p-6 space-y-4 ${ui.bento}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Editar Venta · {editVentaModal.productoNombre}</h3>
              <button type="button" onClick={() => setEditVentaModal(null)} className="cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Importe (€)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editVentaModal.precioVentaReal}
                  onChange={(e) => setEditVentaModal({ ...editVentaModal, precioVentaReal: e.target.value })}
                  className={`w-full px-3.5 py-2.5 text-base font-extrabold ${ui.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Fecha</label>
                <input
                  type="date"
                  value={editVentaModal.fecha}
                  onChange={(e) => setEditVentaModal({ ...editVentaModal, fecha: e.target.value })}
                  className={`w-full px-3 py-2.5 text-xs font-bold ${ui.input}`}
                />
              </div>
            </div>
            {prodForEditSale && hasConfiguredSizes(prodForEditSale) && (
              <div>
                <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Talla Vendida</label>
                <select
                  value={editVentaModal.tallaVendida}
                  onChange={(e) => setEditVentaModal({ ...editVentaModal, tallaVendida: e.target.value })}
                  className={`w-full px-3.5 py-2.5 text-xs font-mono font-bold ${ui.input}`}
                >
                  <option value="">-- Sin talla --</option>
                  {Object.entries(prodForEditSale.tallas).map(([sz, q]) => (
                    <option key={sz} value={sz} disabled={safeNum(q) <= 0 && editVentaModal.tallaAnterior !== sz}>
                      {sz} ({safeNum(q)} disp.)
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Cuenta Vinted</label>
              <select
                value={editVentaModal.cuentaId}
                onChange={(e) => setEditVentaModal({ ...editVentaModal, cuentaId: e.target.value })}
                className={`w-full px-3.5 py-2.5 text-xs font-bold ${ui.input}`}
              >
                <option value="">-- Sin cuenta --</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.dispositivo} (@{c.usuarioVinted || 'user'})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditVentaModal(null)} className={`px-4 py-2 text-xs font-bold ${ui.tile}`}>
                Cancelar
              </button>
              <button type="submit" className={`px-5 py-2 text-xs ${ui.btnPrimary}`}>
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {editProdModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={guardarEdicionProducto} className={`w-full max-w-lg p-6 space-y-4 my-auto ${ui.bento}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Editar Producto y Unidades</h3>
              <button type="button" onClick={() => setEditProdModal(null)} className="cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={editProdModal.nombre}
                onChange={(e) => setEditProdModal({ ...editProdModal, nombre: e.target.value })}
                className={`col-span-2 px-3.5 py-2.5 text-sm font-bold ${ui.input}`}
              />
              <label className={`px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${ui.tile}`}>
                <Upload size={14} /> Foto
                <input type="file" accept="image/*" onChange={(e) => handleFotoUpload(e, true)} className="hidden" />
              </label>
            </div>

            {(() => {
              const vend = safeNum(editProdModal.unidadesVendidas);
              const comp = parseInt(editProdModal.unidadesCompradas, 10) || 0;
              const minUds = Math.max(1, vend);
              return (
                <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-400/30 space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-indigo-300">Unidades Compradas</span>
                    <span>
                      Vendidas: {vend} · Stock Libre: <strong className="text-emerald-400">{Math.max(0, comp - vend)}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditProdModal({ ...editProdModal, unidadesCompradas: String(Math.max(minUds, comp - 1)) })
                      }
                      className={`p-2.5 cursor-pointer ${ui.tile}`}
                    >
                      <Minus size={16} />
                    </button>
                    <input
                      type="number"
                      min={minUds}
                      required
                      value={editProdModal.unidadesCompradas}
                      onChange={(e) => setEditProdModal({ ...editProdModal, unidadesCompradas: e.target.value })}
                      className={`flex-1 py-2 text-center text-lg font-extrabold ${ui.input}`}
                    />
                    <button
                      type="button"
                      onClick={() => setEditProdModal({ ...editProdModal, unidadesCompradas: String(comp + 1) })}
                      className={`p-2.5 cursor-pointer ${ui.tile}`}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Compra Ud (€)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editProdModal.precioCompra}
                  onChange={(e) => setEditProdModal({ ...editProdModal, precioCompra: e.target.value })}
                  className={`w-full px-3.5 py-2.5 text-sm font-bold ${ui.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>Venta Objetivo (€)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editProdModal.precioVentaObjetivo}
                  onChange={(e) => setEditProdModal({ ...editProdModal, precioVentaObjetivo: e.target.value })}
                  className={`w-full px-3.5 py-2.5 text-sm font-bold ${ui.input}`}
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs font-bold mb-1 ${ui.muted}`}>
                Tallas disponibles (no sobrescribe tus unidades manuales)
              </label>
              <input
                type="text"
                placeholder="Ej. 41:2, 42:1"
                value={editProdModal.tallasText}
                onChange={(e) => setEditProdModal({ ...editProdModal, tallasText: e.target.value })}
                className={`w-full px-3.5 py-2 text-xs font-mono ${ui.input}`}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditProdModal(null)} className={`px-4 py-2 text-xs font-bold ${ui.tile}`}>
                Cancelar
              </button>
              <button type="submit" className={`px-5 py-2 text-xs ${ui.btnPrimary}`}>
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {templateModalProd && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 space-y-4 ${ui.bento}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm">Plantilla Vinted · {templateModalProd.nombre}</h3>
              <button onClick={() => setTemplateModalProd(null)} className="cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className={ui.muted}>Título</span>
                <button
                  onClick={() => copiarTexto('t', templateModalProd.tituloVinted, 'Título')}
                  className="text-indigo-300 font-bold cursor-pointer"
                >
                  Copiar
                </button>
              </div>
              <input
                type="text"
                value={templateModalProd.tituloVinted}
                onChange={(e) => setTemplateModalProd({ ...templateModalProd, tituloVinted: e.target.value })}
                className={`w-full px-3.5 py-2 text-xs ${ui.input}`}
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className={ui.muted}>Descripción</span>
                <button
                  onClick={() => copiarTexto('d', templateModalProd.descripcionVinted, 'Descripción')}
                  className="text-indigo-300 font-bold cursor-pointer"
                >
                  Copiar
                </button>
              </div>
              <textarea
                rows={3}
                value={templateModalProd.descripcionVinted}
                onChange={(e) => setTemplateModalProd({ ...templateModalProd, descripcionVinted: e.target.value })}
                className={`w-full px-3.5 py-2 text-xs resize-none ${ui.input}`}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={async () => {
                  await updateDoc(doc(db, 'productos', templateModalProd.id), {
                    tituloVinted: templateModalProd.tituloVinted,
                    descripcionVinted: templateModalProd.descripcionVinted
                  });
                  setTemplateModalProd(null);
                  showToast('Plantilla guardada');
                }}
                className={`px-5 py-2 text-xs ${ui.btnPrimary}`}
              >
                Guardar Plantilla
              </button>
            </div>
          </div>
        </div>
      )}

      {editGastoGenModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={guardarEdicionGastoGen} className={`w-full max-w-md p-6 space-y-4 ${ui.bento}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Editar Gasto a Parte</h3>
              <button type="button" onClick={() => setEditGastoGenModal(null)} className="cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <input
              type="text"
              required
              value={editGastoGenModal.concepto}
              onChange={(e) => setEditGastoGenModal({ ...editGastoGenModal, concepto: e.target.value })}
              className={`w-full px-3.5 py-2.5 text-xs font-bold ${ui.input}`}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="0.01"
                required
                value={editGastoGenModal.importe}
                onChange={(e) => setEditGastoGenModal({ ...editGastoGenModal, importe: e.target.value })}
                className={`px-3.5 py-2.5 text-sm font-extrabold ${ui.input}`}
              />
              <select
                value={editGastoGenModal.pagadoPor}
                onChange={(e) => setEditGastoGenModal({ ...editGastoGenModal, pagadoPor: e.target.value })}
                className={`px-3 py-2.5 text-xs font-bold ${ui.input}`}
              >
                <option value="Miguel">Miguel</option>
                <option value="Esteban">Esteban</option>
                <option value="Conjunto 50/50">50/50</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditGastoGenModal(null)} className={`px-4 py-2 text-xs font-bold ${ui.tile}`}>
                Cancelar
              </button>
              <button type="submit" className={`px-5 py-2 text-xs ${ui.btnPrimary}`}>
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className={`max-w-sm w-full p-4 space-y-3 ${ui.bento}`}>
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold truncate">{previewPhoto.name}</span>
              <button onClick={() => setPreviewPhoto(null)} className="cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <img src={previewPhoto.url} alt={previewPhoto.name} className="w-full rounded-2xl object-contain max-h-80" />
          </div>
        </div>
      )}

      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-6 space-y-4 ${ui.bento}`}>
            <p className="font-extrabold text-sm text-rose-400 flex items-center gap-2">
              <AlertTriangle size={18} /> {confirmModal.title}
            </p>
            <p className={`text-xs ${ui.muted}`}>{confirmModal.message}</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmModal(null)} className={`px-4 py-2 text-xs font-bold ${ui.tile}`}>
                Cancelar
              </button>
              <button
                onClick={async () => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(null);
                  if (fn) await fn();
                }}
                className="px-4 py-2 rounded-2xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
