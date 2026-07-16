import { convertDate, parseArgNumber } from "./invoiceFormat";

/** IVA importe de línea: preferimos subtot c/IVA − subtotal; si faltan, neto × alícuota. */
export function parseLineIva(item) {
  if (!item) return 0;
  const st = parseArgNumber(item.subtotal);
  const conIva = parseArgNumber(item.subtotalConIva);
  if (conIva > 0 && st >= 0 && conIva >= st) {
    return Math.max(0, conIva - st);
  }
  const m = String(item.alicuotaIva || "").match(/(\d+(?:[.,]\d+)?)\s*%?/);
  if (!m) {
    return st > 0 ? Math.round((st * 0.21 + Number.EPSILON) * 10000) / 10000 : 0;
  }
  const rate = parseArgNumber(m[1].replace(",", "."));
  if (st > 0 && rate > 0) {
    return Math.round((st * (rate / 100) + Number.EPSILON) * 10000) / 10000;
  }
  return 0;
}

/** Tolerancia de reconciliacion de linea: 1% del subtotal, minimo $1 (redondeos). */
const RECONCILIACION_TOLERANCIA_PCT = 0.01;

/**
 * La factura siempre cumple: cantidad x precio unitario (neto de bonificacion) = subtotal.
 * Si se ajusta la cantidad sin ajustar el precio (ej. "1,50 cajones" pasado a "360 unidades"
 * dejando el precio por cajon), la cuenta deja de cerrar y el ingreso queda valorizado mal.
 *
 * @returns {null|{esperado: number, subtotal: number}} null si cierra; el desvio si no.
 */
export function lineReconciliation(item) {
  const subtotal = parseArgNumber(item?.subtotal);
  // Sin subtotal en la factura no hay contra que validar.
  if (!(subtotal > 0)) return null;
  const cantidad = parseArgNumber(item?.cantidad);
  const precio = parseArgNumber(item?.precioUnitario);
  const bonif = parseArgNumber(item?.bonificacion);
  const factor = bonif > 0 ? 1 - bonif / 100 : 1;
  const esperado = cantidad * precio * factor;
  const tolerancia = Math.max(subtotal * RECONCILIACION_TOLERANCIA_PCT, 1);
  if (Math.abs(esperado - subtotal) <= tolerancia) return null;
  return { esperado, subtotal };
}

export function buildMatchPayloadItems(inv) {
  return (inv.items || []).map((it) => ({
    producto: it.producto,
    cantidad: it.cantidad,
    precioUnitario: it.precioUnitario,
  }));
}

export function initialSelectionsFromMatch(matchResult, itemCount) {
  return Array.from({ length: itemCount }, (_, idx) => {
    const match = (matchResult.matches || []).find((m) => m.itemIndex === idx);
    if (match && match.sugerencias && match.sugerencias.length > 0) {
      return match.sugerencias[0].codigo;
    }
    return null;
  });
}

export function initialSelectionProductsFromMatch(matchResult, itemCount) {
  return Array.from({ length: itemCount }, (_, idx) => {
    const match = (matchResult.matches || []).find((m) => m.itemIndex === idx);
    return match?.sugerencias?.[0] ?? null;
  });
}

/** AFIP CUIT is 11 digits; strip dashes/spaces and only keep numeric ones. */
export function normalizeCuit(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  return digits.length === 11 ? digits : "";
}

export function buildSaveStockPayload(invoice, selections, { idlocal }) {
  const idlocalNum = Number(idlocal);
  if (!Number.isFinite(idlocalNum)) {
    throw new Error("idlocal invalido");
  }
  const cuitProveedor = normalizeCuit(invoice.emisor?.cuit);
  return {
    comprobante: {
      tipo: invoice.comprobante?.tipo || "A",
      // Codigo AFIP del comprobante (01/06/11 Factura, 03/08/13 Nota de Credito,
      // 02/07/12 Nota de Debito): es lo que distingue FC de NC/ND en el backend.
      codigo: invoice.comprobante?.codigo || "",
      prefijo: invoice.comprobante?.puntoVenta || "00001",
      numero: invoice.comprobante?.numero || "00000000",
      fecha: convertDate(invoice.comprobante?.fechaEmision),
      total: parseArgNumber(invoice.totales?.total),
      bonificacion: 0,
      observaciones: "SCANEADA",
    },
    totales: {
      total: parseArgNumber(invoice.totales?.total),
      netoGravado: parseArgNumber(invoice.totales?.netoGravado),
      // Todas las alicuotas: el backend arma un renglon de impuesto por cada una.
      // Antes solo se enviaba iva21 y las demas alicuotas se perdian.
      iva27: parseArgNumber(invoice.totales?.iva27),
      iva21: parseArgNumber(invoice.totales?.iva21),
      iva105: parseArgNumber(invoice.totales?.iva105),
      iva5: parseArgNumber(invoice.totales?.iva5),
      iva25: parseArgNumber(invoice.totales?.iva25),
    },
    idproveedor: 0,
    cuitProveedor,
    idlocal: idlocalNum,
    iddeposito: 1,
    items: (invoice.items || []).map((item, idx) => ({
      articuloCodigo: selections[idx],
      cantidad: parseArgNumber(item.cantidad),
      precio: parseArgNumber(item.precioUnitario),
      iva: parseLineIva(item),
      // Datos de la factura para que el backend revalide la reconciliacion de la linea.
      subtotalFactura: parseArgNumber(item.subtotal),
      bonificacion: parseArgNumber(item.bonificacion),
    })),
  };
}
