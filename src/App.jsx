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
  Wallet,
  FolderKanban,
  Smartphone,
  ShieldCheck,
  Plus,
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
  UserCheck,
  KeyRound,
  Activity,
  TrendingUp,
  Calendar,
  Users,
  Layers,
  Award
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
// 1. CONFIGURACIÓN DE FIREBASE (PROYECTO: vinted-2422a)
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

// Credenciales iniciales de seguridad por socio (personalizables en seguridad/credenciales)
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

// ============================================================================
// 2. UTILIDADES NUMÉRICAS, FECHAS Y COMPRESIÓN DE IMÁGENES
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
  if (venta?.fechaMs && Number.isFinite(Number(venta.fechaMs))) {
    return new Date(Number(venta.fechaMs));
  }
  if (typeof venta?.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(venta.fecha)) {
    return new Date(`${venta.fecha}T12:00:00`);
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

// Comprime imágenes a JPEG ligero en Base64 para guardarlas instantáneamente en Firestore
const compressImage = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Archivo vacío'));
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 320;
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
        resolve(canvas.toDataURL('image/jpeg', 0.74));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// Insignia de identidad de socio (Esteban = Esmeralda, Miguel = Cian)
const PartnerBadge = ({ partner, prefix = '', compact = false }) => {
  const norm = partner === 'Miguel' ? 'Miguel' : partner === 'Esteban' ? 'Esteban' : null;

  if (!norm) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
        Sin socio asignado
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
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${colors}`}>
        <span className={`w-3.5 h-3.5 rounded text-[9px] font-black flex items-center justify-center ${dot}`}>
          {norm[0]}
        </span>
        <span>{prefix ? `${prefix} ${norm}` : norm}</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${colors}`}>
      <span className={`w-4 h-4 rounded-full text-[10px] font-black flex items-center justify-center ${dot}`}>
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
  const [darkMode, setDarkMode] = useState(true);

  // --- Estados de Acceso de Seguridad por Socio ---
  const [partnerCreds, setPartnerCreds] = useState(INITIAL_CREDENTIALS);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = window.localStorage?.getItem('vinted_control_active_partner');
      if (saved === 'Esteban' || saved === 'Miguel') return saved;
    } catch {
      // Ignorar errores de almacenamiento restringido
    }
    return null;
  });
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginShake, setLoginShake] = useState(false);

  // --- Navegación Principal ---
  // 'mis-lotes' | 'caja' | 'cuentas' | 'admin'
  const [activeTab, setActiveTab] = useState('mis-lotes');
  const [selectedLoteId, setSelectedLoteId] = useState(null);
  const [evolucionPeriodo, setEvolucionPeriodo] = useState('semanal'); // 'semanal' | 'mensual' | 'anual'

  // --- Colecciones en Tiempo Real ---
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [logs, setLogs] = useState([]);

  // --- Formularios de Lotes y Productos ---
  const [nuevoLoteNombre, setNuevoLoteNombre] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [prodForm, setProdForm] = useState({
    nombre: '',
    foto: '',
    unidadesCompradas: '',
    precioCompra: '',
    precioVenta: ''
  });
  const [gastoDestacadosInput, setGastoDestacadosInput] = useState('0');
  const [gastoEnvioInput, setGastoEnvioInput] = useState('0');
  const [gastosSavedBadge, setGastosSavedBadge] = useState(false);

  // --- Modales Interactivos ---
  const [ventaModalProd, setVentaModalProd] = useState(null);
  const [precioVentaReal, setPrecioVentaReal] = useState('');
  const [cuentaVentaId, setCuentaVentaId] = useState('');
  const [editProdModal, setEditProdModal] = useState(null);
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
    responsable: 'Esteban'
  });
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [copiedKey, setCopiedKey] = useState('');

  // --- Seguridad y Auditoría ---
  const [logPartnerFilter, setLogPartnerFilter] = useState('ALL');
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
    }, 2800);
  };

  // ==========================================================================
  // CONEXIÓN FIREBASE AUTH + SUSCRIPCIÓN EN TIEMPO REAL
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

    // Escucha del documento seguridad/credenciales (sin bloquear si aún no existe)
    const unsubCreds = onSnapshot(
      doc(db, 'seguridad', 'credenciales'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPartnerCreds({
            esteban: {
              ...INITIAL_CREDENTIALS.esteban,
              ...(data.esteban || {})
            },
            miguel: {
              ...INITIAL_CREDENTIALS.miguel,
              ...(data.miguel || {})
            }
          });
        }
      },
      () => {
        // Si no existe aún o tarda, mantiene INITIAL_CREDENTIALS sin bloquear acceso
      }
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

    const unsubLogs = onSnapshot(
      collection(db, 'logs'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => safeNum(b.fechaMs) - safeNum(a.fechaMs));
        setLogs(data.slice(0, 120));
      },
      handleErr
    );

    return () => {
      unsubCreds();
      unsubLotes();
      unsubProds();
      unsubVentas();
      unsubCuentas();
      unsubLogs();
    };
  }, [fbUser]);

  // Lote actualmente abierto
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
    }
  }, [selectedLoteId, selectedLote?.gastoDestacados, selectedLote?.gastoEnvio]);

  // ==========================================================================
  // AUDITORÍA DE MOVIMIENTOS
  // ==========================================================================
  const registrarLog = async (accion, detalle, actorOverride = null) => {
    const actor = actorOverride || currentUser || 'Sistema';
    try {
      await addDoc(collection(db, 'logs'), {
        admin: actor,
        accion,
        detalle,
        fecha: new Date().toLocaleString('es-ES'),
        fechaMs: Date.now()
      });
    } catch (e) {
      console.error('Error registrando log:', e);
    }
  };

  // ==========================================================================
  // AUTENTICACIÓN DUAL DE SOCIOS (ESTEBAN / MIGUEL)
  // ==========================================================================
  const triggerShake = () => {
    setLoginShake(true);
    setTimeout(() => setLoginShake(false), 480);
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
      setLoginError('Usuario o contraseña incorrectos. Verifica tus datos.');
      triggerShake();
      return;
    }

    const socio = target.displayName;
    setCurrentUser(socio);
    setSelectedLoteId(null);
    setCuentaForm((prev) => ({ ...prev, responsable: socio }));

    try {
      window.localStorage?.setItem('vinted_control_active_partner', socio);
    } catch {
      // Ignorar si almacenamiento restringido
    }

    setLoginPassword('');
    await registrarLog('Inicio de Sesión', `${socio} accedió a su cuenta personal`, socio);
    showToast(`Bienvenido, ${socio}`);
  };

  const handleLogout = async () => {
    const prev = currentUser;
    setCurrentUser(null);
    setSelectedLoteId(null);
    setLoginPassword('');
    try {
      window.localStorage?.removeItem('vinted_control_active_partner');
    } catch {
      // Ignorar
    }
    if (prev) {
      await registrarLog('Cierre de Sesión', `${prev} cerró sesión`, prev);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    if (newPersonalPass.trim().length < 6) {
      showToast('La contraseña nueva debe tener al menos 6 caracteres', 'error');
      return;
    }
    if (newPersonalPass !== confirmPersonalPass) {
      showToast('Las contraseñas no coinciden', 'error');
      return;
    }

    const key = currentUser.toLowerCase();
    const updated = {
      ...partnerCreds,
      [key]: {
        ...partnerCreds[key],
        pass: newPersonalPass.trim()
      }
    };

    try {
      await setDoc(doc(db, 'seguridad', 'credenciales'), updated, { merge: true });
      setNewPersonalPass('');
      setConfirmPersonalPass('');
      await registrarLog('Seguridad', `${currentUser} actualizó su contraseña personal`);
      showToast('Contraseña personal guardada en seguridad/credenciales');
    } catch {
      showToast('No se pudo guardar la contraseña en Firebase', 'error');
    }
  };

  // ==========================================================================
  // ACCIONES DE LOTES PROPIOS, PRODUCTOS, VENTAS Y MULTICUENTAS
  // ==========================================================================
  const crearLotePropio = async (e) => {
    e.preventDefault();
    if (!nuevoLoteNombre.trim() || !currentUser) return;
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
        creadoPor: currentUser,
        fechaCreacion: fechaLegible,
        gastoDestacados: 0,
        gastoEnvio: 0,
        createdAt: now
      });
      await registrarLog('Crear Lote', `Creó su lote propio "${nombreLimpio}"`);
      setNuevoLoteNombre('');
      setSelectedLoteId(docRef.id);
      showToast(`Lote "${nombreLimpio}" creado en tu cuenta`);
    } catch {
      showToast('Error al crear el lote', 'error');
    }
  };

  const asignarSocioALote = async (loteObj, socioDestino) => {
    if (!loteObj || !socioDestino) return;
    try {
      await updateDoc(doc(db, 'lotes', loteObj.id), {
        creadoPor: socioDestino
      });
      await registrarLog(
        'Asignar Lote',
        `Asignó el lote "${loteObj.nombre}" a la cuenta de ${socioDestino}`
      );
      if (selectedLoteId === loteObj.id && socioDestino !== currentUser) {
        setSelectedLoteId(null);
      }
      showToast(`Lote "${loteObj.nombre}" asignado a ${socioDestino}`);
    } catch {
      showToast('No se pudo reasignar el lote', 'error');
    }
  };

  const guardarGastosLote = async () => {
    if (!selectedLote) return;
    const dest = Math.max(0, parseFloat(gastoDestacadosInput) || 0);
    const env = Math.max(0, parseFloat(gastoEnvioInput) || 0);
    try {
      await updateDoc(doc(db, 'lotes', selectedLote.id), {
        gastoDestacados: dest,
        gastoEnvio: env
      });
      setGastosSavedBadge(true);
      setTimeout(() => setGastosSavedBadge(false), 2200);
      await registrarLog(
        'Gastos Lote',
        `Actualizó gastos de "${selectedLote.nombre}": Destacados ${fmt(dest)} | Envío ${fmt(env)}`
      );
      showToast('Gastos generales actualizados');
    } catch {
      showToast('Error al guardar los gastos', 'error');
    }
  };

  const eliminarLote = (lote) => {
    const prodsDelLote = productos.filter((p) => p.loteId === lote.id);
    const ventasDelLote = ventas.filter((v) => v.loteId === lote.id);
    setConfirmModal({
      title: `¿Eliminar "${lote.nombre}"?`,
      message: `Se borrará este lote junto con sus ${prodsDelLote.length} artículo(s) y ${ventasDelLote.length} venta(s) asociadas para mantener cuadradas tus cuentas y La Caja.`,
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
          await registrarLog('Borrar Lote', `Eliminó el lote "${lote.nombre}" y sus registros`);
          showToast('Lote eliminado correctamente');
        } catch {
          showToast('Error al eliminar el lote', 'error');
        }
      }
    });
  };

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
      showToast('Foto comprimida lista');
    } catch {
      showToast('No se pudo procesar la foto', 'error');
    }
  };

  const agregarProducto = async (e) => {
    e.preventDefault();
    if (!selectedLote || !prodForm.nombre.trim()) return;
    const uds = Math.max(1, parseInt(prodForm.unidadesCompradas, 10) || 1);
    const pCompra = Math.max(0, parseFloat(prodForm.precioCompra) || 0);
    const pVenta = Math.max(0, parseFloat(prodForm.precioVenta) || 0);
    const nombreLimpio = prodForm.nombre.trim();

    try {
      await addDoc(collection(db, 'productos'), {
        loteId: selectedLote.id,
        nombre: nombreLimpio,
        foto: prodForm.foto || '',
        unidadesCompradas: uds,
        unidadesVendidas: 0,
        precioCompra: pCompra,
        precioVentaObjetivo: pVenta,
        ingresadoReal: 0,
        creadoPor: currentUser,
        createdAt: Date.now()
      });

      await registrarLog(
        'Añadir Producto',
        `Añadió ${uds}x "${nombreLimpio}" en "${selectedLote.nombre}"`
      );

      setProdForm({
        nombre: '',
        foto: '',
        unidadesCompradas: '',
        precioCompra: '',
        precioVenta: ''
      });
      showToast(`"${nombreLimpio}" añadido al lote`);
    } catch {
      showToast('Error al añadir el artículo', 'error');
    }
  };

  const guardarEdicionProducto = async (e) => {
    e.preventDefault();
    if (!editProdModal) return;
    const compradas = Math.max(1, parseInt(editProdModal.unidadesCompradas, 10) || 1);
    const vendidasActuales = safeNum(editProdModal.unidadesVendidas);

    if (compradas < vendidasActuales) {
      showToast(`Ya llevas ${vendidasActuales} vendidas, no puedes poner menos stock`, 'error');
      return;
    }

    try {
      await updateDoc(doc(db, 'productos', editProdModal.id), {
        nombre: editProdModal.nombre.trim(),
        foto: editProdModal.foto || '',
        unidadesCompradas: compradas,
        precioCompra: Math.max(0, parseFloat(editProdModal.precioCompra) || 0),
        precioVentaObjetivo: Math.max(0, parseFloat(editProdModal.precioVentaObjetivo) || 0)
      });
      await registrarLog('Editar Producto', `Editó "${editProdModal.nombre.trim()}"`);
      setEditProdModal(null);
      showToast('Artículo actualizado');
    } catch {
      showToast('Error al actualizar el artículo', 'error');
    }
  };

  const solicitarBorrarProducto = (prod) => {
    const ventasDelProd = ventas.filter((v) => v.productoId === prod.id);
    setConfirmModal({
      title: `¿Borrar "${prod.nombre}"?`,
      message:
        ventasDelProd.length > 0
          ? `Se eliminará este artículo y sus ${ventasDelProd.length} venta(s) asociadas para mantener cuadrada la recolección.`
          : `Se quitará este artículo del stock del lote.`,
      onConfirm: async () => {
        try {
          for (const v of ventasDelProd) {
            await deleteDoc(doc(db, 'ventas', v.id));
          }
          await deleteDoc(doc(db, 'productos', prod.id));
          await registrarLog('Borrar Producto', `Borró "${prod.nombre}"`);
          showToast('Artículo eliminado');
        } catch {
          showToast('Error al eliminar el artículo', 'error');
        }
      }
    });
  };

  const abrirModalVenta = (prod) => {
    setVentaModalProd(prod);
    setPrecioVentaReal(String(prod.precioVentaObjetivo ?? ''));
    const primeraMia = cuentas.find(
      (c) => c.estado === 'Abierta' && c.responsable === currentUser
    );
    const primeraActiva = primeraMia || cuentas.find((c) => c.estado === 'Abierta');
    setCuentaVentaId(primeraActiva ? primeraActiva.id : '');
  };

  const confirmarVenta = async (e) => {
    e.preventDefault();
    if (!ventaModalProd) return;
    const precioFinal = parseFloat(precioVentaReal);
    if (isNaN(precioFinal) || precioFinal < 0) return;

    const costeUd = safeNum(ventaModalProd.precioCompra);
    const beneficioUd = precioFinal - costeUd;
    const cuentaUsada = cuentas.find((c) => c.id === cuentaVentaId);
    const etiquetaCuenta = cuentaUsada
      ? `${cuentaUsada.usuarioVinted ? '@' + cuentaUsada.usuarioVinted : cuentaUsada.dispositivo}`
      : 'Sin cuenta asignada';

    const nowObj = new Date();

    try {
      await updateDoc(doc(db, 'productos', ventaModalProd.id), {
        unidadesVendidas: safeNum(ventaModalProd.unidadesVendidas) + 1,
        ingresadoReal: safeNum(ventaModalProd.ingresadoReal) + precioFinal
      });

      await addDoc(collection(db, 'ventas'), {
        productoId: ventaModalProd.id,
        productoNombre: ventaModalProd.nombre,
        loteId: ventaModalProd.loteId,
        precioCompra: costeUd,
        precioVentaReal: precioFinal,
        beneficioBruto: beneficioUd,
        cuentaId: cuentaUsada ? cuentaUsada.id : '',
        cuentaNombre: etiquetaCuenta,
        admin: currentUser,
        creadoPor: currentUser,
        fecha: toLocalYMD(nowObj),
        fechaHora: nowObj.toLocaleString('es-ES'),
        fechaMs: nowObj.getTime()
      });

      await registrarLog(
        'Venta Registrada',
        `Vendió 1x "${ventaModalProd.nombre}" por ${fmt(precioFinal)} (${etiquetaCuenta})`
      );

      setVentaModalProd(null);
      showToast(`Venta registrada: ${fmt(precioFinal)}`);
    } catch {
      showToast('Error al registrar la venta', 'error');
    }
  };

  const solicitarDeshacerVenta = (venta) => {
    setConfirmModal({
      title: '¿Anular esta venta?',
      message: `Se restarán ${fmt(venta.precioVentaReal)} de la recolección y se devolverá 1 unidad al stock disponible de "${venta.productoNombre}".`,
      onConfirm: async () => {
        try {
          const prod = productos.find((p) => p.id === venta.productoId);
          if (prod) {
            await updateDoc(doc(db, 'productos', prod.id), {
              unidadesVendidas: Math.max(0, safeNum(prod.unidadesVendidas) - 1),
              ingresadoReal: Math.max(
                0,
                safeNum(prod.ingresadoReal) - safeNum(venta.precioVentaReal)
              )
            });
          }
          await deleteDoc(doc(db, 'ventas', venta.id));
          await registrarLog(
            'Anular Venta',
            `Anuló venta de "${venta.productoNombre}" (${fmt(venta.precioVentaReal)})`
          );
          showToast('Venta anulada y 1 ud devuelta al stock');
        } catch {
          showToast('Error al anular la venta', 'error');
        }
      }
    });
  };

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
          `Registró cuenta ${limpio.usuarioVinted || limpio.dispositivo}`
        );
        showToast('Multicuenta añadida');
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
        responsable: currentUser || 'Esteban'
      });
    } catch {
      showToast('Error al guardar la multicuenta', 'error');
    }
  };

  const copiarTexto = async (key, txt, label = 'Dato') => {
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
    showToast(`${label} copiado`);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  // ==========================================================================
  // 4. MOTOR DE CÁLCULO FINANCIERO: INDIVIDUAL (MIS LOTES) Y GLOBAL (LA CAJA)
  // ==========================================================================
  const validLoteIds = useMemo(() => new Set(lotes.map((l) => l.id)), [lotes]);

  // Filtrado estricto anti-huérfanos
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
        `Eliminó ${orphanVentas.length} venta(s) y ${orphanProductos.length} artículo(s) huérfanos`
      );
      showToast('Ventas huérfanas limpiadas definitivamente');
    } catch {
      showToast('Error durante la limpieza', 'error');
    }
  };

  /**
   * Calcula todas las métricas financieras de un subconjunto arbitrario de lotes
   * de forma 100% íntegra (sin dividir entre dos).
   */
  const calcularMetricasDeLotes = (subsetLotes) => {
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
    const inversionTotal = costePrendas + totalDestacados + totalEnvio;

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

    // Beneficio limpio en mano tras cubrir la inversión de esos lotes
    const beneficioLimpioHoy = Math.max(0, recoleccionHoy - inversionTotal);
    const balanceNetoContable = recoleccionHoy - inversionTotal;
    const beneficioEsperado100 = facturacionEsperada - inversionTotal;
    const faltaRecuperar = Math.max(0, inversionTotal - recoleccionHoy);
    const porcentajeRecuperacion = calcPct(recoleccionHoy, inversionTotal);

    return {
      numLotes: subsetLotes.length,
      costePrendas,
      totalDestacados,
      totalEnvio,
      inversionTotal,
      udsCompradas,
      udsVendidas,
      stockDisponible,
      recoleccionHoy,
      facturacionEsperada,
      beneficioLimpioHoy,
      balanceNetoContable,
      beneficioEsperado100,
      faltaRecuperar,
      porcentajeRecuperacion
    };
  };

  // Subconjuntos de lotes por socio y sin asignar
  const lotesEsteban = useMemo(
    () => lotes.filter((l) => l.creadoPor === 'Esteban'),
    [lotes]
  );
  const lotesMiguel = useMemo(
    () => lotes.filter((l) => l.creadoPor === 'Miguel'),
    [lotes]
  );
  const lotesSinAsignar = useMemo(
    () => lotes.filter((l) => l.creadoPor !== 'Esteban' && l.creadoPor !== 'Miguel'),
    [lotes]
  );

  // Lotes propios del socio conectado actualmente
  const misLotes = useMemo(() => {
    if (currentUser === 'Esteban') return lotesEsteban;
    if (currentUser === 'Miguel') return lotesMiguel;
    return [];
  }, [currentUser, lotesEsteban, lotesMiguel]);

  // Métricas individuales del socio conectado, comparativas y globales
  const misMetricas = useMemo(
    () => calcularMetricasDeLotes(misLotes),
    [misLotes, activeProductos, activeVentas]
  );

  const metricasEsteban = useMemo(
    () => calcularMetricasDeLotes(lotesEsteban),
    [lotesEsteban, activeProductos, activeVentas]
  );

  const metricasMiguel = useMemo(
    () => calcularMetricasDeLotes(lotesMiguel),
    [lotesMiguel, activeProductos, activeVentas]
  );

  const metricasGlobalesCaja = useMemo(
    () => calcularMetricasDeLotes(lotes),
    [lotes, activeProductos, activeVentas]
  );

  const selectedLoteMetrics = useMemo(
    () => (selectedLote ? calcularMetricasDeLotes([selectedLote]) : null),
    [selectedLote, activeProductos, activeVentas]
  );

  // ==========================================================================
  // EVOLUCIÓN TEMPORAL DINÁMICA EN LA CAJA (SEMANAL | MENSUAL | ANUAL)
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
      // Últimos 7 días día por día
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

      let totalRec = 0;
      let totalBen = 0;
      let countVentas = 0;

      activeVentas.forEach((v) => {
        const d = parseVentaDate(v);
        const key = toLocalYMD(d);
        if (mapByYMD[key]) {
          const rec = safeNum(v.precioVentaReal);
          const ben = safeNum(v.beneficioBruto);
          mapByYMD[key].recoleccion += rec;
          mapByYMD[key].beneficio += ben;
          mapByYMD[key].ventas += 1;
          totalRec += rec;
          totalBen += ben;
          countVentas += 1;
        }
      });

      return {
        tituloRango: 'Últimos 7 días (día a día)',
        puntos: buckets,
        recoleccionPeriodo: totalRec,
        beneficioPeriodo: totalBen,
        ventasPeriodo: countVentas
      };
    }

    if (evolucionPeriodo === 'mensual') {
      // Últimos 30 días día por día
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

      let totalRec = 0;
      let totalBen = 0;
      let countVentas = 0;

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
            totalRec += rec;
            totalBen += ben;
            countVentas += 1;
          }
        }
      });

      return {
        tituloRango: 'Últimos 30 días',
        puntos: buckets,
        recoleccionPeriodo: totalRec,
        beneficioPeriodo: totalBen,
        ventasPeriodo: countVentas
      };
    }

    // Vista 'anual': 12 meses del año actual (Ene - Dic)
    const currentYear = now.getFullYear();
    const buckets = mesesCortos.map((mesNombre, idx) => ({
      key: `${currentYear}-${idx}`,
      etiqueta: mesNombre,
      recoleccion: 0,
      beneficio: 0,
      ventas: 0
    }));

    let totalRec = 0;
    let totalBen = 0;
    let countVentas = 0;

    activeVentas.forEach((v) => {
      const d = parseVentaDate(v);
      if (d.getFullYear() === currentYear) {
        const mIdx = d.getMonth();
        const rec = safeNum(v.precioVentaReal);
        const ben = safeNum(v.beneficioBruto);
        buckets[mIdx].recoleccion += rec;
        buckets[mIdx].beneficio += ben;
        buckets[mIdx].ventas += 1;
        totalRec += rec;
        totalBen += ben;
        countVentas += 1;
      }
    });

    return {
      tituloRango: `Año ${currentYear} (Enero - Diciembre)`,
      puntos: buckets,
      recoleccionPeriodo: totalRec,
      beneficioPeriodo: totalBen,
      ventasPeriodo: countVentas
    };
  }, [activeVentas, evolucionPeriodo]);

  // Ranking Top Artículos Globales en La Caja
  const chartTopProductos = useMemo(() => {
    return [...activeProductos]
      .map((p) => {
        const ben =
          safeNum(p.ingresadoReal) - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);
        return {
          nombre: (p.nombre || '').length > 15 ? p.nombre.slice(0, 14) + '…' : p.nombre || 'Item',
          ingresos: safeNum(p.ingresadoReal),
          beneficio: Math.max(0, ben),
          vendidas: safeNum(p.unidadesVendidas)
        };
      })
      .filter((p) => p.vendidas > 0)
      .sort((a, b) => b.ingresos - a.ingresos)
      .slice(0, 6);
  }, [activeProductos]);

  // Multicuentas enriquecidas con Semáforo DAC7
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

  // Exportar CSV compatible con Excel con Socio Propietario
  const exportarExcelCSV = () => {
    const headers = [
      'Lote',
      'Socio Propietario',
      'Producto',
      'Uds Compradas',
      'Uds Vendidas',
      'Stock Disponible',
      'Precio Compra Ud (€)',
      'Precio Venta Objetivo (€)',
      'Ingresado Real (€)',
      'Beneficio Acumulado Prenda (€)'
    ];

    const rows = activeProductos.map((p) => {
      const loteObj = lotes.find((l) => l.id === p.loteId);
      const loteNom = loteObj?.nombre || 'Sin lote';
      const propietario = loteObj?.creadoPor || 'Sin asignar';
      const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
      const ben =
        safeNum(p.ingresadoReal) - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);

      return [
        `"${loteNom.replace(/"/g, '""')}"`,
        `"${propietario}"`,
        `"${(p.nombre || '').replace(/"/g, '""')}"`,
        safeNum(p.unidadesCompradas),
        safeNum(p.unidadesVendidas),
        disp,
        safeNum(p.precioCompra).toFixed(2).replace('.', ','),
        safeNum(p.precioVentaObjetivo).toFixed(2).replace('.', ','),
        safeNum(p.ingresadoReal).toFixed(2).replace('.', ','),
        ben.toFixed(2).replace('.', ',')
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vinted_Control_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    registrarLog('Exportar Excel', 'Descargó inventario completo en CSV');
    showToast('Archivo Excel (.CSV) descargado');
  };

  // ==========================================================================
  // TOKENS ESTÉTICOS FUTURISTAS & GLASSMORPHISM
  // ==========================================================================
  const theme = {
    bg: darkMode ? 'bg-[#06080c] text-zinc-100' : 'bg-[#f3f6fa] text-slate-900',
    header: darkMode
      ? 'bg-[#090d14]/80 border-white/[0.07] backdrop-blur-xl'
      : 'bg-white/85 border-slate-200/90 backdrop-blur-xl shadow-sm',
    card: darkMode
      ? 'bg-[#0e131b]/85 border-white/[0.07] backdrop-blur-xl shadow-xl shadow-black/25'
      : 'bg-white/95 border-slate-200/90 backdrop-blur-xl shadow-sm',
    cardInteractive: darkMode
      ? 'bg-[#0e131b]/85 border-white/[0.08] hover:border-[#00b6bd]/55 hover:shadow-[0_0_28px_-8px_rgba(0,182,189,0.3)]'
      : 'bg-white border-slate-200 hover:border-[#00b6bd] hover:shadow-md',
    subtle: darkMode
      ? 'bg-[#141b26]/90 border-white/[0.06]'
      : 'bg-slate-100/90 border-slate-200/80',
    input: darkMode
      ? 'bg-[#090c12] border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:border-[#00b6bd] focus:ring-2 focus:ring-[#00b6bd]/20'
      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#00b6bd] focus:ring-2 focus:ring-[#00b6bd]/20',
    muted: darkMode ? 'text-zinc-400' : 'text-slate-500',
    divider: darkMode ? 'border-white/[0.07]' : 'border-slate-200',
    chartGrid: darkMode ? '#1c2432' : '#e2e8f0',
    chartTooltipBg: darkMode ? '#0e131b' : '#ffffff',
    chartTooltipBorder: darkMode ? '#263144' : '#cbd5e1'
  };

  const hasDacAlert = cuentasConDAC7.some((c) => c.nivel === 'red' || c.nivel === 'amber');
  const totalOrphansCount = orphanVentas.length + orphanProductos.length;

  const embeddedAnimations = (
    <style>{`
      @keyframes vcEnter {
        from { opacity: 0; transform: translateY(10px) scale(0.994); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes vcShake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-8px); }
        40% { transform: translateX(8px); }
        60% { transform: translateX(-5px); }
        80% { transform: translateX(5px); }
      }
      @keyframes vcPulseGlow {
        0%, 100% { transform: translate(0px, 0px) scale(1); opacity: 0.42; }
        50% { transform: translate(16px, -12px) scale(1.07); opacity: 0.68; }
      }
      .vc-fade-up {
        animation: vcEnter 0.34s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .vc-shake {
        animation: vcShake 0.42s ease-in-out;
      }
      .vc-orb {
        animation: vcPulseGlow 9s ease-in-out infinite;
      }
      .vc-grid {
        background-size: 38px 38px;
        background-image:
          linear-gradient(to right, rgba(0, 182, 189, 0.04) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(0, 182, 189, 0.04) 1px, transparent 1px);
      }
    `}</style>
  );

  // ==========================================================================
  // PANTALLA DE PORTADA: DOBLE ACCESO DE SEGURIDAD (ESTEBAN / MIGUEL)
  // ==========================================================================
  if (!currentUser) {
    return (
      <div
        className={`min-h-screen relative overflow-hidden flex items-center justify-center p-4 transition-colors duration-300 ${theme.bg} vc-grid`}
      >
        {embeddedAnimations}

        <div className="pointer-events-none fixed -top-32 -left-24 w-96 h-96 rounded-full bg-emerald-500/15 blur-[125px] vc-orb" />
        <div className="pointer-events-none fixed -bottom-32 -right-24 w-96 h-96 rounded-full bg-[#00b6bd]/20 blur-[125px] vc-orb" />

        <button
          onClick={() => setDarkMode(!darkMode)}
          className={`fixed top-5 right-5 p-2.5 rounded-xl border transition cursor-pointer ${theme.card}`}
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
          <div className="flex flex-col items-center text-center mb-7">
            <div className="relative mb-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#00b6bd] to-emerald-400 flex items-center justify-center text-[#06080c] font-black text-2xl shadow-[0_0_30px_rgba(0,182,189,0.45)]">
                V
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#06080c] flex items-center justify-center border border-[#00b6bd]/50">
                <Lock size={11} className="text-[#00b6bd]" />
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#00b6bd]/10 text-[#00b6bd] border border-[#00b6bd]/25 mb-2.5">
              <ShieldCheck size={12} /> Acceso Independiente de Socios
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight">
              VINTED <span className="text-[#00b6bd]">CONTROL</span>
            </h1>
            <p className={`text-xs mt-1 ${theme.muted}`}>
              Lotes propios individuales + La Caja global · Esteban & Miguel
            </p>
          </div>

          {/* Selector Rápido de Perfil */}
          <div className="grid grid-cols-2 gap-2.5 mb-5">
            {[
              { id: 'esteban', label: 'Esteban', accent: 'emerald' },
              { id: 'miguel', label: 'Miguel', accent: 'cyan' }
            ].map((p) => {
              const active = loginUsername.trim().toLowerCase() === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setLoginUsername(p.id);
                    setLoginError('');
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    active
                      ? p.accent === 'emerald'
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                        : 'bg-cyan-500/15 border-cyan-400 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
                      : `${theme.subtle} ${theme.muted} hover:text-current`
                  }`}
                >
                  <UserCheck size={14} />
                  Cuenta {p.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${theme.muted}`}>
                Usuario
              </label>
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
                className={`w-full px-4 py-3 rounded-xl border text-sm font-medium outline-none transition ${theme.input}`}
              />
            </div>

            <div>
              <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${theme.muted}`}>
                Contraseña Personal
              </label>
              <div className="relative">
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
                  className={`w-full pl-4 pr-11 py-3 rounded-xl border text-sm font-medium outline-none transition ${theme.input}`}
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
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-emerald-400 hover:brightness-110 text-[#06080c] font-extrabold text-sm tracking-wide shadow-[0_0_25px_rgba(0,182,189,0.35)] transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <KeyRound size={16} />
              Acceder a Mi Panel
            </button>
          </form>

          <div className={`mt-6 pt-4 border-t ${theme.divider} flex items-center justify-between text-[11px] ${theme.muted}`}>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  fbError ? 'bg-amber-400' : syncReady ? 'bg-emerald-400 animate-pulse' : 'bg-cyan-400'
                }`}
              />
              {fbError ? 'Revisa Firebase' : 'Firebase vinted-2422a Conectado'}
            </span>
            <span>Tiempo Real 24/7</span>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // APLICACIÓN PRINCIPAL DESBLOQUEADA
  // ==========================================================================
  const navItems = [
    { id: 'mis-lotes', label: 'Mis Lotes', icon: FolderKanban },
    { id: 'caja', label: 'La Caja', icon: Wallet },
    { id: 'cuentas', label: 'Multicuentas', icon: Smartphone, alert: hasDacAlert },
    { id: 'admin', label: 'Admin y Seguridad', icon: ShieldCheck, alert: totalOrphansCount > 0 }
  ];

  const isMiguel = currentUser === 'Miguel';

  return (
    <div className={`min-h-screen relative pb-20 md:pb-10 transition-colors duration-300 ${theme.bg} vc-grid`}>
      {embeddedAnimations}

      {darkMode && (
        <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[700px] h-40 bg-[#00b6bd]/10 blur-[115px] z-0" />
      )}

      {/* TOAST MINIMALISTA */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-5 z-50 px-4 py-3 rounded-2xl border backdrop-blur-xl text-xs font-bold shadow-2xl flex items-center gap-2.5 vc-fade-up ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : 'bg-[#0e131b]/95 border-[#00b6bd]/45 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={15} className="text-rose-400 shrink-0" />
          ) : (
            <Check size={15} className="text-[#00b6bd] shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* BARRA SUPERIOR */}
      <header className={`sticky top-0 z-30 border-b ${theme.header}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            onClick={() => {
              setActiveTab('mis-lotes');
              setSelectedLoteId(null);
            }}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00b6bd] to-emerald-400 flex items-center justify-center text-[#06080c] font-black text-base shadow-[0_0_20px_rgba(0,182,189,0.35)] group-hover:scale-105 transition-transform">
              V
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight">
                  VINTED <span className="text-[#00b6bd]">CONTROL</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              </div>
              <p className={`text-[11px] leading-none mt-0.5 ${theme.muted}`}>
                Espacio de {currentUser} · Caja Compartida
              </p>
            </div>
          </button>

          {/* Navegación Desktop */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl border border-white/[0.06] bg-black/10">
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
                  className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#00b6bd] text-[#06080c] shadow-[0_0_18px_rgba(0,182,189,0.4)]'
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

          {/* Perfil Conectado + Tema + Cerrar Sesión */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isMiguel
                  ? 'bg-cyan-500/10 border-cyan-400/30 text-cyan-300'
                  : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
              }`}
              title={`Cuenta activa: ${currentUser}`}
            >
              <span
                className={`w-5 h-5 rounded-lg flex items-center justify-center font-black text-[11px] ${
                  isMiguel ? 'bg-cyan-400 text-[#041217]' : 'bg-emerald-400 text-[#04150e]'
                }`}
              >
                {currentUser[0]}
              </span>
              <span className="hidden sm:inline">{currentUser}</span>
            </div>

            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2 rounded-xl border transition cursor-pointer ${theme.subtle} hover:border-[#00b6bd]/50`}
              title="Cambiar Modo Oscuro / Claro"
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

      {/* ALERTA CONEXIÓN FIREBASE */}
      {fbError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4 relative z-10">
          <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5 text-amber-300 font-medium">
              <AlertTriangle size={18} />
              <span>{fbError}</span>
            </div>
            <button
              onClick={initConnection}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 text-black font-bold text-xs cursor-pointer"
            >
              <RefreshCw size={13} /> Reintentar
            </button>
          </div>
        </div>
      )}

      {/* CONTENIDO PRINCIPAL */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 relative z-10">
        {/* ==================================================================
            PESTAÑA 1A: MIS LOTES (100% INDIVIDUAL DEL SOCIO CONECTADO)
           ================================================================== */}
        {activeTab === 'mis-lotes' && !selectedLote && (
          <div key={`mis-lotes-${currentUser}`} className="space-y-6 vc-fade-up">
            {/* Encabezado de Cuenta Propia */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                    Mis Lotes y Cifras Personales
                  </h2>
                  <PartnerBadge partner={currentUser} prefix="Cuenta 100% de" />
                </div>
                <p className={`text-xs mt-0.5 ${theme.muted}`}>
                  Aquí solo se muestran y calculan tus lotes propios. El recuento conjunto de ambos está en La Caja.
                </p>
              </div>
            </div>

            {/* 4 Tarjetas Superiores 100% Individuales (Sin dividir entre 2 ni sumar al otro socio) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Mi Inversión Total
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">
                  {fmt(misMetricas.inversionTotal)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Prendas + mis destacados + envíos
                </span>
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Mi Recolección Hoy
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-[#00b6bd]">
                  {fmt(misMetricas.recoleccionHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {misMetricas.udsVendidas} uds vendidas en mis lotes
                </span>
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Mi Beneficio Neto
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-emerald-400">
                  {fmt(misMetricas.beneficioLimpioHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Esperado al 100%: {fmt(misMetricas.beneficioEsperado100)}
                </span>
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Mi Stock Disponible
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">
                  {misMetricas.stockDisponible}{' '}
                  <span className={`text-sm font-semibold ${theme.muted}`}>
                    / {misMetricas.udsCompradas}
                  </span>
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  En {misMetricas.numLotes} lote(s) propios
                </span>
              </div>
            </div>

            {/* Aviso discreto si existen lotes antiguos sin campo creadoPor */}
            {lotesSinAsignar.length > 0 && (
              <div className="p-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  <AlertTriangle size={15} /> Lotes anteriores sin socio asignado ({lotesSinAsignar.length})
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

            {/* Crear Nuevo Lote Propio */}
            <div className={`p-5 sm:p-6 rounded-2xl border ${theme.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  <Sparkles size={14} /> Crear Nuevo Lote en Mi Cuenta ({currentUser})
                </span>
                <PartnerBadge partner={currentUser} prefix="Propietario:" />
              </div>

              <form onSubmit={crearLotePropio} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder={`Ej: Lote #1 ${currentUser} Chaquetas / Zapatillas...`}
                  value={nuevoLoteNombre}
                  onChange={(e) => setNuevoLoteNombre(e.target.value)}
                  className={`flex-1 px-4 py-3 rounded-xl border text-sm outline-none transition ${theme.input}`}
                />
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#00b6bd] to-emerald-400 hover:brightness-110 text-[#06080c] font-extrabold text-sm shadow-[0_0_20px_rgba(0,182,189,0.28)] transition-all cursor-pointer"
                >
                  <Plus size={18} strokeWidth={2.5} /> Crear Mi Lote y Entrar
                </button>
              </form>
            </div>

            {/* Cuadrícula de Mis Lotes Propios */}
            {misLotes.length === 0 ? (
              <div className={`p-14 rounded-3xl border text-center ${theme.card}`}>
                <div className="w-14 h-14 rounded-2xl bg-[#00b6bd]/10 border border-[#00b6bd]/25 flex items-center justify-center mx-auto mb-4">
                  <ShoppingBag size={28} className="text-[#00b6bd]" />
                </div>
                <p className="font-bold text-base">
                  Todavía no tienes lotes creados en tu cuenta de {currentUser}
                </p>
                <p className={`text-xs mt-1 max-w-md mx-auto ${theme.muted}`}>
                  Crea arriba tu primer lote personal para llevar el control individual de tu stock, inversión y beneficio neto.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {misLotes.map((lote) => {
                  const m = calcularMetricasDeLotes([lote]);
                  return (
                    <div
                      key={lote.id}
                      onClick={() => setSelectedLoteId(lote.id)}
                      className={`p-5 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 group ${theme.cardInteractive}`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <PartnerBadge partner={lote.creadoPor} prefix="Lote de" />
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[11px] ${theme.muted}`}>
                              {formatDateShort(lote.createdAt, lote.fechaCreacion)}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                eliminarLote(lote);
                              }}
                              className={`p-1.5 rounded-xl ${theme.subtle} ${theme.muted} hover:text-rose-400 hover:border-rose-500/40 transition cursor-pointer`}
                              title="Eliminar lote"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <h3 className="font-extrabold text-base group-hover:text-[#00b6bd] transition-colors">
                            {lote.nombre}
                          </h3>
                          <p className={`text-xs mt-0.5 ${theme.muted}`}>
                            Disponible: <strong className="text-current">{m.stockDisponible}</strong> de{' '}
                            {m.udsCompradas} uds ({m.udsVendidas} vendidas)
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
                          <span className={`text-[10px] block ${theme.muted}`}>Mi Beneficio</span>
                          <p className="font-extrabold text-xs sm:text-sm mt-0.5 tabular-nums text-emerald-400">
                            {fmt(m.beneficioLimpioHoy)}
                          </p>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className={theme.muted}>Recuperación inversión</span>
                          <span className="font-bold tabular-nums text-[#00b6bd]">
                            {m.porcentajeRecuperacion.toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-zinc-800/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00b6bd] to-emerald-400 transition-all duration-700 ease-out"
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
            PESTAÑA 1B: DETALLE DE UN LOTE CONCRETO (100% INDIVIDUAL)
           ================================================================== */}
        {activeTab === 'mis-lotes' && selectedLote && selectedLoteMetrics && (
          <div key={`lote-detail-${selectedLote.id}`} className="space-y-5 vc-fade-up">
            {/* Cabecera del lote */}
            <div className={`p-4 rounded-2xl border ${theme.card} flex flex-wrap items-center justify-between gap-3`}>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setSelectedLoteId(null)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${theme.subtle} hover:border-[#00b6bd]`}
                >
                  <ArrowLeft size={15} /> Volver a Mis Lotes
                </button>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                      {selectedLote.nombre}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#00b6bd]/15 text-[#00b6bd] border border-[#00b6bd]/30">
                      {selectedLoteMetrics.stockDisponible} disp.
                    </span>
                  </div>
                  <p className={`text-[11px] mt-0.5 ${theme.muted}`}>
                    Contabilidad 100% individual · Creado el{' '}
                    {formatDateShort(selectedLote.createdAt, selectedLote.fechaCreacion)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PartnerBadge partner={selectedLote.creadoPor} prefix="Propietario:" />
                <select
                  value={selectedLote.creadoPor || ''}
                  onChange={(e) => asignarSocioALote(selectedLote, e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold outline-none cursor-pointer ${theme.input}`}
                  title="Reasignar propietario del lote"
                >
                  <option value="" disabled>
                    Asignar propietario...
                  </option>
                  <option value="Esteban">Mover a cuenta: Esteban</option>
                  <option value="Miguel">Mover a cuenta: Miguel</option>
                </select>
              </div>
            </div>

            {/* 3 Bloques Superiores 100% Individuales del Dueño del Lote */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* 1. Inversión a Recuperar y Caja */}
              <div className={`p-5 rounded-2xl border ${theme.card} space-y-2.5`}>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  Inversión y Recolección del Lote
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
                  <span className={theme.muted}>Gasto Destacados + Envío:</span>
                  <span className="font-bold tabular-nums">
                    {fmt(selectedLoteMetrics.totalDestacados + selectedLoteMetrics.totalEnvio)}
                  </span>
                </div>
                <div className={`flex justify-between text-sm font-extrabold pt-2 border-t ${theme.divider}`}>
                  <span>Inversión Total a Recuperar:</span>
                  <span className="tabular-nums">{fmt(selectedLoteMetrics.inversionTotal)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#00b6bd]">
                  <span>Caja Ingresada Hoy ({selectedLoteMetrics.udsVendidas} vend.):</span>
                  <span className="tabular-nums">{fmt(selectedLoteMetrics.recoleccionHoy)}</span>
                </div>
              </div>

              {/* 2. Beneficio Limpio 100% Propio + Progreso */}
              <div className={`p-5 rounded-2xl border ${theme.card} space-y-2.5 flex flex-col justify-between`}>
                <div className="space-y-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                    Rentabilidad 100% Propia ({selectedLote.creadoPor || currentUser})
                  </span>
                  <div className="flex justify-between text-xs">
                    <span className={theme.muted}>Facturación Esperada (100% stock):</span>
                    <span className="font-bold tabular-nums">
                      {fmt(selectedLoteMetrics.facturacionEsperada)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className={theme.muted}>Beneficio Esperado al 100%:</span>
                    <span className="font-bold tabular-nums">
                      {fmt(selectedLoteMetrics.beneficioEsperado100)}
                    </span>
                  </div>
                  <div
                    className={`flex justify-between text-sm font-extrabold pt-2 border-t ${theme.divider} text-emerald-400`}
                  >
                    <span>Beneficio Limpio Propio Hoy:</span>
                    <span className="tabular-nums">
                      {fmt(selectedLoteMetrics.beneficioLimpioHoy)}
                    </span>
                  </div>
                </div>

                <div className="pt-1">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className={theme.muted}>
                      {selectedLoteMetrics.faltaRecuperar > 0
                        ? `Faltan ${fmt(selectedLoteMetrics.faltaRecuperar)} para cubrir inversión`
                        : '¡Inversión 100% recuperada!'}
                    </span>
                    <span className="font-bold text-[#00b6bd] tabular-nums">
                      {selectedLoteMetrics.porcentajeRecuperacion.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-800/80 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00b6bd] to-emerald-400 transition-all duration-700"
                      style={{ width: `${selectedLoteMetrics.porcentajeRecuperacion}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 3. Edición Gasto General de Destacados y Envío */}
              <div className={`p-5 rounded-2xl border ${theme.card} space-y-3`}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                    <Sparkles size={14} /> Gasto General Destacados y Envío
                  </span>
                  {gastosSavedBadge && (
                    <span className="text-[11px] font-bold text-emerald-400">Guardado ✓</span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-[11px] font-medium mb-1 ${theme.muted}`}>
                      Total Destacados (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={gastoDestacadosInput}
                      onChange={(e) => setGastoDestacadosInput(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-sm font-bold tabular-nums outline-none ${theme.input}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-medium mb-1 ${theme.muted}`}>
                      Envío Proveedor (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={gastoEnvioInput}
                      onChange={(e) => setGastoEnvioInput(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-sm font-bold tabular-nums outline-none ${theme.input}`}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={guardarGastosLote}
                  className="w-full py-2.5 rounded-xl bg-[#00b6bd] hover:bg-[#00a2a8] text-[#06080c] font-extrabold text-xs transition cursor-pointer"
                >
                  Guardar Gastos de este Lote
                </button>
              </div>
            </div>

            {/* Formulario Rápido para Subir Producto */}
            <form
              onSubmit={agregarProducto}
              className={`p-4 sm:p-5 rounded-2xl border ${theme.card} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end`}
            >
              <div className="lg:col-span-2">
                <label className={`block text-[11px] font-semibold mb-1 ${theme.muted}`}>
                  Foto Artículo
                </label>
                <label
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${theme.subtle} hover:border-[#00b6bd]`}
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
                  Nombre del Artículo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Nike Vomero 18 / Sudadera Stüssy..."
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
                  placeholder="1"
                  value={prodForm.unidadesCompradas}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, unidadesCompradas: e.target.value })
                  }
                  className={`w-full px-2.5 py-2.5 rounded-xl border text-sm text-center font-bold outline-none ${theme.input}`}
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
                  placeholder="0,00"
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
                  placeholder="65,00"
                  value={prodForm.precioVenta}
                  onChange={(e) => setProdForm({ ...prodForm, precioVenta: e.target.value })}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
                />
              </div>

              <div className="lg:col-span-1">
                <button
                  type="submit"
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#00b6bd] to-emerald-400 hover:brightness-110 text-[#06080c] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <Plus size={16} strokeWidth={2.5} /> Añadir
                </button>
              </div>
            </form>

            {/* Tabla Compacta Tipo Excel Mejorado */}
            <div className={`rounded-2xl border ${theme.card} overflow-hidden`}>
              <div className={`p-3.5 border-b ${theme.divider} flex flex-wrap items-center justify-between gap-2`}>
                <div className="relative flex-1 max-w-xs">
                  <Search
                    size={14}
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.muted}`}
                  />
                  <input
                    type="text"
                    placeholder="Buscar artículo en este lote..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  {activeProductos.filter((p) => p.loteId === selectedLote.id).length} modelos registrados
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`uppercase border-b ${theme.divider} ${theme.muted}`}>
                    <tr>
                      <th className="py-3.5 px-4">Artículo</th>
                      <th className="py-3.5 px-3 text-right">Compra</th>
                      <th className="py-3.5 px-3 text-right">Venta Obj.</th>
                      <th className="py-3.5 px-3 text-center">Comp. / Vend.</th>
                      <th className="py-3.5 px-3 text-center">Disponible</th>
                      <th className="py-3.5 px-3 text-right">Ingresado Hoy</th>
                      <th className="py-3.5 px-3 text-right">Beneficio Hoy</th>
                      <th className="py-3.5 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${darkMode ? 'divide-white/[0.05]' : 'divide-slate-200'}`}>
                    {activeProductos
                      .filter(
                        (p) =>
                          p.loteId === selectedLote.id &&
                          (p.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
                      )
                      .map((prod) => {
                        const disp = Math.max(
                          0,
                          safeNum(prod.unidadesCompradas) - safeNum(prod.unidadesVendidas)
                        );
                        const benReal =
                          safeNum(prod.ingresadoReal) -
                          safeNum(prod.precioCompra) * safeNum(prod.unidadesVendidas);

                        return (
                          <tr key={prod.id} className="hover:bg-[#00b6bd]/[0.05] transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                {prod.foto ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewPhoto({ url: prod.foto, name: prod.nombre })
                                    }
                                    className="w-10 h-10 rounded-xl overflow-hidden border border-white/10 shrink-0 hover:scale-105 transition cursor-pointer"
                                  >
                                    <img
                                      src={prod.foto}
                                      alt={prod.nombre}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ) : (
                                  <div
                                    className={`w-10 h-10 rounded-xl border flex items-center justify-center text-[10px] shrink-0 ${theme.subtle} ${theme.muted}`}
                                  >
                                    Foto
                                  </div>
                                )}
                                <span className="font-bold text-sm leading-tight">{prod.nombre}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              {fmt(prod.precioCompra)}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums font-medium">
                              {fmt(prod.precioVentaObjetivo)}
                            </td>
                            <td className="py-3 px-3 text-center tabular-nums">
                              {safeNum(prod.unidadesCompradas)} / {safeNum(prod.unidadesVendidas)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-extrabold tabular-nums ${
                                  disp > 0
                                    ? 'bg-[#00b6bd]/15 text-[#00b6bd]'
                                    : 'bg-rose-500/15 text-rose-400'
                                }`}
                              >
                                {disp}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-bold tabular-nums text-[#00b6bd]">
                              {fmt(prod.ingresadoReal)}
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-extrabold tabular-nums ${
                                benReal > 0
                                  ? 'text-emerald-400'
                                  : benReal < 0
                                  ? 'text-rose-400'
                                  : theme.muted
                              }`}
                            >
                              {benReal > 0 ? '+' : ''}
                              {fmt(benReal)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  disabled={disp <= 0}
                                  onClick={() => abrirModalVenta(prod)}
                                  className={`px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition cursor-pointer ${
                                    disp > 0
                                      ? 'bg-[#00b6bd] hover:bg-[#00a0a6] text-[#06080c] shadow-sm'
                                      : 'bg-zinc-800/60 text-zinc-500 cursor-not-allowed'
                                  }`}
                                >
                                  {disp > 0 ? 'Vender' : 'Agotado'}
                                </button>
                                <button
                                  onClick={() => setEditProdModal(prod)}
                                  className={`p-1.5 rounded-lg ${theme.muted} hover:text-current cursor-pointer`}
                                  title="Editar"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  onClick={() => solicitarBorrarProducto(prod)}
                                  className={`p-1.5 rounded-lg ${theme.muted} hover:text-rose-400 cursor-pointer`}
                                  title="Borrar"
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

            {/* Historial de Ventas del Lote con botón Anular */}
            {activeVentas.filter((v) => v.loteId === selectedLote.id).length > 0 && (
              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] mb-3">
                  Historial de Ventas de este Lote
                </h3>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {activeVentas
                    .filter((v) => v.loteId === selectedLote.id)
                    .map((v) => (
                      <div
                        key={v.id}
                        className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-xs ${theme.subtle}`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm">{v.productoNombre}</span>
                          <span className={`px-2 py-0.5 rounded-md border ${theme.divider} ${theme.muted}`}>
                            {v.cuentaNombre}
                          </span>
                          <span className={theme.muted}>· {v.fechaHora}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-extrabold text-sm text-[#00b6bd] tabular-nums">
                            {fmt(v.precioVentaReal)}
                          </span>
                          <button
                            onClick={() => solicitarDeshacerVenta(v)}
                            className="text-rose-400 hover:underline font-bold text-[11px] cursor-pointer"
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
            PESTAÑA 2: LA CAJA (RECOLECCIÓN TOTAL + COMPARATIVA SOCIOS + EVOLUCIÓN)
           ================================================================== */}
        {activeTab === 'caja' && (
          <div key="caja-global" className="space-y-6 vc-fade-up">
            {/* BLOQUE 1: KPIs de Recolección Total Global (Esteban + Miguel) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
                  <Wallet size={20} className="text-[#00b6bd]" /> La Caja · Recolección Total Conjunta
                </h2>
                <p className={`text-xs mt-0.5 ${theme.muted}`}>
                  Suma global acumulada de todos los lotes activos de Esteban y Miguel, desglose individual y evolución temporal.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  Inversión Total Conjunta
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">
                  {fmt(metricasGlobalesCaja.inversionTotal)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Suma de los {metricasGlobalesCaja.numLotes} lotes activos
                </span>
              </div>

              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  Recolección Total en Caja
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-[#00b6bd]">
                  {fmt(metricasGlobalesCaja.recoleccionHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Ingresado total entre ambos socios
                </span>
              </div>

              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  Beneficio Limpio Global
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-emerald-400">
                  {fmt(metricasGlobalesCaja.beneficioLimpioHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Esperado al 100%: {fmt(metricasGlobalesCaja.beneficioEsperado100)}
                </span>
              </div>

              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  Stock Total Conjunto
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">
                  {metricasGlobalesCaja.udsVendidas}{' '}
                  <span className={`text-sm font-semibold ${theme.muted}`}>
                    / {metricasGlobalesCaja.udsCompradas} vend.
                  </span>
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {metricasGlobalesCaja.stockDisponible} prendas aún disponibles
                </span>
              </div>
            </div>

            {/* Barra Global de Break-Even en La Caja */}
            <div className={`p-5 sm:p-6 rounded-2xl border ${theme.card} space-y-2.5`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                  <TrendingUp size={15} /> Break-Even Global de La Caja (Esteban + Miguel)
                </span>
                <span className="text-sm font-extrabold tabular-nums">
                  {fmt(metricasGlobalesCaja.recoleccionHoy)} / {fmt(metricasGlobalesCaja.inversionTotal)} (
                  <span className="text-[#00b6bd]">
                    {metricasGlobalesCaja.porcentajeRecuperacion.toFixed(1)}%
                  </span>
                  )
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-zinc-800/80 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00b6bd] to-emerald-400 transition-all duration-700 ease-out"
                  style={{ width: `${metricasGlobalesCaja.porcentajeRecuperacion}%` }}
                />
              </div>
            </div>

            {/* BLOQUE 2: Recuento Detallado por Socio (2 Tarjetas Grandes Lado a Lado) */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                <Users size={15} /> Recuento Individual por Socio en La Caja
              </h3>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Tarjeta Cuenta de Esteban (Acento Esmeralda) */}
                <div className={`p-6 rounded-3xl border ${theme.card} relative overflow-hidden space-y-4`}>
                  <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-emerald-500/15 blur-2xl" />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-400 text-[#04150e] font-black text-lg flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.35)]">
                        E
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-emerald-400">
                          Cuenta de Esteban
                        </h4>
                        <p className={`text-xs ${theme.muted}`}>
                          {metricasEsteban.numLotes} lote(s) · {metricasEsteban.stockDisponible} disp. /{' '}
                          {metricasEsteban.udsVendidas} vendidas
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 tabular-nums">
                      {metricasEsteban.porcentajeRecuperacion.toFixed(0)}% recup.
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                      <span className={`text-[11px] block ${theme.muted}`}>Total Invertido</span>
                      <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums">
                        {fmt(metricasEsteban.inversionTotal)}
                      </p>
                    </div>
                    <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                      <span className={`text-[11px] block ${theme.muted}`}>Recolectado</span>
                      <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums text-[#00b6bd]">
                        {fmt(metricasEsteban.recoleccionHoy)}
                      </p>
                    </div>
                    <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                      <span className={`text-[11px] block ${theme.muted}`}>Beneficio Neto</span>
                      <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums text-emerald-400">
                        {fmt(metricasEsteban.beneficioLimpioHoy)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className={theme.muted}>
                        Beneficio esperado al 100% stock:{' '}
                        <strong className="text-current">
                          {fmt(metricasEsteban.beneficioEsperado100)}
                        </strong>
                      </span>
                      <span className="font-bold text-emerald-400 tabular-nums">
                        {metricasEsteban.faltaRecuperar > 0
                          ? `Faltan ${fmt(metricasEsteban.faltaRecuperar)}`
                          : 'Rentable ✓'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-zinc-800/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-700"
                        style={{ width: `${metricasEsteban.porcentajeRecuperacion}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Tarjeta Cuenta de Miguel (Acento Cian) */}
                <div className={`p-6 rounded-3xl border ${theme.card} relative overflow-hidden space-y-4`}>
                  <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-cyan-500/15 blur-2xl" />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-cyan-400 text-[#041217] font-black text-lg flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.35)]">
                        M
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-cyan-400">
                          Cuenta de Miguel
                        </h4>
                        <p className={`text-xs ${theme.muted}`}>
                          {metricasMiguel.numLotes} lote(s) · {metricasMiguel.stockDisponible} disp. /{' '}
                          {metricasMiguel.udsVendidas} vendidas
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 tabular-nums">
                      {metricasMiguel.porcentajeRecuperacion.toFixed(0)}% recup.
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                      <span className={`text-[11px] block ${theme.muted}`}>Total Invertido</span>
                      <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums">
                        {fmt(metricasMiguel.inversionTotal)}
                      </p>
                    </div>
                    <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                      <span className={`text-[11px] block ${theme.muted}`}>Recolectado</span>
                      <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums text-cyan-400">
                        {fmt(metricasMiguel.recoleccionHoy)}
                      </p>
                    </div>
                    <div className={`p-3 rounded-2xl border ${theme.subtle}`}>
                      <span className={`text-[11px] block ${theme.muted}`}>Beneficio Neto</span>
                      <p className="font-extrabold text-sm sm:text-base mt-0.5 tabular-nums text-emerald-400">
                        {fmt(metricasMiguel.beneficioLimpioHoy)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className={theme.muted}>
                        Beneficio esperado al 100% stock:{' '}
                        <strong className="text-current">
                          {fmt(metricasMiguel.beneficioEsperado100)}
                        </strong>
                      </span>
                      <span className="font-bold text-cyan-400 tabular-nums">
                        {metricasMiguel.faltaRecuperar > 0
                          ? `Faltan ${fmt(metricasMiguel.faltaRecuperar)}`
                          : 'Rentable ✓'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-zinc-800/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-cyan-400 transition-all duration-700"
                        style={{ width: `${metricasMiguel.porcentajeRecuperacion}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* BLOQUE 3: Evolución Temporal Interactiva (Semanal | Mensual | Anual) + Top Artículos */}
            <div className={`p-5 sm:p-6 rounded-3xl border ${theme.card} space-y-5`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <Calendar size={15} /> Evolución de Recolección y Margen
                  </span>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Periodo seleccionado: <strong className="text-current">{evolucionDataObj.tituloRango}</strong>
                  </p>
                </div>

                {/* Selector Semanal | Mensual | Anual */}
                <div className={`flex items-center gap-1 p-1 rounded-2xl border ${theme.subtle}`}>
                  {[
                    { id: 'semanal', label: 'Semanal' },
                    { id: 'mensual', label: 'Mensual' },
                    { id: 'anual', label: 'Anual' }
                  ].map((opt) => {
                    const active = evolucionPeriodo === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setEvolucionPeriodo(opt.id)}
                        className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#00b6bd] text-[#06080c] shadow-[0_0_14px_rgba(0,182,189,0.35)]'
                            : `${theme.muted} hover:text-current`
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Indicadores Rápidos del Periodo Seleccionado */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`p-3.5 rounded-2xl border ${theme.subtle} flex items-center justify-between`}>
                  <div>
                    <span className={`text-[11px] font-semibold ${theme.muted}`}>
                      Recolección ({evolucionPeriodo})
                    </span>
                    <p className="text-lg font-extrabold text-[#00b6bd] tabular-nums mt-0.5">
                      {fmt(evolucionDataObj.recoleccionPeriodo)}
                    </p>
                  </div>
                  <Wallet size={20} className="text-[#00b6bd] opacity-75" />
                </div>

                <div className={`p-3.5 rounded-2xl border ${theme.subtle} flex items-center justify-between`}>
                  <div>
                    <span className={`text-[11px] font-semibold ${theme.muted}`}>
                      Margen Bruto ({evolucionPeriodo})
                    </span>
                    <p className="text-lg font-extrabold text-emerald-400 tabular-nums mt-0.5">
                      {fmt(evolucionDataObj.beneficioPeriodo)}
                    </p>
                  </div>
                  <TrendingUp size={20} className="text-emerald-400 opacity-75" />
                </div>

                <div className={`p-3.5 rounded-2xl border ${theme.subtle} flex items-center justify-between`}>
                  <div>
                    <span className={`text-[11px] font-semibold ${theme.muted}`}>
                      Nº de Ventas en el Rango
                    </span>
                    <p className="text-lg font-extrabold tabular-nums mt-0.5">
                      {evolucionDataObj.ventasPeriodo} venta(s)
                    </p>
                  </div>
                  <Award size={20} className="text-amber-400 opacity-75" />
                </div>
              </div>

              {/* Gráficas Lado a Lado: Evolución Dinámica + Ranking Top Artículos */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-1">
                <div className="lg:col-span-2 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={evolucionDataObj.puntos}>
                      <defs>
                        <linearGradient id="cajaCyan" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00b6bd" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#00b6bd" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="cajaEmerald" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.chartGrid} />
                      <XAxis
                        dataKey="etiqueta"
                        stroke="#71717a"
                        fontSize={11}
                        interval={evolucionPeriodo === 'mensual' ? 4 : 0}
                      />
                      <YAxis stroke="#71717a" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: theme.chartTooltipBg,
                          borderColor: theme.chartTooltipBorder,
                          borderRadius: '12px',
                          fontSize: '12px'
                        }}
                        formatter={(value, name) => [fmt(value), name]}
                      />
                      <Area
                        type="monotone"
                        dataKey="recoleccion"
                        name="Recolectado"
                        stroke="#00b6bd"
                        strokeWidth={2.5}
                        fill="url(#cajaCyan)"
                      />
                      <Area
                        type="monotone"
                        dataKey="beneficio"
                        name="Margen Bruto"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="url(#cajaEmerald)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className={`p-4 rounded-2xl border ${theme.subtle} flex flex-col`}>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] mb-3">
                    Top Artículos Más Vendidos
                  </h4>
                  <div className="flex-1 min-h-[220px]">
                    {chartTopProductos.length === 0 ? (
                      <div className={`h-full flex items-center justify-center text-center text-xs px-3 ${theme.muted}`}>
                        Registra ventas en los lotes para ver el ranking de modelos más rentables.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartTopProductos}>
                          <CartesianGrid strokeDasharray="3 3" stroke={theme.chartGrid} />
                          <XAxis dataKey="nombre" stroke="#71717a" fontSize={10} />
                          <YAxis stroke="#71717a" fontSize={10} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: theme.chartTooltipBg,
                              borderColor: theme.chartTooltipBorder,
                              borderRadius: '12px',
                              fontSize: '12px'
                            }}
                            formatter={(val, name) => [fmt(val), name]}
                          />
                          <Bar
                            dataKey="ingresos"
                            name="Recolectado"
                            fill="#00b6bd"
                            radius={[6, 6, 0, 0]}
                          />
                          <Bar
                            dataKey="beneficio"
                            name="Margen"
                            fill="#10b981"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* BLOQUE 4: Tabla Resumen de Recuento de Todos los Lotes en La Caja */}
            <div className={`rounded-3xl border ${theme.card} overflow-hidden`}>
              <div className={`p-5 border-b ${theme.divider} flex flex-wrap items-center justify-between gap-2`}>
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <Layers size={15} /> Recuento General de Todos los Lotes ({lotes.length})
                  </h3>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Desglose lote por lote de inversión, recolección y beneficio neto de cada socio.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`uppercase border-b ${theme.divider} ${theme.muted}`}>
                    <tr>
                      <th className="py-3.5 px-4">Nombre del Lote</th>
                      <th className="py-3.5 px-3">Socio Propietario</th>
                      <th className="py-3.5 px-3 text-center">Unidades (Vend. / Total)</th>
                      <th className="py-3.5 px-3 text-right">Total Invertido</th>
                      <th className="py-3.5 px-3 text-right">Total Recolectado</th>
                      <th className="py-3.5 px-4 text-right">Beneficio Neto Lote</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${darkMode ? 'divide-white/[0.05]' : 'divide-slate-200'}`}>
                    {lotes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className={`py-8 text-center ${theme.muted}`}>
                          Todavía no hay lotes registrados en el sistema.
                        </td>
                      </tr>
                    ) : (
                      lotes.map((l) => {
                        const m = calcularMetricasDeLotes([l]);
                        return (
                          <tr key={l.id} className="hover:bg-[#00b6bd]/[0.05] transition-colors">
                            <td className="py-3.5 px-4">
                              <p className="font-extrabold text-sm">{l.nombre}</p>
                              <span className={`text-[11px] ${theme.muted}`}>
                                {formatDateShort(l.createdAt, l.fechaCreacion)}
                              </span>
                            </td>
                            <td className="py-3.5 px-3">
                              <PartnerBadge partner={l.creadoPor} />
                            </td>
                            <td className="py-3.5 px-3 text-center tabular-nums">
                              <span className="font-bold">{m.udsVendidas}</span> / {m.udsCompradas}{' '}
                              <span className={`text-[11px] ${theme.muted}`}>
                                ({m.stockDisponible} disp.)
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right font-semibold tabular-nums">
                              {fmt(m.inversionTotal)}
                            </td>
                            <td className="py-3.5 px-3 text-right font-bold tabular-nums text-[#00b6bd]">
                              {fmt(m.recoleccionHoy)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-extrabold tabular-nums">
                              <span className="text-emerald-400">
                                {fmt(m.beneficioLimpioHoy)}
                              </span>
                              {m.faltaRecuperar > 0 && (
                                <span className={`block text-[10px] font-normal ${theme.muted}`}>
                                  Pendiente cubrir: {fmt(m.faltaRecuperar)}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {lotes.length > 0 && (
                    <tfoot className={`border-t-2 ${theme.divider} font-extrabold text-xs bg-[#00b6bd]/[0.06]`}>
                      <tr>
                        <td className="py-3.5 px-4">TOTAL CONJUNTO LA CAJA</td>
                        <td className="py-3.5 px-3">Esteban + Miguel</td>
                        <td className="py-3.5 px-3 text-center tabular-nums">
                          {metricasGlobalesCaja.udsVendidas} / {metricasGlobalesCaja.udsCompradas}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums">
                          {fmt(metricasGlobalesCaja.inversionTotal)}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums text-[#00b6bd]">
                          {fmt(metricasGlobalesCaja.recoleccionHoy)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-emerald-400">
                          {fmt(metricasGlobalesCaja.beneficioLimpioHoy)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================
            PESTAÑA 3: MULTICUENTAS SIM, VINTED Y SEMÁFORO DAC7
           ================================================================== */}
        {activeTab === 'cuentas' && (
          <div key="cuentas-tab" className="space-y-5 vc-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">
                  Control de Multicuentas y Semáforo DAC7
                </h2>
                <p className={`text-xs ${theme.muted}`}>
                  Tarjetas SIM, claves Vinted en 1 clic y vigilancia automática del límite de 30 ventas o 2.000 € anuales.
                </p>
              </div>
              <button
                onClick={() => {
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
                    responsable: currentUser
                  });
                  setShowCuentaForm(!showCuentaForm);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-emerald-400 text-[#06080c] font-extrabold text-xs cursor-pointer shadow-[0_0_18px_rgba(0,182,189,0.3)]"
              >
                <Plus size={16} strokeWidth={2.5} /> Nueva Multicuenta
              </button>
            </div>

            {showCuentaForm && (
              <form
                onSubmit={guardarCuenta}
                className={`p-5 rounded-2xl border ${theme.card} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 vc-fade-up`}
              >
                <input
                  placeholder="Dispositivo (Ej: iPhone 13 / Xiaomi)"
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
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-mono outline-none ${theme.input}`}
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
                    <option value="Sin crear">Sin crear</option>
                  </select>
                </div>
                <select
                  value={cuentaForm.responsable}
                  onChange={(e) => setCuentaForm({ ...cuentaForm, responsable: e.target.value })}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                >
                  <option value="Esteban">Socio Responsable: Esteban</option>
                  <option value="Miguel">Socio Responsable: Miguel</option>
                </select>
                <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCuentaForm(false)}
                    className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#00b6bd] text-[#06080c] font-extrabold text-xs cursor-pointer"
                  >
                    {editingCuentaId ? 'Guardar Cambios' : 'Guardar Multicuenta'}
                  </button>
                </div>
              </form>
            )}

            {cuentasConDAC7.length > 0 && (
              <div className="relative max-w-sm">
                <Search
                  size={14}
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.muted}`}
                />
                <input
                  type="text"
                  placeholder="Filtrar por dispositivo, usuario o socio..."
                  value={cuentaSearch}
                  onChange={(e) => setCuentaSearch(e.target.value)}
                  className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                />
              </div>
            )}

            <div className={`rounded-2xl border ${theme.card} overflow-x-auto`}>
              <table className="w-full text-left text-xs">
                <thead className={`uppercase border-b ${theme.divider} ${theme.muted}`}>
                  <tr>
                    <th className="py-3.5 px-4">Dispositivo / Usuario</th>
                    <th className="py-3.5 px-3">Correo y Clave Vinted</th>
                    <th className="py-3.5 px-3">SIM (Tel / PIN / PUK)</th>
                    <th className="py-3.5 px-3">IBAN</th>
                    <th className="py-3.5 px-3 min-w-[170px]">Semáforo DAC7</th>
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
                        (c.correo || '').toLowerCase().includes(q) ||
                        (c.responsable || '').toLowerCase().includes(q)
                      );
                    })
                    .map((c) => {
                      const colorDAC7 =
                        c.nivel === 'red'
                          ? 'bg-rose-500'
                          : c.nivel === 'amber'
                          ? 'bg-amber-400'
                          : 'bg-emerald-400';

                      return (
                        <tr key={c.id} className="hover:bg-[#00b6bd]/[0.05] transition-colors">
                          <td className="py-3.5 px-4">
                            <p className="font-extrabold text-sm">{c.dispositivo}</p>
                            <p className={theme.muted}>
                              @{c.usuarioVinted || 'sin_usuario'} ·{' '}
                              <span className="font-semibold text-[#00b6bd]">{c.tipo}</span>
                            </p>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate max-w-[165px]">{c.correo || '—'}</span>
                              {c.correo && (
                                <button
                                  onClick={() => copiarTexto(`mail-${c.id}`, c.correo, 'Correo')}
                                  className={`${theme.muted} hover:text-[#00b6bd] cursor-pointer`}
                                  title="Copiar correo"
                                >
                                  {copiedKey === `mail-${c.id}` ? (
                                    <Check size={12} className="text-emerald-400" />
                                  ) : (
                                    <Copy size={12} />
                                  )}
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="font-mono">
                                {visiblePasswords[c.id] ? c.passVinted || '—' : '••••••••'}
                              </span>
                              {c.passVinted && (
                                <>
                                  <button
                                    onClick={() =>
                                      setVisiblePasswords({
                                        ...visiblePasswords,
                                        [c.id]: !visiblePasswords[c.id]
                                      })
                                    }
                                    className={`${theme.muted} hover:text-current cursor-pointer`}
                                  >
                                    {visiblePasswords[c.id] ? (
                                      <EyeOff size={13} />
                                    ) : (
                                      <Eye size={13} />
                                    )}
                                  </button>
                                  <button
                                    onClick={() =>
                                      copiarTexto(`pass-${c.id}`, c.passVinted, 'Contraseña')
                                    }
                                    className={`${theme.muted} hover:text-[#00b6bd] cursor-pointer`}
                                    title="Copiar contraseña"
                                  >
                                    {copiedKey === `pass-${c.id}` ? (
                                      <Check size={13} className="text-emerald-400" />
                                    ) : (
                                      <Copy size={13} />
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <p className="font-semibold">{c.telefono || '—'}</p>
                            <p className={`font-mono text-[11px] ${theme.muted}`}>
                              PIN: {c.pinSim || '—'} | PUK: {c.pukSim || '—'}
                            </p>
                          </td>

                          <td className="py-3.5 px-3 font-mono text-[11px]">
                            {c.iban ? (
                              <button
                                onClick={() => copiarTexto(`iban-${c.id}`, c.iban, 'IBAN')}
                                className="inline-flex items-center gap-1.5 hover:text-[#00b6bd] cursor-pointer"
                                title="Copiar IBAN"
                              >
                                <span>
                                  {c.iban.length > 14
                                    ? `${c.iban.slice(0, 6)}…${c.iban.slice(-4)}`
                                    : c.iban}
                                </span>
                                <Copy size={12} className="text-[#00b6bd]" />
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>

                          <td className="py-3.5 px-3">
                            {c.tipo === 'Pro' ? (
                              <span className="px-2.5 py-1 rounded-full bg-[#00b6bd]/15 text-[#00b6bd] font-bold">
                                Vinted Pro ({c.numVentas} v. · {fmt(c.eurosCuenta)})
                              </span>
                            ) : (
                              <div>
                                <div className="flex justify-between text-[11px] font-bold mb-1 tabular-nums">
                                  <span
                                    className={
                                      c.nivel === 'red'
                                        ? 'text-rose-400'
                                        : c.nivel === 'amber'
                                        ? 'text-amber-400'
                                        : 'text-emerald-400'
                                    }
                                  >
                                    {c.numVentas}/30 v.
                                  </span>
                                  <span>{fmt(c.eurosCuenta)} / 2k€</span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                                  <div
                                    className={`h-full transition-all duration-500 ${colorDAC7}`}
                                    style={{ width: `${Math.min(100, c.ratioDAC7)}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold ${
                                c.estado === 'Abierta'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : c.estado === 'Bloqueada'
                                  ? 'bg-rose-500/15 text-rose-400'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {c.estado}
                            </span>
                            <div className="mt-1">
                              <PartnerBadge partner={c.responsable} compact />
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingCuentaId(c.id);
                                  setCuentaForm({
                                    dispositivo: c.dispositivo || '',
                                    correo: c.correo || '',
                                    usuarioVinted: c.usuarioVinted || '',
                                    passVinted: c.passVinted || '',
                                    pinSim: c.pinSim || '',
                                    pukSim: c.pukSim || '',
                                    telefono: c.telefono || '',
                                    iban: c.iban || '',
                                    tipo: c.tipo || 'Particular',
                                    estado: c.estado || 'Abierta',
                                    responsable: c.responsable || currentUser
                                  });
                                  setShowCuentaForm(true);
                                }}
                                className={`p-1.5 rounded-lg ${theme.muted} hover:text-current cursor-pointer`}
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                onClick={() =>
                                  setConfirmModal({
                                    title: `¿Eliminar cuenta "${c.usuarioVinted || c.dispositivo}"?`,
                                    message: 'Se borrará esta ficha del listado de multicuentas.',
                                    onConfirm: async () => {
                                      await deleteDoc(doc(db, 'cuentas', c.id));
                                      await registrarLog(
                                        'Eliminar Multicuenta',
                                        `Borró cuenta ${c.usuarioVinted || c.dispositivo}`
                                      );
                                      showToast('Cuenta eliminada');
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
            PESTAÑA 4: ADMIN Y SEGURIDAD
           ================================================================== */}
        {activeTab === 'admin' && (
          <div key="admin-tab" className="space-y-6 vc-fade-up">
            {/* Limpieza de ventas huérfanas en 1 clic si detecta registros de lotes borrados */}
            {totalOrphansCount > 0 && (
              <div className="p-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle size={15} /> Ventas antiguas de lotes borrados detectadas
                  </span>
                  <p className="text-xs text-amber-200/85">
                    Se han detectado {orphanVentas.length} venta(s) y {orphanProductos.length} artículo(s) de lotes ya borrados. No suman en La Caja y puedes limpiarlos de Firebase con un clic.
                  </p>
                </div>
                <button
                  onClick={limpiarRegistrosHuerfanos}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-xs cursor-pointer transition shrink-0"
                >
                  Limpiar registros huérfanos ahora
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Cambiar Contraseña Personal en seguridad/credenciales */}
              <form
                onSubmit={handleChangePassword}
                className={`p-6 rounded-2xl border ${theme.card} space-y-4`}
              >
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <KeyRound size={14} /> Cambiar Contraseña Personal · {currentUser}
                  </span>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Guarda tu clave personalizada de forma segura en `seguridad/credenciales`.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      placeholder="Nueva contraseña"
                      value={newPersonalPass}
                      onChange={(e) => setNewPersonalPass(e.target.value)}
                      className={`w-full pl-3.5 pr-9 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 ${theme.muted} cursor-pointer`}
                    >
                      {showNewPass ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    placeholder="Confirmar contraseña"
                    value={confirmPersonalPass}
                    onChange={(e) => setConfirmPersonalPass(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#00b6bd] hover:bg-[#00a2a8] text-[#06080c] font-extrabold text-xs cursor-pointer transition"
                >
                  Actualizar Contraseña de {currentUser}
                </button>
              </form>

              {/* Exportar Inventario y Lotes a Excel CSV */}
              <div className={`p-6 rounded-2xl border ${theme.card} flex flex-col justify-between gap-4`}>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <Download size={14} /> Exportar Lotes y Stock a Excel (.CSV)
                  </span>
                  <p className={`text-xs mt-1 leading-relaxed ${theme.muted}`}>
                    Descarga una tabla completa compatible con Excel con todos los lotes, columna de Socio Propietario, unidades vendidas, recolección y márgenes.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <PartnerBadge partner={currentUser} prefix="Sesión:" />
                  <button
                    onClick={exportarExcelCSV}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-emerald-400 text-[#06080c] font-extrabold text-xs cursor-pointer shadow-[0_0_18px_rgba(0,182,189,0.28)]"
                  >
                    <Download size={15} /> Descargar Excel (.CSV)
                  </button>
                </div>
              </div>
            </div>

            {/* Registro de Auditoría en Tiempo Real */}
            <div className={`p-5 sm:p-6 rounded-2xl border ${theme.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <Activity size={14} /> Registro de Auditoría en Tiempo Real
                  </h3>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Historial de movimientos indicando si la acción la realizó Esteban o Miguel.
                  </p>
                </div>

                <div className={`flex p-1 rounded-xl border ${theme.subtle}`}>
                  {['ALL', 'Esteban', 'Miguel'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setLogPartnerFilter(f)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        logPartnerFilter === f
                          ? 'bg-[#00b6bd] text-[#06080c]'
                          : theme.muted
                      }`}
                    >
                      {f === 'ALL' ? 'Todos' : f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {logs.filter((l) => logPartnerFilter === 'ALL' || l.admin === logPartnerFilter)
                  .length === 0 ? (
                  <p className={`text-xs py-6 text-center ${theme.muted}`}>
                    Sin movimientos registrados para este filtro.
                  </p>
                ) : (
                  logs
                    .filter((l) => logPartnerFilter === 'ALL' || l.admin === logPartnerFilter)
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
                        <span className={`text-[11px] tabular-nums ${theme.muted}`}>
                          {l.fecha}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* NAVEGACIÓN INFERIOR MÓVIL */}
      <nav className={`md:hidden fixed bottom-0 inset-x-0 z-30 border-t grid grid-cols-4 py-2 ${theme.header}`}>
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
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold relative cursor-pointer ${
                active ? 'text-[#00b6bd]' : theme.muted
              }`}
            >
              <Icon size={18} />
              <span>{t.id === 'admin' ? 'Admin' : t.label}</span>
              {t.alert && (
                <span className="w-2 h-2 rounded-full bg-amber-400 absolute top-0.5 right-6" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ====================================================================
          MODALES INTERACTIVOS
         ==================================================================== */}

      {/* MODAL 1: VENTA MANUAL */}
      {ventaModalProd && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={confirmarVenta}
            className={`w-full max-w-md p-6 rounded-3xl border space-y-4 vc-fade-up ${theme.card}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Registrar Venta Real</h3>
              <button
                type="button"
                onClick={() => setVentaModalProd(null)}
                className={`${theme.muted} hover:text-current cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>

            <div className={`p-3 rounded-2xl border flex items-center gap-3 ${theme.subtle}`}>
              {ventaModalProd.foto && (
                <img
                  src={ventaModalProd.foto}
                  alt={ventaModalProd.nombre}
                  className="w-11 h-11 rounded-xl object-cover shrink-0"
                />
              )}
              <div>
                <p className="font-bold text-sm">{ventaModalProd.nombre}</p>
                <p className={`text-xs ${theme.muted}`}>
                  Compra: {fmt(ventaModalProd.precioCompra)} · Objetivo:{' '}
                  {fmt(ventaModalProd.precioVentaObjetivo)}
                </p>
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${theme.muted}`}>
                Precio final de venta en Vinted (€)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                autoFocus
                value={precioVentaReal}
                onChange={(e) => setPrecioVentaReal(e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border text-lg font-extrabold text-[#00b6bd] tabular-nums outline-none ${theme.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${theme.muted}`}>
                Multicuenta Vinted utilizada
              </label>
              <select
                value={cuentaVentaId}
                onChange={(e) => setCuentaVentaId(e.target.value)}
                className={`w-full px-3.5 py-3 rounded-xl border text-xs font-semibold outline-none ${theme.input}`}
              >
                <option value="">-- Sin cuenta asignada --</option>
                {cuentasConDAC7
                  .filter((c) => c.estado !== 'Sin crear')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.dispositivo} (@{c.usuarioVinted || 'sin_user'}) · {c.responsable} ·{' '}
                      {c.tipo === 'Particular'
                        ? `${c.numVentas}/30 v. (${fmt(c.eurosCuenta)})`
                        : 'Pro'}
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
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-emerald-400 text-[#06080c] font-extrabold text-xs cursor-pointer"
              >
                Confirmar Venta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: EDITAR PRODUCTO */}
      {editProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={guardarEdicionProducto}
            className={`w-full max-w-md p-6 rounded-3xl border space-y-3.5 vc-fade-up ${theme.card}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Editar Artículo</h3>
              <button
                type="button"
                onClick={() => setEditProdModal(null)}
                className={`${theme.muted} cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>

            <label
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle} hover:border-[#00b6bd]`}
            >
              <Upload size={14} className="text-[#00b6bd]" /> Cambiar Foto
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFotoUpload(e, true)}
                className="hidden"
              />
            </label>

            <div>
              <label className={`block text-xs mb-1 ${theme.muted}`}>Nombre</label>
              <input
                type="text"
                required
                value={editProdModal.nombre}
                onChange={(e) => setEditProdModal({ ...editProdModal, nombre: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Uds Compradas</label>
                <input
                  type="number"
                  min="1"
                  value={editProdModal.unidadesCompradas}
                  onChange={(e) =>
                    setEditProdModal({ ...editProdModal, unidadesCompradas: e.target.value })
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Compra (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editProdModal.precioCompra}
                  onChange={(e) =>
                    setEditProdModal({ ...editProdModal, precioCompra: e.target.value })
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Venta Obj. (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editProdModal.precioVentaObjetivo}
                  onChange={(e) =>
                    setEditProdModal({
                      ...editProdModal,
                      precioVentaObjetivo: e.target.value
                    })
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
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
                className="px-5 py-2.5 rounded-xl bg-[#00b6bd] text-[#06080c] font-extrabold text-xs cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: ZOOM DE FOTO */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-w-sm w-full rounded-3xl border p-4 space-y-3 vc-fade-up ${theme.card}`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm truncate pr-3">{previewPhoto.name}</span>
              <button
                onClick={() => setPreviewPhoto(null)}
                className={`${theme.muted} cursor-pointer`}
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.name}
              className="w-full max-h-[65vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* MODAL 4: CONFIRMACIÓN SEGURA (SIN WINDOW.CONFIRM) */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 space-y-4 vc-fade-up ${theme.card}`}>
            <h3 className="font-extrabold text-base">{confirmModal.title}</h3>
            <p className={`text-xs leading-relaxed ${theme.muted}`}>{confirmModal.message}</p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setConfirmModal(null)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${theme.subtle}`}
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(null);
                  if (fn) await fn();
                }}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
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
