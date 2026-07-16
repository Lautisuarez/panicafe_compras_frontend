import { useState, useRef, useCallback, useEffect } from "react";
import { useToast } from "@chakra-ui/react";
import { logout } from "../../protected/AuthService";
import {
  parseInvoicePdf,
  parseInvoicePdfAI,
  matchInvoiceItems,
  saveStock,
  fetchInvoiceStockLocales,
} from "../../api/invoices";
import { EMPTY_ITEM } from "./constants";
import {
  buildMatchPayloadItems,
  initialSelectionsFromMatch,
  initialSelectionProductsFromMatch,
  buildSaveStockPayload,
  normalizeCuit,
  lineReconciliation,
} from "./matchHelpers";

export function useInvoiceScanner() {
  const [redirect, setRedirect] = useState(false);
  const [loading, setLoading] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [fileName, setFileName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [step, setStep] = useState("method");
  // "arca" -> existing custom AFIP parser; "ai" -> Claude-powered parser
  const [method, setMethod] = useState(null);

  const [matchData, setMatchData] = useState(null);
  const [selections, setSelections] = useState([]);
  const [selectionProducts, setSelectionProducts] = useState([]);
  const [invoiceLocales, setInvoiceLocales] = useState([]);
  const [invoiceLocalesLoading, setInvoiceLocalesLoading] = useState(false);
  const [selectedLocalId, setSelectedLocalId] = useState(null);

  const fileInputRef = useRef(null);
  const toast = useToast();

  const logoutHandler = () => {
    logout();
    setRedirect(true);
  };

  const selectMethod = (nextMethod) => {
    if (nextMethod !== "arca" && nextMethod !== "ai") return;
    setMethod(nextMethod);
    setStep("upload");
  };

  const goBackToMethod = () => {
    setInvoice(null);
    setFileName("");
    setMethod(null);
    setStep("method");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const goBackToEdit = () => setStep("edit");

  const updateField = (section, field, value) => {
    setInvoice((prev) => ({
      ...prev,
      [section]: { ...prev[section], [field]: value },
    }));
  };

  const updateItem = (index, field, value) => {
    setInvoice((prev) => {
      const items = [...(prev.items || [])];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, items };
    });
  };

  const addItem = () => {
    setInvoice((prev) => ({
      ...prev,
      items: [...(prev.items || []), { ...EMPTY_ITEM }],
    }));
  };

  const removeItem = (index) => {
    setInvoice((prev) => ({
      ...prev,
      items: (prev.items || []).filter((_, i) => i !== index),
    }));
  };

  const processFile = useCallback(
    async (file) => {
      if (!file || file.type !== "application/pdf") {
        toast({
          title: "Archivo invalido",
          description: "Solo se aceptan archivos PDF.",
          status: "error",
          duration: 4000,
        });
        return;
      }

      // Defensive: if the user landed on upload without choosing a method,
      // bounce them back rather than guessing.
      if (method !== "arca" && method !== "ai") {
        toast({
          title: "Seleccioná un método",
          description: "Elegí ARCA u Otras antes de subir la factura.",
          status: "warning",
          duration: 4000,
        });
        setStep("method");
        return;
      }

      setFileName(file.name);
      setLoading(true);
      setMatchData(null);
      setSelections([]);
      setSelectionProducts([]);
      setInvoiceLocales([]);
      setSelectedLocalId(null);

      try {
        const data =
          method === "ai"
            ? await parseInvoicePdfAI(file)
            : await parseInvoicePdf(file);
        setInvoice(data);
        setStep("edit");
        toast({
          title: "PDF procesado",
          description:
            "Revisa y corrige los datos si hace falta, luego continua con la asignacion de productos.",
          status: "success",
          duration: 4000,
        });
      } catch (err) {
        toast({
          title: "Error al procesar",
          description: err.message,
          status: "error",
          duration: 5000,
        });
        setInvoice(null);
        setStep("upload");
      } finally {
        setLoading(false);
      }
    },
    [method, toast]
  );

  useEffect(() => {
    if (step !== "match") {
      return undefined;
    }
    let cancelled = false;
    setInvoiceLocalesLoading(true);
    fetchInvoiceStockLocales()
      .then((rows) => {
        if (cancelled) return;
        setInvoiceLocales(Array.isArray(rows) ? rows : []);
        setSelectedLocalId((prev) =>
          prev != null ? prev : Array.isArray(rows) && rows[0] ? rows[0].id : null
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setInvoiceLocales([]);
        toast({
          title: "No se pudieron cargar los locales",
          description: err.message,
          status: "error",
          duration: 5000,
        });
      })
      .finally(() => {
        if (!cancelled) setInvoiceLocalesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [step, toast]);

  const goToMatchStep = async () => {
    if (!invoice || !(invoice.items || []).length) {
      toast({
        title: "Sin items",
        description: "Agrega al menos un item de factura antes de continuar.",
        status: "warning",
        duration: 4000,
      });
      return;
    }

    setLoading(true);
    try {
      const matchResult = await matchInvoiceItems(
        buildMatchPayloadItems(invoice)
      );
      setMatchData(matchResult);
      const n = invoice.items.length;
      setSelections(initialSelectionsFromMatch(matchResult, n));
      setSelectionProducts(initialSelectionProductsFromMatch(matchResult, n));
      setStep("match");
      toast({
        title: "Productos cargados",
        description:
          "Asigna o corrige cada producto y confirma el ingreso de stock.",
        status: "success",
        duration: 3000,
      });
    } catch (err) {
      toast({
        title: "Error al buscar productos",
        description: err.message,
        status: "error",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const updateProductSelection = (index, codigo, producto) => {
    setSelections((prev) => {
      const next = [...prev];
      next[index] = codigo;
      return next;
    });
    setSelectionProducts((prev) => {
      const next = [...prev];
      next[index] = producto;
      return next;
    });
  };

  const handleConfirmStock = async () => {
    // Re-entrancy guard: avoid double-submission when the user clicks the button
    // multiple times before the network response arrives (the cause of the
    // 28/04 triple-registration of FCA 0000-00003597).
    if (loading) return;

    const unmatched = selections.findIndex((s) => s == null);
    if (unmatched !== -1) {
      toast({
        title: "Items sin producto asignado",
        description: `El item ${unmatched + 1} no tiene un producto seleccionado.`,
        status: "warning",
        duration: 4000,
      });
      return;
    }

    if (selectedLocalId == null || !Number.isFinite(Number(selectedLocalId))) {
      toast({
        title: "Selecciona un local",
        description: "Elegi el local de destino antes de confirmar el ingreso.",
        status: "warning",
        duration: 4000,
      });
      return;
    }

    // El proveedor se resuelve por el CUIT del emisor: sin un CUIT valido de
    // 11 digitos la factura se guardaria con idproveedor = 0 (mal cargada).
    if (!normalizeCuit(invoice?.emisor?.cuit)) {
      toast({
        title: "Falta el CUIT del proveedor",
        description:
          "Completa el CUIT del emisor (11 digitos) antes de confirmar el ingreso.",
        status: "warning",
        duration: 4000,
      });
      return;
    }

    // Cada linea tiene que cerrar contra el subtotal de la factura. Ataja el caso
    // de ajustar la cantidad a la unidad del producto sin ajustar el precio.
    const itemsInvoice = invoice?.items || [];
    const idxDesvio = itemsInvoice.findIndex((it) => lineReconciliation(it) !== null);
    if (idxDesvio !== -1) {
      const { esperado, subtotal } = lineReconciliation(itemsInvoice[idxDesvio]);
      toast({
        title: `Item ${idxDesvio + 1}: la cantidad y el precio no cierran`,
        description:
          `Cantidad x precio da ${esperado.toFixed(2)} pero la factura dice ${subtotal.toFixed(2)}. ` +
          "Revisa la cantidad y el precio unitario (ojo con las unidades: cajones, docenas, bultos).",
        status: "warning",
        duration: 9000,
      });
      return;
    }

    setLoading(true);
    try {
      const payload = buildSaveStockPayload(invoice, selections, {
        idlocal: selectedLocalId,
      });
      const result = await saveStock(payload);
      toast({
        title: "Stock registrado",
        description:
          result.mensaje ||
          "El ingreso de stock fue registrado correctamente.",
        status: "success",
        duration: 5000,
      });
      resetScanner();
    } catch (err) {
      toast({
        title: "Error al registrar stock",
        description: err.message,
        status: "error",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  const resetScanner = () => {
    setInvoice(null);
    setFileName("");
    setStep("method");
    setMethod(null);
    setMatchData(null);
    setSelections([]);
    setSelectionProducts([]);
    setInvoiceLocales([]);
    setSelectedLocalId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const items = invoice?.items || [];
  const itemCount = items.length;
  const allProductsAssigned =
    !!invoice &&
    itemCount > 0 &&
    selections.length >= itemCount &&
    items.every((_, idx) => selections[idx] != null);

  const canConfirmStock =
    allProductsAssigned &&
    selectedLocalId != null &&
    Number.isFinite(Number(selectedLocalId)) &&
    !invoiceLocalesLoading &&
    !!normalizeCuit(invoice?.emisor?.cuit);

  return {
    redirect,
    loading,
    invoice,
    fileName,
    dragOver,
    setDragOver,
    step,
    method,
    matchData,
    selections,
    selectionProducts,
    invoiceLocales,
    invoiceLocalesLoading,
    selectedLocalId,
    setSelectedLocalId,
    fileInputRef,
    allProductsAssigned,
    canConfirmStock,
    logoutHandler,
    selectMethod,
    goBackToMethod,
    goBackToEdit,
    updateField,
    updateItem,
    addItem,
    removeItem,
    processFile,
    goToMatchStep,
    handleFileSelect,
    handleDrop,
    updateProductSelection,
    handleConfirmStock,
    resetScanner,
  };
}
