import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore, collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc
} from 'firebase/firestore';
import {
  Package, Wallet, Smartphone, Shield, Search, Zap, Truck, Calculator,
  Bell, Sun, Moon, LogOut, Plus, ArrowLeft, Edit3, Trash2, Copy,
  Archive, Sparkles, Clock, Upload, X
} from 'lucide-react';
import VaultPanels from './VaultPanels';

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

const CATS_EXTRA_LOTE = [
  { id: 'destacar', label: '✨ Destacar Vinted', badge: 'bg-violet-500/15 text-violet-300 border-violet-400/30' },
  { id: 'moviles', label: '📱 Móviles y SIMs', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30' },
  { id: 'embalaje', label: '📦 Embalaje / Bolsas', badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  { id: 'otros', label: '⚙️ Otro Gasto Extra', badge: 'bg-slate-500/15 text-slate-300 border-slate-400/30' }
];

const parseTallas = (txt) => {
  const res = {};
  if (!txt || !txt.trim()) return res;
  txt.split(',').forEach((part) => {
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

export default function App() {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [currentUser, setCurrentUser] = useState(() => localStorage.getItem('vc_partner') || null);
  const [loginUser, setLoginUser] = useState('miguel');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [darkMode, setDarkMode] = useState(true);

  const [activeTab, setActiveTab] = useState('lotes');
  const [selectedLoteId, setSelectedLoteId] = useState(null);
  const [loteSubTab, setLoteSubTab] = useState('activos');

  // Filtros dentro del lote
  const [loteSearch, setLoteSearch] = useState('');
  const [onlyStale, setOnlyStale] = useState(false);
  const [showPlantillaFields, setShowPlantillaFields] = useState(false);

  // Formulario integrado de Gastos Extra DENTRO del Lote
  const [exConcepto, setExConcepto] = useState('');
  const [exImporte, setExImporte] = useState('');
  const [exCat, setExCat] = useState('destacar');
  const [exFecha, setExFecha] = useState(todayISO);
  const [editingExtraId, setEditingExtraId] = useState(null);

  // Datos Firestore
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [gastosGenerales, setGastosGenerales] = useState([]);
  const [logs, setLogs] = useState([]);
  const [customPasswords, setCustomPasswords] = useState({ miguel: 'Miguel#5050', esteban: 'Esteban#5050' });
  const [metaMensual, setMetaMensual] = useState(1000);

  // Formularios Lote y Producto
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

  // Modales ERP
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
      onSnapshot(collection(db, 'lotes'), (s) =>
        setLotes(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
      onSnapshot(collection(db, 'productos'), (s) =>
        setProductos(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
      onSnapshot(collection(db, 'ventas'), (s) =>
        setVentas(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
        )
      ),
      onSnapshot(collection(db, 'cuentas'), (s) =>
        setCuentas(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
      onSnapshot(collection(db, 'gastos_generales'), (s) =>
        setGastosGenerales(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
        )
      ),
      onSnapshot(collection(db, 'logs'), (s) =>
        setLogs(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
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

  // Gastos antiguos que se crearon en La Caja sin loteId (para poder asignarlos a un lote en 1 clic)
  const gastosSinLote = useMemo(
    () => gastosGenerales.filter((g) => !g.loteId),
    [gastosGenerales]
  );

  // Cálculo de cada lote absorbiendo TODOS sus Gastos Extra para pasar beneficio 100% limpio a La Caja
  const calcularMetricasLote = (lote) => {
    const prods = productos.filter((p) => p.loteId === lote.id);
    const invPrendas = prods.reduce(
      (a, p) => a + (Number(p.precioCompra) || 0) * (Number(p.unidadesCompradas) || 0),
      0
    );
    const envio = Number(lote.gastoEnvioProveedor) || 0;
    const gastosLoteLista = gastosPorLoteMap[lote.id] || [];
    const extrasVinculados = gastosLoteLista.reduce((a, g) => a + (Number(g.importe) || 0), 0);
    const destacadosLegacy = Number(lote.gastoDestacados) || 0;
    const gastosExtraTotal = extrasVinculados + destacadosLegacy;

    const invertidoTotal = invPrendas + envio + gastosExtraTotal;

    let recolectado = 0;
    let udsCompradas = 0;
    let udsVendidas = 0;
    let valorStockVivo = 0;

    prods.forEach((p) => {
      const comp = Number(p.unidadesCompradas) || 0;
      const stat = ventasPorProd[p.id] || {
        uds: Number(p.unidadesVendidas) || 0,
        ingresado: Number(p.ingresadoReal) || 0
      };
      const disp = Math.max(0, comp - stat.uds);
      udsCompradas += comp;
      udsVendidas += stat.uds;
      recolectado += stat.ingresado;
      valorStockVivo += disp * (Number(p.precioVentaObjetivo) || 0);
    });

    const limpioReal = recolectado - invertidoTotal;
    const proyeccion100 = recolectado + valorStockVivo - invertidoTotal;
    const breakEvenPct = invertidoTotal > 0 ? (recolectado / invertidoTotal) * 100 : 0;
    const faltaBreakEven = Math.max(0, invertidoTotal - recolectado);
    const roi = invertidoTotal > 0 ? (limpioReal / invertidoTotal) * 100 : 0;

    return {
      prods,
      gastosLoteLista,
      invPrendas,
      envio,
      gastosExtraTotal,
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
  const lotesHuerfanos = useMemo(() => lotes.filter((l) => !l.propietario), [lotes]);

  const resumenSocio = useMemo(() => {
    return misLotes.reduce(
      (acc, l) => {
        const m = calcularMetricasLote(l);
        acc.invertido += m.invertidoTotal;
        acc.gastosExtra += m.gastosExtraTotal;
        acc.recolectado += m.recolectado;
        acc.limpio += m.limpioReal;
        acc.stockVivo += m.valorStockVivo;
        acc.proyeccion += m.proyeccion100;
        return acc;
      },
      { invertido: 0, gastosExtra: 0, recolectado: 0, limpio: 0, stockVivo: 0, proyeccion: 0 }
    );
  }, [misLotes, productos, ventasPorProd, gastosPorLoteMap]);

  const selectedLote = useMemo(
    () => lotes.find((l) => l.id === selectedLoteId) || null,
    [lotes, selectedLoteId]
  );

  useEffect(() => {
    if (selectedLote) {
      setEnvioProvInput(String(selectedLote.gastoEnvioProveedor || 0));
      setTempLoteName(selectedLote.nombre || '');
      setLoteSearch('');
      setOnlyStale(false);
      setEditingExtraId(null);
      setExConcepto('');
      setExImporte('');
    }
  }, [selectedLote]);

  const enviosPendientes = useMemo(
    () => ventas.filter((v) => (v.estadoEnvio || 'pendiente') !== 'entregado'),
    [ventas]
  );

  const alertas = useMemo(() => {
    const list = [];
    const yr = String(new Date().getFullYear());
    cuentas.forEach((c) => {
      if (c.tipo === 'Vinted Pro') return;
      const vc = ventas.filter((v) => v.cuentaId === c.id && (v.fecha || '').startsWith(yr));
      const eur = vc.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0);
      if (vc.length >= 25 || eur >= 1700) {
        list.push(`⚠️ Cuenta @${c.usuarioVinted} cerca del tope DAC7 (${vc.length}/30 ventas · ${fmt(eur)})`);
      }
    });
    const pendientes = ventas.filter((v) => (v.estadoEnvio || 'pendiente') === 'pendiente');
    if (pendientes.length > 0) {
      list.push(`📦 Tienes ${pendientes.length} paquete(s) pendientes de enviar`);
    }
    const now = Date.now();
    const estancados = productos.filter((p) => {
      const st = ventasPorProd[p.id]?.uds || 0;
      if ((Number(p.unidadesCompradas) || 0) - st <= 0) return false;
      const ref = p.lastRelistAt || p.creadoEn;
      return ref && (now - new Date(ref).getTime()) / 86400000 >= 12;
    });
    if (estancados.length > 0) {
      list.push(`🕒 ${estancados.length} artículo(s) llevan +12 días sin movimiento (resubir)`);
    }
    return list;
  }, [cuentas, ventas, productos, ventasPorProd]);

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

  // Guardar o Editar Gasto Extra dentro del Lote actual
  const guardarGastoExtraLote = async (e) => {
    e.preventDefault();
    if (!selectedLote || !exConcepto.trim() || !exImporte) return;
    const payload = {
      concepto: exConcepto.trim(),
      importe: Number(exImporte) || 0,
      categoria: exCat,
      loteId: selectedLote.id,
      loteNombre: selectedLote.nombre,
      pagadoPor: selectedLote.propietario || currentUser,
      fecha: exFecha || todayISO
    };
    if (editingExtraId) {
      await updateDoc(doc(db, 'gastos_generales', editingExtraId), payload);
      await addLog(`Editó gasto extra "${payload.concepto}" en ${selectedLote.nombre} (${fmt(payload.importe)})`);
      setEditingExtraId(null);
    } else {
      await addDoc(collection(db, 'gastos_generales'), payload);
      await addLog(`Añadió gasto extra "${payload.concepto}" en ${selectedLote.nombre} (${fmt(payload.importe)})`);
    }
    setExConcepto('');
    setExImporte('');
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
    await addLog(`Añadió "${pNombre.trim()}" (${udsFinal} uds) en ${selectedLote.nombre}`);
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
    await addLog(`Duplicó prenda "${p.nombre}"`);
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

    await addLog(`Vendió "${prod.nombre}" por ${fmt(precioFinal)}`);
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
      const nuevasTallas = { ...(p.tallas || {}) };
      if ((orig.talla || '') !== (nuevaTalla || '')) {
        if (orig.talla && nuevasTallas[orig.talla] !== undefined) {
          nuevasTallas[orig.talla] = Number(nuevasTallas[orig.talla]) + 1;
        }
        if (nuevaTalla && nuevasTallas[nuevaTalla] !== undefined) {
          nuevasTallas[nuevaTalla] = Math.max(0, Number(nuevasTallas[nuevaTalla]) - 1);
        }
      }
      const otrasVentas = ventas.filter((v) => v.productoId === p.id && v.id !== orig.id);
      const nuevoIngresado = otrasVentas.reduce((a, v) => a + (Number(v.precioVenta) || 0), 0) + precioNum;
      await updateDoc(doc(db, 'productos', p.id), {
        ingresadoReal: nuevoIngresado,
        unidadesVendidas: otrasVentas.length + 1,
        tallas: nuevasTallas
      });
    }

    await addLog(`Editó venta de "${orig.productoNombre}" (${fmt(orig.precioVenta)} → ${fmt(precioNum)})`);
    setEditVentaModal(null);
  };

  const anularVenta = async (v) => {
    if (!window.confirm(`¿Anular la venta de "${v.productoNombre}" (${fmt(v.precioVenta)})? Se devolverá al stock.`)) return;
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
    await addLog(`Anuló venta de "${v.productoNombre}"`);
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
      tallas: tallasObj,
      foto: editProdModal.foto || '',
      tituloVinted: editProdModal.tituloVinted || '',
      descripcionVinted: editProdModal.descripcionVinted || ''
    });
    await addLog(`Editó producto "${editProdModal.nombre}" (Uds compradas: ${udsManual})`);
    setEditProdModal(null);
  };

  const exportarCSV = () => {
    const rows = [
      ['Fecha', 'Producto', 'Talla', 'Precio Compra', 'Precio Venta', 'Beneficio', 'Cuenta Vinted', 'Socio']
    ];
    ventas.forEach((v) => {
      rows.push([
        v.fecha || '',
        `"${(v.productoNombre || '').replace(/"/g, '""')}"`,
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
    a.download = `backup_vinted_control_${todayISO}.json`;
    a.click();
  };

  const importarJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm('¿Restaurar documentos del archivo JSON sobre la base de datos?')) return;
    const txt = await file.text();
    const data = JSON.parse(txt);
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
    alert('Copia de seguridad restaurada correctamente.');
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#070a14] text-white flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute -top-32 -left-24 w-96 h-96 bg-cyan-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-96 h-96 bg-indigo-500/25 rounded-full blur-3xl" />
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md bg-[#0e1324]/85 border border-white/15 backdrop-blur-2xl rounded-3xl p-8 shadow-2xl relative z-10 space-y-6"
        >
          <div className="text-center">
            <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-widest bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
              Spatial Bento ERP · 50 / 50
            </span>
            <h1 className="text-3xl font-black mt-3 tracking-tight">VINTED CONTROL</h1>
            <p className="text-xs text-slate-400 mt-1">Selecciona tu perfil de socio para acceder</p>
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
                className={`p-4 rounded-2xl border font-black text-center transition-all ${
                  loginUser === s.id
                    ? `bg-gradient-to-br ${s.color} text-white border-white/30 scale-[1.02] shadow-lg`
                    : 'bg-black/30 border-white/10 text-slate-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-slate-400">Contraseña personal</label>
            <input
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              placeholder="Introduce tu clave..."
              className="mt-1.5 w-full bg-black/40 border border-white/15 rounded-2xl px-4 py-3 text-sm outline-none focus:border-cyan-400"
              required
            />
            {loginErr && <p className="text-xs text-rose-400 mt-2 font-bold">{loginErr}</p>}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-500 font-black text-sm shadow-lg hover:opacity-95 active:scale-[0.99] transition"
          >
            Entrar como {loginUser === 'miguel' ? 'Miguel' : 'Esteban'}
          </button>
        </form>
      </div>
    );
  }

  const glass = darkMode
    ? 'bg-[#0e1324]/80 border border-white/10 backdrop-blur-2xl shadow-xl'
    : 'bg-white/90 border border-slate-200 backdrop-blur-2xl shadow-lg';

  const costeTotalCalc = (Number(calcCoste) || 0) + (Number(calcDestacar) || 0);
  const calcNetoSim = (Number(calcOferta) || 0) - costeTotalCalc;
  const calcRoiSim = costeTotalCalc > 0 ? (calcNetoSim / costeTotalCalc) * 100 : 0;

  return (
    <div className={`min-h-screen pb-24 md:pb-12 transition-colors ${darkMode ? 'bg-[#070a14] text-white' : 'bg-slate-100 text-slate-900'} relative overflow-x-hidden`}>
      {darkMode && (
        <>
          <div className="fixed -top-40 left-1/4 w-[28rem] h-[28rem] bg-cyan-500/12 rounded-full blur-3xl pointer-events-none" />
          <div className="fixed top-1/3 -right-32 w-[26rem] h-[26rem] bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="fixed -bottom-40 left-10 w-[24rem] h-[24rem] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        </>
      )}

      {/* BARRA SUPERIOR ERP */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <div className={`${glass} max-w-7xl mx-auto rounded-3xl px-4 py-3 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center font-black text-white shadow">
              V
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-sm tracking-tight leading-none">Vinted Control</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-400/30">
                  ● Sync
                </span>
              </div>
              <span className="text-[11px] text-slate-400 capitalize">Spatial Bento · {currentUser}</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 bg-black/25 p-1 rounded-2xl border border-white/10">
            {[
              { id: 'lotes', label: 'Mis Lotes', icon: Package },
              { id: 'caja', label: 'La Caja', icon: Wallet },
              { id: 'multicuentas', label: 'Multicuentas', icon: Smartphone },
              { id: 'admin', label: 'Admin', icon: Shield }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'lotes') setSelectedLoteId(null);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                    activeTab === item.id
                      ? 'bg-gradient-to-r from-indigo-500 to-cyan-500 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSpotlightOpen(true)}
              className="px-3 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold flex items-center gap-1.5"
              title="Buscar prenda o talla (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden xl:inline">Buscar</span>
            </button>

            <button
              onClick={() => {
                setVentaModal({ prod: null, quickMode: true });
                setQuickSearch('');
                setVCuentaId(cuentas[0]?.id || '');
                setVFecha(todayISO);
              }}
              className="px-3.5 py-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-xs flex items-center gap-1 shadow-lg"
            >
              <Zap className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Venta Rápida</span>
            </button>

            <button
              onClick={() => setEnviosOpen(true)}
              className="relative p-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10"
              title="Cola de Envíos"
            >
              <Truck className="w-4 h-4 text-amber-300" />
              {enviosPendientes.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center">
                  {enviosPendientes.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setCalcOpen(true)}
              className="p-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10"
              title="Calculadora de Regateos / ROI"
            >
              <Calculator className="w-4 h-4 text-violet-300" />
            </button>

            <button
              onClick={() => setAlertsOpen(!alertsOpen)}
              className="relative p-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10"
            >
              <Bell className="w-4 h-4 text-cyan-300" />
              {alertas.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                  {alertas.length}
                </span>
              )}
            </button>

            <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-2xl bg-white/5 border border-white/10">
              {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            <button
              onClick={() => {
                localStorage.removeItem('vc_partner');
                setCurrentUser(null);
              }}
              className="p-2 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-400/25"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {alertsOpen && (
          <div className={`${glass} max-w-md ml-auto mr-4 mt-2 rounded-2xl p-4 space-y-2 z-50`}>
            <div className="flex justify-between items-center">
              <span className="font-black text-xs uppercase text-cyan-400">Centro de Alertas Inteligentes</span>
              <button onClick={() => setAlertsOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            {alertas.length === 0 ? (
              <p className="text-xs text-slate-400">Todo al día. Sin alertas pendientes.</p>
            ) : (
              alertas.map((a, i) => (
                <div key={i} className="text-xs p-2.5 rounded-xl bg-black/30 border border-white/10">{a}</div>
              ))
            )}
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-6 relative z-10">
        {activeTab === 'lotes' ? (
          !selectedLote ? (
            // ==========================================
            // VISTA GENERAL DE MIS LOTES
            // ==========================================
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className={`${glass} rounded-3xl p-5 overflow-hidden`}>
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300 mb-3">
                    Tabla Global · Mi Inversión, Gastos Extra y Break-Even ({misLotes.length} lotes)
                  </div>
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-white/10">
                      <tr>
                        <td className="py-2 text-slate-400 font-semibold">Total Invertido (Prendas + Envíos + Extras)</td>
                        <td className="py-2 text-right font-black text-base">{fmt(resumenSocio.invertido)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-400 font-semibold">Gastos Extra en Mis Lotes (Destacar, Móviles...)</td>
                        <td className="py-2 text-right font-black text-sm text-violet-300">{fmt(resumenSocio.gastosExtra)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-400 font-semibold">Falta para recuperar todo (Break-Even)</td>
                        <td className="py-2 text-right font-black text-base">
                          {resumenSocio.invertido > resumenSocio.recolectado ? (
                            <span className="text-amber-400">
                              Faltan {fmt(resumenSocio.invertido - resumenSocio.recolectado)}
                            </span>
                          ) : (
                            <span className="text-emerald-400">0,00 € · ¡100% Recuperado!</span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className={`${glass} rounded-3xl p-5 overflow-hidden`}>
                  <div className="text-xs font-black uppercase tracking-wider text-cyan-300 mb-3">
                    Tabla Global · Mi Recolección y Beneficio Limpio a Caja
                  </div>
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-white/10">
                      <tr>
                        <td className="py-2 text-slate-400 font-semibold">Total Recolectado</td>
                        <td className="py-2 text-right font-black text-base text-cyan-300">{fmt(resumenSocio.recolectado)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-400 font-semibold">Beneficio Limpio Puro (pasa a La Caja)</td>
                        <td className={`py-2 text-right font-black text-base ${resumenSocio.limpio >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {fmt(resumenSocio.limpio)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-400 font-semibold">Proyección Limpia al 100%</td>
                        <td className="py-2 text-right font-black text-sm text-violet-300">{fmt(resumenSocio.proyeccion)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Aviso si quedaba algún gasto antiguo sin lote asignado */}
              {gastosSinLote.length > 0 && misLotes.length > 0 && (
                <div className={`${glass} rounded-3xl p-4 border border-violet-400/40 space-y-2`}>
                  <div className="text-xs font-black uppercase text-violet-300">
                    Tienes {gastosSinLote.length} gasto(s) extra antiguos sin lote asignado — Asígnalos a un lote para dejar La Caja 100% limpia:
                  </div>
                  <div className="space-y-2">
                    {gastosSinLote.map((g) => (
                      <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 bg-black/30 px-3.5 py-2 rounded-2xl text-xs">
                        <span>
                          <strong>{g.concepto}</strong> ({fmt(g.importe)}) · {(g.fecha || '').slice(0, 10)}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const lid = e.target.value;
                              const lObj = lotes.find((x) => x.id === lid);
                              if (lid && lObj) {
                                updateDoc(doc(db, 'gastos_generales', g.id), {
                                  loteId: lid,
                                  loteNombre: lObj.nombre
                                });
                              }
                            }}
                            className="bg-[#0d1326] border border-violet-400/40 rounded-xl px-2.5 py-1 text-xs font-bold"
                          >
                            <option value="" disabled>Elegir lote destino...</option>
                            {lotes.map((l) => (
                              <option key={l.id} value={l.id}>{l.nombre} ({l.propietario})</option>
                            ))}
                          </select>
                          <button
                            onClick={() => {
                              if (window.confirm('¿Eliminar este gasto antiguo?')) {
                                deleteDoc(doc(db, 'gastos_generales', g.id));
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {lotesHuerfanos.length > 0 && (
                <div className={`${glass} rounded-2xl p-4 border-amber-400/40 flex flex-wrap items-center justify-between gap-3`}>
                  <span className="text-xs font-bold text-amber-300">
                    Hay {lotesHuerfanos.length} lote(s) antiguos sin socio asignado.
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {lotesHuerfanos.map((lh) => (
                      <button
                        key={lh.id}
                        onClick={() => updateDoc(doc(db, 'lotes', lh.id), { propietario: currentUser, creadoPor: currentUser })}
                        className="px-3 py-1 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
                      >
                        Asignarme "{lh.nombre}"
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className={`${glass} rounded-3xl p-4 flex flex-col md:flex-row items-center justify-between gap-3`}>
                <div className="flex bg-black/30 p-1 rounded-2xl border border-white/10">
                  <button
                    onClick={() => setLoteSubTab('activos')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold ${loteSubTab === 'activos' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
                  >
                    Lotes Activos ({misLotes.filter((l) => !l.archivado).length})
                  </button>
                  <button
                    onClick={() => setLoteSubTab('archivados')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold ${loteSubTab === 'archivados' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
                  >
                    Archivados ({misLotes.filter((l) => l.archivado).length})
                  </button>
                </div>

                <form onSubmit={crearLote} className="flex w-full md:w-auto gap-2">
                  <input
                    type="text"
                    placeholder="Nombre del nuevo lote (ej: Lote 4 Zapatillas)..."
                    value={nuevoLoteNombre}
                    onChange={(e) => setNuevoLoteNombre(e.target.value)}
                    className="flex-1 md:w-72 bg-black/35 border border-white/15 rounded-2xl px-4 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 text-white font-black text-xs flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" /> Crear Lote
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {misLotes
                  .filter((l) => (loteSubTab === 'archivados' ? l.archivado : !l.archivado))
                  .map((l) => {
                    const m = calcularMetricasLote(l);
                    const superado = m.recolectado >= m.invertidoTotal && m.invertidoTotal > 0;
                    return (
                      <div
                        key={l.id}
                        onClick={() => setSelectedLoteId(l.id)}
                        className={`${glass} rounded-3xl p-6 cursor-pointer hover:scale-[1.01] hover:border-cyan-400/40 transition-all space-y-4`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                                [{String(l.creadoPor || l.propietario || 'M')[0].toUpperCase()}] {l.creadoPor || l.propietario}
                              </span>
                              {m.gastosExtraTotal > 0 && (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-violet-500/20 text-violet-300 border border-violet-400/30">
                                  ✨ Extras: {fmt(m.gastosExtraTotal)}
                                </span>
                              )}
                            </div>
                            <h3 className="text-xl font-black mt-2">{l.nombre}</h3>
                          </div>
                          <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black ${superado ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                            {superado ? '🔥 BREAK-EVEN OK' : '⏳ EN CURSO'}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="p-2.5 rounded-2xl bg-black/25 border border-white/5">
                            <div className="text-[10px] text-slate-400 uppercase font-bold">Inv + Extras</div>
                            <div className="font-black text-sm mt-0.5">{fmt(m.invertidoTotal)}</div>
                          </div>
                          <div className="p-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-400/20">
                            <div className="text-[10px] text-cyan-300 uppercase font-bold">Recolectado</div>
                            <div className="font-black text-sm text-cyan-300 mt-0.5">{fmt(m.recolectado)}</div>
                          </div>
                          <div className={`p-2.5 rounded-2xl border ${m.limpioReal >= 0 ? 'bg-emerald-500/10 border-emerald-400/20' : 'bg-amber-500/10 border-amber-400/20'}`}>
                            <div className="text-[10px] text-slate-300 uppercase font-bold">Limpio Puro</div>
                            <div className={`font-black text-sm mt-0.5 ${m.limpioReal >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                              {fmt(m.limpioReal)}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] font-bold mb-1">
                            <span className={m.faltaBreakEven > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                              {m.faltaBreakEven > 0 ? `Faltan ${fmt(m.faltaBreakEven)} para Break-Even` : `¡+${fmt(m.limpioReal)} limpios a Caja!`}
                            </span>
                            <span>{m.udsVendidas}/{m.udsCompradas} uds</span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${superado ? 'bg-emerald-400' : 'bg-amber-400'}`}
                              style={{ width: `${Math.min(100, m.breakEvenPct)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          ) : (
            // ==========================================
            // INTERIOR DEL LOTE (CON SUS TABLAS Y SU MÓDULO COMPLETO DE GASTOS EXTRA)
            // ==========================================
            (() => {
              const m = calcularMetricasLote(selectedLote);
              const superado = m.recolectado >= m.invertidoTotal && m.invertidoTotal > 0;
              const ventasDelLote = ventas.filter((v) => v.loteId === selectedLote.id);

              const staleCount = m.prods.filter((p) => {
                const st = ventasPorProd[p.id]?.uds || 0;
                if ((Number(p.unidadesCompradas) || 0) - st <= 0) return false;
                const ref = p.lastRelistAt || p.creadoEn;
                return ref && Math.floor((Date.now() - new Date(ref).getTime()) / 86400000) >= 12;
              }).length;

              const filteredProds = m.prods.filter((p) => {
                const matchText = (p.nombre || '').toLowerCase().includes(loteSearch.toLowerCase());
                if (!matchText) return false;
                if (!onlyStale) return true;
                const st = ventasPorProd[p.id]?.uds || 0;
                if ((Number(p.unidadesCompradas) || 0) - st <= 0) return false;
                const ref = p.lastRelistAt || p.creadoEn;
                return ref && Math.floor((Date.now() - new Date(ref).getTime()) / 86400000) >= 12;
              });

              return (
                <div className="space-y-5">
                  {/* 1. BARRA DE TÍTULO Y ACCIONES DEL LOTE */}
                  <div className={`${glass} rounded-3xl px-5 py-4 flex flex-wrap items-center justify-between gap-4`}>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => setSelectedLoteId(null)}
                        className="px-4 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold flex items-center gap-1.5"
                      >
                        <ArrowLeft className="w-4 h-4" /> Volver
                      </button>

                      {renamingLote ? (
                        <div className="flex items-center gap-2">
                          <input
                            value={tempLoteName}
                            onChange={(e) => setTempLoteName(e.target.value)}
                            className="bg-black/40 border border-cyan-400 rounded-xl px-3 py-1.5 text-lg font-black"
                          />
                          <button
                            onClick={async () => {
                              if (tempLoteName.trim()) {
                                await updateDoc(doc(db, 'lotes', selectedLote.id), { nombre: tempLoteName.trim() });
                              }
                              setRenamingLote(false);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h2 className="text-xl sm:text-2xl font-black">{selectedLote.nombre}</h2>
                          <button onClick={() => setRenamingLote(true)} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10">
                            <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        </div>
                      )}

                      <span className="px-2.5 py-1 rounded-xl text-[11px] font-black bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                        [{String(selectedLote.creadoPor || selectedLote.propietario || 'M')[0].toUpperCase()}] {selectedLote.creadoPor || selectedLote.propietario}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 bg-black/30 px-3 py-1.5 rounded-2xl border border-white/10">
                        <span className="text-xs text-slate-400">Envío Prov (€):</span>
                        <input
                          type="number"
                          step="0.01"
                          value={envioProvInput}
                          onChange={(e) => setEnvioProvInput(e.target.value)}
                          className="w-16 bg-black/40 border border-white/10 rounded-xl px-2 py-1 font-black text-xs text-center outline-none"
                        />
                        <button
                          onClick={() => updateDoc(doc(db, 'lotes', selectedLote.id), { gastoEnvioProveedor: Number(envioProvInput) || 0 })}
                          className="px-3 py-1 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs"
                        >
                          Guardar
                        </button>
                      </div>

                      <select
                        value={selectedLote.propietario || currentUser}
                        onChange={(e) => updateDoc(doc(db, 'lotes', selectedLote.id), { propietario: e.target.value })}
                        className="bg-[#0d1326] border border-white/15 rounded-2xl px-3 py-2 text-xs font-bold"
                      >
                        <option value="miguel">Socio: Miguel</option>
                        <option value="esteban">Socio: Esteban</option>
                      </select>

                      <button
                        onClick={() => updateDoc(doc(db, 'lotes', selectedLote.id), { archivado: !selectedLote.archivado })}
                        className="p-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10"
                        title={selectedLote.archivado ? 'Desarchivar lote' : 'Archivar lote'}
                      >
                        <Archive className="w-4 h-4 text-slate-300" />
                      </button>

                      <button
                        onClick={async () => {
                          if (!window.confirm(`¿Eliminar lote "${selectedLote.nombre}"?`)) return;
                          await deleteDoc(doc(db, 'lotes', selectedLote.id));
                          setSelectedLoteId(null);
                        }}
                        className="p-2 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-400/25"
                        title="Eliminar lote"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* 2. LAS 2 TABLAS FINANCIERAS DEL LOTE */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* TABLA 1: INVERSIÓN, GASTOS EXTRA Y BREAK-EVEN */}
                    <div className={`${glass} rounded-3xl overflow-hidden border ${superado ? 'border-emerald-400/30' : 'border-amber-400/30'}`}>
                      <div className="px-5 py-3.5 bg-white/[0.03] border-b border-white/10 flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                          1. Tabla de Inversión, Gastos Extra y Break-Even
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black ${superado ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                          {superado ? '🔥 TODO AMORTIZADO' : '⏳ RECUPERANDO INVERSIÓN'}
                        </span>
                      </div>

                      <table className="w-full text-sm">
                        <thead className="text-[11px] uppercase text-slate-400 bg-black/20 border-b border-white/10">
                          <tr>
                            <th className="py-2.5 px-5 text-left">Concepto</th>
                            <th className="py-2.5 px-3 text-left">Detalle</th>
                            <th className="py-2.5 px-5 text-right">Importe</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          <tr className="hover:bg-white/[0.02]">
                            <td className="py-3 px-5 font-bold">Coste Prendas + Envío</td>
                            <td className="py-3 px-3 text-xs text-slate-400">
                              Prendas: {fmt(m.invPrendas)} · Envío Prov: {fmt(m.envio)}
                            </td>
                            <td className="py-3 px-5 text-right font-bold text-slate-200">
                              {fmt(m.invPrendas + m.envio)}
                            </td>
                          </tr>

                          <tr className="hover:bg-white/[0.02] bg-violet-500/[0.04]">
                            <td className="py-3 px-5 font-bold text-violet-300">
                              ✨ Gastos Extra del Lote
                            </td>
                            <td className="py-3 px-3 text-xs text-slate-400">
                              {m.gastosLoteLista.length} gasto(s) extra (destacar, móviles, embalaje...)
                            </td>
                            <td className="py-3 px-5 text-right font-black text-violet-300">
                              {fmt(m.gastosExtraTotal)}
                            </td>
                          </tr>

                          <tr className="hover:bg-white/[0.02]">
                            <td className="py-3 px-5 font-black text-white">Total Invertido en Lote</td>
                            <td className="py-3 px-3 text-xs text-slate-400">
                              Prendas + Envío + Gastos Extra
                            </td>
                            <td className="py-3 px-5 text-right font-black text-base text-white">
                              {fmt(m.invertidoTotal)}
                            </td>
                          </tr>

                          <tr className="hover:bg-white/[0.02]">
                            <td className="py-3 px-5 font-bold">Queda para Break-Even</td>
                            <td className="py-3 px-3 text-xs text-slate-400">
                              {m.faltaBreakEven > 0 ? 'Para recuperar lote + extras' : 'Todo cubierto al 100%'}
                            </td>
                            <td className="py-3 px-5 text-right font-black text-base">
                              {m.faltaBreakEven > 0 ? (
                                <span className="text-amber-400">Faltan {fmt(m.faltaBreakEven)}</span>
                              ) : (
                                <span className="text-emerald-400">0,00 € (¡Conseguido!)</span>
                              )}
                            </td>
                          </tr>

                          <tr className="bg-black/20">
                            <td colSpan={3} className="py-3 px-5">
                              <div className="flex justify-between text-xs font-bold mb-1.5">
                                <span className="text-slate-300">Progreso Break-Even ({fmt(m.recolectado)} de {fmt(m.invertidoTotal)})</span>
                                <span className={superado ? 'text-emerald-400 font-black' : 'text-amber-300 font-black'}>
                                  {m.breakEvenPct.toFixed(1)}%
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-700 ${
                                    superado
                                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                                      : 'bg-gradient-to-r from-amber-500 to-cyan-400'
                                  }`}
                                  style={{ width: `${Math.min(100, m.breakEvenPct)}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* TABLA 2: RECOLECCIÓN Y BENEFICIO LIMPIO QUE PASA A LA CAJA */}
                    <div className={`${glass} rounded-3xl overflow-hidden border border-cyan-400/25 flex flex-col justify-between`}>
                      <div>
                        <div className="px-5 py-3.5 bg-white/[0.03] border-b border-white/10 flex items-center justify-between">
                          <span className="text-xs font-black uppercase tracking-wider text-cyan-300">
                            2. Tabla de Recolección y Beneficio Limpio (Pasa a Caja)
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-cyan-500/15 text-cyan-300">
                            ROI Neto: {m.roi.toFixed(1)}%
                          </span>
                        </div>

                        <table className="w-full text-sm">
                          <thead className="text-[11px] uppercase text-slate-400 bg-black/20 border-b border-white/10">
                            <tr>
                              <th className="py-2.5 px-5 text-left">Concepto</th>
                              <th className="py-2.5 px-3 text-left">Rendimiento</th>
                              <th className="py-2.5 px-5 text-right">Importe</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/10">
                            <tr className="hover:bg-white/[0.02]">
                              <td className="py-3.5 px-5 font-bold">Total Recolectado</td>
                              <td className="py-3.5 px-3 text-xs text-slate-400">
                                {m.udsVendidas} de {m.udsCompradas} uds vendidas ({m.udsCompradas > 0 ? ((m.udsVendidas / m.udsCompradas) * 100).toFixed(0) : 0}%)
                              </td>
                              <td className="py-3.5 px-5 text-right font-black text-base text-cyan-300">
                                {fmt(m.recolectado)}
                              </td>
                            </tr>

                            <tr className="hover:bg-white/[0.02]">
                              <td className="py-3.5 px-5 font-bold">Total Gastos Descontados</td>
                              <td className="py-3.5 px-3 text-xs text-slate-400">
                                Lote ({fmt(m.invPrendas + m.envio)}) + Extras ({fmt(m.gastosExtraTotal)})
                              </td>
                              <td className="py-3.5 px-5 text-right font-bold text-rose-400">
                                -{fmt(m.invertidoTotal)}
                              </td>
                            </tr>

                            <tr className="hover:bg-white/[0.02]">
                              <td className="py-3.5 px-5 font-black">Beneficio Limpio a Caja</td>
                              <td className="py-3.5 px-3 text-xs text-slate-400">
                                {m.limpioReal >= 0 ? '100% limpio libre de todo gasto' : 'En fase de amortización'}
                              </td>
                              <td className={`py-3.5 px-5 text-right font-black text-base ${m.limpioReal >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                                {m.limpioReal >= 0 ? `+${fmt(m.limpioReal)}` : fmt(m.limpioReal)}
                              </td>
                            </tr>

                            <tr className="bg-black/20">
                              <td className="py-3.5 px-5 text-xs font-bold text-violet-300">
                                Proyección Limpia al 100%
                              </td>
                              <td className="py-3.5 px-3 text-xs text-slate-400">
                                {m.udsStock} uds disp. ({fmt(m.valorStockVivo)} en stock)
                              </td>
                              <td className="py-3.5 px-5 text-right font-black text-sm text-violet-300">
                                {m.proyeccion100 >= 0 ? `+${fmt(m.proyeccion100)}` : fmt(m.proyeccion100)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* 3. MÓDULO DE GASTOS EXTRA DE ESTE LOTE (DESTACAR, MÓVILES, BOLSAS, ETC.) */}
                  <div className={`${glass} rounded-3xl p-5 space-y-4 border border-violet-400/25`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-violet-300 flex items-center gap-2">
                          <Sparkles className="w-4 h-4" /> Gastos Extra de este Lote ({fmt(m.gastosExtraTotal)})
                        </h3>
                        <p className="text-xs text-slate-400">
                          Todo lo que apuntes aquí (destacar anuncios, móviles/SIMs, bolsas, precinto...) se resta directamente en este lote para que a La Caja pase limpio
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CATS_EXTRA_LOTE.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setExCat(c.id);
                              if (!exConcepto) setExConcepto(c.label.replace(/^[^\s]+\s/, ''));
                            }}
                            className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition ${c.badge}`}
                          >
                            + {c.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <form onSubmit={guardarGastoExtraLote} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
                      <input
                        type="text"
                        placeholder="Concepto (ej: Destacar Vomero / Compra móvil / Bolsas)"
                        value={exConcepto}
                        onChange={(e) => setExConcepto(e.target.value)}
                        required
                        className="lg:col-span-4 bg-black/35 border border-white/15 rounded-2xl px-4 py-2.5 text-sm"
                      />
                      <select
                        value={exCat}
                        onChange={(e) => setExCat(e.target.value)}
                        className="lg:col-span-3 bg-[#0d1326] border border-white/15 rounded-2xl px-3 py-2.5 text-sm"
                      >
                        {CATS_EXTRA_LOTE.map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Importe €"
                        value={exImporte}
                        onChange={(e) => setExImporte(e.target.value)}
                        required
                        className="lg:col-span-2 bg-black/35 border border-white/15 rounded-2xl px-3.5 py-2.5 text-sm font-bold"
                      />
                      <input
                        type="date"
                        value={exFecha}
                        onChange={(e) => setExFecha(e.target.value)}
                        className="lg:col-span-2 bg-black/35 border border-white/15 rounded-2xl px-3 py-2.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="lg:col-span-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 text-white font-black text-xs shadow-lg"
                      >
                        {editingExtraId ? 'OK' : '+ Añadir'}
                      </button>
                    </form>

                    {m.gastosLoteLista.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 max-h-48 overflow-y-auto pr-1">
                        {m.gastosLoteLista.map((gd) => {
                          const catObj = CATS_EXTRA_LOTE.find((c) => c.id === gd.categoria) || CATS_EXTRA_LOTE[3];
                          return (
                            <div key={gd.id} className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-black/30 border border-white/10 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={`px-2 py-0.5 rounded-lg font-bold border shrink-0 ${catObj.badge}`}>
                                  {catObj.label}
                                </span>
                                <span className="font-bold truncate">{gd.concepto}</span>
                                <span className="text-slate-400 shrink-0">· {(gd.fecha || '').slice(0, 10)}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-black text-rose-400">-{fmt(gd.importe)}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExtraId(gd.id);
                                    setExConcepto(gd.concepto || '');
                                    setExImporte(String(gd.importe || ''));
                                    setExCat(gd.categoria || 'destacar');
                                    setExFecha((gd.fecha || todayISO).slice(0, 10));
                                  }}
                                  className="text-slate-400 hover:text-cyan-300"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (window.confirm('¿Eliminar este gasto extra del lote?')) {
                                      await deleteDoc(doc(db, 'gastos_generales', gd.id));
                                    }
                                  }}
                                  className="text-slate-400 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 4. BARRA HORIZONTAL + AÑADIR ARTÍCULO AL LOTE */}
                  <form onSubmit={crearProducto} className={`${glass} rounded-3xl p-5 space-y-3`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-300">+ Añadir Artículo al Lote</span>
                      <button
                        type="button"
                        onClick={() => setShowPlantillaFields(!showPlantillaFields)}
                        className="px-3.5 py-1.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold"
                      >
                        + Plantilla Título/Descripción
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
                      <label className="lg:col-span-2 px-4 py-2.5 rounded-2xl bg-black/35 hover:bg-black/50 border border-white/15 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-indigo-300" />
                        {pFoto ? 'Foto Lista ✓' : 'Subir Foto'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            if (e.target.files?.[0]) setPFoto(await compressImg(e.target.files[0]));
                          }}
                        />
                      </label>

                      <input
                        placeholder="Modelo (ej. Nike Vomero 5)"
                        value={pNombre}
                        onChange={(e) => setPNombre(e.target.value)}
                        required
                        className="lg:col-span-3 bg-black/35 border border-white/15 rounded-2xl px-4 py-2.5 text-sm"
                      />
                      <input
                        placeholder="Tallas (ej. 41:2, 42:3)"
                        value={pTallas}
                        onChange={(e) => setPTallas(e.target.value)}
                        className="lg:col-span-2 bg-black/35 border border-white/15 rounded-2xl px-3.5 py-2.5 text-sm"
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="Uds"
                        value={pUds}
                        onChange={(e) => setPUds(e.target.value)}
                        className="lg:col-span-1 bg-black/35 border border-white/15 rounded-2xl px-3 py-2.5 text-sm text-center"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Compra €"
                        value={pCoste}
                        onChange={(e) => setPCoste(e.target.value)}
                        required
                        className="lg:col-span-1 bg-black/35 border border-white/15 rounded-2xl px-3 py-2.5 text-sm"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Venta €"
                        value={pVentaObj}
                        onChange={(e) => setPVentaObj(e.target.value)}
                        required
                        className="lg:col-span-1 bg-black/35 border border-white/15 rounded-2xl px-3 py-2.5 text-sm"
                      />
                      <button
                        type="submit"
                        className="lg:col-span-2 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-400 text-white font-black text-xs shadow-lg hover:opacity-95"
                      >
                        + Subir Stock
                      </button>
                    </div>

                    {showPlantillaFields && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        <input
                          placeholder="Título para copiar en Vinted..."
                          value={pTituloVinted}
                          onChange={(e) => setPTituloVinted(e.target.value)}
                          className="bg-black/35 border border-white/15 rounded-2xl px-4 py-2 text-xs"
                        />
                        <input
                          placeholder="Descripción para copiar en Vinted..."
                          value={pDescVinted}
                          onChange={(e) => setPDescVinted(e.target.value)}
                          className="bg-black/35 border border-white/15 rounded-2xl px-4 py-2 text-xs"
                        />
                      </div>
                    )}
                  </form>

                  {/* 5. TABLA DE ARTÍCULOS DEL LOTE */}
                  <div className={`${glass} rounded-3xl p-5 space-y-4 overflow-x-auto`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-2 bg-black/35 border border-white/10 rounded-2xl px-3.5 py-2">
                          <Search className="w-3.5 h-3.5 text-slate-400" />
                          <input
                            placeholder="Filtrar artículo..."
                            value={loteSearch}
                            onChange={(e) => setLoteSearch(e.target.value)}
                            className="bg-transparent text-xs outline-none w-40"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setOnlyStale(!onlyStale)}
                          className={`px-3.5 py-2 rounded-2xl text-xs font-bold border flex items-center gap-1.5 ${
                            onlyStale
                              ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                              : 'bg-black/30 text-slate-300 border-white/10'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" /> +12d Resubir ({staleCount})
                        </button>
                      </div>
                      <span className="text-xs text-slate-400 font-semibold">{filteredProds.length} modelos</span>
                    </div>

                    <table className="w-full text-sm text-left">
                      <thead className="text-[11px] uppercase text-slate-400 border-b border-white/10">
                        <tr>
                          <th className="py-3 px-2">Artículo / Tallas</th>
                          <th className="py-3 px-2">Compra</th>
                          <th className="py-3 px-2">Objetivo</th>
                          <th className="py-3 px-2 text-center">Comp / Vend</th>
                          <th className="py-3 px-2 text-center">Disp</th>
                          <th className="py-3 px-2">Ingresado</th>
                          <th className="py-3 px-2 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {filteredProds.map((p) => {
                          const comp = Number(p.unidadesCompradas) || 0;
                          const st = ventasPorProd[p.id] || { uds: 0, ingresado: 0 };
                          const stock = Math.max(0, comp - st.uds);
                          const refDate = p.lastRelistAt || p.creadoEn;
                          const diasSinMov = refDate ? Math.floor((Date.now() - new Date(refDate).getTime()) / 86400000) : 0;
                          const estancado = stock > 0 && diasSinMov >= 12;

                          return (
                            <tr key={p.id} className="hover:bg-white/5 transition">
                              <td className="py-3.5 px-2">
                                <div className="flex items-center gap-3">
                                  {p.foto ? (
                                    <img src={p.foto} alt="" className="w-11 h-11 rounded-2xl object-cover border border-white/15" />
                                  ) : (
                                    <div className="w-11 h-11 rounded-2xl bg-white/5 flex items-center justify-center text-[10px] text-slate-500">IMG</div>
                                  )}
                                  <div>
                                    <div className="font-black flex items-center gap-2">
                                      {p.nombre}
                                      {estancado && (
                                        <button
                                          onClick={() => updateDoc(doc(db, 'productos', p.id), { lastRelistAt: new Date().toISOString() })}
                                          className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 text-[10px] font-black"
                                          title="Marcar como resubido hoy"
                                        >
                                          🕒 +{diasSinMov}d · Resubir
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {Object.entries(p.tallas || {}).map(([t, q]) => (
                                        <button
                                          key={t}
                                          disabled={Number(q) <= 0}
                                          onClick={() => abrirVenta(p, t)}
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                            Number(q) > 0
                                              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30 hover:bg-cyan-500/30'
                                              : 'bg-white/5 text-slate-500 border-white/5 line-through'
                                          }`}
                                        >
                                          {t}: {q}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-2 font-semibold">{fmt(p.precioCompra)}</td>
                              <td className="py-3.5 px-2 font-black">{fmt(p.precioVentaObjetivo)}</td>
                              <td className="py-3.5 px-2 text-center">
                                <button
                                  onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl hover:bg-white/10 font-black text-xs"
                                  title="Editar unidades compradas"
                                >
                                  {comp} / {st.uds} <Edit3 className="w-3 h-3 text-indigo-400" />
                                </button>
                              </td>
                              <td className="py-3.5 px-2 text-center">
                                <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                                  stock > 0 ? 'bg-cyan-500/20 text-cyan-300' : 'bg-rose-500/20 text-rose-400'
                                }`}>
                                  {stock}
                                </span>
                              </td>
                              <td className="py-3.5 px-2 font-black text-cyan-400">{fmt(st.ingresado)}</td>
                              <td className="py-3.5 px-2">
                                <div className="flex items-center justify-end gap-1.5">
                                  {stock > 0 ? (
                                    <button
                                      onClick={() => abrirVenta(p)}
                                      className="px-4 py-1.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 text-white font-black text-xs shadow"
                                    >
                                      Vender
                                    </button>
                                  ) : (
                                    <span className="px-3.5 py-1.5 rounded-2xl bg-white/5 text-slate-500 font-bold text-xs">
                                      Agotado
                                    </span>
                                  )}
                                  <button
                                    onClick={() => setPlantillaModal(p)}
                                    className="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10"
                                    title="Plantilla Vinted"
                                  >
                                    <Copy className="w-3.5 h-3.5 text-slate-300" />
                                  </button>
                                  <button
                                    onClick={() => duplicarProducto(p)}
                                    className="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10"
                                    title="Duplicar prenda"
                                  >
                                    <Plus className="w-3.5 h-3.5 text-slate-300" />
                                  </button>
                                  <button
                                    onClick={() => setEditProdModal({ ...p, tallasText: stringifyTallas(p.tallas) })}
                                    className="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10"
                                    title="Editar producto y unidades"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-cyan-300" />
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (window.confirm(`¿Borrar "${p.nombre}"?`)) {
                                        await deleteDoc(doc(db, 'productos', p.id));
                                      }
                                    }}
                                    className="p-2 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/20"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* 6. HISTORIAL DE VENTAS DEL LOTE */}
                  <div className={`${glass} rounded-3xl p-5`}>
                    <h3 className="text-xs font-black uppercase tracking-wider text-indigo-300 mb-3">
                      Historial de Ventas del Lote ({ventasDelLote.length})
                    </h3>
                    {ventasDelLote.length === 0 ? (
                      <p className="text-xs text-slate-400">Todavía no hay ventas registradas en este lote.</p>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                        {ventasDelLote.map((v) => (
                          <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-black/25 border border-white/10 text-xs sm:text-sm">
                            <div>
                              <span className="font-black">{v.productoNombre}</span>
                              {v.talla && <span className="ml-2 px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-xs">Talla {v.talla}</span>}
                              <span className="text-xs text-slate-400 ml-2">
                                · {v.cuentaNombre || 'Manual'} · {(v.fecha || '').slice(0, 10)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-black text-cyan-400 mr-1">{fmt(v.precioVenta)}</span>
                              <button
                                onClick={() =>
                                  setEditVentaModal({
                                    orig: v,
                                    nuevoPrecio: String(v.precioVenta),
                                    nuevaFecha: (v.fecha || '').slice(0, 10),
                                    nuevaCuentaId: v.cuentaId || '',
                                    nuevaTalla: v.talla || ''
                                  })
                                }
                                className="px-3 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold text-xs"
                              >
                                Editar
                              </button>
                              <button
                                onClick={() => anularVenta(v)}
                                className="px-3 py-1 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold text-xs"
                              >
                                Anular
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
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
            onOpenLote={(id) => {
              setSelectedLoteId(id);
              setActiveTab('lotes');
            }}
            onEditVenta={(v) =>
              setEditVentaModal({
                orig: v,
                nuevoPrecio: String(v.precioVenta),
                nuevaFecha: (v.fecha || '').slice(0, 10),
                nuevaCuentaId: v.cuentaId || '',
                nuevaTalla: v.talla || ''
              })
            }
            onVoidVenta={anularVenta}
            onSaveCuenta={async (c, id) => {
              if (id) await updateDoc(doc(db, 'cuentas', id), c);
              else await addDoc(collection(db, 'cuentas'), c);
            }}
            onDeleteCuenta={async (id) => {
              if (window.confirm('¿Eliminar multicuenta?')) await deleteDoc(doc(db, 'cuentas', id));
            }}
            onChangePassword={async (socio, pass) => {
              await setDoc(doc(db, 'config', 'accesos'), { [socio]: pass }, { merge: true });
              alert(`Contraseña de ${socio} actualizada.`);
            }}
            onCleanOrphanSales={async () => {
              const validIds = new Set(productos.map((p) => p.id));
              let borradas = 0;
              for (const v of ventas) {
                if (v.productoId && !validIds.has(v.productoId)) {
                  await deleteDoc(doc(db, 'ventas', v.id));
                  borradas++;
                }
              }
              alert(`Revisión completada. Ventas huérfanas limpiadas: ${borradas}`);
            }}
            onExportCSV={exportarCSV}
            onExportJSON={exportarJSON}
            onImportJSON={importarJSON}
          />
        )}
      </main>

      {/* DOCK FLOTANTE MÓVIL */}
      <nav className="md:hidden fixed bottom-3 inset-x-4 z-40 bg-[#0e1324]/95 border border-white/15 backdrop-blur-2xl rounded-3xl p-2 flex justify-around shadow-2xl">
        {[
          { id: 'lotes', label: 'Lotes', icon: Package },
          { id: 'caja', label: 'La Caja', icon: Wallet },
          { id: 'multicuentas', label: 'Cuentas', icon: Smartphone },
          { id: 'admin', label: 'Admin', icon: Shield }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 rounded-2xl text-[11px] font-bold flex flex-col items-center gap-0.5 ${
                activeTab === t.id ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </nav>

      {/* MODAL SPOTLIGHT GLOBAL */}
      {spotlightOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-start justify-center p-4 pt-20">
          <div className={`${glass} w-full max-w-2xl rounded-3xl p-5 space-y-4`}>
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <Search className="w-5 h-5 text-cyan-400" />
              <input
                autoFocus
                placeholder="Busca por modelo, talla disponible (ej: 42) o nombre de lote..."
                value={spotQuery}
                onChange={(e) => setSpotQuery(e.target.value)}
                className="flex-1 bg-transparent outline-none text-sm font-bold"
              />
              <button onClick={() => setSpotlightOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {productos
                .filter((p) => {
                  const q = spotQuery.toLowerCase().trim();
                  if (!q) return true;
                  const matchName = (p.nombre || '').toLowerCase().includes(q);
                  const matchTalla = Object.entries(p.tallas || {}).some(
                    ([t, qty]) => t.toLowerCase().includes(q) && Number(qty) > 0
                  );
                  return matchName || matchTalla;
                })
                .slice(0, 20)
                .map((p) => {
                  const st = ventasPorProd[p.id]?.uds || 0;
                  const disp = Math.max(0, (Number(p.unidadesCompradas) || 0) - st);
                  return (
                    <div key={p.id} className="flex items-center justify-between p-3 rounded-2xl bg-black/30 border border-white/10 text-xs">
                      <div>
                        <div className="font-bold text-sm">{p.nombre}</div>
                        <div className="text-slate-400">
                          Stock: {disp} uds · Obj: {fmt(p.precioVentaObjetivo)} · {stringifyTallas(p.tallas)}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {disp > 0 && (
                          <button
                            onClick={() => {
                              setSpotlightOpen(false);
                              abrirVenta(p);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black"
                          >
                            ⚡ Vender
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setSpotlightOpen(false);
                            setSelectedLoteId(p.loteId);
                            setActiveTab('lotes');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white/10 font-bold"
                        >
                          Ir al Lote
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE VENTA / VENTA RÁPIDA */}
      {ventaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={confirmarVenta} className={`${glass} w-full max-w-md rounded-3xl p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-emerald-400">⚡ Confirmar Venta</h3>
              <button type="button" onClick={() => setVentaModal(null)}><X className="w-5 h-5" /></button>
            </div>

            {!ventaModal.prod ? (
              <div className="space-y-2">
                <input
                  placeholder="Buscar prenda con stock disponible..."
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
                />
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {productos
                    .filter((p) => {
                      const disp = (Number(p.unidadesCompradas) || 0) - (ventasPorProd[p.id]?.uds || 0);
                      return disp > 0 && (p.nombre || '').toLowerCase().includes(quickSearch.toLowerCase());
                    })
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => abrirVenta(p)}
                        className="w-full text-left p-2.5 rounded-xl bg-black/30 hover:bg-cyan-500/15 border border-white/10 text-xs flex justify-between"
                      >
                        <span className="font-bold">{p.nombre}</span>
                        <span className="text-cyan-300 font-black">{fmt(p.precioVentaObjetivo)}</span>
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              <>
                <div className="p-3 rounded-2xl bg-black/30 border border-white/10 text-sm font-bold">
                  {ventaModal.prod.nombre}
                </div>

                {Object.keys(ventaModal.prod.tallas || {}).length > 0 && (
                  <div>
                    <label className="text-xs text-slate-400 font-bold">Selecciona Talla Vendida</label>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {Object.entries(ventaModal.prod.tallas).map(([t, q]) => (
                        <button
                          key={t}
                          type="button"
                          disabled={Number(q) <= 0}
                          onClick={() => setVTalla(t)}
                          className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                            vTalla === t ? 'bg-cyan-500 text-slate-950 border-cyan-300' : 'bg-black/30 border-white/10'
                          }`}
                        >
                          {t} ({q})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 font-bold">Precio Venta Final (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={vPrecio}
                      onChange={(e) => setVPrecio(e.target.value)}
                      className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 font-black"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-bold">Fecha Venta</label>
                    <input
                      type="date"
                      value={vFecha}
                      onChange={(e) => setVFecha(e.target.value)}
                      className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-400 font-bold">Cuenta de Vinted</label>
                  <select
                    value={vCuentaId}
                    onChange={(e) => setVCuentaId(e.target.value)}
                    className="mt-1 w-full bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="">Venta Manual / Sin cuenta</option>
                    {cuentas.map((c) => (
                      <option key={c.id} value={c.id}>
                        @{c.usuarioVinted} ({c.dispositivo || c.tipo})
                      </option>
                    ))}
                  </select>
                </div>

                <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-sm">
                  Registrar Venta
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {/* MODAL EDITAR PRODUCTO Y UNIDADES COMPRADAS */}
      {editProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={guardarEdicionProducto} className={`${glass} w-full max-w-lg rounded-3xl p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-cyan-300">Editar Producto y Unidades</h3>
              <button type="button" onClick={() => setEditProdModal(null)}><X className="w-5 h-5" /></button>
            </div>

            <input
              value={editProdModal.nombre}
              onChange={(e) => setEditProdModal({ ...editProdModal, nombre: e.target.value })}
              className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold"
              required
            />

            <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-between">
              <div>
                <div className="text-xs font-black uppercase text-cyan-300">Unidades Compradas</div>
                <div className="text-[11px] text-slate-300">
                  Vendidas: {ventasPorProd[editProdModal.id]?.uds || 0} · Stock resultante:{' '}
                  <strong>
                    {Math.max(0, (parseInt(editProdModal.unidadesCompradas, 10) || 0) - (ventasPorProd[editProdModal.id]?.uds || 0))}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEditProdModal({
                      ...editProdModal,
                      unidadesCompradas: Math.max(
                        ventasPorProd[editProdModal.id]?.uds || 1,
                        (parseInt(editProdModal.unidadesCompradas, 10) || 1) - 1
                      )
                    })
                  }
                  className="w-9 h-9 rounded-xl bg-white/10 font-black text-lg"
                >
                  -
                </button>
                <input
                  type="number"
                  value={editProdModal.unidadesCompradas}
                  onChange={(e) => setEditProdModal({ ...editProdModal, unidadesCompradas: e.target.value })}
                  className="w-16 text-center bg-black/50 border border-white/20 rounded-xl py-1.5 font-black"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditProdModal({
                      ...editProdModal,
                      unidadesCompradas: (parseInt(editProdModal.unidadesCompradas, 10) || 0) + 1
                    })
                  }
                  className="w-9 h-9 rounded-xl bg-white/10 font-black text-lg"
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Coste Compra Ud (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editProdModal.precioCompra}
                  onChange={(e) => setEditProdModal({ ...editProdModal, precioCompra: e.target.value })}
                  className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Precio Venta Objetivo (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editProdModal.precioVentaObjetivo}
                  onChange={(e) => setEditProdModal({ ...editProdModal, precioVentaObjetivo: e.target.value })}
                  className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center">
                <label className="text-xs text-slate-400">Tallas disponibles (ej: 40:1, 42:2)</label>
                <button
                  type="button"
                  onClick={() => {
                    const sum = Object.values(parseTallas(editProdModal.tallasText)).reduce((a, b) => a + b, 0);
                    const vend = ventasPorProd[editProdModal.id]?.uds || 0;
                    setEditProdModal({ ...editProdModal, unidadesCompradas: sum + vend });
                  }}
                  className="text-[11px] text-cyan-300 font-bold"
                >
                  Sincronizar uds con suma de tallas
                </button>
              </div>
              <input
                value={editProdModal.tallasText}
                onChange={(e) => setEditProdModal({ ...editProdModal, tallasText: e.target.value })}
                className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <button type="submit" className="w-full py-3 rounded-2xl bg-cyan-500 text-slate-950 font-black text-sm">
              Guardar Cambios del Producto
            </button>
          </form>
        </div>
      )}

      {/* MODAL EDITAR VENTA YA REALIZADA */}
      {editVentaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={guardarEdicionVenta} className={`${glass} w-full max-w-md rounded-3xl p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-cyan-300">Editar Venta Realizada</h3>
              <button type="button" onClick={() => setEditVentaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="text-sm font-bold">{editVentaModal.orig.productoNombre}</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Precio Real Vendido (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editVentaModal.nuevoPrecio}
                  onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevoPrecio: e.target.value })}
                  className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 font-black"
                  required
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Fecha de Venta</label>
                <input
                  type="date"
                  value={editVentaModal.nuevaFecha}
                  onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevaFecha: e.target.value })}
                  className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Talla vendida</label>
                <input
                  value={editVentaModal.nuevaTalla}
                  onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevaTalla: e.target.value })}
                  className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Cuenta Vinted</label>
                <select
                  value={editVentaModal.nuevaCuentaId}
                  onChange={(e) => setEditVentaModal({ ...editVentaModal, nuevaCuentaId: e.target.value })}
                  className="mt-1 w-full bg-[#0d1326] border border-white/15 rounded-xl px-3 py-2 text-sm"
                >
                  <option value="">Manual</option>
                  {cuentas.map((c) => (
                    <option key={c.id} value={c.id}>@{c.usuarioVinted}</option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-sm">
              Guardar y Recalcular Caja
            </button>
          </form>
        </div>
      )}

      {/* MODAL COLA DE ENVÍOS */}
      {enviosOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`${glass} w-full max-w-2xl rounded-3xl p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-amber-300">📦 Cola de Envíos y Paquetería ({enviosPendientes.length})</h3>
              <button onClick={() => setEnviosOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {enviosPendientes.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">Todos los paquetes están entregados.</p>
              ) : (
                enviosPendientes.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-black/30 border border-white/10 text-xs">
                    <div>
                      <div className="font-bold text-sm">
                        {v.productoNombre} {v.talla && <span className="text-cyan-300">(Talla {v.talla})</span>}
                      </div>
                      <div className="text-slate-400">
                        Cuenta: <strong className="text-white">{v.cuentaNombre || 'Manual'}</strong> · Móvil: {v.dispositivo || '—'}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      {['pendiente', 'enviado', 'entregado'].map((est) => (
                        <button
                          key={est}
                          onClick={() => updateDoc(doc(db, 'ventas', v.id), { estadoEnvio: est })}
                          className={`px-2.5 py-1 rounded-xl font-bold capitalize ${
                            (v.estadoEnvio || 'pendiente') === est
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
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

      {/* MODAL CALCULADORA DE REGATEOS / ROI */}
      {calcOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`${glass} w-full max-w-sm rounded-3xl p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-violet-300">🧮 Calculadora de Regateos</h3>
              <button onClick={() => setCalcOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-slate-400">Coste Ud (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={calcCoste}
                  onChange={(e) => setCalcCoste(e.target.value)}
                  className="mt-1 w-full bg-black/40 border border-white/15 rounded-xl px-2.5 py-2 font-black text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] text-violet-300">✨ Extra (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={calcDestacar}
                  onChange={(e) => setCalcDestacar(e.target.value)}
                  className="mt-1 w-full bg-black/40 border border-violet-400/30 rounded-xl px-2.5 py-2 font-black text-sm text-violet-200"
                />
              </div>
              <div>
                <label className="text-[11px] text-cyan-300">Oferta (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={calcOferta}
                  onChange={(e) => setCalcOferta(e.target.value)}
                  className="mt-1 w-full bg-black/40 border border-cyan-400/30 rounded-xl px-2.5 py-2 font-black text-sm text-cyan-200"
                />
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-1">
              <div className="flex justify-between text-sm">
                <span>Beneficio Limpio:</span>
                <strong className={calcNetoSim >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{fmt(calcNetoSim)}</strong>
              </div>
              <div className="flex justify-between text-sm">
                <span>ROI real:</span>
                <strong className="text-cyan-300">{calcRoiSim.toFixed(1)}%</strong>
              </div>
              <div className="text-[11px] text-slate-400 pt-2 border-t border-white/10">
                Precio mínimo recomendado (x2 coste total): <strong>{fmt(costeTotalCalc * 2)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL COPIAR PLANTILLA VINTED */}
      {plantillaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`${glass} w-full max-w-md rounded-3xl p-6 space-y-4`}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-lg text-violet-300">📋 Plantilla Vinted</h3>
              <button onClick={() => setPlantillaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-black/30 border border-white/10">
                <div className="text-slate-400 mb-1">Título:</div>
                <div className="font-bold">{plantillaModal.tituloVinted || plantillaModal.nombre}</div>
                <button
                  onClick={() => navigator.clipboard.writeText(plantillaModal.tituloVinted || plantillaModal.nombre)}
                  className="mt-2 px-3 py-1 rounded-lg bg-violet-500 text-white font-bold"
                >
                  Copiar Título
                </button>
              </div>
              <div className="p-3 rounded-2xl bg-black/30 border border-white/10">
                <div className="text-slate-400 mb-1">Descripción:</div>
                <div className="whitespace-pre-wrap">{plantillaModal.descripcionVinted || '—'}</div>
                <button
                  onClick={() => navigator.clipboard.writeText(plantillaModal.descripcionVinted || '')}
                  className="mt-2 px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold"
                >
                  Copiar Descripción
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
