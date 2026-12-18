/** Tipo de precio del usuario: qué columna de precio de MrComanda ve en el carrito. */
export const TIPO_PRECIO_DEFAULT = 1;

export const normalizeTipoPrecio = (value) => {
  const n = Number(value);
  return n === 1 || n === 2 || n === 3 ? n : TIPO_PRECIO_DEFAULT;
};

export const tipoPrecioLabel = (value) => `Precio ${normalizeTipoPrecio(value)}`;

/** Advertencia por tipo de precio (lista sin precios cargados en MrComanda). */
export const TIPO_PRECIO_WARNINGS = {
  3: "La lista Precio 3 todavía no tiene precios cargados en MrComanda (todos en 0): un usuario con este tipo de precio vería el carrito vacío.",
};

export const TIPO_PRECIO_SELECT_OPTIONS = [
  { value: "1", label: "Precio 1" },
  { value: "2", label: "Precio 2" },
  { value: "3", label: "Precio 3 (sin precios cargados)" },
];
