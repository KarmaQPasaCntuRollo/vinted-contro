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
  Filter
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
  CartesianGrid,
  Cell
} from 'recharts';

// ============================================================================
// 1. CONFIGURACIÓN DE PRODUCCIÓN FIREBASE (PROYECTO: vinted-2422a)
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

// Credenciales iniciales por defecto para los dos socios (editables desde Admin y Seguridad)
const DEFAULT_PARTNER_CREDENTIALS = {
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
// 2. UTILIDADES DE FORMATO, FECHA Y COMPRESIÓN DE IMAGEN
// ============================================================================
const fmt = (num) => {
  const n = Number(num);
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number.isFinite(n) ? n : 0);
};

const safeNum = (val) => {
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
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

/**
 * Comprime cualquier foto subida desde móvil o PC a JPEG ligero Base64
 * para almacenarla directamente en Firestore de forma instantánea.
 */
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

// Insignia visual diferenciada por socio (Miguel = Cian/Azul, Esteban = Esmeralda/Verde)
const PartnerBadge = ({ partner, prefix = 'Creado por', compact = false }) => {
  const normalized = partner === 'Miguel' ? 'Miguel' : partner === 'Esteban' ? 'Esteban' : null;

  if (!normalized) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-zinc-500/15 text-zinc-400 border border-zinc-500/25">
        Sin asignar
      </span>
    );
  }

  const isMiguel = normalized === 'Miguel';
  const colorClasses = isMiguel
    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30'
    : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
  const avatarBg = isMiguel ? 'bg-cyan-400 text-[#061014]' : 'bg-emerald-400 text-[#06140e]';

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${colorClasses}`}
      >
        <span className={`w-3.5 h-3.5 rounded text-[9px] font-black flex items-center justify-center ${avatarBg}`}>
          {normalized[0]}
        </span>
        <span>
          {prefix} {normalized}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${colorClasses}`}
    >
      <span className={`w-4 h-4 rounded-full text-[10px] font-black flex items-center justify-center ${avatarBg}`}>
        {normalized[0]}
      </span>
      <span>
        {prefix ? `${prefix} ${normalized}` : normalized}
      </span>
    </span>
  );
};

// ============================================================================
// 3. COMPONENTE PRINCIPAL DE LA APLICACIÓN
// ============================================================================
export default function App() {
  // --- Estados de Conexión Nube y Tema ---
  const [fbUser, setFbUser] = useState(null);
  const [fbError, setFbError] = useState('');
  const [syncReady, setSyncReady] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  // --- Estados del Portal de Seguridad Dual (Esteban & Miguel) ---
  const [partnerCreds, setPartnerCreds] = useState(DEFAULT_PARTNER_CREDENTIALS);
  const [authenticatedAdmin, setAuthenticatedAdmin] = useState(null); // 'Esteban' | 'Miguel' | null
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [loginShake, setLoginShake] = useState(false);

  // --- Navegación Principal y Filtro de Autoría de Lotes ---
  const [activeTab, setActiveTab] = useState('lotes'); // 'lotes' | 'dashboard' | 'cuentas' | 'admin'
  const [selectedLoteId, setSelectedLoteId] = useState(null);
  const [loteCreatorFilter, setLoteCreatorFilter] = useState('ALL'); // 'ALL' | 'Miguel' | 'Esteban'

  // --- Datos Sincronizados en Tiempo Real ---
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [logs, setLogs] = useState([]);

  // --- Estados de Lotes y Productos ---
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

  // --- Modales de Acción, Confirmación y Vista Previa ---
  const [ventaModalProd, setVentaModalProd] = useState(null);
  const [precioVentaReal, setPrecioVentaReal] = useState('');
  const [cuentaVentaId, setCuentaVentaId] = useState('');
  const [editProdModal, setEditProdModal] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);

  // --- Estados de Multicuentas ---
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

  // --- Estados de Admin, Cambio de Clave y Filtro de Auditoría ---
  const [logPartnerFilter, setLogPartnerFilter] = useState('ALL');
  const [newPersonalPass, setNewPersonalPass] = useState('');
  const [confirmPersonalPass, setConfirmPersonalPass] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);

  // --- Notificaciones Flotantes (Toast Minimalista) ---
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'success') => {
    const id = Date.now();
    setToast({ id, msg, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2900);
  };

  // Recuperar sesión persistente del dispositivo
  useEffect(() => {
    try {
      const savedSession = window.sessionStorage?.getItem('vc_partner_session');
      const savedPersistent = window.localStorage?.getItem('vc_partner_remember');
      const active = savedSession || savedPersistent;
      if (active === 'Esteban' || active === 'Miguel') {
        setAuthenticatedAdmin(active);
      }
    } catch {
      // Ignorar si almacenamiento restringido
    }
  }, []);

  // ==========================================================================
  // CONEXIÓN SILENCIOSA A FIREBASE AUTH + SUSCRIPCIÓN EN TIEMPO REAL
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

    // Documento centralizado de contraseñas personalizadas en config/security
    const unsubConfigSecurity = onSnapshot(
      doc(db, 'config', 'security'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPartnerCreds({
            esteban: {
              ...DEFAULT_PARTNER_CREDENTIALS.esteban,
              ...(data.esteban || {})
            },
            miguel: {
              ...DEFAULT_PARTNER_CREDENTIALS.miguel,
              ...(data.miguel || {})
            }
          });
        }
      },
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
      unsubConfigSecurity();
      unsubLotes();
      unsubProds();
      unsubVentas();
      unsubCuentas();
      unsubLogs();
    };
  }, [fbUser]);

  // Lote actualmente seleccionado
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
  // REGISTRO DE AUDITORÍA EN TIEMPO REAL
  // ==========================================================================
  const registrarLog = async (accion, detalle, customAdmin = null) => {
    const actor = customAdmin || authenticatedAdmin || 'Sistema';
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
  // AUTENTICACIÓN DUAL DE SOCIOS (ESTEBAN / MIGUEL)
  // ==========================================================================
  const triggerShake = () => {
    setLoginShake(true);
    setTimeout(() => setLoginShake(false), 500);
  };

  const handlePartnerLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const cleanUser = loginUsername.trim().toLowerCase();
    const cleanPass = loginPassword;

    const matchedPartner =
      cleanUser === 'esteban'
        ? partnerCreds.esteban
        : cleanUser === 'miguel'
        ? partnerCreds.miguel
        : null;

    if (!matchedPartner || cleanPass !== matchedPartner.pass) {
      setLoginError('Credenciales incorrectas. Verifica tu usuario y contraseña.');
      triggerShake();
      return;
    }

    const partnerName = matchedPartner.displayName;
    setAuthenticatedAdmin(partnerName);
    setCuentaForm((prev) => ({ ...prev, responsable: partnerName }));

    try {
      window.sessionStorage?.setItem('vc_partner_session', partnerName);
      if (rememberDevice) {
        window.localStorage?.setItem('vc_partner_remember', partnerName);
      } else {
        window.localStorage?.removeItem('vc_partner_remember');
      }
    } catch {
      // Ignorar
    }

    setLoginPassword('');
    await registrarLog(
      'Inicio de Sesión',
      `Acceso verificado en el portal por ${partnerName}`,
      partnerName
    );
    showToast(`Sesión iniciada como ${partnerName}`);
  };

  const handlePartnerLogout = async () => {
    const prevPartner = authenticatedAdmin;
    setAuthenticatedAdmin(null);
    setLoginPassword('');
    try {
      window.sessionStorage?.removeItem('vc_partner_session');
      window.localStorage?.removeItem('vc_partner_remember');
    } catch {
      // Ignorar
    }
    if (prevPartner) {
      await registrarLog('Cierre de Sesión', `${prevPartner} bloqueó su sesión`, prevPartner);
    }
  };

  const handleUpdatePartnerPassword = async (e) => {
    e.preventDefault();
    if (!authenticatedAdmin) return;
    if (newPersonalPass.trim().length < 6) {
      showToast('La nueva contraseña debe tener al menos 6 caracteres', 'error');
      return;
    }
    if (newPersonalPass !== confirmPersonalPass) {
      showToast('Las contraseñas no coinciden', 'error');
      return;
    }

    const key = authenticatedAdmin.toLowerCase();
    const updatedPayload = {
      ...partnerCreds,
      [key]: {
        ...partnerCreds[key],
        pass: newPersonalPass.trim()
      }
    };

    try {
      await setDoc(doc(db, 'config', 'security'), updatedPayload, { merge: true });
      setNewPersonalPass('');
      setConfirmPersonalPass('');
      await registrarLog(
        'Seguridad',
        `${authenticatedAdmin} actualizó su contraseña personal de acceso`
      );
      showToast('Contraseña personal actualizada en la nube');
    } catch {
      showToast('Error al guardar la contraseña en Firebase', 'error');
    }
  };

  // ==========================================================================
  // OPERACIONES DE NEGOCIO: LOTES (CON AUTORÍA), PRODUCTOS, VENTAS Y CUENTAS
  // ==========================================================================
  const crearLote = async (e) => {
    e.preventDefault();
    if (!nuevoLoteNombre.trim()) return;
    const now = Date.now();
    const fechaLegible = new Date(now).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    try {
      const nombreLimpio = nuevoLoteNombre.trim();
      const docRef = await addDoc(collection(db, 'lotes'), {
        nombre: nombreLimpio,
        creadoPor: authenticatedAdmin, // 'Miguel' o 'Esteban'
        fechaCreacion: fechaLegible,
        gastoDestacados: 0,
        gastoEnvio: 0,
        createdAt: now
      });
      await registrarLog(
        'Crear Lote',
        `Creó el lote "${nombreLimpio}" (Creado por ${authenticatedAdmin})`
      );
      setNuevoLoteNombre('');
      setSelectedLoteId(docRef.id);
      showToast(`Lote "${nombreLimpio}" creado por ${authenticatedAdmin}`);
    } catch {
      showToast('No se pudo crear el lote', 'error');
    }
  };

  const cambiarCreadorLote = async (nuevoSocio) => {
    if (!selectedLote || !nuevoSocio) return;
    try {
      await updateDoc(doc(db, 'lotes', selectedLote.id), {
        creadoPor: nuevoSocio
      });
      await registrarLog(
        'Autoría Lote',
        `Asignó el lote "${selectedLote.nombre}" como creado por ${nuevoSocio}`
      );
      showToast(`Lote asignado a ${nuevoSocio}`);
    } catch {
      showToast('No se pudo cambiar el creador del lote', 'error');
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
      showToast('Gastos generales del lote guardados');
    } catch {
      showToast('Error al guardar los gastos', 'error');
    }
  };

  // Eliminación limpia en cascada (Lote + Productos del lote + Ventas del lote)
  const eliminarLote = (lote) => {
    const prodsDelLote = productos.filter((p) => p.loteId === lote.id);
    const ventasDelLote = ventas.filter((v) => v.loteId === lote.id);
    setConfirmModal({
      title: `¿Eliminar "${lote.nombre}"?`,
      message: `Se borrará este lote junto con sus ${prodsDelLote.length} artículo(s) y sus ${ventasDelLote.length} venta(s) registradas para no dejar importes fantasma en la Caja Real.`,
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
          showToast('Lote, artículos y ventas asociadas eliminados');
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
      showToast('Imagen optimizada lista');
    } catch {
      showToast('No se pudo procesar la imagen', 'error');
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
        creadoPor: authenticatedAdmin, // Registra quién subió la prenda
        createdAt: Date.now()
      });

      await registrarLog(
        'Añadir Producto',
        `Añadió ${uds}x "${nombreLimpio}" en ${selectedLote.nombre}`
      );

      setProdForm({
        nombre: '',
        foto: '',
        unidadesCompradas: '',
        precioCompra: '',
        precioVenta: ''
      });
      showToast(`"${nombreLimpio}" añadido por ${authenticatedAdmin}`);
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
      showToast('Error al editar artículo', 'error');
    }
  };

  // Al borrar un producto también limpia sus ventas asociadas para mantener cuadrada la caja
  const solicitarBorrarProducto = (prod) => {
    const ventasDelProd = ventas.filter((v) => v.productoId === prod.id);
    setConfirmModal({
      title: `¿Borrar "${prod.nombre}"?`,
      message:
        ventasDelProd.length > 0
          ? `Se eliminará el artículo y sus ${ventasDelProd.length} venta(s) asociadas para mantener cuadrada la caja.`
          : `Se quitará este artículo del inventario de este lote.`,
      onConfirm: async () => {
        try {
          for (const v of ventasDelProd) {
            await deleteDoc(doc(db, 'ventas', v.id));
          }
          await deleteDoc(doc(db, 'productos', prod.id));
          await registrarLog('Borrar Producto', `Borró "${prod.nombre}"`);
          showToast('Artículo eliminado');
        } catch {
          showToast('Error al borrar el artículo', 'error');
        }
      }
    });
  };

  // --- Ventas Manuales ---
  const abrirModalVenta = (prod) => {
    setVentaModalProd(prod);
    setPrecioVentaReal(String(prod.precioVentaObjetivo ?? ''));
    const primeraActiva = cuentas.find((c) => c.estado === 'Abierta');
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
        admin: authenticatedAdmin,
        creadoPor: authenticatedAdmin,
        fecha: new Date().toISOString().split('T')[0],
        fechaHora: new Date().toLocaleString('es-ES'),
        fechaMs: Date.now()
      });

      await registrarLog(
        'Venta Registrada',
        `Vendió 1x "${ventaModalProd.nombre}" por ${fmt(precioFinal)} (${etiquetaCuenta})`
      );

      setVentaModalProd(null);
      showToast(`Venta cerrada por ${authenticatedAdmin}: ${fmt(precioFinal)}`);
    } catch {
      showToast('Error registrando la venta', 'error');
    }
  };

  const solicitarDeshacerVenta = (venta) => {
    setConfirmModal({
      title: '¿Anular esta venta?',
      message: `Se restarán ${fmt(venta.precioVentaReal)} de la caja y se devolverá 1 unidad al stock de "${venta.productoNombre}".`,
      onConfirm: async () => {
        try {
          const prod = productos.find((p) => p.id === venta.productoId);
          if (prod) {
            await updateDoc(doc(db, 'productos', prod.id), {
              unidadesVendidas: Math.max(0, safeNum(prod.unidadesVendidas) - 1),
              ingresadoReal: Math.max(0, safeNum(prod.ingresadoReal) - safeNum(venta.precioVentaReal))
            });
          }
          await deleteDoc(doc(db, 'ventas', venta.id));
          await registrarLog(
            'Anular Venta',
            `Anuló venta de "${venta.productoNombre}" (${fmt(venta.precioVentaReal)})`
          );
          showToast('Venta anulada y stock restaurado');
        } catch {
          showToast('Error al anular la venta', 'error');
        }
      }
    });
  };

  // --- Multicuentas ---
  const guardarCuenta = async (e) => {
    e.preventDefault();
    const limpio = {
      ...cuentaForm,
      usuarioVinted: (cuentaForm.usuarioVinted || '').trim().replace(/^@/, '')
    };
    try {
      if (editingCuentaId) {
        const { id: _unusedId, ...payload } = limpio;
        await updateDoc(doc(db, 'cuentas', editingCuentaId), payload);
        await registrarLog(
          'Editar Cuenta',
          `Actualizó cuenta ${limpio.usuarioVinted || limpio.dispositivo}`
        );
        showToast('Multicuenta actualizada');
      } else {
        await addDoc(collection(db, 'cuentas'), {
          ...limpio,
          createdAt: Date.now()
        });
        await registrarLog(
          'Nueva Cuenta',
          `Registró cuenta ${limpio.usuarioVinted || limpio.dispositivo}`
        );
        showToast('Nueva multicuenta guardada');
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
        responsable: authenticatedAdmin || 'Esteban'
      });
    } catch {
      showToast('Error guardando la cuenta', 'error');
    }
  };

  const copiarTexto = async (key, txt, etiqueta = 'Dato') => {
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
    showToast(`${etiqueta} copiado al portapapeles`);
    setTimeout(() => setCopiedKey(''), 1600);
  };

  // ==========================================================================
  // FILTRADO ANTI-HUÉRFANOS + MOTOR DE CÁLCULO FINANCIERO CONJUNTO 50/50
  // ==========================================================================
  const validLoteIds = useMemo(() => new Set(lotes.map((l) => l.id)), [lotes]);

  // Solo contabilizamos productos y ventas pertenecientes a lotes activos reales
  const activeProductos = useMemo(
    () => productos.filter((p) => validLoteIds.has(p.loteId)),
    [productos, validLoteIds]
  );

  const activeVentas = useMemo(
    () => ventas.filter((v) => validLoteIds.has(v.loteId)),
    [ventas, validLoteIds]
  );

  // Detectar registros huérfanos antiguos (de pruebas borradas anteriormente) para limpieza 1-clic
  const orphanVentas = useMemo(
    () => (syncReady ? ventas.filter((v) => !validLoteIds.has(v.loteId)) : []),
    [ventas, validLoteIds, syncReady]
  );
  const orphanProductos = useMemo(
    () => (syncReady ? productos.filter((p) => !validLoteIds.has(p.loteId)) : []),
    [productos, validLoteIds, syncReady]
  );

  const limpiarRegistrosHuerfanos = async () => {
    const totalVentasHuerfanas = orphanVentas.length;
    const totalProdsHuerfanos = orphanProductos.length;
    if (totalVentasHuerfanas === 0 && totalProdsHuerfanos === 0) return;

    try {
      for (const v of orphanVentas) {
        await deleteDoc(doc(db, 'ventas', v.id));
      }
      for (const p of orphanProductos) {
        await deleteDoc(doc(db, 'productos', p.id));
      }
      await registrarLog(
        'Limpieza Base Datos',
        `Eliminó ${totalVentasHuerfanas} venta(s) y ${totalProdsHuerfanos} producto(s) antiguos de lotes ya borrados`
      );
      showToast('Registros antiguos de lotes eliminados purgados de Firebase');
    } catch {
      showToast('Error al limpiar registros antiguos', 'error');
    }
  };

  const calcularMetricas = (loteTargetId = null) => {
    const lotesFiltrados = loteTargetId ? lotes.filter((l) => l.id === loteTargetId) : lotes;
    const prodsFiltrados = loteTargetId
      ? activeProductos.filter((p) => p.loteId === loteTargetId)
      : activeProductos;
    const ventasFiltradas = loteTargetId
      ? activeVentas.filter((v) => v.loteId === loteTargetId)
      : activeVentas;

    const costePrendas = prodsFiltrados.reduce(
      (acc, p) => acc + safeNum(p.precioCompra) * safeNum(p.unidadesCompradas),
      0
    );
    const totalDestacados = lotesFiltrados.reduce(
      (acc, l) => acc + safeNum(l.gastoDestacados),
      0
    );
    const totalEnvio = lotesFiltrados.reduce((acc, l) => acc + safeNum(l.gastoEnvio), 0);
    const inversionTotal = costePrendas + totalDestacados + totalEnvio;

    const udsCompradas = prodsFiltrados.reduce(
      (acc, p) => acc + safeNum(p.unidadesCompradas),
      0
    );
    const udsVendidas = prodsFiltrados.reduce(
      (acc, p) => acc + safeNum(p.unidadesVendidas),
      0
    );
    const stockDisponible = Math.max(0, udsCompradas - udsVendidas);

    const valorStockRestante = prodsFiltrados.reduce((acc, p) => {
      const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
      return acc + disp * safeNum(p.precioVentaObjetivo);
    }, 0);

    const cajaRealHoy = ventasFiltradas.reduce(
      (acc, v) => acc + safeNum(v.precioVentaReal),
      0
    );
    const facturacionEsperada = cajaRealHoy + valorStockRestante;

    const limpioBolsilloHoy = Math.max(0, cajaRealHoy - inversionTotal);
    const beneficioNetoEsperado = facturacionEsperada - inversionTotal;
    const faltaParaCubrir = Math.max(0, inversionTotal - cajaRealHoy);

    return {
      costePrendas,
      totalDestacados,
      totalEnvio,
      inversionTotal,
      udsCompradas,
      udsVendidas,
      stockDisponible,
      facturacionEsperada,
      cajaRealHoy,
      limpioBolsilloHoy,
      beneficioNetoEsperado,
      faltaParaCubrir,
      porcentajeRecuperacion:
        inversionTotal > 0 ? Math.min(100, (cajaRealHoy / inversionTotal) * 100) : 0
    };
  };

  const globalMetrics = useMemo(
    () => calcularMetricas(null),
    [lotes, activeProductos, activeVentas]
  );
  const loteMetrics = useMemo(
    () => (selectedLoteId ? calcularMetricas(selectedLoteId) : null),
    [selectedLoteId, lotes, activeProductos, activeVentas]
  );

  // Contadores y lista filtrada por creador de lote
  const loteCreatorCounts = useMemo(() => {
    return {
      ALL: lotes.length,
      Miguel: lotes.filter((l) => l.creadoPor === 'Miguel').length,
      Esteban: lotes.filter((l) => l.creadoPor === 'Esteban').length
    };
  }, [lotes]);

  const filteredLotes = useMemo(() => {
    if (loteCreatorFilter === 'ALL') return lotes;
    return lotes.filter((l) => l.creadoPor === loteCreatorFilter);
  }, [lotes, loteCreatorFilter]);

  // Multicuentas enriquecidas con métricas DAC7 (solo ventas activas válidas)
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

  // Gráficas del Dashboard (usando exclusivamente activeVentas y activeProductos)
  const chartEvolucion = useMemo(() => {
    const grouped = {};
    [...activeVentas].reverse().forEach((v) => {
      const dia = v.fecha || 'Hoy';
      if (!grouped[dia]) grouped[dia] = { fecha: dia, ingresos: 0, beneficio: 0 };
      grouped[dia].ingresos += safeNum(v.precioVentaReal);
      grouped[dia].beneficio += safeNum(v.beneficioBruto);
    });
    return Object.values(grouped);
  }, [activeVentas]);

  const chartTopProductos = useMemo(() => {
    return [...activeProductos]
      .map((p) => {
        const ben =
          safeNum(p.ingresadoReal) - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);
        return {
          nombre: p.nombre.length > 16 ? p.nombre.slice(0, 15) + '…' : p.nombre,
          ingresos: safeNum(p.ingresadoReal),
          beneficio: Math.max(0, ben),
          vendidas: safeNum(p.unidadesVendidas)
        };
      })
      .filter((p) => p.vendidas > 0)
      .sort((a, b) => b.ingresos - a.ingresos)
      .slice(0, 6);
  }, [activeProductos]);

  const chartDAC7 = useMemo(() => {
    return cuentasConDAC7
      .filter((c) => c.estado !== 'Sin crear')
      .map((c) => ({
        cuenta: c.usuarioVinted ? `@${c.usuarioVinted}` : c.dispositivo || 'Cuenta',
        facturado: c.eurosCuenta,
        ventas: c.numVentas,
        nivel: c.nivel
      }));
  }, [cuentasConDAC7]);

  // Exportar Reporte Completo a Excel (.CSV UTF-8 BOM con autoría de Lote y Producto)
  const exportarExcelCSV = () => {
    const headers = [
      'Lote',
      'Lote Creado Por',
      'Producto',
      'Añadido Por',
      'Uds Compradas',
      'Uds Vendidas',
      'Stock Disponible',
      'Compra Ud (€)',
      'Venta Objetivo (€)',
      'Ingresado Real (€)',
      'Margen Acumulado (€)'
    ];
    const rows = activeProductos.map((p) => {
      const loteObj = lotes.find((l) => l.id === p.loteId);
      const loteNom = loteObj?.nombre || 'Sin lote';
      const loteAutor = loteObj?.creadoPor || 'Conjunto';
      const disp = Math.max(0, safeNum(p.unidadesCompradas) - safeNum(p.unidadesVendidas));
      const ben =
        safeNum(p.ingresadoReal) - safeNum(p.precioCompra) * safeNum(p.unidadesVendidas);
      return [
        `"${loteNom.replace(/"/g, '""')}"`,
        `"${loteAutor}"`,
        `"${(p.nombre || '').replace(/"/g, '""')}"`,
        `"${p.creadoPor || 'Conjunto'}"`,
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
    a.download = `Vinted_Pro_5050_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    registrarLog('Exportar Excel', 'Descargó informe completo CSV');
    showToast('Archivo Excel (.CSV) descargado');
  };

  // ==========================================================================
  // TOKENS VISUALES: MODO OSCURO OBSIDIANA FUTURISTA + MODO CLARO CRISTAL
  // ==========================================================================
  const theme = {
    bg: darkMode ? 'bg-[#07090d] text-zinc-100' : 'bg-[#f3f6fa] text-slate-900',
    header: darkMode
      ? 'bg-[#090c12]/80 border-white/[0.07] backdrop-blur-xl'
      : 'bg-white/85 border-slate-200/90 backdrop-blur-xl shadow-sm',
    card: darkMode
      ? 'bg-[#0f131a]/85 border-white/[0.07] backdrop-blur-xl shadow-xl shadow-black/25'
      : 'bg-white/95 border-slate-200/90 backdrop-blur-xl shadow-sm',
    cardInteractive: darkMode
      ? 'bg-[#0f131a]/85 border-white/[0.07] hover:border-[#00b6bd]/55 hover:shadow-[0_0_28px_-8px_rgba(0,182,189,0.28)]'
      : 'bg-white border-slate-200 hover:border-[#00b6bd] hover:shadow-md',
    subtle: darkMode
      ? 'bg-[#141923]/90 border-white/[0.06]'
      : 'bg-slate-100/85 border-slate-200/80',
    input: darkMode
      ? 'bg-[#0a0d13] border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:border-[#00b6bd] focus:ring-2 focus:ring-[#00b6bd]/20'
      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#00b6bd] focus:ring-2 focus:ring-[#00b6bd]/20',
    muted: darkMode ? 'text-zinc-400' : 'text-slate-500',
    divider: darkMode ? 'border-white/[0.07]' : 'border-slate-200',
    chartGrid: darkMode ? '#1e2430' : '#e2e8f0',
    chartTooltipBg: darkMode ? '#0f131a' : '#ffffff',
    chartTooltipBorder: darkMode ? '#262f3f' : '#cbd5e1'
  };

  const hasDacAlert = cuentasConDAC7.some((c) => c.nivel === 'red' || c.nivel === 'amber');
  const totalOrphansCount = orphanVentas.length + orphanProductos.length;

  const futuristicStyles = (
    <style>{`
      @keyframes vcFadeUp {
        from { opacity: 0; transform: translateY(10px) scale(0.992); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes vcShake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-8px); }
        40% { transform: translateX(8px); }
        60% { transform: translateX(-5px); }
        80% { transform: translateX(5px); }
      }
      @keyframes vcAura {
        0%, 100% { transform: translate(0px, 0px) scale(1); opacity: 0.45; }
        50% { transform: translate(18px, -14px) scale(1.08); opacity: 0.7; }
      }
      .vc-animate-in {
        animation: vcFadeUp 0.34s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .vc-shake {
        animation: vcShake 0.42s ease-in-out;
      }
      .vc-aura-slow {
        animation: vcAura 9s ease-in-out infinite;
      }
      .vc-grid-bg {
        background-size: 36px 36px;
        background-image: linear-gradient(to right, rgba(0, 182, 189, 0.045) 1px, transparent 1px),
                          linear-gradient(to bottom, rgba(0, 182, 189, 0.045) 1px, transparent 1px);
      }
    `}</style>
  );

  // ==========================================================================
  // PORTAL DE ACCESO DE SEGURIDAD DUAL (ESTEBAN & MIGUEL)
  // ==========================================================================
  if (!authenticatedAdmin) {
    return (
      <div
        className={`min-h-screen relative overflow-hidden flex items-center justify-center p-4 transition-colors duration-300 ${theme.bg} vc-grid-bg`}
      >
        {futuristicStyles}

        <div className="pointer-events-none fixed -top-32 -left-24 w-96 h-96 rounded-full bg-[#00b6bd]/20 blur-[120px] vc-aura-slow" />
        <div className="pointer-events-none fixed -bottom-32 -right-24 w-96 h-96 rounded-full bg-emerald-500/15 blur-[130px] vc-aura-slow" />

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
          className={`w-full max-w-md rounded-3xl border p-7 sm:p-9 relative z-10 vc-animate-in ${
            loginShake ? 'vc-shake' : ''
          } ${theme.card}`}
        >
          <div className="flex flex-col items-center text-center mb-7">
            <div className="relative mb-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#00b6bd] to-emerald-400 flex items-center justify-center text-[#07090d] font-black text-2xl shadow-[0_0_30px_rgba(0,182,189,0.45)]">
                V
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#07090d] flex items-center justify-center border border-[#00b6bd]/50">
                <Lock size={11} className="text-[#00b6bd]" />
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#00b6bd]/10 text-[#00b6bd] border border-[#00b6bd]/25 mb-2.5">
              <ShieldCheck size={12} /> Acceso Privado de Socios
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight">
              VINTED CONTROL <span className="text-[#00b6bd]">// 50-50</span>
            </h1>
            <p className={`text-xs mt-1 ${theme.muted}`}>
              Base de datos conjunta en tiempo real · Miguel & Esteban
            </p>
          </div>

          {/* Selección rápida de socio */}
          <div className="grid grid-cols-2 gap-2.5 mb-5">
            {[
              { id: 'miguel', label: 'Socio: Miguel', accent: 'cyan' },
              { id: 'esteban', label: 'Socio: Esteban', accent: 'emerald' }
            ].map((p) => {
              const selected = loginUsername.trim().toLowerCase() === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setLoginUsername(p.id);
                    setLoginError('');
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    selected
                      ? p.accent === 'cyan'
                        ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.2)]'
                        : 'bg-emerald-500/15 border-emerald-400 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                      : `${theme.subtle} ${theme.muted} hover:text-current`
                  }`}
                >
                  <UserCheck size={14} />
                  {p.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handlePartnerLogin} className="space-y-4">
            <div>
              <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${theme.muted}`}>
                Usuario de Socio
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                placeholder="miguel o esteban"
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
                Clave de Seguridad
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

            <label className="flex items-center justify-between text-xs cursor-pointer select-none pt-0.5">
              <span className={`flex items-center gap-2 ${theme.muted}`}>
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="rounded accent-[#00b6bd] w-3.5 h-3.5"
                />
                Recordar mi sesión en este dispositivo
              </span>
            </label>

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-[#00d1b2] hover:brightness-110 text-[#07090d] font-extrabold text-sm tracking-wide shadow-[0_0_25px_rgba(0,182,189,0.35)] transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <KeyRound size={16} />
              Entrar al Panel 50/50
            </button>
          </form>

          <div className={`mt-6 pt-4 border-t ${theme.divider} flex items-center justify-between text-[11px] ${theme.muted}`}>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  fbError ? 'bg-amber-400' : syncReady ? 'bg-emerald-400 animate-pulse' : 'bg-cyan-400'
                }`}
              />
              {fbError ? 'Aviso Firebase' : 'Cloud DB vinted-2422a Online'}
            </span>
            <span>Sincronización Tiempo Real</span>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // PANEL PRINCIPAL DESBLOQUEADO (MIGUEL / ESTEBAN)
  // ==========================================================================
  const navItems = [
    { id: 'lotes', label: 'Lotes y Stock', icon: FolderKanban },
    { id: 'dashboard', label: 'Gráficas y Caja', icon: LayoutDashboard },
    { id: 'cuentas', label: 'Multicuentas', icon: Smartphone, alert: hasDacAlert },
    { id: 'admin', label: 'Admin y Seguridad', icon: ShieldCheck, alert: totalOrphansCount > 0 }
  ];

  const isMiguelLogged = authenticatedAdmin === 'Miguel';

  return (
    <div className={`min-h-screen relative pb-20 md:pb-10 transition-colors duration-300 ${theme.bg} vc-grid-bg`}>
      {futuristicStyles}

      {darkMode && (
        <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[680px] h-40 bg-[#00b6bd]/10 blur-[110px] z-0" />
      )}

      {/* NOTIFICACIÓN TOAST FLOTANTE */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-5 z-50 px-4 py-3 rounded-2xl border backdrop-blur-xl text-xs font-bold shadow-2xl flex items-center gap-2.5 vc-animate-in ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : 'bg-[#0f131a]/95 border-[#00b6bd]/45 text-white'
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

      {/* CABECERA SUPERIOR STICKY */}
      <header className={`sticky top-0 z-30 border-b ${theme.header}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            onClick={() => {
              setActiveTab('lotes');
              setSelectedLoteId(null);
            }}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00b6bd] to-emerald-400 flex items-center justify-center text-[#07090d] font-black text-base shadow-[0_0_20px_rgba(0,182,189,0.35)] group-hover:scale-105 transition-transform">
              V
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight">
                  VINTED CONTROL <span className="text-[#00b6bd]">// 50-50</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  SYNC
                </span>
              </div>
              <p className={`text-[11px] leading-none mt-0.5 ${theme.muted}`}>
                Base de datos compartida en vivo
              </p>
            </div>
          </button>

          {/* Navegación Desktop */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl border border-white/[0.05] bg-black/10">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#00b6bd] text-[#07090d] shadow-[0_0_18px_rgba(0,182,189,0.4)]'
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

          {/* Insignia del Socio Autenticado + Tema + Logout */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isMiguelLogged
                  ? 'bg-cyan-500/10 border-cyan-400/30 text-cyan-300'
                  : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
              }`}
              title={`Sesión activa como ${authenticatedAdmin}`}
            >
              <span
                className={`w-5 h-5 rounded-lg flex items-center justify-center font-black text-[11px] ${
                  isMiguelLogged
                    ? 'bg-cyan-400 text-[#061014]'
                    : 'bg-emerald-400 text-[#06140e]'
                }`}
              >
                {authenticatedAdmin[0]}
              </span>
              <span className="hidden sm:inline">{authenticatedAdmin}</span>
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
              onClick={handlePartnerLogout}
              className={`p-2 rounded-xl border transition cursor-pointer ${theme.subtle} text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/40`}
              title="Cerrar y bloquear sesión"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* ALERTA DE CONEXIÓN FIREBASE SI FALLA ALGUNA REGLA */}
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
            PESTAÑA 1A: VISTA CONJUNTA DE LOTES CON AUTORÍA Y FILTROS
           ================================================================== */}
        {activeTab === 'lotes' && !selectedLote && (
          <div key="lotes-overview" className="space-y-6 vc-animate-in">
            {/* Barra superior de resumen conjunto 50/50 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-4 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Lotes Conjuntos
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">{lotes.length}</p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {globalMetrics.stockDisponible} prendas disponibles
                </span>
              </div>
              <div className={`p-4 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Invertido Global
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">
                  {fmt(globalMetrics.inversionTotal)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {fmt(globalMetrics.inversionTotal / 2)} por socio (50/50)
                </span>
              </div>
              <div className={`p-4 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Caja Ingresada Hoy
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-[#00b6bd]">
                  {fmt(globalMetrics.cajaRealHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {globalMetrics.udsVendidas} ventas en lotes activos
                </span>
              </div>
              <div className={`p-4 rounded-2xl border ${theme.card}`}>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.muted}`}>
                  Limpio 50/50 Hoy
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-emerald-400">
                  {fmt(globalMetrics.limpioBolsilloHoy / 2)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>Neto libre para cada socio</span>
              </div>
            </div>

            {/* Crear Nuevo Espacio de Lote (Etiquetado automáticamente con el socio conectado) */}
            <div className={`p-5 sm:p-6 rounded-2xl border ${theme.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  <Sparkles size={14} /> Crear Nuevo Espacio de Lote Conjunto
                </div>
                <PartnerBadge partner={authenticatedAdmin} prefix="Se registrará como creado por" />
              </div>

              <form onSubmit={crearLote} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Ej: Lote #1 Zapatillas Running Invierno..."
                  value={nuevoLoteNombre}
                  onChange={(e) => setNuevoLoteNombre(e.target.value)}
                  className={`flex-1 px-4 py-3 rounded-xl border text-sm outline-none transition ${theme.input}`}
                />
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#00b6bd] to-[#00d1b2] hover:brightness-110 text-[#07090d] font-extrabold text-sm shadow-[0_0_20px_rgba(0,182,189,0.28)] transition-all cursor-pointer"
                >
                  <Plus size={18} strokeWidth={2.5} /> Crear Lote y Entrar
                </button>
              </form>
            </div>

            {/* Barra de Filtro por Creador del Lote */}
            {lotes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Filter size={14} className="text-[#00b6bd]" />
                  <span className={theme.muted}>Mostrar lotes:</span>
                </div>
                <div className={`flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl border ${theme.card}`}>
                  {[
                    { id: 'ALL', label: 'Todos los lotes', count: loteCreatorCounts.ALL },
                    { id: 'Miguel', label: 'Creados por Miguel', count: loteCreatorCounts.Miguel },
                    { id: 'Esteban', label: 'Creados por Esteban', count: loteCreatorCounts.Esteban }
                  ].map((pill) => {
                    const active = loteCreatorFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        onClick={() => setLoteCreatorFilter(pill.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-[#00b6bd] text-[#07090d] shadow-sm'
                            : `${theme.muted} hover:text-current`
                        }`}
                      >
                        <span>{pill.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                            active ? 'bg-black/20 text-[#07090d]' : theme.subtle
                          }`}
                        >
                          {pill.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Cuadrícula de Lotes */}
            {lotes.length === 0 ? (
              <div className={`p-14 rounded-3xl border text-center ${theme.card}`}>
                <div className="w-14 h-14 rounded-2xl bg-[#00b6bd]/10 border border-[#00b6bd]/25 flex items-center justify-center mx-auto mb-4">
                  <ShoppingBag size={28} className="text-[#00b6bd]" />
                </div>
                <p className="font-bold text-base">Todavía no hay espacios de lote creados</p>
                <p className={`text-xs mt-1 max-w-md mx-auto ${theme.muted}`}>
                  Todos los lotes van a la cuenta común 50/50, e indicarán automáticamente en su tarjeta si los ha creado Miguel o Esteban.
                </p>
              </div>
            ) : filteredLotes.length === 0 ? (
              <div className={`p-10 rounded-3xl border text-center ${theme.card}`}>
                <p className="font-bold text-sm">
                  No hay lotes registrados bajo el filtro &ldquo;Creados por {loteCreatorFilter}&rdquo;
                </p>
                <button
                  onClick={() => setLoteCreatorFilter('ALL')}
                  className="mt-3 px-4 py-2 rounded-xl bg-[#00b6bd] text-[#07090d] text-xs font-extrabold cursor-pointer"
                >
                  Ver todos los lotes
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredLotes.map((lote) => {
                  const m = calcularMetricas(lote.id);
                  return (
                    <div
                      key={lote.id}
                      onClick={() => setSelectedLoteId(lote.id)}
                      className={`p-5 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 group ${theme.cardInteractive}`}
                    >
                      <div className="space-y-2.5">
                        {/* Etiqueta superior de quién creó el lote + fecha + borrar */}
                        <div className="flex items-center justify-between gap-2">
                          <PartnerBadge partner={lote.creadoPor} prefix="Creado por" />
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
                            Stock conjunto: <strong className="text-current">{m.stockDisponible}</strong> disp. de{' '}
                            {m.udsCompradas} uds
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className={`p-3 rounded-xl border ${theme.subtle}`}>
                          <span className={theme.muted}>Invertido Lote</span>
                          <p className="font-extrabold text-sm mt-0.5 tabular-nums">
                            {fmt(m.inversionTotal)}
                          </p>
                        </div>
                        <div className={`p-3 rounded-xl border ${theme.subtle}`}>
                          <span className={theme.muted}>Ingresado Hoy</span>
                          <p className="font-extrabold text-sm mt-0.5 tabular-nums text-[#00b6bd]">
                            {fmt(m.cajaRealHoy)}
                          </p>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className={theme.muted}>Break-Even 50/50</span>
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
            PESTAÑA 1B: DENTRO DEL ESPACIO DE UN LOTE CONCRETO
           ================================================================== */}
        {activeTab === 'lotes' && selectedLote && loteMetrics && (
          <div key={`lote-${selectedLote.id}`} className="space-y-5 vc-animate-in">
            {/* Cabecera del lote con insignia de creador y selector para reasignar autoría */}
            <div className={`p-4 rounded-2xl border ${theme.card} flex flex-wrap items-center justify-between gap-3`}>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setSelectedLoteId(null)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${theme.subtle} hover:border-[#00b6bd]`}
                >
                  <ArrowLeft size={15} /> Volver a Lotes
                </button>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                      {selectedLote.nombre}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#00b6bd]/15 text-[#00b6bd] border border-[#00b6bd]/30">
                      {loteMetrics.stockDisponible} disp.
                    </span>
                  </div>
                  <p className={`text-[11px] mt-0.5 ${theme.muted}`}>
                    Contabilidad conjunta 50/50 · Creado el{' '}
                    {formatDateShort(selectedLote.createdAt, selectedLote.fechaCreacion)}
                  </p>
                </div>
              </div>

              {/* Autoría visible + selector rápido por si quieren cambiar/asignar Miguel o Esteban */}
              <div className="flex flex-wrap items-center gap-2">
                <PartnerBadge partner={selectedLote.creadoPor} prefix="Lote creado por" />
                <select
                  value={selectedLote.creadoPor || ''}
                  onChange={(e) => cambiarCreadorLote(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold outline-none cursor-pointer ${theme.input}`}
                  title="Asignar o cambiar quién creó este lote"
                >
                  <option value="" disabled>
                    Asignar socio...
                  </option>
                  <option value="Miguel">Autor: Miguel</option>
                  <option value="Esteban">Autor: Esteban</option>
                </select>
              </div>
            </div>

            {/* 3 Tarjetas Superiores del Lote */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* 1. Inversión y Caja */}
              <div className={`p-5 rounded-2xl border ${theme.card} space-y-2.5`}>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  Inversión y Caja del Lote
                </span>
                <div className="flex justify-between text-xs">
                  <span className={theme.muted}>Coste Prendas ({loteMetrics.udsCompradas} uds):</span>
                  <span className="font-bold tabular-nums">{fmt(loteMetrics.costePrendas)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className={theme.muted}>Destacados + Envío Lote:</span>
                  <span className="font-bold tabular-nums">
                    {fmt(loteMetrics.totalDestacados + loteMetrics.totalEnvio)}
                  </span>
                </div>
                <div className={`flex justify-between text-sm font-extrabold pt-2 border-t ${theme.divider}`}>
                  <span>Inversión Total (Reinvertir):</span>
                  <span className="tabular-nums">{fmt(loteMetrics.inversionTotal)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#00b6bd]">
                  <span>Caja Real Hoy ({loteMetrics.udsVendidas} vend.):</span>
                  <span className="tabular-nums">{fmt(loteMetrics.cajaRealHoy)}</span>
                </div>
              </div>

              {/* 2. Reparto Exacto 50/50 Conjunto */}
              <div className={`p-5 rounded-2xl border ${theme.card} space-y-2.5`}>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                  Reparto Conjunto 50 / 50
                </span>
                <div className="flex justify-between text-xs">
                  <span className={theme.muted}>Guardar Reinversión (50% c/u):</span>
                  <span className="font-bold tabular-nums">
                    {fmt(loteMetrics.inversionTotal / 2)} c/u
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className={theme.muted}>Beneficio Esperado (100% vendido):</span>
                  <span className="font-bold tabular-nums">
                    {fmt(loteMetrics.beneficioNetoEsperado / 2)} c/u
                  </span>
                </div>
                <div
                  className={`flex justify-between text-sm font-extrabold pt-2 border-t ${theme.divider} text-emerald-400`}
                >
                  <span>Limpio al Bolsillo Hoy:</span>
                  <span className="tabular-nums">{fmt(loteMetrics.limpioBolsilloHoy / 2)} c/u</span>
                </div>
                <p className={`text-[11px] leading-relaxed ${theme.muted}`}>
                  {loteMetrics.faltaParaCubrir > 0
                    ? `Faltan ${fmt(loteMetrics.faltaParaCubrir)} para recuperar el 100% de lo invertido en este lote.`
                    : '¡Inversión 100% cubierta! Cada venta nueva entra limpia 50/50.'}
                </p>
              </div>

              {/* 3. Apartado General de Destacados y Envío */}
              <div className={`p-5 rounded-2xl border ${theme.card} space-y-3`}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                    <Sparkles size={14} /> Gasto General en Destacar y Envío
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
                  className="w-full py-2.5 rounded-xl bg-[#00b6bd] hover:bg-[#00a2a8] text-[#07090d] font-extrabold text-xs transition cursor-pointer"
                >
                  Guardar Gastos del Lote
                </button>
              </div>
            </div>

            {/* Barra Rápida para Añadir Producto */}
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
                  placeholder="Ej: Nike Vomero 18 / Hoka Clifton..."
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
                  Coste Ud. (€) *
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
                  placeholder="80,00"
                  value={prodForm.precioVenta}
                  onChange={(e) => setProdForm({ ...prodForm, precioVenta: e.target.value })}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.input}`}
                />
              </div>

              <div className="lg:col-span-1">
                <button
                  type="submit"
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#00b6bd] to-[#00d1b2] hover:brightness-110 text-[#07090d] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <Plus size={16} strokeWidth={2.5} /> Añadir
                </button>
              </div>
            </form>

            {/* Tabla Compacta Estilo Excel Pro */}
            <div className={`rounded-2xl border ${theme.card} overflow-hidden`}>
              <div className={`p-3.5 border-b ${theme.divider} flex flex-wrap items-center justify-between gap-2`}>
                <div className="relative flex-1 max-w-xs">
                  <Search
                    size={14}
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.muted}`}
                  />
                  <input
                    type="text"
                    placeholder="Filtrar prenda en este lote..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${theme.input}`}
                  />
                </div>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  {activeProductos.filter((p) => p.loteId === selectedLote.id).length} modelos en stock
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
                                <div>
                                  <p className="font-bold text-sm leading-tight">{prod.nombre}</p>
                                  {prod.creadoPor && (
                                    <div className="mt-1">
                                      <PartnerBadge
                                        partner={prod.creadoPor}
                                        prefix="+ por"
                                        compact
                                      />
                                    </div>
                                  )}
                                </div>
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
                                      ? 'bg-[#00b6bd] hover:bg-[#00a0a6] text-[#07090d] shadow-sm'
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

            {/* Historial de Ventas Cerradas en este Lote */}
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
                          <PartnerBadge
                            partner={v.creadoPor || v.admin}
                            prefix="Registrada por"
                            compact
                          />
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
            PESTAÑA 2: GRÁFICAS Y CAJA GLOBAL (SIN VENTAS HUÉRFANAS)
           ================================================================== */}
        {activeTab === 'dashboard' && (
          <div key="dashboard-tab" className="space-y-6 vc-animate-in">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  Inversión Total Acumulada
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums">
                  {fmt(globalMetrics.inversionTotal)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Prendas + Destacados + Envíos
                </span>
              </div>

              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  Caja Real Ingresada
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-[#00b6bd]">
                  {fmt(globalMetrics.cajaRealHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  {globalMetrics.udsVendidas} de {globalMetrics.udsCompradas} uds vendidas
                </span>
              </div>

              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  Limpio al Bolsillo Total
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-emerald-400">
                  {fmt(globalMetrics.limpioBolsilloHoy)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Esperado al 100%: {fmt(globalMetrics.beneficioNetoEsperado)}
                </span>
              </div>

              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <span className={`text-xs font-semibold ${theme.muted}`}>
                  50% Esteban · 50% Miguel
                </span>
                <p className="text-2xl font-extrabold mt-1 tabular-nums text-emerald-400">
                  {fmt(globalMetrics.limpioBolsilloHoy / 2)}
                </p>
                <span className={`text-[11px] ${theme.muted}`}>
                  Beneficio libre por socio hoy
                </span>
              </div>
            </div>

            {/* Barra Global Animada de Recuperación Break-Even */}
            <div className={`p-6 rounded-2xl border ${theme.card} space-y-3`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <TrendingUp size={15} /> Punto de Equilibrio Global (Break-Even)
                  </span>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Progreso de caja real conjunta frente a toda la inversión acumulada de los lotes activos
                  </p>
                </div>
                <span className="text-sm font-extrabold tabular-nums">
                  {fmt(globalMetrics.cajaRealHoy)} / {fmt(globalMetrics.inversionTotal)} (
                  <span className="text-[#00b6bd]">
                    {globalMetrics.porcentajeRecuperacion.toFixed(1)}%
                  </span>
                  )
                </span>
              </div>

              <div className="w-full h-3.5 rounded-full bg-zinc-800/80 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00b6bd] to-emerald-400 transition-all duration-700 ease-out"
                  style={{ width: `${globalMetrics.porcentajeRecuperacion}%` }}
                />
              </div>
            </div>

            {/* Gráficas: Evolución Temporal + Top Productos */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] mb-4">
                  Evolución de Ingresos y Margen
                </h3>
                <div className="h-64">
                  {chartEvolucion.length === 0 ? (
                    <div className={`h-full flex items-center justify-center text-xs ${theme.muted}`}>
                      Registra una venta en un lote activo para visualizar la curva temporal.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartEvolucion}>
                        <defs>
                          <linearGradient id="gradCyan" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#00b6bd" stopOpacity={0.38} />
                            <stop offset="95%" stopColor="#00b6bd" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gradEmerald" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme.chartGrid} />
                        <XAxis dataKey="fecha" stroke="#71717a" fontSize={11} />
                        <YAxis stroke="#71717a" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: theme.chartTooltipBg,
                            borderColor: theme.chartTooltipBorder,
                            borderRadius: '12px',
                            fontSize: '12px'
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="ingresos"
                          name="Ingresos (€)"
                          stroke="#00b6bd"
                          strokeWidth={2.5}
                          fill="url(#gradCyan)"
                        />
                        <Area
                          type="monotone"
                          dataKey="beneficio"
                          name="Margen (€)"
                          stroke="#10b981"
                          strokeWidth={2.5}
                          fill="url(#gradEmerald)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className={`p-5 rounded-2xl border ${theme.card}`}>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] mb-4">
                  Ranking de Artículos TOP
                </h3>
                <div className="h-64">
                  {chartTopProductos.length === 0 ? (
                    <div className={`h-full flex items-center justify-center text-xs ${theme.muted}`}>
                      Todavía no hay ventas por modelo para mostrar el ranking.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartTopProductos}>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme.chartGrid} />
                        <XAxis dataKey="nombre" stroke="#71717a" fontSize={11} />
                        <YAxis stroke="#71717a" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: theme.chartTooltipBg,
                            borderColor: theme.chartTooltipBorder,
                            borderRadius: '12px',
                            fontSize: '12px'
                          }}
                        />
                        <Bar
                          dataKey="ingresos"
                          name="Facturado (€)"
                          fill="#00b6bd"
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

            {/* Carga DAC7 por Multicuenta */}
            <div className={`p-5 rounded-2xl border ${theme.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd]">
                    Carga Fiscal DAC7 por Multicuenta Activa
                  </h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Comparativa de facturación acumulada frente al tope anual de 2.000 € / 30 ventas
                  </p>
                </div>
              </div>

              <div className="h-56">
                {chartDAC7.length === 0 ? (
                  <div className={`h-full flex items-center justify-center text-xs ${theme.muted}`}>
                    Añade cuentas en la pestaña Multicuentas para visualizar su carga DAC7.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartDAC7}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.chartGrid} />
                      <XAxis dataKey="cuenta" stroke="#71717a" fontSize={11} />
                      <YAxis stroke="#71717a" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: theme.chartTooltipBg,
                          borderColor: theme.chartTooltipBorder,
                          borderRadius: '12px',
                          fontSize: '12px'
                        }}
                        formatter={(val, _name, item) => [
                          `${fmt(val)} (${item.payload.ventas} ventas)`,
                          'Acumulado'
                        ]}
                      />
                      <Bar dataKey="facturado" radius={[8, 8, 0, 0]}>
                        {chartDAC7.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={
                              entry.nivel === 'red'
                                ? '#f43f5e'
                                : entry.nivel === 'amber'
                                ? '#f59e0b'
                                : entry.nivel === 'pro'
                                ? '#00b6bd'
                                : '#10b981'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================
            PESTAÑA 3: MULTICUENTAS VINTED Y SEMÁFORO DAC7
           ================================================================== */}
        {activeTab === 'cuentas' && (
          <div key="cuentas-tab" className="space-y-5 vc-animate-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">
                  Control de Multicuentas y Semáforo DAC7
                </h2>
                <p className={`text-xs ${theme.muted}`}>
                  Credenciales rápidas en 1 clic, tarjetas SIM y vigilancia automática del límite de 30 ventas / 2.000 €.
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
                    responsable: authenticatedAdmin
                  });
                  setShowCuentaForm(!showCuentaForm);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-[#00d1b2] text-[#07090d] font-extrabold text-xs cursor-pointer shadow-[0_0_18px_rgba(0,182,189,0.3)]"
              >
                <Plus size={16} strokeWidth={2.5} /> Nueva Multicuenta
              </button>
            </div>

            {showCuentaForm && (
              <form
                onSubmit={guardarCuenta}
                className={`p-5 rounded-2xl border ${theme.card} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 vc-animate-in`}
              >
                <input
                  placeholder="Dispositivo (Ej: iPhone / Xiaomi)"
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
                  <option value="Esteban">Responsable: Esteban</option>
                  <option value="Miguel">Responsable: Miguel</option>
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
                    className="px-5 py-2.5 rounded-xl bg-[#00b6bd] text-[#07090d] font-extrabold text-xs cursor-pointer"
                  >
                    {editingCuentaId ? 'Guardar Cambios' : 'Registrar Cuenta'}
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
                  placeholder="Buscar cuenta, dispositivo o socio..."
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
                    <th className="py-3.5 px-4">Dispositivo / Perfil</th>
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
                              <PartnerBadge partner={c.responsable} prefix="" compact />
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
                                    responsable: c.responsable || authenticatedAdmin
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
                                    message: 'Se eliminará esta ficha de multicuenta del listado.',
                                    onConfirm: async () => {
                                      await deleteDoc(doc(db, 'cuentas', c.id));
                                      await registrarLog(
                                        'Eliminar Cuenta',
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
            PESTAÑA 4: ADMIN, SEGURIDAD PERSONAL, LIMPIEZA HUÉRFANAS Y AUDITORÍA
           ================================================================== */}
        {activeTab === 'admin' && (
          <div key="admin-tab" className="space-y-6 vc-animate-in">
            {/* Tarjeta automática de limpieza en 1 clic si hay ventas antiguas de lotes borrados */}
            {totalOrphansCount > 0 && (
              <div className="p-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle size={15} /> Registros antiguos de lotes ya eliminados detectados
                  </span>
                  <p className="text-xs text-amber-200/85">
                    Hay {orphanVentas.length} venta(s) y {orphanProductos.length} artículo(s) antiguos de pruebas borradas anteriormente. Ya no inflan vuestra Caja Real, y puedes purgarlos definitivamente de Firebase en un clic.
                  </p>
                </div>
                <button
                  onClick={limpiarRegistrosHuerfanos}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-xs cursor-pointer transition shrink-0"
                >
                  Limpiar {orphanVentas.length} ventas antiguas de lotes eliminados
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Seguridad Personal del Socio Conectado */}
              <form
                onSubmit={handleUpdatePartnerPassword}
                className={`p-6 rounded-2xl border ${theme.card} space-y-4`}
              >
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <KeyRound size={14} /> Seguridad de Acceso · {authenticatedAdmin}
                  </span>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Actualiza tu contraseña personal de socio (se guarda en `config/security` de Firebase).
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
                  className="px-5 py-2.5 rounded-xl bg-[#00b6bd] hover:bg-[#00a2a8] text-[#07090d] font-extrabold text-xs cursor-pointer transition"
                >
                  Guardar Mi Nueva Contraseña
                </button>
              </form>

              {/* Exportación Excel CSV */}
              <div className={`p-6 rounded-2xl border ${theme.card} flex flex-col justify-between gap-4`}>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <Download size={14} /> Copia Contable en Excel (.CSV)
                  </span>
                  <p className={`text-xs mt-1 leading-relaxed ${theme.muted}`}>
                    Exporta todos los lotes activos indicando qué socio creó cada lote, unidades disponibles, ingresos reales y márgenes listo para abrir en Excel.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <PartnerBadge partner={authenticatedAdmin} prefix="Conectado:" />
                  <button
                    onClick={exportarExcelCSV}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-[#00d1b2] text-[#07090d] font-extrabold text-xs cursor-pointer shadow-[0_0_18px_rgba(0,182,189,0.28)]"
                  >
                    <Download size={15} /> Descargar Excel (.CSV)
                  </button>
                </div>
              </div>
            </div>

            {/* Registro de Auditoría en Vivo */}
            <div className={`p-5 sm:p-6 rounded-2xl border ${theme.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00b6bd] flex items-center gap-1.5">
                    <Activity size={14} /> Auditoría de Actividad en Tiempo Real
                  </h3>
                  <p className={`text-xs mt-0.5 ${theme.muted}`}>
                    Historial conjunto de accesos, creación de lotes, ventas y cambios de Miguel y Esteban
                  </p>
                </div>

                <div className={`flex p-1 rounded-xl border ${theme.subtle}`}>
                  {['ALL', 'Miguel', 'Esteban'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setLogPartnerFilter(f)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        logPartnerFilter === f
                          ? 'bg-[#00b6bd] text-[#07090d]'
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
                          <PartnerBadge partner={l.admin} prefix="" compact />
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
              onClick={() => setActiveTab(t.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold relative cursor-pointer ${
                active ? 'text-[#00b6bd]' : theme.muted
              }`}
            >
              <Icon size={18} />
              <span>{t.id === 'dashboard' ? 'Caja' : t.id === 'admin' ? 'Admin' : t.label.split(' ')[0]}</span>
              {t.alert && (
                <span className="w-2 h-2 rounded-full bg-amber-400 absolute top-0.5 right-6" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ====================================================================
          MODALES INTERACTIVOS (VENTA MANUAL, EDICIÓN, ZOOM FOTO, CONFIRMACIÓN)
         ==================================================================== */}

      {/* MODAL 1: REGISTRAR VENTA REAL */}
      {ventaModalProd && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={confirmarVenta}
            className={`w-full max-w-md p-6 rounded-3xl border space-y-4 vc-animate-in ${theme.card}`}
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
                  Coste ud: {fmt(ventaModalProd.precioCompra)} · Objetivo:{' '}
                  {fmt(ventaModalProd.precioVentaObjetivo)}
                </p>
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${theme.muted}`}>
                Precio final cerrado en Vinted (€)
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
                Cuenta de Vinted utilizada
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
                      {c.dispositivo} (@{c.usuarioVinted || 'sin_user'}) ·{' '}
                      {c.tipo === 'Particular'
                        ? `${c.numVentas}/30 ventas (${fmt(c.eurosCuenta)})`
                        : 'Vinted Pro'}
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
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#00b6bd] to-[#00d1b2] text-[#07090d] font-extrabold text-xs cursor-pointer"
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
            className={`w-full max-w-md p-6 rounded-3xl border space-y-3.5 vc-animate-in ${theme.card}`}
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
                className="px-5 py-2.5 rounded-xl bg-[#00b6bd] text-[#07090d] font-extrabold text-xs cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: VISTA AMPLIADA DE FOTO */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-w-sm w-full rounded-3xl border p-4 space-y-3 vc-animate-in ${theme.card}`}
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

      {/* MODAL 4: CONFIRMACIÓN ELEGANTE */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 space-y-4 vc-animate-in ${theme.card}`}>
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
