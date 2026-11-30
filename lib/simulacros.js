// Simulacros compartidos con el proyecto card-simulacro (mismo Firebase).
// Colecciones independientes: sim_simulacros / sim_preguntas / sim_intentos.
import {
  collection, doc, getDoc, getDocs, setDoc,
  query, where, serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export const C_SIM = "sim_simulacros";
export const C_PRE = "sim_preguntas";
export const C_INT = "sim_intentos";
export const C_PROG = "sim_progreso";

export const AREAS = [
  "Inicial nombramiento",
  "Inicial ascenso",
  "Primaria nombramiento",
  "Primaria ascenso",
];

export async function listarSimulacros() {
  try {
    const snap = await getDocs(query(collection(db, C_SIM)));
    const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    all.sort((a, b) => {
      const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return tb - ta;
    });
    return all.filter((s) => s.activo !== false);
  } catch {
    return [];
  }
}

export async function obtenerSimulacro(id) {
  const snap = await getDoc(doc(db, C_SIM, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listarPreguntas() {
  try {
    const snap = await getDocs(collection(db, C_PRE));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.activo !== false);
  } catch {
    return [];
  }
}

export async function resolverPreguntas(s) {
  const vivas = await listarPreguntas();
  if (s.modo === "manual") {
    const ids = s.preguntasIds || [];
    return ids.map((pid) => vivas.find((p) => p.id === pid)).filter(Boolean);
  }
  const bloques = Array.isArray(s.bloques) && s.bloques.length ? s.bloques : [{
    curso: s.curso || "", tema: s.tema || "", dificultad: s.dificultad || "", cantidad: s.cantidad || 0,
  }];
  const elegidas = [];
  const usados = new Set();
  for (const b of bloques) {
    const pool = vivas.filter((p) =>
      !usados.has(p.id) &&
      (!b.curso || p.curso === b.curso) &&
      (!b.tema || (p.tema || "").toLowerCase().includes((b.tema || "").toLowerCase())) &&
      (!b.dificultad || p.dificultad === b.dificultad)
    );
    const n = Math.min(Number(b.cantidad) || 0, pool.length);
    const revueltos = [...pool].sort(() => Math.random() - 0.5).slice(0, n);
    revueltos.forEach((p) => { usados.add(p.id); elegidas.push(p); });
  }
  return elegidas;
}
export function contarParaSimulacro(s, banco) {
  const vivas = (banco || []).filter((p) => p.activo !== false);
  if (s.modo === "manual") return (s.preguntasIds || []).length;
  const bloques = Array.isArray(s.bloques) && s.bloques.length ? s.bloques : [{
    curso: s.curso || "", tema: s.tema || "", dificultad: s.dificultad || "", cantidad: s.cantidad || 0,
  }];
  const usados = new Set();
  let total = 0;
  for (const b of bloques) {
    const pool = vivas.filter((p) =>
      !usados.has(p.id) &&
      (!b.curso || p.curso === b.curso) &&
      (!b.tema || (p.tema || "").toLowerCase().includes((b.tema || "").toLowerCase())) &&
      (!b.dificultad || p.dificultad === b.dificultad)
    );
    const n = Math.min(Number(b.cantidad) || 0, pool.length);
    pool.slice(0, n).forEach((p) => usados.add(p.id));
    total += n;
  }
  return total;
}

export async function contarIntentos(simulacroId, registroId) {
  const snap = await getDocs(query(collection(db, C_INT), where("simulacroId", "==", simulacroId)));
  return snap.docs.filter((d) => (d.data().registroId || "") === (registroId || "")).length;
}

export async function guardarIntento({ registroId, nombres, simulacroId, simulacroTitulo, respuestas, puntaje, total, detalle }) {
  const ref = doc(collection(db, C_INT));
  await setDoc(ref, {
    codigo: "CLIENTE", registroId: registroId || "", nombres: nombres || "",
    simulacroId, simulacro: simulacroTitulo,
    respuestas, puntaje, total, detalle: detalle || [],
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function listarMisIntentos(registroId) {
  const snap = await getDocs(query(collection(db, C_INT), where("registroId", "==", registroId)));
  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  all.sort((a, b) => {
    const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return tb - ta;
  });
  return all;
}
