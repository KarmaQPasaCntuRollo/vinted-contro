import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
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
} from 'recharts';

// --- CONFIGURACIÓN FIREBASE (Proyecto vinted-2422a) ---
const firebaseConfig = {
  apiKey: 'AIzaSyDpaDFsG0slekmBfpAUP6HIuQSrzwvzBwo',
  authDomain: 'vinted-2422a.firebaseapp.com',
  projectId: 'vinted-2422a',
  storageBucket: 'vinted-2422a.firebasestorage.app',
  messagingSenderId: '862622813674',
  appId: '1:862622813674:web:55663ff6a328c5ff1ef693',
  measurementId: 'G-XDS120RGBG',
};

const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const auth = getAuth(app);
const db = getFirestore(app);

// Utilidad para comprimir foto de producto al subirla desde PC o móvil
const compressImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 280;
        let width = img.width;
        let height = img.height;
        if (width > height && width > MAX_SIZE) {
          height *= MAX_SIZE / width;
          width = MAX_SIZE;
        } else if (height > MAX_SIZE) {
          width *= MAX_SIZE / height;
          height = MAX_SIZE;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const fmt = (num) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(
    Number(num) || 0
  );

export default function App() {
  // Estados de conexión y navegación
  const [user, setUser] = useState(null);
  const [fbError, setFbError] = useState('');
  const [darkMode, setDarkMode] = useState(true);
  const [activeAdmin, setActiveAdmin] = useState('Esteban');
  const [activeTab, setActiveTab] = useState('lotes');
  const [selectedLoteId, setSelectedLoteId] = useState(null);

  // Colecciones en tiempo real
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [logs, setLogs] = useState([]);

  // Formularios Lotes y Productos
  const [nuevoLoteNombre, setNuevoLoteNombre] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [prodForm, setProdForm] = useState({
    nombre: '',
    foto: '',
    unidadesCompradas: '',
    precioCompra: '',
    precioVenta: '',
  });

  // Edición gastos generales del lote (Destacados y Envío)
  const [gastoDestacadosInput, setGastoDestacadosInput] = useState('');
  const [gastoEnvioInput, setGastoEnvioInput] = useState('');

  // Modal de Venta Manual
  const [ventaModalProd, setVentaModalProd] = useState(null);
  const [precioVentaReal, setPrecioVentaReal] = useState('');
  const [cuentaVentaId, setCuentaVentaId] = useState('');

  // Modal Editar Producto
  const [editProdModal, setEditProdModal] = useState(null);

  // Formulario Multicuentas
  const [showCuentaForm, setShowCuentaForm] = useState(false);
  const [editingCuentaId, setEditingCuentaId] = useState(null);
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
    responsable: 'Esteban',
  });
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [copiedKey, setCopiedKey] = useState('');

  // Autenticación anónima en Firebase
  const initConnection = async () => {
    setFbError('');
    try {
      await signInAnonymously(auth);
    } catch (err) {
      setFbError(
        `Falta activar Authentication (Anónimo) en Firebase Console (${err.code}).`
      );
    }
  };

  useEffect(() => {
    initConnection();
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // Suscripción en tiempo real a Firestore
  useEffect(() => {
    if (!user) return;
    const handleErr = (err) => {
      setFbError(`Revisa las Reglas de Firestore Database (${err.code}).`);
    };

    const unsubLotes = onSnapshot(
      collection(db, 'lotes'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setLotes(data);
      },
      handleErr
    );

    const unsubProds = onSnapshot(
      collection(db, 'productos'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setProductos(data);
      },
      handleErr
    );

    const unsubVentas = onSnapshot(
      collection(db, 'ventas'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (b.fechaMs || 0) - (a.fechaMs || 0));
        setVentas(data);
      },
      handleErr
    );

    const unsubCuentas = onSnapshot(
      collection(db, 'cuentas'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setCuentas(data);
      },
      handleErr
    );

    const unsubLogs = onSnapshot(
      collection(db, 'logs'),
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (b.fechaMs || 0) - (a.fechaMs || 0));
        setLogs(data.slice(0, 80));
      },
      handleErr
    );

    return () => {
      unsubLotes();
      unsubProds();
      unsubVentas();
      unsubCuentas();
      unsubLogs();
    };
  }, [user]);

  const selectedLote = useMemo(
    () => lotes.find((l) => l.id === selectedLoteId) || null,
    [lotes, selectedLoteId]
  );

  useEffect(() => {
    if (selectedLote) {
      setGastoDestacadosInput(String(selectedLote.gastoDestacados ?? 0));
      setGastoEnvioInput(String(selectedLote.gastoEnvio ?? 0));
    }
  }, [selectedLoteId, selectedLote?.gastoDestacados, selectedLote?.gastoEnvio]);

  // Función de Auditoría
  const registrarLog = async (accion, detalle) => {
    try {
      await addDoc(collection(db, 'logs'), {
        admin: activeAdmin,
        accion,
        detalle,
        fecha: new Date().toLocaleString('es-ES'),
        fechaMs: Date.now(),
      });
    } catch (e) {
      console.error(e);
    }
  };

  // --- ACCIONES DE LOTES ---
  const crearLote = async (e) => {
    e.preventDefault();
    if (!nuevoLoteNombre.trim()) return;
    const docRef = await addDoc(collection(db, 'lotes'), {
      nombre: nuevoLoteNombre.trim(),
      gastoDestacados: 0,
      gastoEnvio: 0,
      createdAt: Date.now(),
    });
    await registrarLog(
      'Crear Lote',
      `Creó el lote "${nuevoLoteNombre.trim()}"`
    );
    setNuevoLoteNombre('');
    setSelectedLoteId(docRef.id);
  };

  const guardarGastosLote = async () => {
    if (!selectedLote) return;
    const dest = parseFloat(gastoDestacadosInput) || 0;
    const env = parseFloat(gastoEnvioInput) || 0;
    await updateDoc(doc(db, 'lotes', selectedLote.id), {
      gastoDestacados: dest,
      gastoEnvio: env,
    });
    await registrarLog(
      'Gastos Lote',
      `Actualizó gastos de "${selectedLote.nombre}": Destacados ${fmt(
        dest
      )} | Envío ${fmt(env)}`
    );
  };

  const eliminarLote = async (lote) => {
    if (
      !window.confirm(
        `¿Eliminar el lote "${lote.nombre}" y todos sus productos?`
      )
    )
      return;
    const prodsDelLote = productos.filter((p) => p.loteId === lote.id);
    for (const p of prodsDelLote) {
      await deleteDoc(doc(db, 'productos', p.id));
    }
    await deleteDoc(doc(db, 'lotes', lote.id));
    if (selectedLoteId === lote.id) setSelectedLoteId(null);
    await registrarLog('Borrar Lote', `Eliminó el lote "${lote.nombre}"`);
  };

  // --- ACCIONES DE PRODUCTOS ---
  const handleFotoUpload = async (e, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await compressImage(file);
    if (isEdit && editProdModal) {
      setEditProdModal({ ...editProdModal, foto: base64 });
    } else {
      setProdForm({ ...prodForm, foto: base64 });
    }
  };

  const agregarProducto = async (e) => {
    e.preventDefault();
    if (!selectedLote || !prodForm.nombre.trim()) return;
    const uds = parseInt(prodForm.unidadesCompradas, 10) || 1;
    const pCompra = parseFloat(prodForm.precioCompra) || 0;
    const pVenta = parseFloat(prodForm.precioVenta) || 0;

    await addDoc(collection(db, 'productos'), {
      loteId: selectedLote.id,
      nombre: prodForm.nombre.trim(),
      foto: prodForm.foto || '',
      unidadesCompradas: uds,
      unidadesVendidas: 0,
      precioCompra: pCompra,
      precioVentaObjetivo: pVenta,
      ingresadoReal: 0,
      createdAt: Date.now(),
    });

    await registrarLog(
      'Añadir Producto',
      `Añadió ${uds}x "${prodForm.nombre.trim()}" en ${selectedLote.nombre}`
    );

    setProdForm({
      nombre: '',
      foto: '',
      unidadesCompradas: '',
      precioCompra: '',
      precioVenta: '',
    });
  };

  const guardarEdicionProducto = async (e) => {
    e.preventDefault();
    if (!editProdModal) return;
    await updateDoc(doc(db, 'productos', editProdModal.id), {
      nombre: editProdModal.nombre,
      foto: editProdModal.foto || '',
      unidadesCompradas: parseInt(editProdModal.unidadesCompradas, 10) || 0,
      precioCompra: parseFloat(editProdModal.precioCompra) || 0,
      precioVentaObjetivo: parseFloat(editProdModal.precioVentaObjetivo) || 0,
    });
    await registrarLog('Editar Producto', `Editó "${editProdModal.nombre}"`);
    setEditProdModal(null);
  };

  const borrarProducto = async (prod) => {
    if (!window.confirm(`¿Borrar "${prod.nombre}"?`)) return;
    await deleteDoc(doc(db, 'productos', prod.id));
    await registrarLog('Borrar Producto', `Borró "${prod.nombre}"`);
  };

  // --- REGISTRAR VENTA MANUAL ---
  const abrirModalVenta = (prod) => {
    setVentaModalProd(prod);
    setPrecioVentaReal(String(prod.precioVentaObjetivo || ''));
    const primeraActiva = cuentas.find((c) => c.estado === 'Abierta');
    setCuentaVentaId(primeraActiva ? primeraActiva.id : '');
  };

  const confirmarVenta = async (e) => {
    e.preventDefault();
    if (!ventaModalProd) return;
    const precioFinal = parseFloat(precioVentaReal);
    if (isNaN(precioFinal) || precioFinal < 0) return;

    const beneficioUd =
      precioFinal - (Number(ventaModalProd.precioCompra) || 0);
    const cuentaUsada = cuentas.find((c) => c.id === cuentaVentaId);

    await updateDoc(doc(db, 'productos', ventaModalProd.id), {
      unidadesVendidas: (Number(ventaModalProd.unidadesVendidas) || 0) + 1,
      ingresadoReal: (Number(ventaModalProd.ingresadoReal) || 0) + precioFinal,
    });

    await addDoc(collection(db, 'ventas'), {
      productoId: ventaModalProd.id,
      productoNombre: ventaModalProd.nombre,
      loteId: ventaModalProd.loteId,
      precioCompra: Number(ventaModalProd.precioCompra) || 0,
      precioVentaReal: precioFinal,
      beneficioBruto: beneficioUd,
      cuentaId: cuentaUsada ? cuentaUsada.id : '',
      cuentaNombre: cuentaUsada
        ? `${cuentaUsada.usuarioVinted || cuentaUsada.dispositivo}`
        : 'Sin cuenta asignada',
      admin: activeAdmin,
      fecha: new Date().toISOString().split('T')[0],
      fechaHora: new Date().toLocaleString('es-ES'),
      fechaMs: Date.now(),
    });

    await registrarLog(
      'Venta Registrada',
      `Vendió 1x "${ventaModalProd.nombre}" por ${fmt(precioFinal)} (${
        cuentaUsada
          ? cuentaUsada.usuarioVinted || cuentaUsada.dispositivo
          : 'Sin cuenta'
      })`
    );

    setVentaModalProd(null);
  };

  const deshacerVenta = async (venta) => {
    if (
      !window.confirm(
        `¿Anular venta de "${venta.productoNombre}" (${fmt(
          venta.precioVentaReal
        )}) y devolver 1 ud al stock?`
      )
    )
      return;
    const prod = productos.find((p) => p.id === venta.productoId);
    if (prod) {
      await updateDoc(doc(db, 'productos', prod.id), {
        unidadesVendidas: Math.max(0, (Number(prod.unidadesVendidas) || 0) - 1),
        ingresadoReal: Math.max(
          0,
          (Number(prod.ingresadoReal) || 0) -
            (Number(venta.precioVentaReal) || 0)
        ),
      });
    }
    await deleteDoc(doc(db, 'ventas', venta.id));
    await registrarLog(
      'Anular Venta',
      `Anuló venta de "${venta.productoNombre}" (${fmt(venta.precioVentaReal)})`
    );
  };

  // --- MULTICUENTAS ---
  const guardarCuenta = async (e) => {
    e.preventDefault();
    if (editingCuentaId) {
      await updateDoc(doc(db, 'cuentas', editingCuentaId), cuentaForm);
      await registrarLog(
        'Editar Cuenta',
        `Actualizó cuenta ${cuentaForm.usuarioVinted || cuentaForm.dispositivo}`
      );
    } else {
      await addDoc(collection(db, 'cuentas'), {
        ...cuentaForm,
        createdAt: Date.now(),
      });
      await registrarLog(
        'Nueva Cuenta',
        `Registró cuenta ${cuentaForm.usuarioVinted || cuentaForm.dispositivo}`
      );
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
      responsable: 'Esteban',
    });
  };

  const copiarTexto = (key, txt) => {
    navigator.clipboard.writeText(txt || '');
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  // --- CÁLCULOS FINANCIEROS Y MÉTRICAS ---
  const calcularMetricas = (loteTargetId = null) => {
    const lotesFiltrados = loteTargetId
      ? lotes.filter((l) => l.id === loteTargetId)
      : lotes;
    const prodsFiltrados = loteTargetId
      ? productos.filter((p) => p.loteId === loteTargetId)
      : productos;
    const ventasFiltradas = loteTargetId
      ? ventas.filter((v) => v.loteId === loteTargetId)
      : ventas;

    const costePrendas = prodsFiltrados.reduce(
      (acc, p) =>
        acc +
        (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0),
      0
    );
    const totalDestacados = lotesFiltrados.reduce(
      (acc, l) => acc + (Number(l.gastoDestacados) || 0),
      0
    );
    const totalEnvio = lotesFiltrados.reduce(
      (acc, l) => acc + (Number(l.gastoEnvio) || 0),
      0
    );
    const inversionTotal = costePrendas + totalDestacados + totalEnvio;

    const udsCompradas = prodsFiltrados.reduce(
      (acc, p) => acc + (Number(p.unidadesCompradas) || 0),
      0
    );
    const udsVendidas = prodsFiltrados.reduce(
      (acc, p) => acc + (Number(p.unidadesVendidas) || 0),
      0
    );
    const stockDisponible = Math.max(0, udsCompradas - udsVendidas);

    const facturacionEsperada = prodsFiltrados.reduce(
      (acc, p) =>
        acc +
        (Number(p.precioVentaObjetivo) || 0) *
          (Number(p.unidadesCompradas) || 0),
      0
    );
    const cajaRealHoy = ventasFiltradas.reduce(
      (acc, v) => acc + (Number(v.precioVentaReal) || 0),
      0
    );

    // Cuánto de la inversión ya está cubierto y cuánto es beneficio limpio real
    const fondoRecuperado = Math.min(cajaRealHoy, inversionTotal);
    const beneficioNetoRealHoy = cajaRealHoy - inversionTotal;
    const limpioBolsilloHoy = Math.max(0, cajaRealHoy - inversionTotal);
    const beneficioNetoEsperado = facturacionEsperada - inversionTotal;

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
      fondoRecuperado,
      beneficioNetoRealHoy,
      limpioBolsilloHoy,
      beneficioNetoEsperado,
      porcentajeRecuperacion:
        inversionTotal > 0
          ? Math.min(100, (cajaRealHoy / inversionTotal) * 100)
          : 0,
    };
  };

  const globalMetrics = useMemo(
    () => calcularMetricas(null),
    [lotes, productos, ventas]
  );
  const loteMetrics = useMemo(
    () => (selectedLoteId ? calcularMetricas(selectedLoteId) : null),
    [selectedLoteId, lotes, productos, ventas]
  );

  // Datos para Gráficas del Dashboard
  const chartEvolucion = useMemo(() => {
    const grouped = {};
    [...ventas].reverse().forEach((v) => {
      const dia = v.fecha || 'Hoy';
      if (!grouped[dia])
        grouped[dia] = { fecha: dia, ingresos: 0, beneficio: 0 };
      grouped[dia].ingresos += Number(v.precioVentaReal) || 0;
      grouped[dia].beneficio += Number(v.beneficioBruto) || 0;
    });
    return Object.values(grouped);
  }, [ventas]);

  const chartTopProductos = useMemo(() => {
    return [...productos]
      .map((p) => {
        const ben =
          (Number(p.ingresadoReal) || 0) -
          (Number(p.precioCompra) || 0) * (Number(p.unidadesVendidas) || 0);
        return {
          nombre: p.nombre.length > 16 ? p.nombre.slice(0, 16) + '…' : p.nombre,
          ingresos: Number(p.ingresadoReal) || 0,
          beneficio: Math.max(0, ben),
          vendidas: Number(p.unidadesVendidas) || 0,
        };
      })
      .filter((p) => p.vendidas > 0)
      .sort((a, b) => b.ingresos - a.ingresos)
      .slice(0, 6);
  }, [productos]);

  // Exportar CSV compatible con Excel
  const exportarExcelCSV = () => {
    const headers = [
      'Lote',
      'Producto',
      'Uds Compradas',
      'Uds Vendidas',
      'Stock Disponible',
      'Precio Compra Ud',
      'Precio Venta Objetivo',
      'Ingresado Real Total',
    ];
    const rows = productos.map((p) => {
      const loteNom =
        lotes.find((l) => l.id === p.loteId)?.nombre || 'Sin lote';
      const disp =
        (Number(p.unidadesCompradas) || 0) - (Number(p.unidadesVendidas) || 0);
      return [
        `"${loteNom}"`,
        `"${p.nombre}"`,
        p.unidadesCompradas,
        p.unidadesVendidas,
        disp,
        p.precioCompra,
        p.precioVentaObjetivo,
        p.ingresadoReal || 0,
      ].join(';');
    });
    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vinted_Stock_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  // Clases de Tema Oscuro / Claro
  const bgMain = darkMode
    ? 'bg-[#0b0d10] text-zinc-100'
    : 'bg-slate-50 text-slate-900';
  const bgCard = darkMode
    ? 'bg-[#13161b] border-zinc-800/90'
    : 'bg-white border-slate-200 shadow-sm';
  const bgInput = darkMode
    ? 'bg-[#1a1e25] border-zinc-700/80 text-zinc-100 placeholder-zinc-500'
    : 'bg-slate-100 border-slate-300 text-slate-900 placeholder-slate-400';
  const textMuted = darkMode ? 'text-zinc-400' : 'text-slate-500';

  return (
    <div
      className={`min-h-screen ${bgMain} font-sans transition-colors duration-200`}
    >
      {/* BARRA SUPERIOR */}
      <header className={`sticky top-0 z-30 border-b ${bgCard} px-4 py-3`}>
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#00b6bd] flex items-center justify-center text-black font-black text-lg shadow-lg shadow-[#00b6bd]/20">
              V
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight leading-none">
                Vinted Control <span className="text-[#00b6bd]">50/50</span>
              </h1>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                Panel Miguel & Esteban
              </p>
            </div>
          </div>

          {/* NAVEGACIÓN PRINCIPAL */}
          <nav className="flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'lotes', label: 'Lotes y Stock', icon: FolderKanban },
              {
                id: 'dashboard',
                label: 'Gráficas y Caja',
                icon: LayoutDashboard,
              },
              { id: 'cuentas', label: 'Multicuentas', icon: Smartphone },
              { id: 'admin', label: 'Admin', icon: ShieldCheck },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#00b6bd] text-black shadow-sm'
                      : `${textMuted} hover:text-current`
                  }`}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* SELECTOR SOCIO ACTIVO + TEMA */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center rounded-lg p-0.5 border ${bgInput}`}
            >
              {['Esteban', 'Miguel'].map((socio) => (
                <button
                  key={socio}
                  onClick={() => setActiveAdmin(socio)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                    activeAdmin === socio
                      ? 'bg-[#00b6bd] text-black'
                      : textMuted
                  }`}
                >
                  {socio}
                </button>
              ))}
            </div>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2 rounded-lg border ${bgCard} hover:border-[#00b6bd] transition cursor-pointer`}
              title="Cambiar tema Oscuro / Claro"
            >
              {darkMode ? (
                <Sun size={16} className="text-amber-400" />
              ) : (
                <Moon size={16} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* AVISO SI FALTA CONFIGURAR FIREBASE */}
      {fbError && (
        <div className="max-w-7xl mx-auto px-4 mt-4">
          <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2.5 text-amber-300">
              <AlertTriangle size={18} />
              <span>{fbError}</span>
            </div>
            <button
              onClick={initConnection}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-black font-semibold text-xs cursor-pointer"
            >
              <RefreshCw size={14} /> Reintentar conexión
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
        {/* =========================================================
            PESTAÑA 1: ESPACIOS DE LOTES Y STOCK
           ========================================================= */}
        {activeTab === 'lotes' && !selectedLote && (
          <div className="space-y-6">
            {/* Crear Nuevo Lote */}
            <div className={`p-5 rounded-2xl border ${bgCard}`}>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#00b6bd] mb-3">
                Crear Nuevo Espacio de Lote
              </h2>
              <form
                onSubmit={crearLote}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  placeholder="Ej: Lote #1 Invierno Zapatillas..."
                  value={nuevoLoteNombre}
                  onChange={(e) => setNuevoLoteNombre(e.target.value)}
                  className={`flex-1 px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#00b6bd] ${bgInput}`}
                />
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#00b6bd] hover:bg-[#00a0a6] text-black font-bold text-sm transition cursor-pointer"
                >
                  <Plus size={18} /> Crear Lote y Entrar
                </button>
              </form>
            </div>

            {/* Lista de Lotes Creados */}
            {lotes.length === 0 ? (
              <div className={`p-12 rounded-2xl border text-center ${bgCard}`}>
                <ShoppingBag
                  size={38}
                  className="mx-auto mb-3 text-[#00b6bd] opacity-80"
                />
                <p className="font-semibold text-base">
                  Aún no tenéis ningún lote creado
                </p>
                <p className={`text-xs mt-1 ${textMuted}`}>
                  Escribe arriba el nombre de vuestro primer pedido para abrir
                  su espacio de productos.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {lotes.map((lote) => {
                  const m = calcularMetricas(lote.id);
                  return (
                    <div
                      key={lote.id}
                      onClick={() => setSelectedLoteId(lote.id)}
                      className={`p-5 rounded-2xl border ${bgCard} hover:border-[#00b6bd] transition cursor-pointer flex flex-col justify-between gap-4`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-base">{lote.nombre}</h3>
                          <p className={`text-xs mt-0.5 ${textMuted}`}>
                            Stock: {m.stockDisponible} disp. / {m.udsCompradas}{' '}
                            uds
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            eliminarLote(lote);
                          }}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 transition"
                          title="Eliminar lote"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className={`p-2.5 rounded-xl border ${bgInput}`}>
                          <span className={textMuted}>Invertido Total</span>
                          <p className="font-bold text-sm mt-0.5">
                            {fmt(m.inversionTotal)}
                          </p>
                        </div>
                        <div className={`p-2.5 rounded-xl border ${bgInput}`}>
                          <span className={textMuted}>Ingresado Hoy</span>
                          <p className="font-bold text-sm mt-0.5 text-[#00b6bd]">
                            {fmt(m.cajaRealHoy)}
                          </p>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className={textMuted}>
                            Recuperación inversión
                          </span>
                          <span className="font-semibold">
                            {m.porcentajeRecuperacion.toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full bg-[#00b6bd] transition-all"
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

        {/* =========================================================
            DENTRO DEL ESPACIO DE UN LOTE CONCRETO
           ========================================================= */}
        {activeTab === 'lotes' && selectedLote && loteMetrics && (
          <div className="space-y-5">
            {/* Cabecera del Lote + Botón Volver */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setSelectedLoteId(null)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold ${bgCard} hover:border-[#00b6bd] cursor-pointer`}
              >
                <ArrowLeft size={15} /> Volver a todos los Lotes
              </button>
              <h2 className="text-lg font-extrabold tracking-tight">
                {selectedLote.nombre}
              </h2>
            </div>

            {/* Resumen del Lote + Reparto 50/50 + Apartado General de Destacados */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Bloque 1: Números clave del lote */}
              <div className={`p-4 rounded-2xl border ${bgCard} space-y-2.5`}>
                <span className="text-xs font-bold uppercase tracking-wider text-[#00b6bd]">
                  Inversión y Caja del Lote
                </span>
                <div className="flex justify-between text-xs">
                  <span className={textMuted}>Coste Prendas:</span>
                  <span className="font-semibold">
                    {fmt(loteMetrics.costePrendas)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className={textMuted}>
                    Gasto Total Destacados + Envío:
                  </span>
                  <span className="font-semibold">
                    {fmt(loteMetrics.totalDestacados + loteMetrics.totalEnvio)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-1 border-t border-zinc-800">
                  <span>Inversión Total (Reinvertir):</span>
                  <span>{fmt(loteMetrics.inversionTotal)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#00b6bd]">
                  <span>
                    Caja Real Hoy ({loteMetrics.udsVendidas} vendidas):
                  </span>
                  <span>{fmt(loteMetrics.cajaRealHoy)}</span>
                </div>
              </div>

              {/* Bloque 2: Reparto 50/50 Esteban y Miguel */}
              <div className={`p-4 rounded-2xl border ${bgCard} space-y-2.5`}>
                <span className="text-xs font-bold uppercase tracking-wider text-[#00b6bd]">
                  Reparto 50 / 50 (Esteban y Miguel)
                </span>
                <div className="flex justify-between text-xs">
                  <span className={textMuted}>
                    Guardar Reinversión (50% c/u):
                  </span>
                  <span className="font-semibold">
                    {fmt(loteMetrics.inversionTotal / 2)} cada uno
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className={textMuted}>
                    Beneficio Esperado (100% vendido):
                  </span>
                  <span className="font-semibold">
                    {fmt(loteMetrics.beneficioNetoEsperado / 2)} c/u
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-1 border-t border-zinc-800 text-emerald-400">
                  <span>Limpio al Bolsillo Hoy:</span>
                  <span>{fmt(loteMetrics.limpioBolsilloHoy / 2)} c/u</span>
                </div>
                <p className={`text-[11px] ${textMuted}`}>
                  {loteMetrics.cajaRealHoy < loteMetrics.inversionTotal
                    ? `Faltan ${fmt(
                        loteMetrics.inversionTotal - loteMetrics.cajaRealHoy
                      )} para cubrir toda la inversión del lote.`
                    : '¡Inversión del lote 100% recuperada! Todo lo nuevo es beneficio limpio.'}
                </p>
              </div>

              {/* Bloque 3: Apartado General de Destacados del Lote */}
              <div className={`p-4 rounded-2xl border ${bgCard} space-y-3`}>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#00b6bd]">
                  <Sparkles size={14} /> Gasto General en Destacar y Envío
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={`block text-[11px] mb-1 ${textMuted}`}>
                      Total Destacados (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={gastoDestacadosInput}
                      onChange={(e) => setGastoDestacadosInput(e.target.value)}
                      className={`w-full px-3 py-1.5 rounded-lg border text-sm ${bgInput}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] mb-1 ${textMuted}`}>
                      Envío Proveedor (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={gastoEnvioInput}
                      onChange={(e) => setGastoEnvioInput(e.target.value)}
                      className={`w-full px-3 py-1.5 rounded-lg border text-sm ${bgInput}`}
                    />
                  </div>
                </div>
                <button
                  onClick={guardarGastosLote}
                  className="w-full py-2 rounded-xl bg-[#00b6bd] hover:bg-[#00a0a6] text-black font-bold text-xs transition cursor-pointer"
                >
                  Guardar Gastos del Lote
                </button>
              </div>
            </div>

            {/* Barra Rápida para Añadir Producto al Lote */}
            <form
              onSubmit={agregarProducto}
              className={`p-4 rounded-2xl border ${bgCard} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end`}
            >
              <div>
                <label className={`block text-[11px] mb-1 ${textMuted}`}>
                  Foto Producto
                </label>
                <label
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${bgInput} hover:border-[#00b6bd]`}
                >
                  <Upload size={14} />
                  <span className="truncate">
                    {prodForm.foto ? 'Foto lista ✓' : 'Subir foto'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFotoUpload(e, false)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="lg:col-span-2">
                <label className={`block text-[11px] mb-1 ${textMuted}`}>
                  Nombre del Artículo
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Nike Vomero 18..."
                  value={prodForm.nombre}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, nombre: e.target.value })
                  }
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${bgInput}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] mb-1 ${textMuted}`}>
                  Uds. Compradas
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="36"
                  value={prodForm.unidadesCompradas}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      unidadesCompradas: e.target.value,
                    })
                  }
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${bgInput}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] mb-1 ${textMuted}`}>
                  Compra / Venta (€)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="Coste"
                    value={prodForm.precioCompra}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, precioCompra: e.target.value })
                    }
                    className={`w-1/2 px-2.5 py-2 rounded-xl border text-sm ${bgInput}`}
                  />
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="Venta"
                    value={prodForm.precioVenta}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, precioVenta: e.target.value })
                    }
                    className={`w-1/2 px-2.5 py-2 rounded-xl border text-sm ${bgInput}`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#00b6bd] hover:bg-[#00a0a6] text-black font-bold text-sm transition cursor-pointer"
              >
                <Plus size={16} /> Añadir
              </button>
            </form>

            {/* Tabla Compacta Tipo Excel Mejorado */}
            <div className={`rounded-2xl border ${bgCard} overflow-hidden`}>
              <div className="p-3 border-b border-zinc-800/80 flex items-center justify-between gap-2">
                <div className="relative flex-1 max-w-xs">
                  <Search
                    size={14}
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                  />
                  <input
                    type="text"
                    placeholder="Buscar prenda en este lote..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs ${bgInput}`}
                  />
                </div>
                <span className={`text-xs ${textMuted}`}>
                  {productos.filter((p) => p.loteId === selectedLote.id).length}{' '}
                  modelos
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead
                    className={`uppercase border-b border-zinc-800/80 ${textMuted}`}
                  >
                    <tr>
                      <th className="py-3 px-3">Artículo</th>
                      <th className="py-3 px-3 text-right">Compra</th>
                      <th className="py-3 px-3 text-right">Venta Obj.</th>
                      <th className="py-3 px-3 text-center">Comp. / Vend.</th>
                      <th className="py-3 px-3 text-center">Disponible</th>
                      <th className="py-3 px-3 text-right">Ingresado Hoy</th>
                      <th className="py-3 px-3 text-right">Beneficio Hoy</th>
                      <th className="py-3 px-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {productos
                      .filter(
                        (p) =>
                          p.loteId === selectedLote.id &&
                          p.nombre
                            .toLowerCase()
                            .includes(searchQuery.toLowerCase())
                      )
                      .map((prod) => {
                        const disp =
                          (Number(prod.unidadesCompradas) || 0) -
                          (Number(prod.unidadesVendidas) || 0);
                        const benReal =
                          (Number(prod.ingresadoReal) || 0) -
                          (Number(prod.precioCompra) || 0) *
                            (Number(prod.unidadesVendidas) || 0);

                        return (
                          <tr
                            key={prod.id}
                            className="hover:bg-[#00b6bd]/5 transition"
                          >
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5">
                                {prod.foto ? (
                                  <img
                                    src={prod.foto}
                                    alt={prod.nombre}
                                    className="w-10 h-10 rounded-lg object-cover border border-zinc-700 shrink-0"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center text-[10px] text-zinc-500 shrink-0">
                                    Sin foto
                                  </div>
                                )}
                                <span className="font-semibold text-sm">
                                  {prod.nombre}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {fmt(prod.precioCompra)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {fmt(prod.precioVentaObjetivo)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {prod.unidadesCompradas} /{' '}
                              {prod.unidadesVendidas || 0}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full font-bold ${
                                  disp > 0
                                    ? 'bg-[#00b6bd]/15 text-[#00b6bd]'
                                    : 'bg-red-500/15 text-red-400'
                                }`}
                              >
                                {disp}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold">
                              {fmt(prod.ingresadoReal || 0)}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-bold ${
                                benReal > 0 ? 'text-emerald-400' : textMuted
                              }`}
                            >
                              {fmt(benReal)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  disabled={disp <= 0}
                                  onClick={() => abrirModalVenta(prod)}
                                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                                    disp > 0
                                      ? 'bg-[#00b6bd] hover:bg-[#00a0a6] text-black'
                                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                                  }`}
                                >
                                  Vender
                                </button>
                                <button
                                  onClick={() => setEditProdModal(prod)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                                  title="Editar"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  onClick={() => borrarProducto(prod)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400"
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

            {/* Últimas Ventas de este Lote (con opción a deshacer) */}
            {ventas.filter((v) => v.loteId === selectedLote.id).length > 0 && (
              <div className={`p-4 rounded-2xl border ${bgCard}`}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#00b6bd] mb-3">
                  Historial de Ventas de este Lote
                </h3>
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {ventas
                    .filter((v) => v.loteId === selectedLote.id)
                    .map((v) => (
                      <div
                        key={v.id}
                        className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${bgInput}`}
                      >
                        <div>
                          <span className="font-bold">{v.productoNombre}</span>
                          <span className={`ml-2 ${textMuted}`}>
                            ({v.cuentaNombre} · {v.fechaHora})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-[#00b6bd]">
                            Vendido: {fmt(v.precioVentaReal)}
                          </span>
                          <button
                            onClick={() => deshacerVenta(v)}
                            className="text-red-400 hover:underline text-[11px] cursor-pointer"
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

        {/* =========================================================
            PESTAÑA 2: DASHBOARD GLOBAL Y GRÁFICAS VISUALES
           ========================================================= */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* KPIs Globales Acumulados */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`p-4 rounded-2xl border ${bgCard}`}>
                <span className={`text-xs ${textMuted}`}>
                  Inversión Total Acumulada
                </span>
                <p className="text-xl font-extrabold mt-1">
                  {fmt(globalMetrics.inversionTotal)}
                </p>
                <span className={`text-[11px] ${textMuted}`}>
                  Prendas + Destacados + Envíos
                </span>
              </div>
              <div className={`p-4 rounded-2xl border ${bgCard}`}>
                <span className={`text-xs ${textMuted}`}>
                  Caja Real Ingresada
                </span>
                <p className="text-xl font-extrabold mt-1 text-[#00b6bd]">
                  {fmt(globalMetrics.cajaRealHoy)}
                </p>
                <span className={`text-[11px] ${textMuted}`}>
                  {globalMetrics.udsVendidas} prendas vendidas
                </span>
              </div>
              <div className={`p-4 rounded-2xl border ${bgCard}`}>
                <span className={`text-xs ${textMuted}`}>
                  Limpio al Bolsillo Total
                </span>
                <p className="text-xl font-extrabold mt-1 text-emerald-400">
                  {fmt(globalMetrics.limpioBolsilloHoy)}
                </p>
                <span className={`text-[11px] ${textMuted}`}>
                  Tras cubrir fondo de reinversión
                </span>
              </div>
              <div className={`p-4 rounded-2xl border ${bgCard}`}>
                <span className={`text-xs ${textMuted}`}>
                  50% Esteban / 50% Miguel
                </span>
                <p className="text-xl font-extrabold mt-1 text-emerald-400">
                  {fmt(globalMetrics.limpioBolsilloHoy / 2)}
                </p>
                <span className={`text-[11px] ${textMuted}`}>
                  Neto limpio por socio hoy
                </span>
              </div>
            </div>

            {/* Barra Global Break-Even */}
            <div className={`p-5 rounded-2xl border ${bgCard}`}>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#00b6bd]">
                  Recuperación Global de Inversión (Break-Even)
                </span>
                <span className="text-xs font-bold">
                  {fmt(globalMetrics.cajaRealHoy)} /{' '}
                  {fmt(globalMetrics.inversionTotal)} (
                  {globalMetrics.porcentajeRecuperacion.toFixed(1)}%)
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-[#00b6bd] transition-all"
                  style={{ width: `${globalMetrics.porcentajeRecuperacion}%` }}
                />
              </div>
            </div>

            {/* Gráficas Evolución y Top Productos */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className={`p-5 rounded-2xl border ${bgCard}`}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#00b6bd] mb-4">
                  Evolución de Ingresos y Beneficio
                </h3>
                <div className="h-64">
                  {chartEvolucion.length === 0 ? (
                    <div
                      className={`h-full flex items-center justify-center text-xs ${textMuted}`}
                    >
                      Registra vuestra primera venta para ver la gráfica
                      temporal.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartEvolucion}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis dataKey="fecha" stroke="#71717a" fontSize={11} />
                        <YAxis stroke="#71717a" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#13161b',
                            borderColor: '#27272a',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="ingresos"
                          name="Ingresos (€)"
                          stroke="#00b6bd"
                          fill="#00b6bd"
                          fillOpacity={0.2}
                        />
                        <Area
                          type="monotone"
                          dataKey="beneficio"
                          name="Beneficio (€)"
                          stroke="#10b981"
                          fill="#10b981"
                          fillOpacity={0.2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className={`p-5 rounded-2xl border ${bgCard}`}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#00b6bd] mb-4">
                  Ranking Productos TOP
                </h3>
                <div className="h-64">
                  {chartTopProductos.length === 0 ? (
                    <div
                      className={`h-full flex items-center justify-center text-xs ${textMuted}`}
                    >
                      Aún no hay productos vendidos.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartTopProductos}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis
                          dataKey="nombre"
                          stroke="#71717a"
                          fontSize={11}
                        />
                        <YAxis stroke="#71717a" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#13161b',
                            borderColor: '#27272a',
                            borderRadius: '10px',
                            fontSize: '12px',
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
          </div>
        )}

        {/* =========================================================
            PESTAÑA 3: MULTICUENTAS Y SEMÁFORO DAC7
           ========================================================= */}
        {activeTab === 'cuentas' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">
                  Control de Multicuentas y DAC7
                </h2>
                <p className={`text-xs ${textMuted}`}>
                  Aviso automático en cuentas Particulares al acercarse a 30
                  ventas o 2.000 € anuales.
                </p>
              </div>
              <button
                onClick={() => {
                  setEditingCuentaId(null);
                  setShowCuentaForm(!showCuentaForm);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00b6bd] text-black font-bold text-xs cursor-pointer"
              >
                <Plus size={16} /> Nueva Cuenta
              </button>
            </div>

            {showCuentaForm && (
              <form
                onSubmit={guardarCuenta}
                className={`p-5 rounded-2xl border ${bgCard} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`}
              >
                <input
                  placeholder="Dispositivo (Ej: Nothing Phone 1)"
                  required
                  value={cuentaForm.dispositivo}
                  onChange={(e) =>
                    setCuentaForm({
                      ...cuentaForm,
                      dispositivo: e.target.value,
                    })
                  }
                  className={`px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                />
                <input
                  placeholder="Usuario Vinted"
                  value={cuentaForm.usuarioVinted}
                  onChange={(e) =>
                    setCuentaForm({
                      ...cuentaForm,
                      usuarioVinted: e.target.value,
                    })
                  }
                  className={`px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                />
                <input
                  placeholder="Contraseña Vinted"
                  value={cuentaForm.passVinted}
                  onChange={(e) =>
                    setCuentaForm({ ...cuentaForm, passVinted: e.target.value })
                  }
                  className={`px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                />
                <input
                  placeholder="Correo electrónico"
                  value={cuentaForm.correo}
                  onChange={(e) =>
                    setCuentaForm({ ...cuentaForm, correo: e.target.value })
                  }
                  className={`px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                />
                <input
                  placeholder="Teléfono SIM"
                  value={cuentaForm.telefono}
                  onChange={(e) =>
                    setCuentaForm({ ...cuentaForm, telefono: e.target.value })
                  }
                  className={`px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                />
                <div className="flex gap-2">
                  <input
                    placeholder="PIN SIM"
                    value={cuentaForm.pinSim}
                    onChange={(e) =>
                      setCuentaForm({ ...cuentaForm, pinSim: e.target.value })
                    }
                    className={`w-1/2 px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                  />
                  <input
                    placeholder="PUK SIM"
                    value={cuentaForm.pukSim}
                    onChange={(e) =>
                      setCuentaForm({ ...cuentaForm, pukSim: e.target.value })
                    }
                    className={`w-1/2 px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                  />
                </div>
                <input
                  placeholder="IBAN / Cuenta Bancaria"
                  value={cuentaForm.iban}
                  onChange={(e) =>
                    setCuentaForm({ ...cuentaForm, iban: e.target.value })
                  }
                  className={`px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                />
                <div className="flex gap-2">
                  <select
                    value={cuentaForm.tipo}
                    onChange={(e) =>
                      setCuentaForm({ ...cuentaForm, tipo: e.target.value })
                    }
                    className={`w-1/2 px-2 py-2 rounded-xl border text-xs ${bgInput}`}
                  >
                    <option value="Particular">Particular (DAC7)</option>
                    <option value="Pro">Vinted Pro</option>
                  </select>
                  <select
                    value={cuentaForm.estado}
                    onChange={(e) =>
                      setCuentaForm({ ...cuentaForm, estado: e.target.value })
                    }
                    className={`w-1/2 px-2 py-2 rounded-xl border text-xs ${bgInput}`}
                  >
                    <option value="Abierta">Abierta</option>
                    <option value="En revisión">En revisión</option>
                    <option value="Bloqueada">Bloqueada</option>
                    <option value="Sin crear">Sin crear</option>
                  </select>
                </div>
                <select
                  value={cuentaForm.responsable}
                  onChange={(e) =>
                    setCuentaForm({
                      ...cuentaForm,
                      responsable: e.target.value,
                    })
                  }
                  className={`px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                >
                  <option value="Esteban">Responsable: Esteban</option>
                  <option value="Miguel">Responsable: Miguel</option>
                </select>
                <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCuentaForm(false)}
                    className={`px-4 py-2 rounded-xl border text-xs ${bgInput}`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#00b6bd] text-black font-bold text-xs cursor-pointer"
                  >
                    Guardar Cuenta
                  </button>
                </div>
              </form>
            )}

            <div className={`rounded-2xl border ${bgCard} overflow-x-auto`}>
              <table className="w-full text-left text-xs">
                <thead
                  className={`uppercase border-b border-zinc-800/80 ${textMuted}`}
                >
                  <tr>
                    <th className="py-3 px-3">Dispositivo / Usuario</th>
                    <th className="py-3 px-3">Acceso Vinted</th>
                    <th className="py-3 px-3">SIM (Tel / PIN / PUK)</th>
                    <th className="py-3 px-3">IBAN</th>
                    <th className="py-3 px-3">Semáforo DAC7</th>
                    <th className="py-3 px-3">Estado / Socio</th>
                    <th className="py-3 px-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50">
                  {cuentas.map((c) => {
                    const ventasCuenta = ventas.filter(
                      (v) => v.cuentaId === c.id
                    );
                    const numVentas = ventasCuenta.length;
                    const eurosCuenta = ventasCuenta.reduce(
                      (acc, v) => acc + (Number(v.precioVentaReal) || 0),
                      0
                    );
                    const ratioDAC7 =
                      c.tipo === 'Pro'
                        ? 0
                        : Math.max(
                            (numVentas / 30) * 100,
                            (eurosCuenta / 2000) * 100
                          );

                    const colorDAC7 =
                      ratioDAC7 >= 85
                        ? 'bg-red-500'
                        : ratioDAC7 >= 65
                        ? 'bg-amber-400'
                        : 'bg-emerald-400';

                    return (
                      <tr key={c.id} className="hover:bg-[#00b6bd]/5">
                        <td className="py-3 px-3">
                          <p className="font-bold text-sm">{c.dispositivo}</p>
                          <p className={textMuted}>
                            @{c.usuarioVinted || 'sin_usuario'} · {c.tipo}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="truncate max-w-[170px]">{c.correo}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="font-mono">
                              {visiblePasswords[c.id]
                                ? c.passVinted || '—'
                                : '••••••••'}
                            </span>
                            <button
                              onClick={() =>
                                setVisiblePasswords({
                                  ...visiblePasswords,
                                  [c.id]: !visiblePasswords[c.id],
                                })
                              }
                              className={textMuted}
                            >
                              {visiblePasswords[c.id] ? (
                                <EyeOff size={13} />
                              ) : (
                                <Eye size={13} />
                              )}
                            </button>
                            <button
                              onClick={() => copiarTexto(c.id, c.passVinted)}
                              className={textMuted}
                              title="Copiar contraseña"
                            >
                              {copiedKey === c.id ? (
                                <Check size={13} className="text-emerald-400" />
                              ) : (
                                <Copy size={13} />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <p>{c.telefono || '—'}</p>
                          <p className={textMuted}>
                            PIN: {c.pinSim || '—'} | PUK: {c.pukSim || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px]">
                          {c.iban || '—'}
                        </td>
                        <td className="py-3 px-3 min-w-[150px]">
                          {c.tipo === 'Pro' ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#00b6bd]/15 text-[#00b6bd] font-semibold">
                              Vinted Pro ({numVentas} v. / {fmt(eurosCuenta)})
                            </span>
                          ) : (
                            <div>
                              <div className="flex justify-between text-[11px] mb-1">
                                <span>{numVentas}/30 v.</span>
                                <span>{fmt(eurosCuenta)} / 2k€</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                                <div
                                  className={`h-full ${colorDAC7}`}
                                  style={{
                                    width: `${Math.min(100, ratioDAC7)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              c.estado === 'Abierta'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : c.estado === 'Bloqueada'
                                ? 'bg-red-500/15 text-red-400'
                                : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {c.estado}
                          </span>
                          <p className={`mt-1 ${textMuted}`}>{c.responsable}</p>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setEditingCuentaId(c.id);
                                setCuentaForm(c);
                                setShowCuentaForm(true);
                              }}
                              className="p-1.5 text-zinc-400 hover:text-white"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={async () => {
                                if (window.confirm('¿Eliminar cuenta?')) {
                                  await deleteDoc(doc(db, 'cuentas', c.id));
                                }
                              }}
                              className="p-1.5 text-zinc-400 hover:text-red-400"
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

        {/* =========================================================
            PESTAÑA 4: PANEL ADMIN, EXPORTACIÓN EXCEL Y AUDITORÍA
           ========================================================= */}
        {activeTab === 'admin' && (
          <div className="space-y-6">
            <div
              className={`p-5 rounded-2xl border ${bgCard} flex flex-wrap items-center justify-between gap-4`}
            >
              <div>
                <h2 className="font-bold text-base">
                  Exportar Datos a Excel (.CSV)
                </h2>
                <p className={`text-xs mt-0.5 ${textMuted}`}>
                  Descarga todo el stock, unidades vendidas e ingresos actuales
                  listo para abrir en Excel.
                </p>
              </div>
              <button
                onClick={exportarExcelCSV}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00b6bd] text-black font-bold text-xs cursor-pointer"
              >
                <Download size={16} /> Descargar Excel (.CSV)
              </button>
            </div>

            <div className={`p-5 rounded-2xl border ${bgCard}`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#00b6bd] mb-3">
                Registro de Actividad (Miguel & Esteban)
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {logs.length === 0 ? (
                  <p className={`text-xs ${textMuted}`}>
                    Sin movimientos registrados todavía.
                  </p>
                ) : (
                  logs.map((l) => (
                    <div
                      key={l.id}
                      className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${bgInput}`}
                    >
                      <div>
                        <span className="px-2 py-0.5 rounded-md bg-[#00b6bd]/20 text-[#00b6bd] font-bold mr-2">
                          {l.admin}
                        </span>
                        <span className="font-semibold">{l.accion}:</span>{' '}
                        <span className={textMuted}>{l.detalle}</span>
                      </div>
                      <span className={`text-[11px] ${textMuted}`}>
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

      {/* =========================================================
          MODAL DE VENTA MANUAL (PRECIO REAL + CUENTA VINTED)
         ========================================================= */}
      {ventaModalProd && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={confirmarVenta}
            className={`w-full max-w-md p-6 rounded-2xl border ${bgCard} space-y-4`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Registrar Venta Real</h3>
              <button
                type="button"
                onClick={() => setVentaModalProd(null)}
                className={textMuted}
              >
                <X size={18} />
              </button>
            </div>
            <p className={`text-xs ${textMuted}`}>
              Artículo:{' '}
              <strong className="text-zinc-100">{ventaModalProd.nombre}</strong>{' '}
              (Coste: {fmt(ventaModalProd.precioCompra)})
            </p>

            <div>
              <label className={`block text-xs mb-1 ${textMuted}`}>
                Precio final por el que se vendió (€)
              </label>
              <input
                type="number"
                step="0.01"
                required
                autoFocus
                value={precioVentaReal}
                onChange={(e) => setPrecioVentaReal(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-base font-bold ${bgInput}`}
              />
            </div>

            <div>
              <label className={`block text-xs mb-1 ${textMuted}`}>
                Cuenta de Vinted desde la que se vendió
              </label>
              <select
                value={cuentaVentaId}
                onChange={(e) => setCuentaVentaId(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${bgInput}`}
              >
                <option value="">-- Sin cuenta asignada --</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.dispositivo} (@{c.usuarioVinted || 'sin_user'}) -{' '}
                    {c.responsable}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVentaModalProd(null)}
                className={`px-4 py-2 rounded-xl border text-xs font-semibold ${bgInput}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#00b6bd] text-black font-bold text-xs cursor-pointer"
              >
                Confirmar Venta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL EDITAR PRODUCTO */}
      {editProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={guardarEdicionProducto}
            className={`w-full max-w-md p-6 rounded-2xl border ${bgCard} space-y-3`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Editar Producto</h3>
              <button
                type="button"
                onClick={() => setEditProdModal(null)}
                className={textMuted}
              >
                <X size={18} />
              </button>
            </div>

            <label
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${bgInput}`}
            >
              <Upload size={14} /> Cambiar Foto
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFotoUpload(e, true)}
                className="hidden"
              />
            </label>

            <div>
              <label className={`block text-xs mb-1 ${textMuted}`}>
                Nombre
              </label>
              <input
                type="text"
                required
                value={editProdModal.nombre}
                onChange={(e) =>
                  setEditProdModal({ ...editProdModal, nombre: e.target.value })
                }
                className={`w-full px-3 py-2 rounded-xl border text-sm ${bgInput}`}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={`block text-xs mb-1 ${textMuted}`}>
                  Uds Compradas
                </label>
                <input
                  type="number"
                  value={editProdModal.unidadesCompradas}
                  onChange={(e) =>
                    setEditProdModal({
                      ...editProdModal,
                      unidadesCompradas: e.target.value,
                    })
                  }
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${bgInput}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${textMuted}`}>
                  Compra (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editProdModal.precioCompra}
                  onChange={(e) =>
                    setEditProdModal({
                      ...editProdModal,
                      precioCompra: e.target.value,
                    })
                  }
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${bgInput}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${textMuted}`}>
                  Venta Obj. (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editProdModal.precioVentaObjetivo}
                  onChange={(e) =>
                    setEditProdModal({
                      ...editProdModal,
                      precioVentaObjetivo: e.target.value,
                    })
                  }
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${bgInput}`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditProdModal(null)}
                className={`px-4 py-2 rounded-xl border text-xs ${bgInput}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#00b6bd] text-black font-bold text-xs cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
