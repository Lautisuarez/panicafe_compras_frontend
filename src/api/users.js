import configData from "../config.json";
import { normalizeTipoPrecio, TIPO_PRECIO_DEFAULT } from "../utils/tipoPrecio";

const getHeader = () => {
    return new Headers({
        Authorization: "Bearer " + localStorage.getItem("token"),
        "Content-Type": "application/json",
    })
}

const strField = (obj, ...keys) => {
    for (const k of keys) {
        if (obj[k] == null || obj[k] === "") continue;
        return String(obj[k]).trim();
    }
    return "";
};

const normalizeUserRow = (item) => {
    if (item == null) return null;
    if (typeof item === "string") {
        const usuario = item.trim();
        if (!usuario) return null;
        return {
            usuario,
            nombre: "",
            email: "",
            id: 0,
            isAdmin: 0,
            tipoPrecio: TIPO_PRECIO_DEFAULT,
        };
    }
    if (typeof item !== "object") return null;
    const usuario = strField(item, "usuario", "Usuario");
    if (!usuario) return null;
    return {
        usuario,
        nombre: strField(item, "nombre", "Nombre"),
        email: strField(item, "email", "Email"),
        id: item.id ?? item.Id ?? 0,
        isAdmin: item.isAdmin ?? item.IsAdmin ?? 0,
        tipoPrecio: normalizeTipoPrecio(item.tipoPrecio ?? item.TipoPrecio),
    };
};

export const getUsers = async () => {
    try {
        const response = await fetch(`${configData.SERVER_URL}/getUsers`, {
          method: "GET",
          headers: getHeader(),
        });
        const data = await response.json();
        if (!Array.isArray(data)) return [];
        return data.map(normalizeUserRow).filter((row) => row != null);
    } catch (error) {
        console.error(error);
        return [];
    }
};

export const getLocales = async () => {
    try {
        const response = await fetch(`${configData.SERVER_URL}/getInfoAddUser`, {
            method: "GET",
            headers: getHeader(),
        });
        const data = await response.json();
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error(error);
        return [];
    }
};

export const updateUser = async ({ usuario, nombre, email, id, isAdmin, tipoPrecio, password }) => {
    const body = { usuario, nombre, email, id, isAdmin, tipoPrecio };
    if (password !== undefined && String(password).length > 0) {
        body.password = password;
    }
    const response = await fetch(`${configData.SERVER_URL}/editUser`, {
        method: "PUT",
        headers: getHeader(),
        body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const msg = typeof data === "string" ? data : data?.message || "Error al guardar";
        throw new Error(msg);
    }
    return data;
};

export const deleteUser = async (usuario) => {
    const response = await fetch(`${configData.SERVER_URL}/deleteUser`, {
      method: "DELETE",
      headers: getHeader(),
      body: JSON.stringify({
        usuario,
      }),
    });
    await response.json();
};