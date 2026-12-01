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
// 1. CONFIGURACIÓN EXACTA DE FIREBASE (PROYECTO: vinted-2422a)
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

// Credenciales iniciales con soporte de sincronización en Firestore
const INITIAL_CREDENTIALS = {
  esteban: {
    username: 'esteban',
    pass: 'Esteban#5050',
    displayName: 'Esteban'
  },
  miguel: {
    username: 'miguel',
    pass: 'Miguel#5050',
    displayName: 'Miguel'
  }
};

const STAGNANT_DAYS_THRESHOLD = 12;
const DAY_MS = 86400000;

// ============================================================================
// 2. UTILIDADES NUMÉRICAS, TALLAS, FECHAS Y COMPRESIÓN DE IMÁGENES
// ============================================================================
const safeNum = (val) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
};

const fmt = (num) =>
  new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(safeNum(num));

const calcPct = (num, den) => {
  const n = safeNum(num);
  const d = safeNum(den);
  if (d <= 0) return 0;
  return Math.min(100, Math.max(0, (n / d) * 100));
};

const toLocalYMD = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseVentaDate = (venta) => {
  if (typeof venta?.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(venta.fecha)) {
    return new Date(`${venta.fecha}T12:00:00`);
  }
  if (venta?.fechaMs && Number.isFinite(Number(venta.fechaMs))) {
    return new Date(Number(venta.fechaMs));
  }
  return new Date();
};

const formatDateShort = (ms, fallbackStr) => {
  if (fallbackStr) return fallbackStr;
  if (!ms) return 'Reciente';
  try {
    return new Date(ms).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return 'Reciente';
  }
};

// Normaliza el propietario manteniendo 100% retrocompatibilidad (creadoPor / propietario)
const getLotOwner = (lote) => {
  const raw = lote?.propietario || lote?.creadoPor || '';
  if (raw === 'Esteban' || raw === 'Miguel') return raw;
  return null;
};

// Parsea cadenas de tallas flexibles como "38:2, 39:3, 40:1" o "S:2, M:4"
const parseSizesInput = (text) => {
  if (!text || typeof text !== 'string') return {};
  const result = {};
  const tokens = text
    .split(/[,;|]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  tokens.forEach((token) => {
    const match = token.match(/^([A-Za-z0-9./-]+?)\s*(?:[:=]|[xX])\s*(\d+)$/);
    if (match) {
      const sizeKey = match[1].trim().toUpperCase();
      const qty = Math.max(0, parseInt(match[2], 10) || 0);
      if (sizeKey) {
        result[sizeKey] = (result[sizeKey] || 0) + qty;
      }
    } else {
      const spaceMatch = token.match(/^([A-Za-z0-9./-]+)\s+(\d+)$/);
      if (spaceMatch) {
        const sizeKey = spaceMatch[1].trim().toUpperCase();
        const qty = Math.max(0, parseInt(spaceMatch[2], 10) || 0);
        if (sizeKey) {
          result[sizeKey] = (result[sizeKey] || 0) + qty;
        }
      } else {
        const cleanKey = token.trim().toUpperCase();
        if (cleanKey) {
          result[cleanKey] = (result[cleanKey] || 0) + 1;
        }
      }
    }
  });
  return result;
};

// Convierte un objeto de tallas { "38": 2, "39": 0 } a texto editable "38:2, 39:0"
const stringifySizesMap = (tallasObj) => {
  if (!tallasObj || typeof tallasObj !== 'object') return '';
  const entries = Object.entries(tallasObj);
  if (entries.length === 0) return '';
  return entries.map(([k, v]) => `${k}:${safeNum(v)}`).join(', ');
};

// Suma total de unidades disponibles en el mapa de tallas
const sumSizesAvailable = (tallasObj) => {
  if (!tallasObj || typeof tallasObj !== 'object') return 0;
  return Object.values(tallasObj).reduce((acc, q) => acc + Math.max(0, safeNum(q)), 0);
};

const hasConfiguredSizes = (prod) => {
  return Boolean(
    prod?.tallas &&
      typeof prod.tallas === 'object' &&
      Object.keys(prod.tallas).length > 0
  );
};

// Retrocompatibilidad de campos de plantilla Vinted (tituloAnuncio / tituloVinted)
const getProdTitleTemplate = (prod) => prod?.tituloVinted ?? prod?.tituloAnuncio ?? '';
const getProdDescTemplate = (prod) => prod?.descripcionVinted ?? prod?.descripcionAnuncio ?? '';

// Comprime imágenes a JPEG ligero en Base64 para almacenamiento ágil en Firestore
const compressImage = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Archivo vacío'));
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 340;
        let width = img.width;
        let height = img.height;
        if (width > height && width > MAX_SIZE) {
          height = Math.round((height * MAX_SIZE) / width);
          width = MAX_SIZE;
        } else if (height > MAX_SIZE) {
          width = Math.round((width * MAX_SIZE) / height);
          height = MAX_SIZE;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.76));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// Insignia visual de socio o gasto conjunto
const PartnerBadge = ({ partner, prefix = '', compact = false }) => {
  if (partner === 'Conjunto 50/50') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 ${
          compact ? 'px-2 py-0.5 text-[10px] rounded-md' : 'px-2.5 py-1 text-[11px] rounded-full'
        } font-bold bg-violet-500/15 text-violet-300 border border-violet-400/30`}
      >
        <Users size={compact ? 10 : 12} />
        <span>50/50 Conjunto</span>
      </span>
    );
  }

  const norm = partner === 'Miguel' ? 'Miguel' : partner === 'Esteban' ? 'Esteban' : null;

  if (!norm) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
        Sin asignar
      </span>
    );
  }

  const isMiguel = norm === 'Miguel';
  const colors = isMiguel
    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30'
    : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
  const dot = isMiguel ? 'bg-cyan-400 text-[#041217]' : 'bg-emerald-400 text-[#04150e]';

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${colors}`}
      >
        <span
          className={`w-3.5 h-3.5 rounded text-[9px] font-black flex items-center justify-center ${dot}`}
        >
          {norm[0]}
        </span>
        <span>{prefix ? `${prefix} ${norm}` : norm}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${colors}`}
    >
      <span
        className={`w-4 h-4 rounded-full text-[10px] font-black flex items-center justify-center ${dot}`}
      >
        {norm[0]}
      </span>
      <span>{prefix ? `${prefix} ${norm}` : norm}</span>
    </span>
  );
};

// ============================================================================
// 3. COMPONENTE PRINCIPAL DE LA APLICACIÓN
// ============================================================================
export default function App() {
  // --- Estados de Conexión Firebase y Tema ---
  const [fbUser, setFbUser] = useState(null);
  const [fbError, setFbError] = useState('');
  const [syncReady, setSyncReady] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const savedTheme = window.localStorage?.getItem('vinted_pro_theme');
      if (savedTheme === 'light') return false;
    } catch {
      // Ignorar si localStorage no está disponible
    }
    return true;
  });

  // --- Estados de Acceso Dual de Socios ---
  const [partnerCreds, setPartnerCreds] = useState(INITIAL_CREDENTIALS);
  const [activePartner, setActivePartner] = useState(() => {
    try {
      const saved = window.localStorage?.getItem('vinted_control_active_partner');
      if (saved === 'Esteban' || saved === 'Miguel') return saved;
    } catch {
      // Ignorar
    }
    return null;
  });
  const [loginUsername, setLoginUsername] = useState('miguel');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginShake, setLoginShake] = useState(false);

  // --- Navegación Principal y Sub-filtros ---
  // 'mis-lotes' | 'caja' | 'cuentas' | 'admin'
  const [activeTab, setActiveTab] = useState('mis-lotes');
  const [loteSubTab, setLoteSubTab] = useState('activos'); // 'activos' | 'archivados'
  const [selectedLoteId, setSelectedLoteId] = useState(null);
  const [evolucionPeriodo, setEvolucionPeriodo] = useState('semanal'); // 'semanal' | 'mensual' | 'anual'
  const [cajaVentasSearch, setCajaVentasSearch] = useState('');

  // --- Colecciones en Tiempo Real (Firestore) ---
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [gastosGenerales, setGastosGenerales] = useState([]);
  const [logs, setLogs] = useState([]);

  // --- Formularios de Lotes y Productos ---
  const [nuevoLoteNombre, setNuevoLoteNombre] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyStagnantFilter, setOnlyStagnantFilter] = useState(false);
  const [showAddTemplateFields, setShowAddTemplateFields] = useState(false);
  const [quickSizeLabel, setQuickSizeLabel] = useState('');
  const [quickSizeQty, setQuickSizeQty] = useState('1');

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

  const [gastoDestacadosInput, setGastoDestacadosInput] = useState('0');
  const [gastoEnvioInput, setGastoEnvioInput] = useState('0');
  const [gastosSavedBadge, setGastosSavedBadge] = useState(false);

  // --- Formulario de Gastos Operativos Generales (Incluye Destacados y Móviles) ---
  const [gastoGenForm, setGastoGenForm] = useState({
    concepto: '',
    categoria: 'Destacados Vinted',
    importe: '',
    pagadoPor: 'Conjunto 50/50',
    fecha: toLocalYMD(new Date())
  });
  const [gastoGenFilter, setGastoGenFilter] = useState('ALL');
  const [editGastoGenModal, setEditGastoGenModal] = useState(null);

  // --- Modales Interactivos (Registrar Venta, Editar Venta, Editar Producto, Plantillas) ---
  const [ventaModalProd, setVentaModalProd] = useState(null);
  const [precioVentaReal, setPrecioVentaReal] = useState('');
  const [cuentaVentaId, setCuentaVentaId] = useState('');
  const [tallaSeleccionadaVenta, setTallaSeleccionadaVenta] = useState('');

  // FIX #1: Modal para Editar una Venta ya realizada
  const [editVentaModal, setEditVentaModal] = useState(null);

  // FIX #2: Modal para Editar Producto (con Unidades Compradas +/- y sincronización inteligente de tallas)
  const [editProdModal, setEditProdModal] = useState(null);

  const [templateModalProd, setTemplateModalProd] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);

  // --- Multicuentas ---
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

  // --- Seguridad y Auditoría ---
  const [logPartnerFilter, setLogPartnerFilter] = useState('ALL');
  const [passTargetPartner, setPassTargetPartner] = useState('Miguel');
  const [newPersonalPass, setNewPersonalPass] = useState('');
  const [confirmPersonalPass, setConfirmPersonalPass] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);

  // --- Notificaciones Toast ---
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'success') => {
    const id = Date.now();
    setToast({ id, msg, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  };

  // Cerrar modales con tecla ESC
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setVentaModalProd(null);
        setEditVentaModal(null);
        setEditProdModal(null);
        setEditGastoGenModal(null);
        setTemplateModalProd(null);
        setPreviewPhoto(null);
        setConfirmModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sincronizar socio por defecto en formularios al cambiar sesión
  useEffect(() => {
    if (activePartner) {
      setPassTargetPartner(activePartner);
      setCuentaForm((prev) => ({ ...prev, responsable: activePartner }));
    }
  }, [activePartner]);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    try {
      window.localStorage?.setItem('vinted_pro_theme', next ? 'dark' : 'light');
    } catch {
      // Ignorar
    }
  };

  // ==========================================================================
  // CONEXIÓN FIREBASE AUTH + LISTENERS EN TIEMPO REAL (COLECCIONES TOP-LEVEL)
  // ==========================================================================
  const initConnection = async () => {
    setFbError('');
    try {
      await signInAnonymously(auth);
    } catch (err) {
      setFbError(
        `Falta activar Authentication (Anónimo) en Firebase Console (${err?.code || 'error'}).`
      );
    }
  };

  useEffect(() => {
    initConnection();
    const unsub = onAuthStateChanged(auth, (u) => setFbUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!fbUser) return;

    const handleErr = (err) => {
      setFbError(`Revisa las Reglas de Firestore Database (${err?.code || 'permisos'}).`);
    };

    const applyCredsSnapshot = (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setPartnerCreds((prev) => ({
          esteban: {
            ...INITIAL_CREDENTIALS.esteban,
            ...prev.esteban,
            ...(data.esteban || {})
          },
          miguel: {
            ...INITIAL_CREDENTIALS.miguel,
            ...prev.miguel,
            ...(data.miguel || {})
          }
        }));
      }
    };

    // Lectura compatible con config/accesos y config/credenciales
    const unsubCredsAccesos = onSnapshot(
      doc(db, 'config', 'accesos'),
      applyCredsSnapshot,
      () => {}
    );
    const unsubCredsConfig = onSnapshot(
      doc(db, 'config', 'credenciales'),
      applyCredsSnapshot,
      () => {}
    );

    const unsubLotes = onSnapshot(
      collection(db, 'lotes'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => safeNum(b.createdAt) - safeNum(a.createdAt));
        setLotes(data);
        setSyncReady(true);
      },
      handleErr
    );

    const unsubProds = onSnapshot(
      collection(db, 'productos'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => safeNum(b.createdAt) - safeNum(a.createdAt));
        setProductos(data);
      },
      handleErr
    );

    const unsubVentas = onSnapshot(
      collection(db, 'ventas'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => safeNum(b.fechaMs) - safeNum(a.fechaMs));
        setVentas(data);
      },
      handleErr
    );

    const unsubCuentas = onSnapshot(
      collection(db, 'cuentas'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => safeNum(a.createdAt) - safeNum(b.createdAt));
        setCuentas(data);
      },
      handleErr
    );

    const unsubGastosGen = onSnapshot(
      collection(db, 'gastos_generales'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => safeNum(b.fechaMs || b.createdAt) - safeNum(a.fechaMs || a.createdAt));
        setGastosGenerales(data);
      },
      handleErr
    );

    const unsubLogs = onSnapshot(
      collection(db, 'logs'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => safeNum(b.fechaMs) - safeNum(a.fechaMs));
        setLogs(data.slice(0, 150));
      },
      handleErr
    );

    return () => {
      unsubCredsAccesos();
      unsubCredsConfig();
      unsubLotes();
      unsubProds();
      unsubVentas();
      unsubCuentas();
      unsubGastosGen();
      unsubLogs();
    };
  }, [fbUser]);

  const selectedLote = useMemo(
    () => lotes.find((l) => l.id === selectedLoteId) || null,
    [lotes, selectedLoteId]
  );

  useEffect(() => {
    if (selectedLoteId && lotes.length > 0 && !lotes.some((l) => l.id === selectedLoteId)) {
      setSelectedLoteId(null);
    }
  }, [lotes, selectedLoteId]);

  useEffect(() => {
    if (selectedLote) {
      setGastoDestacadosInput(String(selectedLote.gastoDestacados ?? 0));
      setGastoEnvioInput(String(selectedLote.gastoEnvio ?? 0));
      setOnlyStagnantFilter(false);
      setSearchQuery('');
    }
  }, [selectedLoteId]);

  useEffect(() => {
    if (selectedLote) {
      setGastoDestacadosInput(String(selectedLote.gastoDestacados ?? 0));
      setGastoEnvioInput(String(selectedLote.gastoEnvio ?? 0));
    }
  }, [selectedLote?.gastoDestacados, selectedLote?.gastoEnvio]);

  // ==========================================================================
  // REGISTRO DE AUDITORÍA EN TIEMPO REAL
  // ==========================================================================
  const registrarLog = async (accion, detalle, actorOverride = null) => {
    const actor = actorOverride || activePartner || 'Sistema';
    try {
      await addDoc(collection(db, 'logs'), {
        admin: actor,
        accion,
        detalle,
        fecha: new Date().toLocaleString('es-ES'),
        fechaMs: Date.now()
      });
    } catch (e) {
      console.error('Error guardando log:', e);
    }
  };

  // ==========================================================================
  // AUTENTICACIÓN DUAL DE SOCIOS (ESTEBAN & MIGUEL)
  // ==========================================================================
  const triggerShake = () => {
    setLoginShake(true);
    setTimeout(() => setLoginShake(false), 460);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const cleanUser = loginUsername.trim().toLowerCase();
    const target =
      cleanUser === 'esteban'
        ? partnerCreds.esteban
        : cleanUser === 'miguel'
        ? partnerCreds.miguel
        : null;

    if (!target || loginPassword !== target.pass) {
      setLoginError('Credenciales inválidas. Verifica usuario y contraseña.');
      triggerShake();
      return;
    }

    const socio = target.displayName;
    setActivePartner(socio);
    setSelectedLoteId(null);

    try {
      window.localStorage?.setItem('vinted_control_active_partner', socio);
    } catch {
      // Ignorar
    }

    setLoginPassword('');
    await registrarLog('Inicio de Sesión', `${socio} inició sesión en Vinted Control Pro`, socio);
    showToast(`Sesión iniciada · Bienvenido ${socio}`);
  };

  const handleLogout = async () => {
    const prev = activePartner;
    setActivePartner(null);
    setSelectedLoteId(null);
    setLoginPassword('');
    try {
      window.localStorage?.removeItem('vinted_control_active_partner');
    } catch {
      // Ignorar
    }
    if (prev) {
      await registrarLog('Cierre de Sesión', `${prev} cerró su sesión`, prev);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!activePartner) return;
    if (newPersonalPass.trim().length < 5) {
      showToast('La nueva contraseña debe tener al menos 5 caracteres', 'error');
      return;
    }
    if (newPersonalPass !== confirmPersonalPass) {
      showToast('Las contraseñas no coinciden', 'error');
      return;
    }

    const key = passTargetPartner.toLowerCase();
    const updated = {
      ...partnerCreds,
      [key]: {
        ...partnerCreds[key],
        pass: newPersonalPass.trim()
      }
    };

    try {
      await Promise.all([
        setDoc(doc(db, 'config', 'accesos'), updated, { merge: true }),
        setDoc(doc(db, 'config', 'credenciales'), updated, { merge: true })
      ]);
      setNewPersonalPass('');
      setConfirmPersonalPass('');
      await registrarLog(
        'Seguridad',
        `Actualizó la contraseña de acceso de ${passTargetPartner}`
      );
      showToast(`Contraseña de ${passTargetPartner} actualizada`);
    } catch {
      showToast('Error al guardar la contraseña en Firestore', 'error');
    }
  };

  // ==========================================================================
  // ACCIONES DE LOTES (CREAR, ARCHIVAR/RESTAURAR, ASIGNAR, GASTOS, BORRAR)
  // ==========================================================================
  const crearLotePropio = async (e) => {
    e.preventDefault();
    if (!nuevoLoteNombre.trim() || !activePartner) return;
    const now = Date.now();
    const fechaLegible = new Date(now).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    const nombreLimpio = nuevoLoteNombre.trim();

    try {
      const docRef = await addDoc(collection(db, 'lotes'), {
        nombre: nombreLimpio,
        propietario: activePartner,
        creadoPor: activePartner,
        archivado: false,
        fechaCreacion: fechaLegible,
        gastoDestacados: 0,
        gastoEnvio: 0,
        createdAt: now
      });
      await registrarLog('Crear Lote', `Creó el lote "${nombreLimpio}"`);
      setNuevoLoteNombre('');
      setLoteSubTab('activos');
      setSelectedLoteId(docRef.id);
      showToast(`Lote "${nombreLimpio}" abierto`);
    } catch {
      showToast('Error al crear el lote', 'error');
    }
  };

  const toggleArchivarLote = async (loteObj, e = null) => {
    if (e) e.stopPropagation();
    if (!loteObj) return;
    const nextState = !Boolean(loteObj.archivado);
    try {
      await updateDoc(doc(db, 'lotes', loteObj.id), {
        archivado: nextState
      });
      await registrarLog(
        nextState ? 'Archivar Lote' : 'Restaurar Lote',
        `${nextState ? 'Archivó' : 'Restauró a activos'} el lote "${loteObj.nombre}"`
      );
      showToast(
        nextState
          ? `Lote "${loteObj.nombre}" movido a Archivados (sigue sumando en La Caja)`
          : `Lote "${loteObj.nombre}" restaurado a Activos`
      );
    } catch {
      showToast('No se pudo cambiar el estado de archivo del lote', 'error');
    }
  };

  const asignarSocioALote = async (loteObj, socioDestino) => {
    if (!loteObj || !socioDestino) return;
    try {
      await updateDoc(doc(db, 'lotes', loteObj.id), {
        propietario: socioDestino,
        creadoPor: socioDestino
      });
      await registrarLog(
        'Asignar Lote',
        `Asignó el lote "${loteObj.nombre}" a ${socioDestino}`
      );
      if (selectedLoteId === loteObj.id && socioDestino !== activePartner) {
        setSelectedLoteId(null);
      }
      showToast(`Lote asignado a ${socioDestino}`);
    } catch {
      showToast('Error al reasignar propietario', 'error');
    }
  };

  const guardarGastosLote = async () => {
    if (!selectedLote) return;
    const env = Math.max(0, parseFloat(gastoEnvioInput) || 0);
    try {
      await updateDoc(doc(db, 'lotes', selectedLote.id), {
        gastoEnvio: env
      });
      setGastosSavedBadge(true);
      setTimeout(() => setGastosSavedBadge(false), 2200);
      await registrarLog(
        'Envío Lote',
        `Actualizó envío de proveedor en "${selectedLote.nombre}": ${fmt(env)}`
      );
      showToast('Envío del lote guardado');
    } catch {
      showToast('Error al guardar el envío del lote', 'error');
    }
  };

  // Migrar cualquier gasto antiguo de destacados de un lote al desglose de Gastos a Parte
  const moverDestacadosLoteAGastosAparte = async (loteObj) => {
    const importeAntiguo = safeNum(loteObj?.gastoDestacados);
    if (!loteObj || importeAntiguo <= 0) return;
    const owner = getLotOwner(loteObj) || 'Conjunto 50/50';
    const hoyStr = toLocalYMD(new Date());
    try {
      await addDoc(collection(db, 'gastos_generales'), {
        concepto: `Destacados Vinted (${loteObj.nombre})`,
        categoria: 'Destacados Vinted',
        importe: importeAntiguo,
        pagadoPor: owner,
        registradoPor: activePartner,
        fecha: hoyStr,
        fechaMs: Date.now(),
        createdAt: Date.now()
      });
      await updateDoc(doc(db, 'lotes', loteObj.id), {
        gastoDestacados: 0
      });
      setGastoDestacadosInput('0');
      await registrarLog(
        'Migrar Destacados',
        `Movió ${fmt(importeAntiguo)} de destacados de "${loteObj.nombre}" a Gastos a Parte`
      );
      showToast('Destacados movidos al desglose de Gastos a Parte');
    } catch {
      showToast('Error al mover los destacados a Gastos a Parte', 'error');
    }
  };

  const eliminarLote = (lote) => {
    const prodsDelLote = productos.filter((p) => p.loteId === lote.id);
    const ventasDelLote = ventas.filter((v) => v.loteId === lote.id);
    setConfirmModal({
      title: `¿Eliminar definitivamente "${lote.nombre}"?`,
      message: `Se borrarán sus ${prodsDelLote.length} modelo(s) y ${ventasDelLote.length} venta(s). Si ya lo vendiste entero y quieres conservar sus números en La Caja, usa mejor el botón "Archivar".`,
      onConfirm: async () => {
        try {
          for (const v of ventasDelLote) {
            await deleteDoc(doc(db, 'ventas', v.id));
          }
          for (const p of prodsDelLote) {
            await deleteDoc(doc(db, 'productos', p.id));
          }
          await deleteDoc(doc(db, 'lotes', lote.id));
          if (selectedLoteId === lote.id) setSelectedLoteId(null);
          await registrarLog('Borrar Lote', `Eliminó el lote "${lote.nombre}"`);
          showToast('Lote eliminado');
        } catch {
          showToast('Error al eliminar lote', 'error');
        }
      }
    });
  };

  // ==========================================================================
  // ACCIONES DE PRODUCTOS + NUEVO FIX #2 (EDICIÓN LIBRE DE UNIDADES COMPRADAS)
  // ==========================================================================
  const handleFotoUpload = async (e, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await compressImage(file);
      if (isEdit && editProdModal) {
        setEditProdModal({ ...editProdModal, foto: base64 });
      } else {
        setProdForm({ ...prodForm, foto: base64 });
      }
      showToast('Imagen optimizada lista');
    } catch {
      showToast('Error al procesar la imagen', 'error');
    }
  };

  // Constructor rápido de chips de talla en el formulario de alta
  const handleAddQuickSizeChip = () => {
    const cleanSize = quickSizeLabel.trim().toUpperCase();
    const qty = Math.max(1, parseInt(quickSizeQty, 10) || 1);
    if (!cleanSize) return;

    const currentMap = parseSizesInput(prodForm.tallasInput);
    currentMap[cleanSize] = (currentMap[cleanSize] || 0) + qty;
    const nextString = stringifySizesMap(currentMap);
    const totalFromSizes = sumSizesAvailable(currentMap);

    setProdForm((prev) => ({
      ...prev,
      tallasInput: nextString,
      unidadesCompradas: String(totalFromSizes)
    }));
    setQuickSizeLabel('');
    setQuickSizeQty('1');
  };

  const handleTallasInputChange = (val) => {
    const parsed = parseSizesInput(val);
    const sum = sumSizesAvailable(parsed);
    setProdForm((prev) => ({
      ...prev,
      tallasInput: val,
      unidadesCompradas: sum > 0 ? String(sum) : prev.unidadesCompradas
    }));
  };

  const agregarProducto = async (e) => {
    e.preventDefault();
    if (!selectedLote || !prodForm.nombre.trim()) return;

    const parsedSizes = parseSizesInput(prodForm.tallasInput);
    const sizesCount = sumSizesAvailable(parsedSizes);
    const manualUds = parseInt(prodForm.unidadesCompradas, 10) || 0;
    const udsFinales =
      manualUds > 0 ? manualUds : sizesCount > 0 ? sizesCount : 1;

    const pCompra = Math.max(0, parseFloat(prodForm.precioCompra) || 0);
    const pVenta = Math.max(0, parseFloat(prodForm.precioVenta) || 0);
    const nombreLimpio = prodForm.nombre.trim();
    const tituloLimpio = prodForm.tituloVinted.trim();
    const descLimpia = prodForm.descripcionVinted.trim();
    const now = Date.now();

    try {
      await addDoc(collection(db, 'productos'), {
        loteId: selectedLote.id,
        nombre: nombreLimpio,
        foto: prodForm.foto || '',
        unidadesCompradas: udsFinales,
        unidadesVendidas: 0,
        tallas: Object.keys(parsedSizes).length > 0 ? parsedSizes : null,
        tituloVinted: tituloLimpio,
        descripcionVinted: descLimpia,
        tituloAnuncio: tituloLimpio,
        descripcionAnuncio: descLimpia,
        precioCompra: pCompra,
        precioVentaObjetivo: pVenta,
        ingresadoReal: 0,
        creadoPor: activePartner,
        lastRelistAt: null,
        createdAt: now
      });

      await registrarLog(
        'Añadir Artículo',
        `Añadió ${udsFinales}x "${nombreLimpio}" en "${selectedLote.nombre}"`
      );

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
      setShowAddTemplateFields(false);
      showToast(`"${nombreLimpio}" añadido al stock (${udsFinales} uds)`);
    } catch {
      showToast('Error al guardar el artículo', 'error');
    }
  };

  // FIX #2: Abrir modal de edición de producto con Unidades Compradas exactas y sin sobrescritura silenciosa
  const abrirModalEditarProducto = (prod) => {
    setEditProdModal({
      ...prod,
      unidadesCompradas: String(Math.max(1, safeNum(prod.unidadesCompradas) || 1)),
      precioCompra: String(safeNum(prod.precioCompra)),
      precioVentaObjetivo: String(safeNum(prod.precioVentaObjetivo)),
      tallasText: stringifySizesMap(prod.tallas),
      tituloVinted: getProdTitleTemplate(prod),
      descripcionVinted: getProdDescTemplate(prod)
    });
  };

  // Botón explícito en el modal para sincronizar Unidades Compradas = Vendidas + Suma de tallas disponibles
  const sincronizarUnidadesConTallasModal = () => {
    if (!editProdModal) return;
    const parsedSizes = parseSizesInput(editProdModal.tallasText);
    const dispPorTallas = sumSizesAvailable(parsedSizes);
    const vendidas = safeNum(editProdModal.unidadesVendidas);
    const nuevoTotal = Math.max(1, vendidas + dispPorTallas);
    setEditProdModal((prev) => ({
      ...prev,
      unidadesCompradas: String(nuevoTotal)
    }));
    showToast(`Unidades sincronizadas: ${vendidas} vend. + ${dispPorTallas} en tallas = ${nuevoTotal} uds`);
  };

  // FIX #2: Guardar SIEMPRE el entero exacto de Unidades Compradas indicado por el usuario
  const guardarEdicionProducto = async (e) => {
    e.preventDefault();
    if (!editProdModal) return;

    const vendidasActuales = safeNum(editProdModal.unidadesVendidas);
    const compradasExactas = parseInt(editProdModal.unidadesCompradas, 10);

    if (!Number.isFinite(compradasExactas) || compradasExactas < 1) {
      showToast('Las unidades compradas deben ser al menos 1', 'error');
      return;
    }

    if (compradasExactas < vendidasActuales) {
      showToast(
        `No puedes bajar a ${compradasExactas} uds porque ya hay ${vendidasActuales} vendidas`,
        'error'
      );
      return;
    }

    const parsedSizes = parseSizesInput(editProdModal.tallasText);
    const hasSizes = Object.keys(parsedSizes).length > 0;
    const nuevoPrecioCompra = Math.max(0, parseFloat(editProdModal.precioCompra) || 0);
    const nuevoPrecioVentaObj = Math.max(0, parseFloat(editProdModal.precioVentaObjetivo) || 0);
    const nombreLimpio = (editProdModal.nombre || '').trim();
    const tituloLimpio = (editProdModal.tituloVinted || '').trim();
    const descLimpia = (editProdModal.descripcionVinted || '').trim();
    const prevCompradas = safeNum(
      productos.find((p) => p.id === editProdModal.id)?.unidadesCompradas
    );
    const prevPrecioCompra = safeNum(
      productos.find((p) => p.id === editProdModal.id)?.precioCompra
    );

    try {
      await updateDoc(doc(db, 'productos', editProdModal.id), {
        nombre: nombreLimpio,
        foto: editProdModal.foto || '',
        unidadesCompradas: compradasExactas,
        tallas: hasSizes ? parsedSizes : null,
        tituloVinted: tituloLimpio,
        descripcionVinted: descLimpia,
        tituloAnuncio: tituloLimpio,
        descripcionAnuncio: descLimpia,
        precioCompra: nuevoPrecioCompra,
        precioVentaObjetivo: nuevoPrecioVentaObj
      });

      // Si cambió el coste de compra o el nombre del producto, actualizamos también sus ventas vinculadas
      if (nuevoPrecioCompra !== prevPrecioCompra || nombreLimpio !== editProdModal.nombre) {
        const ventasDeEsteProd = ventas.filter((v) => v.productoId === editProdModal.id);
        for (const v of ventasDeEsteProd) {
          await updateDoc(doc(db, 'ventas', v.id), {
            productoNombre: nombreLimpio,
            precioCompra: nuevoPrecioCompra,
            beneficioBruto: safeNum(v.precioVentaReal) - nuevoPrecioCompra
          });
        }
      }

      const cambioUdsTxt =
        prevCompradas !== compradasExactas
          ? ` (Unidades compradas: ${prevCompradas} → ${compradasExactas})`
          : ` (${compradasExactas} uds)`;

      await registrarLog('Editar Artículo', `Editó "${nombreLimpio}"${cambioUdsTxt}`);
      setEditProdModal(null);
      showToast(`"${nombreLimpio}" guardado (${compradasExactas} uds compradas)`);
    } catch {
      showToast('Error al guardar cambios del artículo', 'error');
    }
  };

  // Reinicia el contador de 12 días al resubir el anuncio en Vinted
  const marcarResubidoHoy = async (prod) => {
    if (!prod) return;
    try {
      await updateDoc(doc(db, 'productos', prod.id), {
        lastRelistAt: Date.now()
      });
      await registrarLog('Relist Vinted', `Marcó resubido hoy "${prod.nombre}"`);
      showToast(`"${prod.nombre}" marcado como resubido hoy`);
    } catch {
      showToast('No se pudo actualizar la fecha de resubida', 'error');
    }
  };

  // Guardar edición rápida de plantilla desde el modal de Copiar Anuncio
  const guardarPlantillaRapida = async (e) => {
    e.preventDefault();
    if (!templateModalProd) return;
    const tLimpio = (templateModalProd.tituloVinted || '').trim();
    const dLimpio = (templateModalProd.descripcionVinted || '').trim();
    try {
      await updateDoc(doc(db, 'productos', templateModalProd.id), {
        tituloVinted: tLimpio,
        descripcionVinted: dLimpio,
        tituloAnuncio: tLimpio,
        descripcionAnuncio: dLimpio
      });
      showToast('Plantilla Vinted guardada');
    } catch {
      showToast('Error al guardar plantilla', 'error');
    }
  };

  const solicitarBorrarProducto = (prod) => {
    const ventasDelProd = ventas.filter((v) => v.productoId === prod.id);
    setConfirmModal({
      title: `¿Eliminar "${prod.nombre}"?`,
      message:
        ventasDelProd.length > 0
          ? `Se eliminará este artículo y sus ${ventasDelProd.length} venta(s) registradas.`
          : 'Se eliminará este modelo del lote actual.',
      onConfirm: async () => {
        try {
          for (const v of ventasDelProd) {
            await deleteDoc(doc(db, 'ventas', v.id));
          }
          await deleteDoc(doc(db, 'productos', prod.id));
          await registrarLog('Borrar Artículo', `Eliminó "${prod.nombre}"`);
          showToast('Artículo eliminado');
        } catch {
          showToast('Error al borrar artículo', 'error');
        }
      }
    });
  };

  // ==========================================================================
  // VENTAS + NUEVO FIX #1 (EDITAR VENTA YA REALIZADA CON CERO DERIVA CONTABLE)
  // ==========================================================================
  const abrirModalVenta = (prod) => {
    setVentaModalProd(prod);
    setPrecioVentaReal(String(prod.precioVentaObjetivo ?? ''));

    if (hasConfiguredSizes(prod)) {
      const firstAvailable = Object.entries(prod.tallas).find(([, q]) => safeNum(q) > 0);
      setTallaSeleccionadaVenta(firstAvailable ? firstAvailable[0] : '');
    } else {
      setTallaSeleccionadaVenta('');
    }

    const primeraMia = cuentas.find(
      (c) => c.estado === 'Abierta' && c.responsable === activePartner
    );
    const primeraActiva = primeraMia || cuentas.find((c) => c.estado === 'Abierta');
    setCuentaVentaId(primeraActiva ? primeraActiva.id : '');
  };

  const confirmarVenta = async (e) => {
    e.preventDefault();
    if (!ventaModalProd) return;
    const precioFinal = parseFloat(precioVentaReal);
    if (isNaN(precioFinal) || precioFinal < 0) return;

    const prodUsaTallas = hasConfiguredSizes(ventaModalProd);
    const tallasConStock = prodUsaTallas
      ? Object.entries(ventaModalProd.tallas).filter(([, q]) => safeNum(q) > 0)
      : [];

    if (prodUsaTallas && tallasConStock.length > 0 && !tallaSeleccionadaVenta) {
      showToast('Selecciona qué talla se ha vendido', 'error');
      return;
    }

    const costeUd = safeNum(ventaModalProd.precioCompra);
    const beneficioUd = precioFinal - costeUd;
    const cuentaUsada = cuentas.find((c) => c.id === cuentaVentaId);
    const etiquetaCuenta = cuentaUsada
      ? `${cuentaUsada.usuarioVinted ? '@' + cuentaUsada.usuarioVinted : cuentaUsada.dispositivo}`
      : 'Sin cuenta asignada';

    const nowObj = new Date();
    // Recálculo exacto a partir del array de ventas previas del producto + la nueva venta
    const sumaVentasPrevias = ventas
      .filter((v) => v.productoId === ventaModalProd.id)
      .reduce((acc, v) => acc + safeNum(v.precioVentaReal), 0);
    const countVentasPrevias = ventas.filter((v) => v.productoId === ventaModalProd.id).length;

    const updatedProductFields = {
      unidadesVendidas: Math.max(
        safeNum(ventaModalProd.unidadesVendidas) + 1,
        countVentasPrevias + 1
      ),
      ingresadoReal: Math.max(0, sumaVentasPrevias + precioFinal)
    };

    if (prodUsaTallas && tallaSeleccionadaVenta) {
      const nuevasTallas = { ...ventaModalProd.tallas };
      nuevasTallas[tallaSeleccionadaVenta] = Math.max(
        0,
        safeNum(nuevasTallas[tallaSeleccionadaVenta]) - 1
      );
      updatedProductFields.tallas = nuevasTallas;
    }

    try {
      await updateDoc(doc(db, 'productos', ventaModalProd.id), updatedProductFields);

      await addDoc(collection(db, 'ventas'), {
        productoId: ventaModalProd.id,
        productoNombre: ventaModalProd.nombre,
        tallaVendida: tallaSeleccionadaVenta || null,
        loteId: ventaModalProd.loteId,
        precioCompra: costeUd,
        precioVentaReal: precioFinal,
        beneficioBruto: beneficioUd,
        cuentaId: cuentaUsada ? cuentaUsada.id : '',
        cuentaNombre: etiquetaCuenta,
        admin: activePartner,
        creadoPor: activePartner,
        fecha: toLocalYMD(nowObj),
        fechaHora: nowObj.toLocaleString('es-ES'),
        fechaMs: nowObj.getTime()
      });

      await registrarLog(
        'Venta Registrada',
        `Vendió 1x "${ventaModalProd.nombre}"${
          tallaSeleccionadaVenta ? ` (Talla ${tallaSeleccionadaVenta})` : ''
        } por ${fmt(precioFinal)} en ${etiquetaCuenta}`
      );

      setVentaModalProd(null);
      setTallaSeleccionadaVenta('');
      showToast(
        `Venta cerrada: ${fmt(precioFinal)}${
          tallaSeleccionadaVenta ? ` · Talla ${tallaSeleccionadaVenta}` : ''
        }`
      );
    } catch {
      showToast('Error al registrar la venta', 'error');
    }
  };

  // FIX #1: Abrir modal para editar cualquier venta ya realizada
  const abrirModalEditarVenta = (venta) => {
    if (!venta) return;
    const fechaYMD =
      typeof venta.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(venta.fecha)
        ? venta.fecha
        : toLocalYMD(parseVentaDate(venta));

    setEditVentaModal({
      id: venta.id,
      productoId: venta.productoId,
      productoNombre: venta.productoNombre,
      loteId: venta.loteId,
      precioAnterior: safeNum(venta.precioVentaReal),
      precioVentaReal: String(safeNum(venta.precioVentaReal)),
      precioCompra: safeNum(venta.precioCompra),
      cuentaAnteriorId: venta.cuentaId || '',
      cuentaAnteriorNombre: venta.cuentaNombre || 'Sin cuenta asignada',
      cuentaId: venta.cuentaId || '',
      tallaAnterior: venta.tallaVendida || '',
      tallaVendida: venta.tallaVendida || '',
      fechaAnterior: fechaYMD,
      fecha: fechaYMD,
      fechaMsOriginal: safeNum(venta.fechaMs)
    });
  };

  // FIX #1: Guardar edición de venta recalculando ingresos exactos, DAC7, beneficio, fecha y tallas
  const guardarEdicionVenta = async (e) => {
    e.preventDefault();
    if (!editVentaModal) return;

    const nuevoPrecio = parseFloat(editVentaModal.precioVentaReal);
    if (!Number.isFinite(nuevoPrecio) || nuevoPrecio < 0) {
      showToast('Introduce un precio de venta válido (0 € o superior)', 'error');
      return;
    }

    const precioAnterior = safeNum(editVentaModal.precioAnterior);
    const diffPrecio = nuevoPrecio - precioAnterior;

    const prod = productos.find((p) => p.id === editVentaModal.productoId) || null;
    const costeBase = prod ? safeNum(prod.precioCompra) : safeNum(editVentaModal.precioCompra);
    const nuevoBeneficioBruto = nuevoPrecio - costeBase;

    const cuentaSeleccionada = cuentas.find((c) => c.id === editVentaModal.cuentaId) || null;
    const nuevoCuentaId = cuentaSeleccionada ? cuentaSeleccionada.id : '';
    const nuevoCuentaNombre = cuentaSeleccionada
      ? `${
          cuentaSeleccionada.usuarioVinted
            ? '@' + cuentaSeleccionada.usuarioVinted
            : cuentaSeleccionada.dispositivo
        }`
      : 'Sin cuenta asignada';

    const tallaAnt = (editVentaModal.tallaAnterior || '').trim();
    const tallaNueva = (editVentaModal.tallaVendida || '').trim();

    // Validación de stock de talla si el usuario cambió la talla vendida
    let updatedTallasMap = null;
    if (prod && hasConfiguredSizes(prod) && tallaAnt !== tallaNueva) {
      const nextMap = { ...prod.tallas };
      if (tallaNueva && safeNum(nextMap[tallaNueva]) <= 0) {
        showToast(`La talla ${tallaNueva} tiene 0 unidades disponibles actualmente`, 'error');
        return;
      }
      if (tallaAnt) {
        nextMap[tallaAnt] = safeNum(nextMap[tallaAnt]) + 1;
      }
      if (tallaNueva) {
        nextMap[tallaNueva] = Math.max(0, safeNum(nextMap[tallaNueva]) - 1);
      }
      updatedTallasMap = nextMap;
    }

    // Cálculo de fecha actualizada conservando orden cronológico coherente para las gráficas
    const nuevaFechaYMD =
      editVentaModal.fecha && /^\d{4}-\d{2}-\d{2}$/.test(editVentaModal.fecha)
        ? editVentaModal.fecha
        : editVentaModal.fechaAnterior;

    let nuevoFechaMs = editVentaModal.fechaMsOriginal || Date.now();
    let nuevoFechaHora = undefined;
    if (nuevaFechaYMD !== editVentaModal.fechaAnterior) {
      const parsedDate = new Date(`${nuevaFechaYMD}T12:00:00`);
      if (!isNaN(parsedDate.getTime())) {
        nuevoFechaMs = parsedDate.getTime();
        nuevoFechaHora = `${parsedDate.toLocaleDateString('es-ES')} (editada)`;
      }
    }

    try {
      // 1. Actualizar documento de venta en colección 'ventas'
      const ventaUpdatePayload = {
        precioVentaReal: nuevoPrecio,
        precioCompra: costeBase,
        beneficioBruto: nuevoBeneficioBruto,
        cuentaId: nuevoCuentaId,
        cuentaNombre: nuevoCuentaNombre,
        tallaVendida: tallaNueva || null,
        fecha: nuevaFechaYMD,
        fechaMs: nuevoFechaMs
      };
      if (nuevoFechaHora) {
        ventaUpdatePayload.fechaHora = nuevoFechaHora;
      }

      await updateDoc(doc(db, 'ventas', editVentaModal.id), ventaUpdatePayload);

      // 2. Recalcular exactamente ingresadoReal del producto desde TODAS sus ventas (cero deriva)
      if (prod) {
        const ventasDelProducto = ventas.filter((v) => v.productoId === prod.id);
        let nuevoIngresadoReal = 0;

        if (ventasDelProducto.length > 0) {
          nuevoIngresadoReal = ventasDelProducto.reduce((acc, v) => {
            const monto =
              v.id === editVentaModal.id ? nuevoPrecio : safeNum(v.precioVentaReal);
            return acc + monto;
          }, 0);
        } else {
          nuevoIngresadoReal = Math.max(0, safeNum(prod.ingresadoReal) + diffPrecio);
        }

        const prodPayload = {
          ingresadoReal: Math.max(0, nuevoIngresadoReal)
        };
        if (updatedTallasMap) {
          prodPayload.tallas = updatedTallasMap;
        }
        await updateDoc(doc(db, 'productos', prod.id), prodPayload);
      }

      // 3. Registrar detalle completo en auditoría
      const partesCambio = [];
      if (precioAnterior !== nuevoPrecio) {
        partesCambio.push(`de ${fmt(precioAnterior)} a ${fmt(nuevoPrecio)}`);
      } else {
        partesCambio.push(`importe ${fmt(nuevoPrecio)}`);
      }
      if (tallaAnt !== tallaNueva) {
        partesCambio.push(`talla ${tallaAnt || 'N/A'} → ${tallaNueva || 'N/A'}`);
      }
      if (editVentaModal.cuentaAnteriorId !== nuevoCuentaId) {
        partesCambio.push(`cuenta → ${nuevoCuentaNombre}`);
      }
      if (nuevaFechaYMD !== editVentaModal.fechaAnterior) {
        partesCambio.push(`fecha ${editVentaModal.fechaAnterior} → ${nuevaFechaYMD}`);
      }

      await registrarLog(
        'Editar Venta',
        `Editó venta de "${editVentaModal.productoNombre}" (${partesCambio.join(' · ')})`
      );

      setEditVentaModal(null);
      showToast(`Venta actualizada a ${fmt(nuevoPrecio)}`);
    } catch {
      showToast('Error al guardar la edición de la venta', 'error');
    }
  };

  const solicitarDeshacerVenta = (venta) => {
    setConfirmModal({
      title: '¿Anular esta venta?',
      message: `Se restarán ${fmt(venta.precioVentaReal)} de caja y se devolverá 1 unidad${
        venta.tallaVendida ? ` (Talla ${venta.tallaVendida})` : ''
      } al stock disponible de "${venta.productoNombre}".`,
      onConfirm: async () => {
        try {
          const prod = productos.find((p) => p.id === venta.productoId);
          if (prod) {
            const ventasRestantes = ventas.filter(
              (v) => v.productoId === prod.id && v.id !== venta.id
            );
            const ingresoExactoRestante = ventasRestantes.reduce(
              (acc, v) => acc + safeNum(v.precioVentaReal),
              0
            );

            const updatePayload = {
              unidadesVendidas: Math.max(0, safeNum(prod.unidadesVendidas) - 1),
              ingresadoReal: Math.max(0, ingresoExactoRestante)
            };
            if (venta.tallaVendida && prod.tallas && typeof prod.tallas === 'object') {
              updatePayload.tallas = {
                ...prod.tallas,
                [venta.tallaVendida]: safeNum(prod.tallas[venta.tallaVendida]) + 1
              };
            }
            await updateDoc(doc(db, 'productos', prod.id), updatePayload);
          }
          await deleteDoc(doc(db, 'ventas', venta.id));
          await registrarLog(
            'Anular Venta',
            `Anuló venta de "${venta.productoNombre}"${
              venta.tallaVendida ? ` (Talla ${venta.tallaVendida})` : ''
            } (${fmt(venta.precioVentaReal)})`
          );
          showToast('Venta anulada y stock restaurado');
        } catch {
          showToast('Error al anular la venta', 'error');
        }
      }
    });
  };

  // ==========================================================================
  // ACCIONES DE GASTOS OPERATIVOS GENERALES (FUERA DE LOTES)
  // ==========================================================================
  const agregarGastoGeneral = async (e) => {
    e.preventDefault();
    const concepto = gastoGenForm.concepto.trim();
    const importe = parseFloat(gastoGenForm.importe);
    if (!concepto || isNaN(importe) || importe <= 0) {
      showToast('Indica un concepto y un importe válido mayor a 0 €', 'error');
      return;
    }

    const fechaStr = gastoGenForm.fecha || toLocalYMD(new Date());
    const fechaMs = new Date(`${fechaStr}T12:00:00`).getTime() || Date.now();

    try {
      await addDoc(collection(db, 'gastos_generales'), {
        concepto,
        categoria: gastoGenForm.categoria,
        importe,
        pagadoPor: gastoGenForm.pagadoPor,
        registradoPor: activePartner,
        fecha: fechaStr,
        fechaMs,
        createdAt: Date.now()
      });

      await registrarLog(
        'Gasto Operativo',
        `Registró gasto "${concepto}" (${fmt(importe)}) · ${gastoGenForm.pagadoPor}`
      );

      setGastoGenForm((prev) => ({
        ...prev,
        concepto: '',
        importe: ''
      }));
      showToast(`Gasto añadido al desglose: ${fmt(importe)}`);
    } catch {
      showToast('Error al guardar el gasto', 'error');
    }
  };

  const guardarEdicionGastoGeneral = async (e) => {
    e.preventDefault();
    if (!editGastoGenModal) return;
    const conceptoLimpio = (editGastoGenModal.concepto || '').trim();
    const imp = parseFloat(editGastoGenModal.importe);
    if (!conceptoLimpio || isNaN(imp) || imp <= 0) {
      showToast('Indica un concepto y un importe mayor a 0 €', 'error');
      return;
    }
    const fechaStr = editGastoGenModal.fecha || toLocalYMD(new Date());
    const fechaMs = new Date(`${fechaStr}T12:00:00`).getTime() || Date.now();
    try {
      await updateDoc(doc(db, 'gastos_generales', editGastoGenModal.id), {
        concepto: conceptoLimpio,
        categoria: editGastoGenModal.categoria || 'Destacados Vinted',
        importe: imp,
        pagadoPor: editGastoGenModal.pagadoPor || 'Conjunto 50/50',
        fecha: fechaStr,
        fechaMs
      });
      await registrarLog(
        'Editar Gasto a Parte',
        `Actualizó gasto "${conceptoLimpio}" (${editGastoGenModal.categoria}) a ${fmt(imp)}`
      );
      setEditGastoGenModal(null);
      showToast('Gasto actualizado correctamente');
    } catch {
      showToast('Error al actualizar el gasto', 'error');
    }
  };

  const eliminarGastoGeneral = (gasto) => {
    setConfirmModal({
      title: `¿Eliminar gasto "${gasto.concepto}"?`,
      message: `Se quitará este gasto operativo de ${fmt(gasto.importe)} del cálculo global de La Caja.`,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'gastos_generales', gasto.id));
          await registrarLog(
            'Borrar Gasto Operativo',
            `Eliminó gasto "${gasto.concepto}" (${fmt(gasto.importe)})`
          );
          showToast('Gasto operativo eliminado');
        } catch {
          showToast('Error al eliminar gasto', 'error');
        }
      }
    });
  };

  // ==========================================================================
  // ACCIONES DE MULTICUENTAS Y PORTAPAPELES
  // ==========================================================================
  const guardarCuenta = async (e) => {
    e.preventDefault();
    const limpio = {
      ...cuentaForm,
      usuarioVinted: (cuentaForm.usuarioVinted || '').trim().replace(/^@/, '')
    };
    try {
      if (editingCuentaId) {
        const { id: _unused, ...payload } = limpio;
        await updateDoc(doc(db, 'cuentas', editingCuentaId), payload);
        await registrarLog(
          'Editar Multicuenta',
          `Actualizó cuenta ${limpio.usuarioVinted || limpio.dispositivo}`
        );
        showToast('Multicuenta actualizada');
      } else {
        await addDoc(collection(db, 'cuentas'), {
          ...limpio,
          createdAt: Date.now()
        });
        await registrarLog(
          'Nueva Multicuenta',
          `Añadió cuenta ${limpio.usuarioVinted || limpio.dispositivo}`
        );
        showToast('Multicuenta registrada');
      }
      setShowCuentaForm(false);
      setEditingCuentaId(null);
      setCuentaForm({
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
        responsable: activePartner || 'Miguel'
      });
    } catch {
      showToast('Error al guardar multicuenta', 'error');
    }
  };

  const copiarTexto = async (key, txt, label = 'Texto') => {
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(String(txt));
    } catch {
      const area = document.createElement('textarea');
      area.value = String(txt);
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopiedKey(key);
    showToast(`${label} copiado al portapapeles`);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
  };

  // ==========================================================================
  // 4. MOTOR MATEMÁTICO: SEMÁFORO ESTANCADOS, LOTES PROPIOS Y LA CAJA GLOBAL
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
  const orphanProductos = useMemo(
    () => (syncReady ? productos.filter((p) => !validLoteIds.has(p.loteId)) : []),
    [productos, validLoteIds, syncReady]
  );

  const limpiarRegistrosHuerfanos = async () => {
    if (orphanVentas.length === 0 && orphanProductos.length === 0) return;
    try {
      for (const v of orphanVentas) {
        await deleteDoc(doc(db, 'ventas', v.id));
      }
      for (const p of orphanProductos) {
        await deleteDoc(doc(db, 'productos', p.id));
      }
      await registrarLog(
        'Limpieza Base Datos',
        `Eliminó ${orphanVentas.length} venta(s) y ${orphanProductos.length} producto(s) huérfanos`
      );
      showToast('Registros huérfanos eliminados');
    } catch {
      showToast('Error al limpiar registros huérfanos', 'error');
    }
  };

  // Mapa exacto de suma de ventas por producto para blindar la precisión en tiempo real
  const salesSumByProduct = useMemo(() => {
    const map = {};
    activeVentas.forEach((v) => {
      if (v.productoId) {
        map[v.productoId] = (map[v.productoId] || 0) + safeNum(v.precioVentaReal);
      }
    });
    return map;
  }, [activeVentas]);

  // Mapa rápido de última venta por producto para el Semáforo de Stock Estancado (+12d)
  const lastSaleMsByProduct = useMemo(() => {
    const map = {};
    activeVentas.forEach((v) => {
      const ms = safeNum(v.fechaMs);
      if (v.productoId && ms > (map[v.productoId] || 0)) {
        map[v.productoId] = ms;
      }
    });
    return map;
  }, [activeVentas]);

  const getStagnantInfo = (prod) => {
    const disp = Math.max(0, safeNum(prod.unidadesCompradas) - safeNum(prod.unidadesVendidas));
    if (disp <= 0) {
      return { isStagnant: false, daysElapsed: 0 };
    }
    const lastSale = lastSaleMsByProduct[prod.id] || 0;
    const lastRelist = safeNum(prod.lastRelistAt);
    const created = safeNum(prod.createdAt);
    const referenceMs = Math.max(lastSale, lastRelist, created);

    if (!referenceMs) return { isStagnant: false, daysElapsed: 0 };
    const daysElapsed = Math.max(0, Math.floor((Date.now() - referenceMs) / DAY_MS));
    return {
      isStagnant: daysElapsed >= STAGNANT_DAYS_THRESHOLD,
      daysElapsed
    };
  };

  // Cálculo limpio de un subconjunto de lotes + gastos operativos asignados opcionales
  const calcularMetricasDeLotes = (subsetLotes, extraOperatingCost = 0) => {
    const subsetIds = new Set(subsetLotes.map((l) => l.id));
    const subsetProds = activeProductos.filter((p) => subsetIds.has(p.loteId));
    const subsetVentas = activeVentas.filter((v) => subsetIds.has(v.loteId));

    const costePrendas = subsetProds.reduce(
      (acc, p) => acc + safeNum(p.precioCompra) * safeNum(p.unidadesCompradas),
      0
    );
    const totalDestacados = subsetLotes.reduce(
      (acc, l) => acc + safeNum(l.gastoDestacados),
      0
    );
    const totalEnvio = subsetLotes.reduce((acc, l) => acc + safeNum(l.gastoEnvio), 0);
    const gastosOperativosExtra = safeNum(extraOperatingCost);

    const inversionLotesPura = costePrendas + totalDestacados + totalEnvio;
    const inversionTotal = inversionLotesPura + gastosOperativosExtra;

    const udsCompradas = subsetProds.reduce(
      (acc, p) => acc + safeNum(p.unidadesCompradas),
      0
    );
    const udsVendidas = subsetProds.reduce(
      (acc, p) => acc + safeNum(p.unidadesVendidas),
      0
    );
    const stockDisponible = Math.max(0, udsCompradas - udsVendidas);

    const valorStockRestante = subsetProds.reduce((acc, p) => {
      const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
      return acc + disp * safeNum(p.precioVentaObjetivo);
    }, 0);

    const recoleccionHoy = subsetVentas.reduce(
      (acc, v) => acc + safeNum(v.precioVentaReal),
      0
    );
    const facturacionEsperada = recoleccionHoy + valorStockRestante;

    const beneficioNetoReal = recoleccionHoy - inversionTotal;
    const beneficioLimpioPositivo = Math.max(0, beneficioNetoReal);
    const beneficioEsperado100 = facturacionEsperada - inversionTotal;
    const faltaRecuperar = Math.max(0, inversionTotal - recoleccionHoy);
    const porcentajeRecuperacion = calcPct(recoleccionHoy, inversionTotal);
    const roiPct =
      inversionTotal > 0 ? ((recoleccionHoy - inversionTotal) / inversionTotal) * 100 : 0;

    return {
      numLotes: subsetLotes.length,
      costePrendas,
      totalDestacados,
      totalEnvio,
      gastosOperativosExtra,
      inversionLotesPura,
      inversionTotal,
      udsCompradas,
      udsVendidas,
      stockDisponible,
      valorStockRestante,
      recoleccionHoy,
      facturacionEsperada,
      beneficioNetoReal,
      beneficioLimpioPositivo,
      beneficioEsperado100,
      faltaRecuperar,
      porcentajeRecuperacion,
      roiPct
    };
  };

  // Desglose de Gastos a Parte (Destacados Vinted, Móviles/SIMs, Embalaje y Otros)
  const resumenGastosGenerales = useMemo(() => {
    let total = 0;
    let esteban = 0;
    let miguel = 0;
    let destacados = 0;
    let movilesSim = 0;
    let embalaje = 0;
    let otros = 0;

    gastosGenerales.forEach((g) => {
      const imp = safeNum(g.importe);
      const cat = g.categoria || '';
      const conc = (g.concepto || '').toLowerCase();

      total += imp;
      if (g.pagadoPor === 'Esteban') {
        esteban += imp;
      } else if (g.pagadoPor === 'Miguel') {
        miguel += imp;
      } else {
        esteban += imp / 2;
        miguel += imp / 2;
      }

      if (cat === 'Destacados Vinted' || conc.includes('destaca') || conc.includes('escaparate')) {
        destacados += imp;
      } else if (
        cat === 'Compra de Móviles / Dispositivos' ||
        cat === 'Tarjetas SIM / Proxies' ||
        conc.includes('movil') ||
        conc.includes('móvil') ||
        conc.includes('iphone')
      ) {
        movilesSim += imp;
      } else if (cat === 'Embalaje y Envíos' || cat === 'Etiquetas / Impresora') {
        embalaje += imp;
      } else {
        otros += imp;
      }
    });

    return { total, esteban, miguel, destacados, movilesSim, embalaje, otros };
  }, [gastosGenerales]);

  // Agrupación de lotes por propietario
  const lotesEsteban = useMemo(
    () => lotes.filter((l) => getLotOwner(l) === 'Esteban'),
    [lotes]
  );
  const lotesMiguel = useMemo(
    () => lotes.filter((l) => getLotOwner(l) === 'Miguel'),
    [lotes]
  );
  const lotesSinAsignar = useMemo(
    () => lotes.filter((l) => !getLotOwner(l)),
    [lotes]
  );

  // Lotes del socio conectado (Todos = activos + archivados para sus totales históricos)
  const misLotesTodos = useMemo(() => {
    if (activePartner === 'Esteban') return lotesEsteban;
    if (activePartner === 'Miguel') return lotesMiguel;
    return [];
  }, [activePartner, lotesEsteban, lotesMiguel]);

  const misLotesActivos = useMemo(
    () => misLotesTodos.filter((l) => !l.archivado),
    [misLotesTodos]
  );
  const misLotesArchivados = useMemo(
    () => misLotesTodos.filter((l) => Boolean(l.archivado)),
    [misLotesTodos]
  );

  const misLotesVisibles = loteSubTab === 'activos' ? misLotesActivos : misLotesArchivados;

  // Métricas en Pestaña 1 (100% individuales de los lotes del socio conectado)
  const misMetricasIndividuales = useMemo(
    () => calcularMetricasDeLotes(misLotesTodos, 0),
    [misLotesTodos, activeProductos, activeVentas]
  );

  // Métricas en Pestaña 2: La Caja (Incluye TODOS los lotes activos + archivados Y gastos operativos)
  const metricasCajaEsteban = useMemo(
    () => calcularMetricasDeLotes(lotesEsteban, resumenGastosGenerales.esteban),
    [lotesEsteban, activeProductos, activeVentas, resumenGastosGenerales.esteban]
  );

  const metricasCajaMiguel = useMemo(
    () => calcularMetricasDeLotes(lotesMiguel, resumenGastosGenerales.miguel),
    [lotesMiguel, activeProductos, activeVentas, resumenGastosGenerales.miguel]
  );

  const metricasGlobalesCaja = useMemo(
    () => calcularMetricasDeLotes(lotes, resumenGastosGenerales.total),
    [lotes, activeProductos, activeVentas, resumenGastosGenerales.total]
  );

  const selectedLoteMetrics = useMemo(
    () => (selectedLote ? calcularMetricasDeLotes([selectedLote], 0) : null),
    [selectedLote, activeProductos, activeVentas]
  );

  // Artículos enriquecidos del lote abierto con ingresos sincronizados y semáforo de estancamiento
  const productosDelLoteAbierto = useMemo(() => {
    if (!selectedLote) return [];
    return activeProductos
      .filter((p) => p.loteId === selectedLote.id)
      .map((p) => {
        const stag = getStagnantInfo(p);
        const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
        const hasRecordedSales = Object.prototype.hasOwnProperty.call(salesSumByProduct, p.id);
        const ingresoExacto = hasRecordedSales
          ? salesSumByProduct[p.id]
          : safeNum(p.ingresadoReal);
        const benReal = ingresoExacto - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);
        return {
          ...p,
          ingresadoReal: ingresoExacto,
          disp,
          benReal,
          isStagnant: stag.isStagnant,
          daysElapsed: stag.daysElapsed
        };
      });
  }, [selectedLote, activeProductos, lastSaleMsByProduct, salesSumByProduct]);

  const stagnantCountInLot = useMemo(
    () => productosDelLoteAbierto.filter((p) => p.isStagnant).length,
    [productosDelLoteAbierto]
  );

  const productosFiltradosLote = useMemo(() => {
    return productosDelLoteAbierto.filter((p) => {
      const matchText = (p.nombre || '')
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase());
      const matchStag = onlyStagnantFilter ? p.isStagnant : true;
      return matchText && matchStag;
    });
  }, [productosDelLoteAbierto, searchQuery, onlyStagnantFilter]);

  // Ventas globales filtradas para el listado editable en "La Caja"
  const ventasGlobalesFiltradas = useMemo(() => {
    const q = cajaVentasSearch.trim().toLowerCase();
    return activeVentas.filter((v) => {
      if (!q) return true;
      const loteNom = lotes.find((l) => l.id === v.loteId)?.nombre || '';
      return (
        (v.productoNombre || '').toLowerCase().includes(q) ||
        (v.cuentaNombre || '').toLowerCase().includes(q) ||
        loteNom.toLowerCase().includes(q) ||
        (v.fecha || '').toLowerCase().includes(q)
      );
    });
  }, [activeVentas, cajaVentasSearch, lotes]);

  // ==========================================================================
  // SERIES TEMPORALES EN LA CAJA: SEMANAL | MENSUAL | ANUAL
  // ==========================================================================
  const evolucionDataObj = useMemo(() => {
    const now = new Date();
    const todayEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999
    );

    const diasCortos = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const mesesCortos = [
      'Ene',
      'Feb',
      'Mar',
      'Abr',
      'May',
      'Jun',
      'Jul',
      'Ago',
      'Sep',
      'Oct',
      'Nov',
      'Dic'
    ];

    if (evolucionPeriodo === 'semanal') {
      const buckets = [];
      const mapByYMD = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = toLocalYMD(d);
        const label = `${diasCortos[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}`;
        const item = { key, etiqueta: label, recoleccion: 0, beneficio: 0, ventas: 0 };
        buckets.push(item);
        mapByYMD[key] = item;
      }

      let recPeriodo = 0;
      let benBrutoVentas = 0;
      let ventasCount = 0;

      activeVentas.forEach((v) => {
        const d = parseVentaDate(v);
        const key = toLocalYMD(d);
        if (mapByYMD[key]) {
          const rec = safeNum(v.precioVentaReal);
          const ben = safeNum(v.beneficioBruto);
          mapByYMD[key].recoleccion += rec;
          mapByYMD[key].beneficio += ben;
          mapByYMD[key].ventas += 1;
          recPeriodo += rec;
          benBrutoVentas += ben;
          ventasCount += 1;
        }
      });

      return {
        tituloRango: 'Últimos 7 días (día por día)',
        puntos: buckets,
        recoleccionPeriodo: recPeriodo,
        beneficioPeriodo: benBrutoVentas,
        ventasPeriodo: ventasCount
      };
    }

    if (evolucionPeriodo === 'mensual') {
      const buckets = [];
      const mapByYMD = {};
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = toLocalYMD(d);
        const label = `${String(d.getDate()).padStart(2, '0')} ${mesesCortos[d.getMonth()]}`;
        const item = { key, etiqueta: label, recoleccion: 0, beneficio: 0, ventas: 0 };
        buckets.push(item);
        mapByYMD[key] = item;
      }

      let recPeriodo = 0;
      let benBrutoVentas = 0;
      let ventasCount = 0;

      activeVentas.forEach((v) => {
        const d = parseVentaDate(v);
        if (d <= todayEnd) {
          const key = toLocalYMD(d);
          if (mapByYMD[key]) {
            const rec = safeNum(v.precioVentaReal);
            const ben = safeNum(v.beneficioBruto);
            mapByYMD[key].recoleccion += rec;
            mapByYMD[key].beneficio += ben;
            mapByYMD[key].ventas += 1;
            recPeriodo += rec;
            benBrutoVentas += ben;
            ventasCount += 1;
          }
        }
      });

      return {
        tituloRango: 'Últimos 30 días',
        puntos: buckets,
        recoleccionPeriodo: recPeriodo,
        beneficioPeriodo: benBrutoVentas,
        ventasPeriodo: ventasCount
      };
    }

    // Anual (12 meses del año en curso)
    const currentYear = now.getFullYear();
    const buckets = mesesCortos.map((mesNombre, idx) => ({
      key: `${currentYear}-${idx}`,
      etiqueta: mesNombre,
      recoleccion: 0,
      beneficio: 0,
      ventas: 0
    }));

    let recPeriodo = 0;
    let benBrutoVentas = 0;
    let ventasCount = 0;

    activeVentas.forEach((v) => {
      const d = parseVentaDate(v);
      if (d.getFullYear() === currentYear) {
        const mIdx = d.getMonth();
        const rec = safeNum(v.precioVentaReal);
        const ben = safeNum(v.beneficioBruto);
        buckets[mIdx].recoleccion += rec;
        buckets[mIdx].beneficio += ben;
        buckets[mIdx].ventas += 1;
        recPeriodo += rec;
        benBrutoVentas += ben;
        ventasCount += 1;
      }
    });

    return {
      tituloRango: `Ejercicio Anual ${currentYear} (Ene - Dic)`,
      puntos: buckets,
      recoleccionPeriodo: recPeriodo,
      beneficioPeriodo: benBrutoVentas,
      ventasPeriodo: ventasCount
    };
  }, [activeVentas, evolucionPeriodo]);

  const chartTopProductos = useMemo(() => {
    return [...activeProductos]
      .map((p) => {
        const hasSales = Object.prototype.hasOwnProperty.call(salesSumByProduct, p.id);
        const ing = hasSales ? salesSumByProduct[p.id] : safeNum(p.ingresadoReal);
        const ben = ing - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);
        return {
          nombre: (p.nombre || '').length > 14 ? p.nombre.slice(0, 13) + '…' : p.nombre || 'Item',
          ingresos: ing,
          beneficio: Math.max(0, ben),
          vendidas: safeNum(p.unidadesVendidas)
        };
      })
      .filter((p) => p.vendidas > 0)
      .sort((a, b) => b.ingresos - a.ingresos)
      .slice(0, 6);
  }, [activeProductos, salesSumByProduct]);

  // Multicuentas enriquecidas con Semáforo Fiscal DAC7
  const cuentasConDAC7 = useMemo(() => {
    return cuentas.map((c) => {
      const ventasCuenta = activeVentas.filter((v) => v.cuentaId === c.id);
      const numVentas = ventasCuenta.length;
      const eurosCuenta = ventasCuenta.reduce((acc, v) => acc + safeNum(v.precioVentaReal), 0);
      const ratioDAC7 =
        c.tipo === 'Pro'
          ? 0
          : Math.max((numVentas / 30) * 100, (eurosCuenta / 2000) * 100);

      let nivel = 'green';
      if (c.tipo === 'Pro') nivel = 'pro';
      else if (ratioDAC7 >= 85) nivel = 'red';
      else if (ratioDAC7 >= 65) nivel = 'amber';

      return {
        ...c,
        numVentas,
        eurosCuenta,
        ratioDAC7,
        nivel
      };
    });
  }, [cuentas, activeVentas]);

  // Exportación completa a Excel (.CSV UTF-8 con BOM y ';')
  const exportarExcelCSV = () => {
    const stockHeaders = [
      'SECCION',
      'Lote',
      'Estado Lote',
      'Socio Propietario',
      'Articulo',
      'Tallas Disponibles',
      'Uds Compradas',
      'Uds Vendidas',
      'Stock Disponible',
      'Compra Ud (EUR)',
      'Venta Obj (EUR)',
      'Ingresado Real (EUR)',
      'Margen Acumulado (EUR)'
    ];

    const stockRows = activeProductos.map((p) => {
      const loteObj = lotes.find((l) => l.id === p.loteId);
      const loteNom = loteObj?.nombre || 'Sin lote';
      const estadoLote = loteObj?.archivado ? 'Archivado' : 'Activo';
      const propietario = getLotOwner(loteObj) || 'Sin asignar';
      const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
      const hasSales = Object.prototype.hasOwnProperty.call(salesSumByProduct, p.id);
      const ing = hasSales ? salesSumByProduct[p.id] : safeNum(p.ingresadoReal);
      const ben = ing - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);
      const tallasTxt = stringifySizesMap(p.tallas) || 'Unica';

      return [
        '"INVENTARIO"',
        `"${loteNom.replace(/"/g, '""')}"`,
        `"${estadoLote}"`,
        `"${propietario}"`,
        `"${(p.nombre || '').replace(/"/g, '""')}"`,
        `"${tallasTxt.replace(/"/g, '""')}"`,
        safeNum(p.unidadesCompradas),
        safeNum(p.unidadesVendidas),
        disp,
        safeNum(p.precioCompra).toFixed(2).replace('.', ','),
        safeNum(p.precioVentaObjetivo).toFixed(2).replace('.', ','),
        ing.toFixed(2).replace('.', ','),
        ben.toFixed(2).replace('.', ',')
      ].join(';');
    });

    const gastosTitle = [
      '',
      'SECCION;Concepto Gasto Operativo;Categoria;Pagado Por;Fecha;Importe (EUR)'
    ];

    const gastosRows = gastosGenerales.map((g) =>
      [
        '"GASTO_OPERATIVO"',
        `"${(g.concepto || '').replace(/"/g, '""')}"`,
        `"${(g.categoria || '').replace(/"/g, '""')}"`,
        `"${g.pagadoPor || 'Conjunto 50/50'}"`,
        `"${g.fecha || ''}"`,
        safeNum(g.importe).toFixed(2).replace('.', ',')
      ].join(';')
    );

    const csvContent =
      '\uFEFF' + [stockHeaders.join(';'), ...stockRows, ...gastosTitle, ...gastosRows].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vinted_Control_Pro_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    registrarLog('Exportar CSV', 'Descargó informe completo Excel (.CSV) de stock y gastos');
    showToast('Informe Excel (.CSV) descargado');
  };

  // ==========================================================================
  // 5. SISTEMA DE DISEÑO CYBER-MINIMALIST FUTURISTA
  // ==========================================================================
  const theme = {
    bg: darkMode ? 'bg-[#07090d] text-zinc-100' : 'bg-[#f4f7fb] text-slate-900',
    header: darkMode
      ? 'bg-[#080b11]/80 border-white/[0.08] backdrop-blur-2xl'
      : 'bg-white/85 border-slate-200/90 backdrop-blur-2xl shadow-sm',
    card: darkMode
      ? 'bg-[#0d1219]/85 border-white/[0.08] backdrop-blur-xl shadow-[0_14px_38px_-14px_rgba(0,0,0,0.65)]'
      : 'bg-white/95 border-slate-200/90 backdrop-blur-xl shadow-sm',
    cardInteractive: darkMode
      ? 'bg-[#0d1219]/90 border-white/[0.09] hover:border-[#00e5ff]/55 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_-12px_rgba(0,229,255,0.22)]'
      : 'bg-white border-slate-200/90 hover:border-[#00b6bd] hover:-translate-y-0.5 hover:shadow-md',
    subtle: darkMode
      ? 'bg-[#121923]/90 border-white/[0.07]'
      : 'bg-slate-100/90 border-slate-200/90',
    input: darkMode
      ? 'bg-[#070a0f] border-white/[0.11] text-zinc-100 placeholder-zinc-500 focus:border-[#00e5ff] focus:ring-2 focus:ring-[#00e5ff]/20'
      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#00b6bd] focus:ring-2 focus:ring-[#00b6bd]/20',
    muted: darkMode ? 'text-zinc-400' : 'text-slate-500',
    divider: darkMode ? 'border-white/[0.07]' : 'border-slate-200',
    chartGrid: darkMode ? '#182232' : '#e2e8f0',
    chartTooltipBg: darkMode ? '#0b1017' : '#ffffff',
    chartTooltipBorder: darkMode ? '#223047' : '#cbd5e1'
  };

  const hasDacAlert = cuentasConDAC7.some((c) => c.nivel === 'red' || c.nivel === 'amber');
  const totalOrphansCount = orphanVentas.length + orphanProductos.length;

  const customStyles = (
    <style>{`
      @keyframes vcEnter {
        from { opacity: 0; transform: translateY(10px) scale(0.995); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes vcShake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-8px); }
        40% { transform: translateX(8px); }
        60% { transform: translateX(-5px); }
        80% { transform: translateX(5px); }
      }
      @keyframes vcFloatOrb {
        0%, 100% { transform: translate3d(0px, 0px, 0) scale(1); opacity: 0.38; }
        50% { transform: translate3d(22px, -18px, 0) scale(1.08); opacity: 0.62; }
      }
      @keyframes vcBarShimmer {
        0% { background-position: 0% 50%; }
        100% { background-position: 200% 50%; }
      }
      .vc-fade-up {
        animation: vcEnter 0.32s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .vc-shake {
        animation: vcShake 0.42s ease-in-out;
      }
      .vc-orb {
        animation: vcFloatOrb 11s ease-in-out infinite;
      }
      .vc-shimmer-bar {
        background-size: 200% 100%;
        animation: vcBarShimmer 4s linear infinite;
      }
      .vc-cyber-grid {
        background-size: 36px 36px;
        background-image:
          linear-gradient(to right, rgba(0, 229, 255, 0.035) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(0, 229, 255, 0.035) 1px, transparent 1px);
      }
      ::-webkit-scrollbar {
        width: 7px;
        height: 7px;
      }
      ::-webkit-scrollbar-track {
        background: transparent;
      }
      ::-webkit-scrollbar-thumb {
        background: rgba(113, 113, 122, 0.35);
        border-radius: 9999px;
      }
      ::-webkit-scrollbar-thumb:hover {
        background: rgba(0, 229, 255, 0.55);
      }
    `}</style>
  );

  // ==========================================================================
  // PORTAL DE LOGIN FUTURISTA CON SELECTOR INTERACTIVO ESTEBAN / MIGUEL
  // ==========================================================================
  if (!activePartner) {
    return (
      <div
        className={`min-h-screen relative overflow-hidden flex items-center justify-center p-4 transition-colors duration-300 ${theme.bg} vc-cyber-grid`}
      >
        {customStyles}

        <div className="pointer-events-none fixed -top-36 -left-28 w-[420px] h-[420px] rounded-full bg-[#00e5ff]/15 blur-[135px] vc-orb" />
        <div className="pointer-events-none fixed -bottom-36 -right-28 w-[420px] h-[420px] rounded-full bg-emerald-500/15 blur-[135px] vc-orb" />

        <button
          onClick={toggleDarkMode}
          className={`fixed top-5 right-5 p-2.5 rounded-2xl border transition cursor-pointer z-20 ${theme.card}`}
          title="Alternar Modo Oscuro / Claro"
        >
          {darkMode ? (
            <Sun size={17} className="text-amber-400" />
          ) : (
            <Moon size={17} className="text-slate-700" />
          )}
        </button>

        <div
          className={`w-full max-w-md rounded-3xl border p-7 sm:p-9 relative z-10 vc-fade-up ${
            loginShake ? 'vc-shake' : ''
          } ${theme.card}`}
        >
          <div className="absolute inset-x-10 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#00e5ff]/70 to-transparent" />

          <div className="flex flex-col items-center text-center mb-7">
            <div className="relative mb-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#00e5ff] via-[#00b6bd] to-emerald-400 flex items-center justify-center text-[#05080c] font-black text-2xl shadow-[0_0_35px_rgba(0,229,255,0.45)]">
                V
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#07090d] flex items-center justify-center border border-[#00e5ff]/60">
                <Lock size={10} className="text-[#00e5ff]" />
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/25 mb-2.5">
              <ShieldCheck size={12} /> Plataforma SaaS Privada
            </div>

            <h1 className="text-2xl font-black tracking-tight">
              VINTED CONTROL <span className="text-[#00e5ff]">// PRO</span>
            </h1>
            <p className={`text-xs mt-1 ${theme.muted}`}>
              Selecciona tu perfil de socio para abrir tu espacio y La Caja común
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-6">
            {[
              {
                id: 'esteban',
                name: 'Esteban',
                role: 'Socio Co-Fundador',
                initial: 'E',
                accent: 'emerald'
              },
              {
                id: 'miguel',
                name: 'Miguel',
                role: 'Socio Co-Fundador',
                initial: 'M',
                accent: 'cyan'
              }
            ].map((socio) => {
              const selected = loginUsername.trim().toLowerCase() === socio.id;
              const isCyan = socio.accent === 'cyan';
              return (
                <button
                  key={socio.id}
                  type="button"
                  onClick={() => {
                    setLoginUsername(socio.id);
                    setLoginError('');
                  }}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                    selected
                      ? isCyan
                        ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_24px_rgba(0,229,255,0.22)]'
                        : 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                      : `${theme.subtle} opacity-80 hover:opacity-100`
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`w-8 h-8 rounded-xl font-black text-sm flex items-center justify-center ${
                        isCyan
                          ? 'bg-cyan-400 text-[#041217]'
                          : 'bg-emerald-400 text-[#04150e]'
                      }`}
                    >
                      {socio.initial}
                    </span>
                    {selected && (
                      <CheckCircle2
                        size={16}
                        className={isCyan ? 'text-cyan-400' : 'text-emerald-400'}
                      />
                    )}
                  </div>
                  <p className="font-extrabold text-sm leading-tight">{socio.name}</p>
                  <p className={`text-[10px] mt-0.5 ${theme.muted}`}>{socio.role}</p>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                className={`block text-[11px] font-bold uppercase tracking-wider mb-1.5 ${theme.muted}`}
              >
                Usuario de Acceso
              </label>
              <div className="relative">
                <User
                  size={15}
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.muted}`}
                />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="esteban o miguel"
                  value={loginUsername}
                  onChange={(e) => {
                    setLoginUsername(e.target.value);
                    setLoginError('');
                  }}
                  className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm font-semibold outline-none transition ${theme.input}`}
                />
              </div>
            </div>

            <div>
              <label
                className={`block text-[11px] font-bold uppercase tracking-wider mb-1.5 ${theme.muted}`}
              >
                Clave de Seguridad
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.muted}`}
                />
                <input
                  type={showLoginPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setLoginError('');
                  }}
                  className={`w-full pl-10 pr-11 py-3 rounded-xl border text-sm font-semibold outline-none transition ${theme.input}`}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass(!showLoginPass)}
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 ${theme.muted} hover:text-current cursor-pointer`}
                >
                  {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-400 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#00e5ff] via-[#00b6bd] to-emerald-400 hover:brightness-110 text-[#041014] font-black text-sm tracking-wide shadow-[0_0_28px_rgba(0,229,255,0.35)] transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>
                Desbloquear Panel de{' '}
                {loginUsername.trim().toLowerCase() === 'esteban' ? 'Esteban' : 'Miguel'}
              </span>
              <ChevronRight size={17} strokeWidth={2.5} />
            </button>
          </form>

          <div
            className={`mt-6 pt-4 border-t ${theme.divider} flex items-center justify-between text-[11px] ${theme.muted}`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  fbError
                    ? 'bg-amber-400'
                    : syncReady
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-cyan-400'
                }`}
              />
              {fbError ? 'Aviso conexión Firebase' : 'Cloud Sync vinted-2422a'}
            </span>
            <span className="font-mono text-[10px] opacity-80">PRO v3.2</span>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // PANEL PRINCIPAL DESBLOQUEADO (DESKTOP + FLOATING DOCK MÓVIL)
  // ==========================================================================
  const navItems = [
    { id: 'mis-lotes', label: 'Mis Lotes', icon: FolderKanban },
    { id: 'caja', label: 'La Caja', icon: LayoutDashboard },
    { id: 'cuentas', label: 'Multicuentas', icon: Smartphone, alert: hasDacAlert },
    { id: 'admin', label: 'Admin', icon: ShieldCheck, alert: totalOrphansCount > 0 }
  ];

  const isMiguel = activePartner === 'Miguel';
  const prodForEditSale = editVentaModal
    ? productos.find((p) => p.id === editVentaModal.productoId) || null
    : null;

  return (
    <div
      className={`min-h-screen relative pb-24 md:pb-12 transition-colors duration-300 ${theme.bg} vc-cyber-grid`}
    >
      {customStyles}

      {darkMode && (
        <>
          <div className="pointer-events-none fixed top-0 left-1/3 w-[620px] h-44 bg-[#00e5ff]/[0.07] blur-[120px] z-0" />
          <div className="pointer-events-none fixed bottom-0 right-1/4 w-[520px] h-44 bg-emerald-500/[0.06] blur-[120px] z-0" />
        </>
      )}

      {/* NOTIFICACIÓN TOAST FLOTANTE */}
      {toast && (
        <div
          className={`fixed bottom-24 md:bottom-6 right-4 sm:right-6 z-50 px-4 py-3 rounded-2xl border backdrop-blur-2xl text-xs font-bold shadow-2xl flex items-center gap-2.5 vc-fade-up ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/45 text-rose-200'
              : 'bg-[#0b1017]/95 border-[#00e5ff]/45 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={15} className="text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 size={15} className="text-[#00e5ff] shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* BARRA SUPERIOR STICKY GLASS */}
      <header className={`sticky top-0 z-30 border-b ${theme.header}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            onClick={() => {
              setActiveTab('mis-lotes');
              setSelectedLoteId(null);
            }}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00e5ff] via-[#00b6bd] to-emerald-400 flex items-center justify-center text-[#041014] font-black text-base shadow-[0_0_22px_rgba(0,229,255,0.38)] group-hover:scale-105 transition-transform">
              V
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-sm sm:text-base tracking-tight">
                  VINTED CONTROL <span className="text-[#00b6bd]">// PRO</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  SYNC
                </span>
              </div>
              <p className={`text-[11px] leading-none mt-0.5 ${theme.muted}`}>
                Operativa de {activePartner} · Base vinted-2422a
              </p>
            </div>
          </button>

          {/* Navegación Desktop */}
          <nav
            className={`hidden md:flex items-center gap-1 p-1 rounded-2xl border ${theme.subtle}`}
          >
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'mis-lotes') setSelectedLoteId(null);
                  }}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] shadow-[0_0_20px_rgba(0,229,255,0.32)]'
                      : `${theme.muted} hover:text-current`
                  }`}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                  {tab.alert && (
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping absolute top-1.5 right-1.5" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Socio Activo + Tema + Cerrar Sesión */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${
                isMiguel
                  ? 'bg-cyan-500/12 border-cyan-400/35 text-cyan-300'
                  : 'bg-emerald-500/12 border-emerald-400/35 text-emerald-300'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-lg flex items-center justify-center font-black text-[11px] ${
                  isMiguel ? 'bg-cyan-400 text-[#041217]' : 'bg-emerald-400 text-[#04150e]'
                }`}
              >
                {activePartner[0]}
              </span>
              <span className="hidden sm:inline">{activePartner}</span>
            </div>

            <button
              onClick={toggleDarkMode}
              className={`p-2 rounded-xl border transition cursor-pointer ${theme.subtle} hover:border-[#00e5ff]/50`}
              title="Alternar Modo Oscuro / Claro"
            >
              {darkMode ? (
                <Sun size={16} className="text-amber-400" />
              ) : (
                <Moon size={16} className="text-slate-700" />
              )}
            </button>

            <button
              onClick={handleLogout}
              className={`p-2 rounded-xl border transition cursor-pointer ${theme.subtle} text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/40`}
              title="Cerrar sesión"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* AVISO ERROR FIREBASE */}
      {fbError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4 relative z-10">
          <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5 text-amber-300 font-semibold">
              <AlertTriangle size={18} />
              <span>{fbError}</span>
            </div>
            <button
              onClick={initConnection}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 text-black font-extrabold text-xs cursor-pointer"
            >
              <RefreshCw size={13} /> Reintentar
            </button>
          </div>
        </div>
      )}

      {/* CONTENIDO PRINCIPAL */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 relative z-10">
        {/* ==================================================================
            PESTAÑA 1A: MIS LOTES (100% INDIVIDUAL + SUB-TABS ACTIVOS/ARCHIVADOS)
           ================================================================== */}
        {activeTab === 'mis-lotes' && !selectedLote && (
          <div key={`mis-lotes-${activePartner}`} className="space-y-6 vc-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                    Espacio Personal de {activePartner}
                  </h2>
                  <PartnerBadge partner={activePartner} prefix="100% Individual ·" />
                </div>
                <p className={`text-xs mt-1 ${theme.muted}`}>
                  Tus métricas individuales suman tus lotes activos y archivados. El consolidado de ambos socios está en La Caja.
                </p>
              </div>

              <div className={`px-4 py-2.5 rounded-2xl border ${theme.card} min-w-[220px]`}>
                <div className="flex justify-between text-[11px] font-bold mb-1">
                  <span className={theme.muted}>Recuperación Personal</span>
                  <span className="text-[#00e5ff] tabular-nums">
                    {misMetricasIndividuales.porcentajeRecuperacion.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] to-emerald-400 vc-shimmer-bar transition-all duration-700"
                    style={{ width: `${misMetricasIndividuales.porcentajeRecuperacion}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 4 KPIs 100% Individuales del Socio Conectado */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}
                >
                  Mi Inversión Acumulada
                </span>
                <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums">
                  {fmt(misMetricasIndividuales.inversionTotal)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Prendas + destacados + envíos
                </span>
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}
                >
                  Mi Recolección Real
                </span>
                <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums text-[#00b6bd]">
                  {fmt(misMetricasIndividuales.recoleccionHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {misMetricasIndividuales.udsVendidas} ventas cerradas
                </span>
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}
                >
                  Mi Beneficio Neto Hoy
                </span>
                <p
                  className={`text-xl sm:text-2xl font-black mt-1 tabular-nums ${
                    misMetricasIndividuales.beneficioLimpioPositivo > 0
                      ? 'text-emerald-400'
                      : 'text-current'
                  }`}
                >
                  {fmt(misMetricasIndividuales.beneficioLimpioPositivo)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Potencial 100%: {fmt(misMetricasIndividuales.beneficioEsperado100)}
                </span>
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}
                >
                  Mi Stock Vivo
                </span>
                <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums">
                  {misMetricasIndividuales.stockDisponible}{' '}
                  <span className={`text-sm font-semibold ${theme.muted}`}>
                    / {misMetricasIndividuales.udsCompradas}
                  </span>
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {misLotesActivos.length} activos · {misLotesArchivados.length} archivados
                </span>
              </div>
            </div>

            {/* Banner de Lotes Antiguos sin propietario asignado */}
            {lotesSinAsignar.length > 0 && (
              <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  <AlertTriangle size={15} /> Lotes antiguos pendientes de asignar propietario (
                  {lotesSinAsignar.length})
                </div>
                <div className="space-y-2">
                  {lotesSinAsignar.map((loteAntiguo) => (
                    <div
                      key={loteAntiguo.id}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${theme.subtle}`}
                    >
                      <span className="font-bold">{loteAntiguo.nombre}</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => asignarSocioALote(loteAntiguo, 'Esteban')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/30 font-bold cursor-pointer transition"
                        >
                          Asignar a Esteban
                        </button>
                        <button
                          onClick={() => asignarSocioALote(loteAntiguo, 'Miguel')}
                          className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-400/30 font-bold cursor-pointer transition"
                        >
                          Asignar a Miguel
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Crear Nuevo Lote Personal */}
            <div className={`p-5 rounded-2xl border ${theme.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  <Sparkles size={14} /> Abrir Nuevo Lote en Cuenta de {activePartner}
                </span>
              </div>

              <form onSubmit={crearLotePropio} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder={`Ej: Lote Sneakers Running #4 (${activePartner})...`}
                  value={nuevoLoteNombre}
                  onChange={(e) => setNuevoLoteNombre(e.target.value)}
                  className={`flex-1 px-4 py-3 rounded-xl border text-sm font-medium outline-none transition ${theme.input}`}
                />
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#00e5ff] via-[#00b6bd] to-emerald-400 hover:brightness-110 text-[#041014] font-black text-sm shadow-[0_0_24px_rgba(0,229,255,0.28)] transition-all cursor-pointer"
                >
                  <Plus size={18} strokeWidth={2.5} /> Crear Lote y Entrar
                </button>
              </form>
            </div>

            {/* Sub-Pestañas Activos vs Archivados */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className={`inline-flex items-center gap-1 p-1 rounded-2xl border ${theme.subtle}`}>
                <button
                  type="button"
                  onClick={() => setLoteSubTab('activos')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    loteSubTab === 'activos'
                      ? 'bg-[#00b6bd] text-[#041014] shadow-sm'
                      : `${theme.muted} hover:text-current`
                  }`}
                >
                  <Layers size={14} />
                  <span>Lotes Activos ({misLotesActivos.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLoteSubTab('archivados')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    loteSubTab === 'archivados'
                      ? 'bg-[#00b6bd] text-[#041014] shadow-sm'
                      : `${theme.muted} hover:text-current`
                  }`}
                >
                  <Archive size={14} />
                  <span>Archivados ({misLotesArchivados.length})</span>
                </button>
              </div>

              {loteSubTab === 'archivados' && (
                <span className={`text-xs ${theme.muted}`}>
                  Los lotes archivados mantienen intacta su suma histórica en tus KPIs y en La Caja.
                </span>
              )}
            </div>

            {/* Grid de Tarjetas de Lote */}
            {misLotesVisibles.length === 0 ? (
              <div className={`p-14 rounded-3xl border text-center ${theme.card}`}>
                <div className="w-14 h-14 rounded-2xl bg-[#00b6bd]/10 border border-[#00b6bd]/25 flex items-center justify-center mx-auto mb-4">
                  {loteSubTab === 'activos' ? (
                    <ShoppingBag size={26} className="text-[#00b6bd]" />
                  ) : (
                    <Archive size={26} className="text-[#00b6bd]" />
                  )}
                </div>
                <p className="font-extrabold text-base">
                  {loteSubTab === 'activos'
                    ? `No tienes lotes activos en este momento, ${activePartner}`
                    : 'Todavía no has archivado ningún lote finalizado'}
                </p>
                <p className={`text-xs mt-1 max-w-md mx-auto ${theme.muted}`}>
                  {loteSubTab === 'activos'
                    ? 'Crea arriba un lote nuevo o restaura alguno desde la pestaña de Archivados.'
                    : 'Cuando vendas el 100% de un lote puedes archivarlo para despejar tu vista diaria sin perder sus beneficios.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {misLotesVisibles.map((lote) => {
                  const m = calcularMetricasDeLotes([lote], 0);
                  const prodsLote = activeProductos.filter((p) => p.loteId === lote.id);
                  const estancadosEnLote = prodsLote.filter(
                    (p) => getStagnantInfo(p).isStagnant
                  ).length;

                  return (
                    <div
                      key={lote.id}
                      onClick={() => setSelectedLoteId(lote.id)}
                      className={`p-5 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 group ${theme.cardInteractive}`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <PartnerBadge partner={getLotOwner(lote)} compact />
                            {lote.archivado && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-zinc-500/20 text-zinc-300 border border-zinc-500/30">
                                Archivado
                              </span>
                            )}
                            {estancadosEnLote > 0 && !lote.archivado && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
                                <Clock size={10} /> {estancadosEnLote} resubir
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => toggleArchivarLote(lote, e)}
                              className={`p-1.5 rounded-xl border ${theme.subtle} ${theme.muted} hover:text-[#00e5ff] hover:border-[#00e5ff]/40 transition cursor-pointer`}
                              title={lote.archivado ? 'Restaurar a Activos' : 'Archivar Lote'}
                            >
                              {lote.archivado ? (
                                <ArchiveRestore size={14} />
                              ) : (
                                <Archive size={14} />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                eliminarLote(lote);
                              }}
                              className={`p-1.5 rounded-xl border ${theme.subtle} ${theme.muted} hover:text-rose-400 hover:border-rose-500/40 transition cursor-pointer`}
                              title="Eliminar lote"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <h3 className="font-extrabold text-base group-hover:text-[#00e5ff] transition-colors flex items-center justify-between gap-2">
                            <span className="truncate">{lote.nombre}</span>
                            <ChevronRight
                              size={16}
                              className="opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0"
                            />
                          </h3>
                          <p className={`text-xs mt-0.5 ${theme.muted}`}>
                            Stock: <strong className="text-current">{m.stockDisponible}</strong> disp.
                            de {m.udsCompradas} ({m.udsVendidas} vend.) ·{' '}
                            {formatDateShort(lote.createdAt, lote.fechaCreacion)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className={`p-2.5 rounded-xl border ${theme.subtle}`}>
                          <span className={`text-[10px] block ${theme.muted}`}>Invertido</span>
                          <p className="font-extrabold text-xs sm:text-sm mt-0.5 tabular-nums">
                            {fmt(m.inversionTotal)}
                          </p>
                        </div>
                        <div className={`p-2.5 rounded-xl border ${theme.subtle}`}>
                          <span className={`text-[10px] block ${theme.muted}`}>Recolectado</span>
                          <p className="font-extrabold text-xs sm:text-sm mt-0.5 tabular-nums text-[#00b6bd]">
                            {fmt(m.recoleccionHoy)}
                          </p>
                        </div>
                        <div className={`p-2.5 rounded-xl border ${theme.subtle}`}>
                          <span className={`text-[10px] block ${theme.muted}`}>Beneficio</span>
                          <p className="font-extrabold text-xs sm:text-sm mt-0.5 tabular-nums text-emerald-400">
                            {fmt(m.beneficioLimpioPositivo)}
                          </p>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] mb-1.5">
                          <span className={theme.muted}>Break-even del lote</span>
                          <span className="font-extrabold tabular-nums text-[#00e5ff]">
                            {m.porcentajeRecuperacion.toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-zinc-800/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] via-[#00b6bd] to-emerald-400 transition-all duration-700"
                            style={{ width: `${m.porcentajeRecuperacion}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================
            PESTAÑA 1B: DENTRO DE UN LOTE CONCRETO (EDICIÓN RÁPIDA DE PRODUCTO Y VENTAS)
           ================================================================== */}
        {activeTab === 'mis-lotes' && selectedLote && selectedLoteMetrics && (
          <div key={`lote-detail-${selectedLote.id}`} className="space-y-5 vc-fade-up">
            {/* Cabecera del Lote con Archivar y Cambio de Propietario */}
            <div
              className={`p-4 sm:p-5 rounded-3xl border ${theme.card} flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setSelectedLoteId(null)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer ${theme.subtle} hover:border-[#00e5ff]`}
                >
                  <ArrowLeft size={15} /> Mis Lotes
                </button>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                      {selectedLote.nombre}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/30">
                      {selectedLoteMetrics.stockDisponible} disp.
                    </span>
                    {selectedLote.archivado && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
                        Lote Archivado
                      </span>
                    )}
                  </div>
                  <p className={`text-[11px] mt-0.5 ${theme.muted}`}>
                    Creado el {formatDateShort(selectedLote.createdAt, selectedLote.fechaCreacion)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleArchivarLote(selectedLote)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer ${theme.subtle} hover:border-[#00e5ff]/60`}
                >
                  {selectedLote.archivado ? (
                    <>
                      <ArchiveRestore size={14} className="text-[#00e5ff]" />
                      <span>Restaurar a Activos</span>
                    </>
                  ) : (
                    <>
                      <Archive size={14} className="text-amber-400" />
                      <span>Archivar Lote</span>
                    </>
                  )}
                </button>

                <select
                  value={getLotOwner(selectedLote) || activePartner}
                  onChange={(e) => asignarSocioALote(selectedLote, e.target.value)}
                  className={`px-3 py-2 rounded-xl border text-xs font-extrabold outline-none cursor-pointer ${theme.input}`}
                  title="Cambiar propietario del lote"
                >
                  <option value="Esteban">Propietario: Esteban</option>
                  <option value="Miguel">Propietario: Miguel</option>
                </select>
              </div>
            </div>

            {/* 3 Tarjetas de Control Financiero del Lote + Envío de Proveedor */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className={`p-5 rounded-3xl border ${theme.card} space-y-2.5`}>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  Costes y Recolección del Lote
                </span>
                <div className="flex justify-between text-xs">
                  <span className={theme.muted}>
                    Coste Prendas ({selectedLoteMetrics.udsCompradas} uds):
                  </span>
                  <span className="font-bold tabular-nums">
                    {fmt(selectedLoteMetrics.costePrendas)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className={theme.muted}>Envío Proveedor:</span>
                  <span className="font-bold tabular-nums">
                    {fmt(selectedLoteMetrics.totalEnvio)}
                  </span>
                </div>
                {selectedLoteMetrics.totalDestacados > 0 && (
                  <div className="flex justify-between items-center text-xs text-amber-300">
                    <span>Destacados antiguos en lote:</span>
                    <span className="font-bold tabular-nums">
                      {fmt(selectedLoteMetrics.totalDestacados)}
                    </span>
                  </div>
                )}
                <div
                  className={`flex justify-between text-sm font-extrabold pt-2 border-t ${theme.divider}`}
                >
                  <span>Inversión Total Lote:</span>
                  <span className="tabular-nums">{fmt(selectedLoteMetrics.inversionTotal)}</span>
                </div>
                <div className="flex justify-between text-sm font-black text-[#00b6bd]">
                  <span>Recolección Real ({selectedLoteMetrics.udsVendidas} vend.):</span>
                  <span className="tabular-nums">{fmt(selectedLoteMetrics.recoleccionHoy)}</span>
                </div>
              </div>

              <div
                className={`p-5 rounded-3xl border ${theme.card} space-y-2.5 flex flex-col justify-between`}
              >
                <div className="space-y-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                    Beneficio Limpio y Break-Even
                  </span>
                  <div className="flex justify-between text-xs">
                    <span className={theme.muted}>Facturación Esperada (100%):</span>
                    <span className="font-bold tabular-nums">
                      {fmt(selectedLoteMetrics.facturacionEsperada)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className={theme.muted}>Beneficio Potencial (100%):</span>
                    <span className="font-bold tabular-nums">
                      {fmt(selectedLoteMetrics.beneficioEsperado100)}
                    </span>
                  </div>
                  <div
                    className={`flex justify-between text-sm font-black pt-2 border-t ${theme.divider} text-emerald-400`}
                  >
                    <span>Beneficio Limpio Hoy:</span>
                    <span className="tabular-nums">
                      {fmt(selectedLoteMetrics.beneficioLimpioPositivo)}
                    </span>
                  </div>
                </div>

                <div className="pt-1">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className={theme.muted}>
                      {selectedLoteMetrics.faltaRecuperar > 0
                        ? `Faltan ${fmt(selectedLoteMetrics.faltaRecuperar)} para break-even`
                        : '¡Inversión 100% amortizada!'}
                    </span>
                    <span className="font-extrabold text-[#00e5ff] tabular-nums">
                      {selectedLoteMetrics.porcentajeRecuperacion.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] to-emerald-400 transition-all duration-700"
                      style={{ width: `${selectedLoteMetrics.porcentajeRecuperacion}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className={`p-5 rounded-3xl border ${theme.card} space-y-3 flex flex-col justify-between`}>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                      <ShoppingBag size={14} /> Envío del Lote y Destacados
                    </span>
                    {gastosSavedBadge && (
                      <span className="text-[11px] font-bold text-emerald-400">Guardado ✓</span>
                    )}
                  </div>

                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                      Coste de Envío del Proveedor (€)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={gastoEnvioInput}
                        onChange={(e) => setGastoEnvioInput(e.target.value)}
                        className={`flex-1 px-3 py-2 rounded-xl border text-sm font-bold tabular-nums outline-none ${theme.input}`}
                      />
                      <button
                        type="button"
                        onClick={guardarGastosLote}
                        className="px-4 py-2 rounded-xl bg-[#00b6bd] hover:bg-[#00a5ab] text-[#041014] font-black text-xs transition cursor-pointer shrink-0"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  {safeNum(selectedLote.gastoDestacados) > 0 && (
                    <button
                      type="button"
                      onClick={() => moverDestacadosLoteAGastosAparte(selectedLote)}
                      className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 font-bold text-[11px] transition cursor-pointer"
                    >
                      Mover {fmt(selectedLote.gastoDestacados)} de Destacados a Gastos a Parte →
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setGastoGenForm((prev) => ({
                        ...prev,
                        categoria: 'Destacados Vinted',
                        pagadoPor: getLotOwner(selectedLote) || activePartner || 'Conjunto 50/50'
                      }));
                      setSelectedLoteId(null);
                      setActiveTab('caja');
                    }}
                    className={`w-full py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${theme.subtle} text-[#00e5ff] hover:border-[#00e5ff]/50`}
                  >
                    <Sparkles size={13} />
                    <span>Apuntar Gasto al Destacar (Gastos a Parte)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Formulario Avanzado para Añadir Artículo */}
            <form
              onSubmit={agregarProducto}
              className={`p-4 sm:p-5 rounded-3xl border ${theme.card} space-y-4`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                  <Plus size={14} /> Añadir Artículo al Stock
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddTemplateFields(!showAddTemplateFields)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                    showAddTemplateFields
                      ? 'bg-[#00e5ff]/15 border-[#00e5ff]/40 text-[#00e5ff]'
                      : `${theme.subtle} ${theme.muted} hover:text-current`
                  }`}
                >
                  <FileText size={13} />
                  <span>
                    {showAddTemplateFields
                      ? 'Ocultar Plantilla Anuncio Vinted'
                      : '+ Añadir Plantilla Título / Descripción Vinted'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-2">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Foto Prenda
                  </label>
                  <label
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${theme.subtle} hover:border-[#00e5ff]`}
                  >
                    <Upload size={14} className="text-[#00b6bd]" />
                    <span className="truncate">{prodForm.foto ? 'Foto lista ✓' : 'Subir foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFotoUpload(e, false)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="lg:col-span-4">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Modelo / Artículo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Hoka Clifton 9 / Nike Vomero..."
                    value={prodForm.nombre}
                    onChange={(e) => setProdForm({ ...prodForm, nombre: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
                  />
                </div>

                <div className="lg:col-span-1">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Uds. *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="8"
                    value={prodForm.unidadesCompradas}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, unidadesCompradas: e.target.value })
                    }
                    className={`w-full px-2 py-2.5 rounded-xl border text-sm text-center font-bold outline-none ${theme.input}`}
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Compra Ud. (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="28,00"
                    value={prodForm.precioCompra}
                    onChange={(e) => setProdForm({ ...prodForm, precioCompra: e.target.value })}
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Venta Obj. (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="75,00"
                    value={prodForm.precioVenta}
                    onChange={(e) => setProdForm({ ...prodForm, precioVenta: e.target.value })}
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
                  />
                </div>

                <div className="lg:col-span-1">
                  <button
                    type="submit"
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 hover:brightness-110 text-[#041014] font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer transition"
                  >
                    <Plus size={16} strokeWidth={2.5} /> Subir
                  </button>
                </div>
              </div>

              {/* Fila de Desglose de Tallas Opcional + Constructor Rápido */}
              <div
                className={`p-3 rounded-2xl border ${theme.subtle} grid grid-cols-1 lg:grid-cols-12 gap-3 items-center`}
              >
                <div className="lg:col-span-7">
                  <label
                    className={`flex items-center gap-1.5 text-[11px] font-bold mb-1 ${theme.muted}`}
                  >
                    <Tag size={12} className="text-[#00b6bd]" />
                    <span>Desglose de Tallas Opcional (Ej: 38:2, 39:3, 40:1)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: 38:2, 39:3, 40:1  ó  S:2, M:4, L:1"
                    value={prodForm.tallasInput}
                    onChange={(e) => handleTallasInputChange(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${theme.input}`}
                  />
                </div>

                <div className="lg:col-span-5 flex items-end gap-2">
                  <div className="flex-1">
                    <label className={`block text-[10px] font-semibold mb-1 ${theme.muted}`}>
                      Talla rápida
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: 40 o M"
                      value={quickSizeLabel}
                      onChange={(e) => setQuickSizeLabel(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                    />
                  </div>
                  <div className="w-20">
                    <label className={`block text-[10px] font-semibold mb-1 ${theme.muted}`}>
                      Cant.
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={quickSizeQty}
                      onChange={(e) => setQuickSizeQty(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded-xl border text-xs text-center outline-none ${theme.input}`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddQuickSizeChip}
                    className="px-3 py-2 rounded-xl bg-[#00b6bd]/20 hover:bg-[#00b6bd]/30 text-[#00e5ff] border border-[#00e5ff]/30 text-xs font-extrabold cursor-pointer transition shrink-0"
                  >
                    + Talla
                  </button>
                </div>
              </div>

              {/* Campos opcionales de Plantilla de Anuncio Vinted */}
              {showAddTemplateFields && (
                <div
                  className={`p-3.5 rounded-2xl border ${theme.subtle} grid grid-cols-1 md:grid-cols-2 gap-3 vc-fade-up`}
                >
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${theme.muted}`}>
                      Título Base para Vinted (1-Click Copy)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Hoka Clifton 9 Running Sneakers Size 40"
                      value={prodForm.tituloVinted}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, tituloVinted: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${theme.muted}`}>
                      Descripción Base para Vinted
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ej: En perfecto estado, muy cuidadas. Envío rápido en 24h..."
                      value={prodForm.descripcionVinted}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, descripcionVinted: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-xl border text-xs outline-none resize-none ${theme.input}`}
                    />
                  </div>
                </div>
              )}
            </form>

            {/* Barra de Búsqueda + Filtro Rápido de Stock Estancado (+12 días) */}
            <div className={`rounded-3xl border ${theme.card} overflow-hidden`}>
              <div
                className={`p-3.5 sm:p-4 border-b ${theme.divider} flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search
                      size={14}
                      className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.muted}`}
                    />
                    <input
                      type="text"
                      placeholder="Buscar modelo en este lote..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setOnlyStagnantFilter(!onlyStagnantFilter)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                      onlyStagnantFilter
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.25)]'
                        : `${theme.subtle} ${theme.muted} hover:text-current`
                    }`}
                  >
                    <Filter size={13} />
                    <span>Ver estancados +12d ({stagnantCountInLot})</span>
                  </button>
                </div>

                <span className={`text-xs font-bold ${theme.muted}`}>
                  {productosFiltradosLote.length} de {productosDelLoteAbierto.length} modelos
                </span>
              </div>

              {/* VISTA DESKTOP: TABLA EXCEL FUTURISTA CON ACCESO RÁPIDO A EDITAR UNIDADES */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`uppercase border-b ${theme.divider} ${theme.muted}`}>
                    <tr>
                      <th className="py-3.5 px-4">Artículo / Tallas / Rotación</th>
                      <th className="py-3.5 px-3 text-right">Compra</th>
                      <th className="py-3.5 px-3 text-right">Venta Obj.</th>
                      <th className="py-3.5 px-3 text-center">Comp. / Vend.</th>
                      <th className="py-3.5 px-3 text-center">Disp.</th>
                      <th className="py-3.5 px-3 text-right">Ingresado</th>
                      <th className="py-3.5 px-3 text-right">Beneficio</th>
                      <th className="py-3.5 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y ${darkMode ? 'divide-white/[0.05]' : 'divide-slate-200'}`}
                  >
                    {productosFiltradosLote.length === 0 ? (
                      <tr>
                        <td colSpan={8} className={`py-10 text-center ${theme.muted}`}>
                          No hay artículos que coincidan con el filtro actual en este lote.
                        </td>
                      </tr>
                    ) : (
                      productosFiltradosLote.map((prod) => {
                        const sizesEntries = hasConfiguredSizes(prod)
                          ? Object.entries(prod.tallas)
                          : [];

                        return (
                          <tr
                            key={prod.id}
                            className="hover:bg-[#00e5ff]/[0.04] transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-start gap-3">
                                {prod.foto ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewPhoto({ url: prod.foto, name: prod.nombre })
                                    }
                                    className="w-11 h-11 rounded-xl overflow-hidden border border-white/10 shrink-0 hover:scale-105 transition cursor-pointer"
                                  >
                                    <img
                                      src={prod.foto}
                                      alt={prod.nombre}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ) : (
                                  <div
                                    className={`w-11 h-11 rounded-xl border flex items-center justify-center text-[10px] shrink-0 ${theme.subtle} ${theme.muted}`}
                                  >
                                    Foto
                                  </div>
                                )}

                                <div className="space-y-1.5 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-extrabold text-sm leading-tight">
                                      {prod.nombre}
                                    </span>

                                    {/* Semáforo Stock Estancado (+12 días) */}
                                    {prod.isStagnant && (
                                      <div className="inline-flex items-center gap-1">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-400/40 shadow-[0_0_12px_rgba(245,158,11,0.2)]">
                                          🕒 +{prod.daysElapsed}d · Resubir
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => marcarResubidoHoy(prod)}
                                          className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 cursor-pointer transition"
                                          title="Marcar anuncio como resubido hoy en Vinted"
                                        >
                                          ↻ Resubido
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  {sizesEntries.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1">
                                      {sizesEntries.map(([sz, qty]) => {
                                        const q = safeNum(qty);
                                        return (
                                          <span
                                            key={sz}
                                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                                              q > 0
                                                ? 'bg-cyan-500/12 text-cyan-300 border-cyan-400/30'
                                                : 'bg-zinc-800/40 text-zinc-500 border-zinc-700/40 line-through opacity-60'
                                            }`}
                                          >
                                            {sz} · {q}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-3 text-right tabular-nums">
                              {fmt(prod.precioCompra)}
                            </td>
                            <td className="py-3.5 px-3 text-right tabular-nums font-semibold">
                              {fmt(prod.precioVentaObjetivo)}
                            </td>
                            <td className="py-3.5 px-3 text-center tabular-nums">
                              <button
                                type="button"
                                onClick={() => abrirModalEditarProducto(prod)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-transparent hover:border-[#00e5ff]/40 hover:bg-[#00e5ff]/10 font-bold transition cursor-pointer"
                                title="Clic rápido para editar Unidades Compradas"
                              >
                                <span>
                                  {safeNum(prod.unidadesCompradas)} / {safeNum(prod.unidadesVendidas)}
                                </span>
                                <Edit3 size={11} className="text-[#00b6bd]" />
                              </button>
                            </td>
                            <td className="py-3.5 px-3 text-center">
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-black tabular-nums ${
                                  prod.disp > 0
                                    ? 'bg-[#00e5ff]/15 text-[#00e5ff]'
                                    : 'bg-rose-500/15 text-rose-400'
                                }`}
                              >
                                {prod.disp}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right font-bold tabular-nums text-[#00b6bd]">
                              {fmt(prod.ingresadoReal)}
                            </td>
                            <td
                              className={`py-3.5 px-3 text-right font-black tabular-nums ${
                                prod.benReal > 0
                                  ? 'text-emerald-400'
                                  : prod.benReal < 0
                                  ? 'text-rose-400'
                                  : theme.muted
                              }`}
                            >
                              {prod.benReal > 0 ? '+' : ''}
                              {fmt(prod.benReal)}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  disabled={prod.disp <= 0}
                                  onClick={() => abrirModalVenta(prod)}
                                  className={`px-3.5 py-1.5 rounded-xl font-black text-xs transition cursor-pointer ${
                                    prod.disp > 0
                                      ? 'bg-gradient-to-r from-[#00e5ff] to-emerald-400 hover:brightness-110 text-[#041014] shadow-sm'
                                      : 'bg-zinc-800/60 text-zinc-500 cursor-not-allowed'
                                  }`}
                                >
                                  {prod.disp > 0 ? 'Vender' : 'Agotado'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setTemplateModalProd({
                                      ...prod,
                                      tituloVinted: getProdTitleTemplate(prod),
                                      descripcionVinted: getProdDescTemplate(prod)
                                    })
                                  }
                                  className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                    getProdTitleTemplate(prod) || getProdDescTemplate(prod)
                                      ? 'border-[#00e5ff]/35 text-[#00e5ff] bg-[#00e5ff]/10'
                                      : `${theme.subtle} ${theme.muted} hover:text-current`
                                  }`}
                                  title="Copiar o editar plantilla de anuncio Vinted"
                                >
                                  <FileText size={14} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => abrirModalEditarProducto(prod)}
                                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border ${theme.subtle} hover:border-[#00e5ff]/50 hover:text-[#00e5ff] font-bold transition cursor-pointer`}
                                  title="Editar unidades compradas, precios y tallas"
                                >
                                  <Edit3 size={13} />
                                  <span className="hidden xl:inline text-[11px]">Editar</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => solicitarBorrarProducto(prod)}
                                  className={`p-1.5 rounded-lg ${theme.muted} hover:text-rose-400 cursor-pointer`}
                                  title="Eliminar artículo"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* VISTA MÓVIL ADAPTATIVA: TARJETAS VERTICALES CON BOTÓN CLARO DE EDITAR */}
              <div className="md:hidden divide-y divide-white/[0.06]">
                {productosFiltradosLote.length === 0 ? (
                  <div className={`p-8 text-center text-xs ${theme.muted}`}>
                    Sin artículos para mostrar en este filtro.
                  </div>
                ) : (
                  productosFiltradosLote.map((prod) => {
                    const sizesEntries = hasConfiguredSizes(prod)
                      ? Object.entries(prod.tallas)
                      : [];

                    return (
                      <div key={prod.id} className="p-4 space-y-3.5">
                        <div className="flex items-start gap-3">
                          {prod.foto ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhoto({ url: prod.foto, name: prod.nombre })
                              }
                              className="w-16 h-16 rounded-2xl overflow-hidden border border-white/10 shrink-0"
                            >
                              <img
                                src={prod.foto}
                                alt={prod.nombre}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ) : (
                            <div
                              className={`w-16 h-16 rounded-2xl border flex items-center justify-center text-[10px] shrink-0 ${theme.subtle} ${theme.muted}`}
                            >
                              Sin foto
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-extrabold text-sm leading-snug">
                                {prod.nombre}
                              </h4>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                                  prod.disp > 0
                                    ? 'bg-[#00e5ff]/15 text-[#00e5ff]'
                                    : 'bg-rose-500/15 text-rose-400'
                                }`}
                              >
                                {prod.disp} disp.
                              </span>
                            </div>

                            <p className={`text-xs mt-1 ${theme.muted}`}>
                              Uds: <strong className="text-current">{prod.unidadesCompradas} comp.</strong>{' '}
                              ({safeNum(prod.unidadesVendidas)} vend.) · Compra:{' '}
                              <strong className="text-current">{fmt(prod.precioCompra)}</strong>
                            </p>

                            <div className="flex items-center gap-3 mt-1 text-xs">
                              <span className="font-bold text-[#00b6bd] tabular-nums">
                                Ingresado: {fmt(prod.ingresadoReal)}
                              </span>
                              <span
                                className={`font-extrabold tabular-nums ${
                                  prod.benReal > 0 ? 'text-emerald-400' : theme.muted
                                }`}
                              >
                                Neto: {fmt(prod.benReal)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {sizesEntries.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {sizesEntries.map(([sz, qty]) => {
                              const q = safeNum(qty);
                              return (
                                <span
                                  key={sz}
                                  className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold border ${
                                    q > 0
                                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30'
                                      : 'bg-zinc-800/40 text-zinc-500 border-zinc-700/40 line-through opacity-60'
                                  }`}
                                >
                                  {sz} · {q}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {prod.isStagnant && (
                          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-500/12 border border-amber-400/30 text-[11px]">
                            <span className="font-extrabold text-amber-300 flex items-center gap-1.5">
                              🕒 +{prod.daysElapsed}d · Resubir
                            </span>
                            <button
                              type="button"
                              onClick={() => marcarResubidoHoy(prod)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold"
                            >
                              Marcar resubido
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            disabled={prod.disp <= 0}
                            onClick={() => abrirModalVenta(prod)}
                            className={`flex-1 py-2.5 px-4 rounded-xl font-black text-xs text-center transition ${
                              prod.disp > 0
                                ? 'bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] shadow-sm'
                                : 'bg-zinc-800/60 text-zinc-500'
                            }`}
                          >
                            {prod.disp > 0 ? 'Vender' : 'Agotado'}
                          </button>

                          <button
                            type="button"
                            onClick={() => abrirModalEditarProducto(prod)}
                            className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border ${theme.subtle} text-xs font-extrabold text-[#00e5ff]`}
                            title="Editar unidades compradas y precios"
                          >
                            <Edit3 size={14} /> Editar
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setTemplateModalProd({
                                ...prod,
                                tituloVinted: getProdTitleTemplate(prod),
                                descripcionVinted: getProdDescTemplate(prod)
                              })
                            }
                            className={`p-2.5 rounded-xl border ${theme.subtle} ${theme.muted}`}
                            title="Plantilla Anuncio"
                          >
                            <FileText size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => solicitarBorrarProducto(prod)}
                            className={`p-2.5 rounded-xl border ${theme.subtle} text-rose-400`}
                            title="Eliminar"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* HISTORIAL DE VENTAS DE ESTE LOTE (CON BOTÓN EDITAR + ANULAR - FIX #1) */}
            {activeVentas.filter((v) => v.loteId === selectedLote.id).length > 0 && (
              <div className={`p-5 rounded-3xl border ${theme.card}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                    Historial de Ventas de este Lote
                  </h3>
                  <span className={`text-[11px] ${theme.muted}`}>
                    ¿Error en el importe, talla o cuenta? Pulsa <strong>Editar</strong> para corregirlo al instante.
                  </span>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {activeVentas
                    .filter((v) => v.loteId === selectedLote.id)
                    .map((v) => (
                      <div
                        key={v.id}
                        className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-xs ${theme.subtle}`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm">{v.productoNombre}</span>
                          {v.tallaVendida && (
                            <span className="px-2 py-0.5 rounded-md font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                              Talla {v.tallaVendida}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md border ${theme.divider} ${theme.muted}`}
                          >
                            {v.cuentaNombre}
                          </span>
                          <span className={theme.muted}>· {v.fechaHora || v.fecha}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-black text-sm text-[#00b6bd] tabular-nums mr-1">
                            {fmt(v.precioVentaReal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => abrirModalEditarVenta(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00e5ff]/15 hover:bg-[#00e5ff]/25 text-[#00e5ff] border border-[#00e5ff]/30 font-extrabold text-[11px] cursor-pointer transition"
                          >
                            <Edit3 size={12} /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => solicitarDeshacerVenta(v)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/12 hover:bg-rose-500/22 text-rose-400 border border-rose-500/30 font-extrabold text-[11px] cursor-pointer transition"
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
            PESTAÑA 2: LA CAJA (GLOBAL + SOCIOS + EVOLUCIÓN + GASTOS + VENTAS GLOBALES)
           ================================================================== */}
        {activeTab === 'caja' && (
          <div key="caja-command-center" className="space-y-6 vc-fade-up">
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
                <LayoutDashboard size={22} className="text-[#00e5ff]" />
                <span>La Caja · Centro de Mando Global</span>
              </h2>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                Consolidado en tiempo real sumando todos los lotes activos y archivados de Esteban y Miguel menos Gastos Operativos Generales.
              </p>
            </div>

            {/* 4 KPIs Maestros de La Caja */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`p-5 rounded-3xl border ${theme.card}`}>
                <span className={`text-xs font-bold ${theme.muted}`}>
                  Inversión Total Global
                </span>
                <p className="text-2xl font-black mt-1 tabular-nums">
                  {fmt(metricasGlobalesCaja.inversionTotal)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Lotes ({fmt(metricasGlobalesCaja.inversionLotesPura)}) + Op. (
                  {fmt(resumenGastosGenerales.total)})
                </span>
              </div>

              <div className={`p-5 rounded-3xl border ${theme.card}`}>
                <span className={`text-xs font-bold ${theme.muted}`}>
                  Recolección Total Bruta
                </span>
                <p className="text-2xl font-black mt-1 tabular-nums text-[#00e5ff]">
                  {fmt(metricasGlobalesCaja.recoleccionHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {metricasGlobalesCaja.udsVendidas} prendas vendidas en total
                </span>
              </div>

              <div className={`p-5 rounded-3xl border ${theme.card}`}>
                <span className={`text-xs font-bold ${theme.muted}`}>
                  Beneficio Neto Global Real
                </span>
                <p
                  className={`text-2xl font-black mt-1 tabular-nums ${
                    metricasGlobalesCaja.beneficioNetoReal >= 0
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  {fmt(metricasGlobalesCaja.beneficioLimpioPositivo)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Balance contable: {fmt(metricasGlobalesCaja.beneficioNetoReal)}
                </span>
              </div>

              <div className={`p-5 rounded-3xl border ${theme.card}`}>
                <span className={`text-xs font-bold ${theme.muted}`}>
                  Potencial Total al 100%
                </span>
                <p className="text-2xl font-black mt-1 tabular-nums text-emerald-400">
                  {fmt(metricasGlobalesCaja.beneficioEsperado100)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Quedan {metricasGlobalesCaja.stockDisponible} prendas en stock
                </span>
              </div>
            </div>

            {/* Punto de Equilibrio Global Animado */}
            <div className={`p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-2.5`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00e5ff] flex items-center gap-1.5">
                  <TrendingUp size={15} /> Punto de Equilibrio Global (Lotes + Gastos Operativos)
                </span>
                <span className="text-sm font-black tabular-nums">
                  {fmt(metricasGlobalesCaja.recoleccionHoy)} /{' '}
                  {fmt(metricasGlobalesCaja.inversionTotal)} (
                  <span className="text-[#00e5ff]">
                    {metricasGlobalesCaja.porcentajeRecuperacion.toFixed(1)}%
                  </span>
                  )
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-zinc-800/85 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] via-[#00b6bd] to-emerald-400 vc-shimmer-bar transition-all duration-700"
                  style={{ width: `${metricasGlobalesCaja.porcentajeRecuperacion}%` }}
                />
              </div>
            </div>

            {/* Comparativa Lado a Lado: Cuenta de Esteban vs Cuenta de Miguel */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                <Users size={15} /> Comparativa Individual de Socios (Incluye su parte de Gastos Operativos)
              </h3>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {[
                  {
                    socio: 'Esteban',
                    initial: 'E',
                    m: metricasCajaEsteban,
                    isCyan: false
                  },
                  {
                    socio: 'Miguel',
                    initial: 'M',
                    m: metricasCajaMiguel,
                    isCyan: true
                  }
                ].map(({ socio, initial, m, isCyan }) => (
                  <div
                    key={socio}
                    className={`p-6 rounded-3xl border ${theme.card} relative overflow-hidden space-y-4`}
                  >
                    <div
                      className={`pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl ${
                        isCyan ? 'bg-cyan-500/15' : 'bg-emerald-500/15'
                      }`}
                    />

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-2xl font-black text-lg flex items-center justify-center ${
                            isCyan
                              ? 'bg-cyan-400 text-[#041217] shadow-[0_0_20px_rgba(0,229,255,0.35)]'
                              : 'bg-emerald-400 text-[#04150e] shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                          }`}
                        >
                          {initial}
                        </div>
                        <div>
                          <h4
                            className={`font-black text-base ${
                              isCyan ? 'text-cyan-400' : 'text-emerald-400'
                            }`}
                          >
                            Cuenta de {socio}
                          </h4>
                          <p className={`text-xs ${theme.muted}`}>
                            {m.numLotes} lote(s) · {m.stockDisponible} disp. · {m.udsVendidas} vend.
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border tabular-nums ${
                          isCyan
                            ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                        }`}
                      >
                        {m.porcentajeRecuperacion.toFixed(0)}% recup.
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                        <span className={`text-[10px] block ${theme.muted}`}>Invertido Total</span>
                        <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums">
                          {fmt(m.inversionTotal)}
                        </p>
                      </div>
                      <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                        <span className={`text-[10px] block ${theme.muted}`}>Recolectado</span>
                        <p
                          className={`font-extrabold text-sm sm:text-base mt-0.5 tabular-nums ${
                            isCyan ? 'text-cyan-400' : 'text-[#00b6bd]'
                          }`}
                        >
                          {fmt(m.recoleccionHoy)}
                        </p>
                      </div>
                      <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                        <span className={`text-[10px] block ${theme.muted}`}>Beneficio Neto</span>
                        <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums text-emerald-400">
                          {fmt(m.beneficioLimpioPositivo)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className={theme.muted}>
                          Gastos op. imputados: <strong>{fmt(m.gastosOperativosExtra)}</strong>
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            isCyan ? 'text-cyan-400' : 'text-emerald-400'
                          }`}
                        >
                          {m.faltaRecuperar > 0
                            ? `Faltan ${fmt(m.faltaRecuperar)}`
                            : 'En beneficio limpio ✓'}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            isCyan ? 'bg-cyan-400' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${m.porcentajeRecuperacion}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* GRÁFICAS DE EVOLUCIÓN (SEMANAL / MENSUAL / ANUAL) Y TOP PRODUCTOS */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className={`lg:col-span-2 p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#00e5ff]">
                      Evolución de Recolección y Margen
                    </span>
                    <p className={`text-xs mt-0.5 ${theme.muted}`}>
                      {evolucionDataObj.tituloRango} · {evolucionDataObj.ventasPeriodo} venta(s) ·{' '}
                      <strong className="text-[#00b6bd]">
                        {fmt(evolucionDataObj.recoleccionPeriodo)}
                      </strong>
                    </p>
                  </div>

                  <div className={`inline-flex items-center gap-1 p-1 rounded-xl border ${theme.subtle}`}>
                    {[
                      { id: 'semanal', label: 'Semanal' },
                      { id: 'mensual', label: 'Mensual' },
                      { id: 'anual', label: 'Anual' }
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setEvolucionPeriodo(p.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                          evolucionPeriodo === p.id
                            ? 'bg-[#00e5ff] text-[#041014]'
                            : `${theme.muted} hover:text-current`
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={evolucionDataObj.puntos}>
                      <defs>
                        <linearGradient id="vcGradRec" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00e5ff" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#00e5ff" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="vcGradBen" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.chartGrid} />
                      <XAxis dataKey="etiqueta" stroke="#71717a" fontSize={11} />
                      <YAxis stroke="#71717a" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: theme.chartTooltipBg,
                          borderColor: theme.chartTooltipBorder,
                          borderRadius: '14px',
                          fontSize: '12px'
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="recoleccion"
                        name="Recolectado (€)"
                        stroke="#00e5ff"
                        strokeWidth={2.2}
                        fill="url(#vcGradRec)"
                      />
                      <Area
                        type="monotone"
                        dataKey="beneficio"
                        name="Margen Bruto (€)"
                        stroke="#10b981"
                        strokeWidth={2.2}
                        fill="url(#vcGradBen)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className={`p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-4`}>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                    Ranking Artículos TOP
                  </span>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Modelos con mayor facturación real
                  </p>
                </div>

                <div className="h-64 w-full">
                  {chartTopProductos.length === 0 ? (
                    <div className={`h-full flex items-center justify-center text-xs text-center ${theme.muted}`}>
                      Todavía no hay ventas registradas para mostrar el ranking.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartTopProductos}>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme.chartGrid} />
                        <XAxis dataKey="nombre" stroke="#71717a" fontSize={10} />
                        <YAxis stroke="#71717a" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: theme.chartTooltipBg,
                            borderColor: theme.chartTooltipBorder,
                            borderRadius: '14px',
                            fontSize: '12px'
                          }}
                        />
                        <Bar
                          dataKey="ingresos"
                          name="Ingresado (€)"
                          fill="#00e5ff"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="beneficio"
                          name="Margen (€)"
                          fill="#10b981"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* DESGLOSE DE GASTOS A PARTE (DESTACADOS VINTED, MÓVILES, SIMs Y EMBALAJE) */}
            <div className={`p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-5`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00e5ff] flex items-center gap-1.5">
                    <Receipt size={15} /> Desglose de Gastos a Parte (Destacados, Móviles y Operativa)
                  </span>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Apunta aquí los gastos al destacar anuncios/armarios en Vinted, compra de móviles, tarjetas SIM o embalaje. Se descuentan automáticamente de La Caja.
                  </p>
                </div>

                <div className={`px-4 py-2 rounded-2xl border ${theme.subtle} text-right`}>
                  <span className={`text-[10px] uppercase font-bold block ${theme.muted}`}>
                    Total Gastos a Parte
                  </span>
                  <span className="text-base font-black text-rose-400 tabular-nums">
                    -{fmt(resumenGastosGenerales.total)}
                  </span>
                </div>
              </div>

              {/* 4 Tarjetas de Desglose por Tipo de Gasto */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl border border-[#00e5ff]/30 bg-[#00e5ff]/[0.06]">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#00e5ff]">
                    <span>Gastos al Destacar</span>
                    <Sparkles size={14} />
                  </div>
                  <p className="text-lg font-black mt-1 tabular-nums text-rose-400">
                    -{fmt(resumenGastosGenerales.destacados)}
                  </p>
                  <span className={`text-[10px] ${theme.muted}`}>
                    Anuncios destacados y escaparate
                  </span>
                </div>

                <div className={`p-3.5 rounded-2xl border ${theme.subtle}`}>
                  <div className="flex items-center justify-between text-xs font-extrabold text-cyan-300">
                    <span>Móviles y SIMs</span>
                    <Smartphone size={14} />
                  </div>
                  <p className="text-lg font-black mt-1 tabular-nums text-rose-400">
                    -{fmt(resumenGastosGenerales.movilesSim)}
                  </p>
                  <span className={`text-[10px] ${theme.muted}`}>
                    Dispositivos, SIMs y recargas
                  </span>
                </div>

                <div className={`p-3.5 rounded-2xl border ${theme.subtle}`}>
                  <div className="flex items-center justify-between text-xs font-extrabold text-emerald-300">
                    <span>Embalaje y Envíos</span>
                    <ShoppingBag size={14} />
                  </div>
                  <p className="text-lg font-black mt-1 tabular-nums text-rose-400">
                    -{fmt(resumenGastosGenerales.embalaje)}
                  </p>
                  <span className={`text-[10px] ${theme.muted}`}>
                    Bolsas, precinto y etiquetas
                  </span>
                </div>

                <div className={`p-3.5 rounded-2xl border ${theme.subtle}`}>
                  <div className={`flex items-center justify-between text-xs font-extrabold ${theme.muted}`}>
                    <span>Otros Gastos</span>
                    <Receipt size={14} />
                  </div>
                  <p className="text-lg font-black mt-1 tabular-nums text-rose-400">
                    -{fmt(resumenGastosGenerales.otros)}
                  </p>
                  <span className={`text-[10px] ${theme.muted}`}>
                    Software, proxies y varios
                  </span>
                </div>
              </div>

              {/* Botones rápidos de tipo de gasto */}
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[11px] font-bold ${theme.muted}`}>Acceso rápido:</span>
                {[
                  {
                    label: '✨ Gasto al Destacar',
                    categoria: 'Destacados Vinted',
                    placeholder: 'Destacado artículo / Armario en escaparate'
                  },
                  {
                    label: '📱 Compra de Móvil',
                    categoria: 'Compra de Móviles / Dispositivos',
                    placeholder: 'Compra móvil para multicuenta'
                  },
                  {
                    label: '📶 Tarjeta SIM / Recarga',
                    categoria: 'Tarjetas SIM / Proxies',
                    placeholder: 'Tarjeta SIM / Recarga saldo'
                  },
                  {
                    label: '📦 Embalaje / Etiquetas',
                    categoria: 'Embalaje y Envíos',
                    placeholder: 'Bolsas de envío / Precinto'
                  }
                ].map((preset) => {
                  const activePreset = gastoGenForm.categoria === preset.categoria;
                  return (
                    <button
                      key={preset.categoria}
                      type="button"
                      onClick={() =>
                        setGastoGenForm((prev) => ({
                          ...prev,
                          categoria: preset.categoria,
                          concepto: prev.concepto || preset.placeholder
                        }))
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                        activePreset
                          ? 'bg-[#00e5ff]/20 border-[#00e5ff] text-[#00e5ff]'
                          : `${theme.subtle} ${theme.muted} hover:text-current`
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={agregarGastoGeneral}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
              >
                <div className="lg:col-span-4">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Concepto del Gasto *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Destacar Nike Vomero 7 días / Compra iPhone..."
                    value={gastoGenForm.concepto}
                    onChange={(e) =>
                      setGastoGenForm({ ...gastoGenForm, concepto: e.target.value })
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>

                <div className="lg:col-span-3">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Categoría de Gasto
                  </label>
                  <select
                    value={gastoGenForm.categoria}
                    onChange={(e) =>
                      setGastoGenForm({ ...gastoGenForm, categoria: e.target.value })
                    }
                    className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
                  >
                    <option value="Destacados Vinted">✨ Destacados Vinted</option>
                    <option value="Compra de Móviles / Dispositivos">📱 Compra de Móviles / Dispositivos</option>
                    <option value="Tarjetas SIM / Proxies">📶 Tarjetas SIM / Proxies</option>
                    <option value="Embalaje y Envíos">📦 Embalaje y Envíos</option>
                    <option value="Etiquetas / Impresora">🏷️ Etiquetas / Impresora</option>
                    <option value="Software / Otros">⚙️ Software / Otros</option>
                  </select>
                </div>

                <div className="lg:col-span-1">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Importe (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="6,95"
                    value={gastoGenForm.importe}
                    onChange={(e) =>
                      setGastoGenForm({ ...gastoGenForm, importe: e.target.value })
                    }
                    className={`w-full px-2.5 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                    Pagado Por
                  </label>
                  <select
                    value={gastoGenForm.pagadoPor}
                    onChange={(e) =>
                      setGastoGenForm({ ...gastoGenForm, pagadoPor: e.target.value })
                    }
                    className={`w-full px-3 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  >
                    <option value="Conjunto 50/50">Conjunto 50/50</option>
                    <option value="Esteban">Esteban (100%)</option>
                    <option value="Miguel">Miguel (100%)</option>
                  </select>
                </div>

                <div className="lg:col-span-2 flex gap-2">
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 hover:brightness-110 text-[#041014] font-black text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
                  >
                    <Plus size={15} strokeWidth={2.5} /> Añadir Gasto
                  </button>
                </div>
              </form>

              {gastosGenerales.length > 0 && (
                <div className="space-y-3">
                  {/* Filtro rápido del listado de gastos */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'ALL', label: `Todos (${gastosGenerales.length})` },
                      { id: 'DESTACADOS', label: '✨ Solo Destacados' },
                      { id: 'MOVILES', label: '📱 Móviles y SIMs' },
                      { id: 'EMBALAJE', label: '📦 Embalaje' }
                    ].map((flt) => (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => setGastoGenFilter(flt.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          gastoGenFilter === flt.id
                            ? 'bg-[#00b6bd] text-[#041014]'
                            : `${theme.subtle} ${theme.muted} hover:text-current`
                        }`}
                      >
                        {flt.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {gastosGenerales
                      .filter((g) => {
                        if (gastoGenFilter === 'ALL') return true;
                        const cat = g.categoria || '';
                        const conc = (g.concepto || '').toLowerCase();
                        if (gastoGenFilter === 'DESTACADOS') {
                          return (
                            cat === 'Destacados Vinted' ||
                            conc.includes('destaca') ||
                            conc.includes('escaparate')
                          );
                        }
                        if (gastoGenFilter === 'MOVILES') {
                          return (
                            cat === 'Compra de Móviles / Dispositivos' ||
                            cat === 'Tarjetas SIM / Proxies' ||
                            conc.includes('movil') ||
                            conc.includes('móvil') ||
                            conc.includes('iphone')
                          );
                        }
                        if (gastoGenFilter === 'EMBALAJE') {
                          return cat === 'Embalaje y Envíos' || cat === 'Etiquetas / Impresora';
                        }
                        return true;
                      })
                      .map((g) => {
                        const isDestacado =
                          g.categoria === 'Destacados Vinted' ||
                          (g.concepto || '').toLowerCase().includes('destaca');

                        return (
                          <div
                            key={g.id}
                            className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-xs ${theme.subtle}`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-extrabold">{g.concepto}</span>
                              <span
                                className={`px-2 py-0.5 rounded-md border font-bold ${
                                  isDestacado
                                    ? 'bg-[#00e5ff]/15 border-[#00e5ff]/35 text-[#00e5ff]'
                                    : `${theme.divider} ${theme.muted}`
                                }`}
                              >
                                {isDestacado ? '✨ ' : ''}
                                {g.categoria}
                              </span>
                              <PartnerBadge partner={g.pagadoPor} compact />
                              <span className={theme.muted}>· {g.fecha}</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-black text-rose-400 tabular-nums mr-1">
                                -{fmt(g.importe)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditGastoGenModal({
                                    ...g,
                                    importe: String(safeNum(g.importe))
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#00e5ff]/15 hover:bg-[#00e5ff]/25 text-[#00e5ff] border border-[#00e5ff]/30 font-extrabold text-[11px] cursor-pointer transition"
                              >
                                <Edit3 size={12} /> Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => eliminarGastoGeneral(g)}
                                className={`p-1.5 rounded-lg ${theme.muted} hover:text-rose-400 cursor-pointer`}
                                title="Eliminar gasto"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* RESUMEN GLOBAL DE TODOS LOS LOTES */}
            <div className={`rounded-3xl border ${theme.card} overflow-hidden`}>
              <div className={`p-4 sm:p-5 border-b ${theme.divider} flex items-center justify-between`}>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  Desglose Global de Lotes ({lotes.length})
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`uppercase border-b ${theme.divider} ${theme.muted}`}>
                    <tr>
                      <th className="py-3 px-4">Lote</th>
                      <th className="py-3 px-3">Propietario</th>
                      <th className="py-3 px-3 text-center">Stock</th>
                      <th className="py-3 px-3 text-right">Inversión</th>
                      <th className="py-3 px-3 text-right">Recolectado</th>
                      <th className="py-3 px-4 text-right">Beneficio Limpio</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${darkMode ? 'divide-white/[0.05]' : 'divide-slate-200'}`}>
                    {lotes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className={`py-8 text-center ${theme.muted}`}>
                          Aún no hay lotes creados.
                        </td>
                      </tr>
                    ) : (
                      lotes.map((l) => {
                        const ml = calcularMetricasDeLotes([l], 0);
                        const owner = getLotOwner(l);
                        return (
                          <tr key={l.id} className="hover:bg-[#00e5ff]/[0.04] transition-colors">
                            <td className="py-3 px-4 font-bold">
                              <div className="flex items-center gap-2">
                                <span>{l.nombre}</span>
                                {l.archivado && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-500/20 text-zinc-400">
                                    Archivado
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <PartnerBadge partner={owner} compact />
                            </td>
                            <td className="py-3 px-3 text-center tabular-nums">
                              {ml.stockDisponible} / {ml.udsCompradas}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              {fmt(ml.inversionTotal)}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-[#00b6bd] tabular-nums">
                              {fmt(ml.recoleccionHoy)}
                            </td>
                            <td className="py-3 px-4 text-right font-black text-emerald-400 tabular-nums">
                              {fmt(ml.beneficioLimpioPositivo)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* HISTORIAL GLOBAL DE VENTAS (CON EDICIÓN DIRECTA - FIX #1) */}
            <div className={`p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00e5ff]">
                    Registro Global de Ventas ({ventasGlobalesFiltradas.length})
                  </span>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Edita cualquier precio, cuenta de Vinted, talla o fecha si cometiste un error al anotarla.
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search
                    size={14}
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.muted}`}
                  />
                  <input
                    type="text"
                    placeholder="Buscar venta, lote o cuenta..."
                    value={cajaVentasSearch}
                    onChange={(e) => setCajaVentasSearch(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>
              </div>

              {ventasGlobalesFiltradas.length === 0 ? (
                <p className={`text-xs py-6 text-center ${theme.muted}`}>
                  No hay ventas registradas todavía.
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {ventasGlobalesFiltradas.slice(0, 60).map((v) => {
                    const loteNom = lotes.find((l) => l.id === v.loteId)?.nombre || 'Lote';
                    return (
                      <div
                        key={v.id}
                        className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-xs ${theme.subtle}`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm">{v.productoNombre}</span>
                          {v.tallaVendida && (
                            <span className="px-2 py-0.5 rounded-md font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                              Talla {v.tallaVendida}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-md border ${theme.divider} ${theme.muted}`}>
                            {loteNom}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md border ${theme.divider} ${theme.muted}`}>
                            {v.cuentaNombre}
                          </span>
                          <span className={theme.muted}>· {v.fechaHora || v.fecha}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-black text-sm text-[#00e5ff] tabular-nums mr-1">
                            {fmt(v.precioVentaReal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => abrirModalEditarVenta(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00e5ff]/15 hover:bg-[#00e5ff]/25 text-[#00e5ff] border border-[#00e5ff]/30 font-extrabold text-[11px] cursor-pointer transition"
                          >
                            <Edit3 size={12} /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => solicitarDeshacerVenta(v)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/12 hover:bg-rose-500/22 text-rose-400 border border-rose-500/30 font-extrabold text-[11px] cursor-pointer transition"
                          >
                            Anular
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================================
            PESTAÑA 3: MULTICUENTAS Y SEMÁFORO FISCAL DAC7
           ================================================================== */}
        {activeTab === 'cuentas' && (
          <div key="multicuentas-panel" className="space-y-5 vc-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black tracking-tight">
                  Multicuentas Vinted & Semáforo DAC7
                </h2>
                <p className={`text-xs mt-0.5 ${theme.muted}`}>
                  Control de límite anual en cuentas Particulares (30 ventas o 2.000 €) y credenciales SIM/IBAN.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search
                    size={14}
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`}
                  />
                  <input
                    type="text"
                    placeholder="Buscar cuenta..."
                    value={cuentaSearch}
                    onChange={(e) => setCuentaSearch(e.target.value)}
                    className={`pl-8 pr-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>
                <button
                  onClick={() => {
                    setEditingCuentaId(null);
                    setShowCuentaForm(!showCuentaForm);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] font-black text-xs cursor-pointer"
                >
                  <Plus size={15} strokeWidth={2.5} /> Nueva Cuenta
                </button>
              </div>
            </div>

            {showCuentaForm && (
              <form
                onSubmit={guardarCuenta}
                className={`p-5 rounded-3xl border ${theme.card} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 vc-fade-up`}
              >
                <input
                  placeholder="Dispositivo (Ej: iPhone 12 #2) *"
                  required
                  value={cuentaForm.dispositivo}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, dispositivo: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                />
                <input
                  placeholder="Usuario Vinted (sin @)"
                  value={cuentaForm.usuarioVinted}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, usuarioVinted: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                />
                <input
                  placeholder="Contraseña Vinted"
                  value={cuentaForm.passVinted}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, passVinted: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                />
                <input
                  placeholder="Correo electrónico"
                  value={cuentaForm.correo}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, correo: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                />
                <input
                  placeholder="Teléfono SIM"
                  value={cuentaForm.telefono}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, telefono: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                />
                <div className="flex gap-2">
                  <input
                    placeholder="PIN SIM"
                    value={cuentaForm.pinSim}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, pinSim: e.target.value })}
                    className={`w-1/2 px-3 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                  <input
                    placeholder="PUK SIM"
                    value={cuentaForm.pukSim}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, pukSim: e.target.value })}
                    className={`w-1/2 px-3 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>
                <input
                  placeholder="IBAN Bancario"
                  value={cuentaForm.iban}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, iban: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                />
                <div className="flex gap-2">
                  <select
                    value={cuentaForm.tipo}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, tipo: e.target.value })}
                    className={`w-1/2 px-2.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  >
                    <option value="Particular">Particular (DAC7)</option>
                    <option value="Pro">Vinted Pro</option>
                  </select>
                  <select
                    value={cuentaForm.estado}
                    onChange={(e) => setCuentaForm({ ...cuentaForm, estado: e.target.value })}
                    className={`w-1/2 px-2.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  >
                    <option value="Abierta">Abierta</option>
                    <option value="En revisión">En revisión</option>
                    <option value="Bloqueada">Bloqueada</option>
                  </select>
                </div>
                <select
                  value={cuentaForm.responsable}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, responsable: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                >
                  <option value="Esteban">Responsable: Esteban</option>
                  <option value="Miguel">Responsable: Miguel</option>
                </select>

                <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCuentaForm(false);
                      setEditingCuentaId(null);
                    }}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#00e5ff] text-[#041014] font-black text-xs cursor-pointer"
                  >
                    {editingCuentaId ? 'Actualizar Cuenta' : 'Guardar Cuenta'}
                  </button>
                </div>
              </form>
            )}

            <div className={`rounded-3xl border ${theme.card} overflow-x-auto`}>
              <table className="w-full text-left text-xs">
                <thead className={`uppercase border-b ${theme.divider} ${theme.muted}`}>
                  <tr>
                    <th className="py-3.5 px-4">Dispositivo / Usuario</th>
                    <th className="py-3.5 px-3">Acceso Vinted</th>
                    <th className="py-3.5 px-3">SIM (Tel / PIN / PUK)</th>
                    <th className="py-3.5 px-3">IBAN</th>
                    <th className="py-3.5 px-3">Semáforo DAC7</th>
                    <th className="py-3.5 px-3">Estado / Socio</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${darkMode ? 'divide-white/[0.05]' : 'divide-slate-200'}`}>
                  {cuentasConDAC7
                    .filter((c) => {
                      const q = cuentaSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        (c.dispositivo || '').toLowerCase().includes(q) ||
                        (c.usuarioVinted || '').toLowerCase().includes(q) ||
                        (c.correo || '').toLowerCase().includes(q)
                      );
                    })
                    .map((c) => {
                      const barColor =
                        c.nivel === 'red'
                          ? 'bg-rose-500'
                          : c.nivel === 'amber'
                          ? 'bg-amber-400'
                          : 'bg-emerald-400';

                      return (
                        <tr key={c.id} className="hover:bg-[#00e5ff]/[0.04]">
                          <td className="py-3.5 px-4">
                            <p className="font-extrabold text-sm">{c.dispositivo}</p>
                            <p className={theme.muted}>
                              @{c.usuarioVinted || 'sin_user'} · {c.tipo}
                            </p>
                          </td>
                          <td className="py-3.5 px-3">
                            <p className="truncate max-w-[170px]">{c.correo || '—'}</p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="font-mono">
                                {visiblePasswords[c.id] ? c.passVinted || '—' : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setVisiblePasswords({
                                    ...visiblePasswords,
                                    [c.id]: !visiblePasswords[c.id]
                                  })
                                }
                                className={`${theme.muted} hover:text-current cursor-pointer`}
                              >
                                {visiblePasswords[c.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => copiarTexto(c.id, c.passVinted, 'Contraseña')}
                                className={`${theme.muted} hover:text-current cursor-pointer`}
                              >
                                {copiedKey === c.id ? (
                                  <Check size={13} className="text-emerald-400" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <p>{c.telefono || '—'}</p>
                            <p className={theme.muted}>
                              PIN: {c.pinSim || '—'} · PUK: {c.pukSim || '—'}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 font-mono text-[11px]">{c.iban || '—'}</td>
                          <td className="py-3.5 px-3 min-w-[155px]">
                            {c.tipo === 'Pro' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#00e5ff]/15 text-[#00e5ff] font-bold">
                                Pro ({c.numVentas} v. · {fmt(c.eurosCuenta)})
                              </span>
                            ) : (
                              <div>
                                <div className="flex justify-between text-[11px] mb-1 tabular-nums">
                                  <span>{c.numVentas}/30 v.</span>
                                  <span>{fmt(c.eurosCuenta)} / 2k€</span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                                  <div
                                    className={`h-full ${barColor}`}
                                    style={{ width: `${Math.min(100, c.ratioDAC7)}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-3 space-y-1">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full font-bold ${
                                c.estado === 'Abierta'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : c.estado === 'Bloqueada'
                                  ? 'bg-rose-500/15 text-rose-400'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {c.estado}
                            </span>
                            <div>
                              <PartnerBadge partner={c.responsable} compact />
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCuentaId(c.id);
                                  setCuentaForm(c);
                                  setShowCuentaForm(true);
                                }}
                                className={`p-1.5 rounded-lg ${theme.muted} hover:text-[#00e5ff] cursor-pointer`}
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmModal({
                                    title: `¿Eliminar multicuenta "${c.dispositivo}"?`,
                                    message:
                                      'Se borrará esta cuenta del listado de Multicuentas (las ventas históricas seguirán intactas).',
                                    onConfirm: async () => {
                                      await deleteDoc(doc(db, 'cuentas', c.id));
                                      await registrarLog(
                                        'Borrar Multicuenta',
                                        `Eliminó cuenta ${c.usuarioVinted || c.dispositivo}`
                                      );
                                      showToast('Multicuenta eliminada');
                                    }
                                  })
                                }
                                className={`p-1.5 rounded-lg ${theme.muted} hover:text-rose-400 cursor-pointer`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================================
            PESTAÑA 4: ADMIN, SEGURIDAD, EXPORTACIÓN CSV Y AUDITORÍA
           ================================================================== */}
        {activeTab === 'admin' && (
          <div key="admin-panel" className="space-y-6 vc-fade-up">
            {totalOrphansCount > 0 && (
              <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-amber-300 font-semibold">
                  Hay {orphanVentas.length} venta(s) y {orphanProductos.length} producto(s) antiguos de lotes ya borrados.
                </div>
                <button
                  type="button"
                  onClick={limpiarRegistrosHuerfanos}
                  className="px-4 py-2 rounded-xl bg-amber-400 text-black font-black text-xs cursor-pointer"
                >
                  Limpiar registros huérfanos
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Cambio de Contraseña Personal */}
              <form
                onSubmit={handleChangePassword}
                className={`p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-4`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#00e5ff]">
                  <Lock size={15} /> Cambiar Clave de Seguridad
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={passTargetPartner}
                    onChange={(e) => setPassTargetPartner(e.target.value)}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
                  >
                    <option value="Esteban">Socio: Esteban</option>
                    <option value="Miguel">Socio: Miguel</option>
                  </select>

                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      required
                      placeholder="Nueva clave"
                      value={newPersonalPass}
                      onChange={(e) => setNewPersonalPass(e.target.value)}
                      className={`w-full px-3 pr-9 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 ${theme.muted} cursor-pointer`}
                    >
                      {showNewPass ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>

                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    placeholder="Confirmar clave"
                    value={confirmPersonalPass}
                    onChange={(e) => setConfirmPersonalPass(e.target.value)}
                    className={`px-3 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#00b6bd] hover:bg-[#00a5ab] text-[#041014] font-black text-xs cursor-pointer transition"
                >
                  Actualizar Contraseña en la Nube
                </button>
              </form>

              {/* Exportar Excel CSV */}
              <div
                className={`p-5 sm:p-6 rounded-3xl border ${theme.card} flex flex-col justify-between gap-4`}
              >
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00e5ff] flex items-center gap-1.5">
                    <Download size={15} /> Copia de Seguridad para Excel (.CSV)
                  </span>
                  <p className={`text-xs mt-1.5 ${theme.muted}`}>
                    Exporta todo el inventario activo y archivado, tallas, unidades compradas/vendidas, beneficios y gastos operativos con formato europeo.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={exportarExcelCSV}
                  className="self-start flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] font-black text-xs cursor-pointer"
                >
                  <Download size={15} /> Descargar Informe Excel (.CSV)
                </button>
              </div>
            </div>

            {/* Historial de Auditoría */}
            <div className={`p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  Registro de Actividad en Tiempo Real
                </span>
                <div className="flex items-center gap-1">
                  {['ALL', 'Esteban', 'Miguel'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setLogPartnerFilter(f)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        logPartnerFilter === f
                          ? 'bg-[#00b6bd] text-[#041014]'
                          : `${theme.subtle} ${theme.muted}`
                      }`}
                    >
                      {f === 'ALL' ? 'Todos' : f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {logs
                  .filter((l) => (logPartnerFilter === 'ALL' ? true : l.admin === logPartnerFilter))
                  .map((l) => (
                    <div
                      key={l.id}
                      className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-xs ${theme.subtle}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <PartnerBadge partner={l.admin} compact />
                        <span className="font-bold">{l.accion}:</span>
                        <span className={theme.muted}>{l.detalle}</span>
                      </div>
                      <span className={`text-[11px] ${theme.muted}`}>{l.fecha}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* FLOATING DOCK INFERIOR PARA MÓVIL */}
      <nav
        className={`md:hidden fixed bottom-3 inset-x-3 z-40 p-1.5 rounded-2xl border shadow-2xl grid grid-cols-4 gap-1 ${theme.header}`}
      >
        {navItems.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id !== 'mis-lotes') setSelectedLoteId(null);
              }}
              className={`relative flex flex-col items-center justify-center py-2 rounded-xl text-[10px] font-extrabold transition cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014]'
                  : theme.muted
              }`}
            >
              <Icon size={16} />
              <span className="mt-0.5">{tab.label}</span>
              {tab.alert && (
                <span className="w-2 h-2 rounded-full bg-amber-400 absolute top-1.5 right-3" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ==================================================================
          MODAL 1: REGISTRAR NUEVA VENTA
         ================================================================== */}
      {ventaModalProd && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={confirmarVenta}
            className={`w-full max-w-md p-6 rounded-3xl border ${theme.card} space-y-4 vc-fade-up`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">Registrar Venta Real</h3>
              <button
                type="button"
                onClick={() => setVentaModalProd(null)}
                className={`${theme.muted} hover:text-current cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>

            <p className={`text-xs ${theme.muted}`}>
              Artículo: <strong className="text-current">{ventaModalProd.nombre}</strong> · Coste:{' '}
              {fmt(ventaModalProd.precioCompra)}
            </p>

            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                Precio final de venta (€) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                autoFocus
                value={precioVentaReal}
                onChange={(e) => setPrecioVentaReal(e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border text-lg font-black tabular-nums outline-none ${theme.input}`}
              />
            </div>

            {hasConfiguredSizes(ventaModalProd) && (
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${theme.muted}`}>
                  Selecciona la talla vendida
                </label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(ventaModalProd.tallas).map(([sz, qty]) => {
                    const q = safeNum(qty);
                    const selected = tallaSeleccionadaVenta === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={q <= 0}
                        onClick={() => setTallaSeleccionadaVenta(sz)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold transition cursor-pointer ${
                          q <= 0
                            ? 'opacity-40 cursor-not-allowed border-zinc-700'
                            : selected
                            ? 'bg-[#00e5ff] text-[#041014] border-[#00e5ff]'
                            : `${theme.subtle} hover:border-[#00e5ff]/50`
                        }`}
                      >
                        {sz} ({q})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                Cuenta de Vinted utilizada
              </label>
              <select
                value={cuentaVentaId}
                onChange={(e) => setCuentaVentaId(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold outline-none ${theme.input}`}
              >
                <option value="">-- Sin cuenta asignada --</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.dispositivo} (@{c.usuarioVinted || 'sin_user'}) · {c.responsable}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVentaModalProd(null)}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] font-black text-xs cursor-pointer"
              >
                Confirmar Venta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================================
          MODAL 2 (FIX #1): EDITAR VENTA YA REALIZADA
         ================================================================== */}
      {editVentaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={guardarEdicionVenta}
            className={`w-full max-w-md p-6 rounded-3xl border ${theme.card} space-y-4 vc-fade-up`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base flex items-center gap-2">
                <Edit3 size={17} className="text-[#00e5ff]" />
                <span>Editar Venta Realizada</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditVentaModal(null)}
                className={`${theme.muted} hover:text-current cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>

            <div className={`p-3 rounded-2xl border text-xs ${theme.subtle}`}>
              <p className="font-bold">{editVentaModal.productoNombre}</p>
              <p className={`mt-0.5 ${theme.muted}`}>
                Importe anterior: <strong>{fmt(editVentaModal.precioAnterior)}</strong> · Se recalculará automáticamente el ingreso del producto, La Caja y DAC7.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Precio Real Correcto (€) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  autoFocus
                  value={editVentaModal.precioVentaReal}
                  onChange={(e) =>
                    setEditVentaModal({ ...editVentaModal, precioVentaReal: e.target.value })
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-base font-black tabular-nums outline-none ${theme.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Fecha de la Venta
                </label>
                <div className="relative">
                  <Calendar
                    size={14}
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`}
                  />
                  <input
                    type="date"
                    value={editVentaModal.fecha}
                    onChange={(e) =>
                      setEditVentaModal({ ...editVentaModal, fecha: e.target.value })
                    }
                    className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
                  />
                </div>
              </div>
            </div>

            {prodForEditSale && hasConfiguredSizes(prodForEditSale) && (
              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Talla vendida (ajusta el stock de tallas automáticamente)
                </label>
                <select
                  value={editVentaModal.tallaVendida}
                  onChange={(e) =>
                    setEditVentaModal({ ...editVentaModal, tallaVendida: e.target.value })
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono font-bold outline-none ${theme.input}`}
                >
                  <option value="">-- Sin talla específica --</option>
                  {Object.entries(prodForEditSale.tallas).map(([sz, qty]) => {
                    const q = safeNum(qty);
                    const isCurrent = editVentaModal.tallaAnterior === sz;
                    return (
                      <option key={sz} value={sz} disabled={q <= 0 && !isCurrent}>
                        Talla {sz} ({q} disp.{isCurrent ? ' · actual' : ''})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                Cuenta de Vinted
              </label>
              <select
                value={editVentaModal.cuentaId}
                onChange={(e) =>
                  setEditVentaModal({ ...editVentaModal, cuentaId: e.target.value })
                }
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold outline-none ${theme.input}`}
              >
                <option value="">-- Sin cuenta asignada --</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.dispositivo} (@{c.usuarioVinted || 'sin_user'}) · {c.responsable}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditVentaModal(null)}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] font-black text-xs cursor-pointer"
              >
                Guardar Venta Corregida
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================================
          MODAL 3 (FIX #2): EDITAR PRODUCTO Y UNIDADES COMPRADAS CON +/-
         ================================================================== */}
      {editProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={guardarEdicionProducto}
            className={`w-full max-w-lg p-6 rounded-3xl border ${theme.card} space-y-4 my-auto vc-fade-up`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base flex items-center gap-2">
                <Edit3 size={17} className="text-[#00e5ff]" />
                <span>Editar Artículo y Unidades Compradas</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditProdModal(null)}
                className={`${theme.muted} hover:text-current cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Nombre del Artículo *
                </label>
                <input
                  type="text"
                  required
                  value={editProdModal.nombre}
                  onChange={(e) =>
                    setEditProdModal({ ...editProdModal, nombre: e.target.value })
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold outline-none ${theme.input}`}
                />
              </div>

              <label
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle} hover:border-[#00e5ff]`}
              >
                <Upload size={14} className="text-[#00e5ff]" />
                <span>Cambiar foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFotoUpload(e, true)}
                  className="hidden"
                />
              </label>
            </div>

            {/* BLOQUE DESTACADO: UNIDADES COMPRADAS CON BOTONES - / + Y STOCK VIVO */}
            {(() => {
              const vendidas = safeNum(editProdModal.unidadesVendidas);
              const compradasNum = parseInt(editProdModal.unidadesCompradas, 10) || 0;
              const resultanteDisp = Math.max(0, compradasNum - vendidas);
              const minPermitido = Math.max(1, vendidas);

              return (
                <div className={`p-4 rounded-2xl border border-[#00e5ff]/35 bg-[#00e5ff]/[0.06] space-y-2.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-[#00e5ff]">
                      Unidades Compradas Totales *
                    </label>
                    <span className="text-xs font-bold">
                      Vendidas: <strong>{vendidas}</strong> · Quedarán disponibles:{' '}
                      <strong className="text-emerald-400">{resultanteDisp} uds</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditProdModal({
                          ...editProdModal,
                          unidadesCompradas: String(Math.max(minPermitido, compradasNum - 1))
                        })
                      }
                      className={`p-2.5 rounded-xl border ${theme.subtle} hover:border-[#00e5ff] cursor-pointer`}
                      title="Restar 1 unidad comprada"
                    >
                      <Minus size={16} />
                    </button>

                    <input
                      type="number"
                      min={minPermitido}
                      required
                      value={editProdModal.unidadesCompradas}
                      onChange={(e) =>
                        setEditProdModal({
                          ...editProdModal,
                          unidadesCompradas: e.target.value
                        })
                      }
                      className={`flex-1 px-4 py-2.5 rounded-xl border text-center text-lg font-black tabular-nums outline-none ${theme.input}`}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setEditProdModal({
                          ...editProdModal,
                          unidadesCompradas: String(compradasNum + 1)
                        })
                      }
                      className={`p-2.5 rounded-xl border ${theme.subtle} hover:border-[#00e5ff] cursor-pointer`}
                      title="Sumar 1 unidad comprada"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Precio Compra Ud. (€) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editProdModal.precioCompra}
                  onChange={(e) =>
                    setEditProdModal({ ...editProdModal, precioCompra: e.target.value })
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold outline-none ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Precio Venta Obj. (€) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editProdModal.precioVentaObjetivo}
                  onChange={(e) =>
                    setEditProdModal({
                      ...editProdModal,
                      precioVentaObjetivo: e.target.value
                    })
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold outline-none ${theme.input}`}
                />
              </div>
            </div>

            {/* Tallas disponibles con botón opcional de sincronización */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className={`text-xs font-bold ${theme.muted}`}>
                  Tallas Disponibles Actuales (Ej: 38:2, 39:1)
                </label>
                {editProdModal.tallasText?.trim() && (
                  <button
                    type="button"
                    onClick={sincronizarUnidadesConTallasModal}
                    className="text-[11px] font-extrabold text-[#00e5ff] hover:underline cursor-pointer"
                  >
                    ↻ Igualar Uds Compradas a (Vendidas + Tallas)
                  </button>
                )}
              </div>
              <input
                type="text"
                placeholder="Vacío si no usas tallas, o ej: 40:2, 41:3"
                value={editProdModal.tallasText}
                onChange={(e) =>
                  setEditProdModal({ ...editProdModal, tallasText: e.target.value })
                }
                className={`w-full px-3.5 py-2 rounded-xl border text-xs font-mono outline-none ${theme.input}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${theme.muted}`}>
                  Título Plantilla Vinted
                </label>
                <input
                  type="text"
                  value={editProdModal.tituloVinted}
                  onChange={(e) =>
                    setEditProdModal({ ...editProdModal, tituloVinted: e.target.value })
                  }
                  className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${theme.muted}`}>
                  Descripción Plantilla Vinted
                </label>
                <input
                  type="text"
                  value={editProdModal.descripcionVinted}
                  onChange={(e) =>
                    setEditProdModal({
                      ...editProdModal,
                      descripcionVinted: e.target.value
                    })
                  }
                  className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditProdModal(null)}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] font-black text-xs cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================================
          MODAL 4: PLANTILLA DE ANUNCIO VINTED (COPIAR EN 1 CLIC)
         ================================================================== */}
      {templateModalProd && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={guardarPlantillaRapida}
            className={`w-full max-w-md p-6 rounded-3xl border ${theme.card} space-y-4 vc-fade-up`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base flex items-center gap-2">
                <FileText size={16} className="text-[#00e5ff]" />
                <span>Plantilla Vinted · {templateModalProd.nombre}</span>
              </h3>
              <button
                type="button"
                onClick={() => setTemplateModalProd(null)}
                className={`${theme.muted} cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className={`text-xs font-bold ${theme.muted}`}>Título del anuncio</label>
                <button
                  type="button"
                  onClick={() =>
                    copiarTexto('tpl-title', templateModalProd.tituloVinted, 'Título')
                  }
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#00e5ff] cursor-pointer"
                >
                  {copiedKey === 'tpl-title' ? <Check size={13} /> : <Copy size={13} />} Copiar
                </button>
              </div>
              <input
                type="text"
                placeholder="Escribe aquí el título para Vinted..."
                value={templateModalProd.tituloVinted}
                onChange={(e) =>
                  setTemplateModalProd({
                    ...templateModalProd,
                    tituloVinted: e.target.value
                  })
                }
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className={`text-xs font-bold ${theme.muted}`}>Descripción</label>
                <button
                  type="button"
                  onClick={() =>
                    copiarTexto('tpl-desc', templateModalProd.descripcionVinted, 'Descripción')
                  }
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#00e5ff] cursor-pointer"
                >
                  {copiedKey === 'tpl-desc' ? <Check size={13} /> : <Copy size={13} />} Copiar
                </button>
              </div>
              <textarea
                rows={4}
                placeholder="Escribe aquí la descripción base..."
                value={templateModalProd.descripcionVinted}
                onChange={(e) =>
                  setTemplateModalProd({
                    ...templateModalProd,
                    descripcionVinted: e.target.value
                  })
                }
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none resize-none ${theme.input}`}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTemplateModalProd(null)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
              >
                Cerrar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#00e5ff] text-[#041014] font-black text-xs cursor-pointer"
              >
                Guardar Plantilla
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================================
          MODAL 5: VISTA AMPLIADA DE FOTO DE ARTÍCULO
         ================================================================== */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-w-sm w-full p-4 rounded-3xl border ${theme.card} space-y-3 vc-fade-up`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs truncate">{previewPhoto.name}</span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className={`${theme.muted} cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.name}
              className="w-full rounded-2xl object-contain max-h-80"
            />
          </div>
        </div>
      )}

      {/* ==================================================================
          MODAL 6: EDITAR GASTO A PARTE (DESTACADOS, MÓVILES, OPERATIVA)
         ================================================================== */}
      {editGastoGenModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={guardarEdicionGastoGeneral}
            className={`w-full max-w-md p-6 rounded-3xl border ${theme.card} space-y-4 vc-fade-up`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base flex items-center gap-2">
                <Edit3 size={17} className="text-[#00e5ff]" />
                <span>Editar Gasto a Parte</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditGastoGenModal(null)}
                className={`${theme.muted} hover:text-current cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                Concepto *
              </label>
              <input
                type="text"
                required
                value={editGastoGenModal.concepto}
                onChange={(e) =>
                  setEditGastoGenModal({ ...editGastoGenModal, concepto: e.target.value })
                }
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Categoría
                </label>
                <select
                  value={editGastoGenModal.categoria}
                  onChange={(e) =>
                    setEditGastoGenModal({ ...editGastoGenModal, categoria: e.target.value })
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
                >
                  <option value="Destacados Vinted">✨ Destacados Vinted</option>
                  <option value="Compra de Móviles / Dispositivos">📱 Compra de Móviles / Dispositivos</option>
                  <option value="Tarjetas SIM / Proxies">📶 Tarjetas SIM / Proxies</option>
                  <option value="Embalaje y Envíos">📦 Embalaje y Envíos</option>
                  <option value="Etiquetas / Impresora">🏷️ Etiquetas / Impresora</option>
                  <option value="Software / Otros">⚙️ Software / Otros</option>
                </select>
              </div>

              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Importe (€) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={editGastoGenModal.importe}
                  onChange={(e) =>
                    setEditGastoGenModal({ ...editGastoGenModal, importe: e.target.value })
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm font-black tabular-nums outline-none ${theme.input}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Pagado Por
                </label>
                <select
                  value={editGastoGenModal.pagadoPor}
                  onChange={(e) =>
                    setEditGastoGenModal({ ...editGastoGenModal, pagadoPor: e.target.value })
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
                >
                  <option value="Conjunto 50/50">Conjunto 50/50</option>
                  <option value="Esteban">Esteban (100%)</option>
                  <option value="Miguel">Miguel (100%)</option>
                </select>
              </div>

              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
                  Fecha
                </label>
                <input
                  type="date"
                  value={editGastoGenModal.fecha || ''}
                  onChange={(e) =>
                    setEditGastoGenModal({ ...editGastoGenModal, fecha: e.target.value })
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold outline-none ${theme.input}`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditGastoGenModal(null)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00e5ff] to-emerald-400 text-[#041014] font-black text-xs cursor-pointer"
              >
                Guardar Gasto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================================
          MODAL 7: CONFIRMACIÓN SEGURA (SIN USAR window.confirm)
         ================================================================== */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-6 rounded-3xl border ${theme.card} space-y-4 vc-fade-up`}>
            <div className="flex items-center gap-2.5 text-rose-400 font-black text-sm">
              <AlertTriangle size={18} />
              <span>{confirmModal.title}</span>
            </div>
            <p className={`text-xs leading-relaxed ${theme.muted}`}>{confirmModal.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(null);
                  if (fn) await fn();
                }}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs cursor-pointer"
              >
                Sí, confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
