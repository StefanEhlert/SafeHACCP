import { getCouchDb } from './couch.js';
const DOC_ID = 'temperatures-geraete';
async function getDoc() {
    const db = getCouchDb();
    try {
        return (await db.get(DOC_ID));
    }
    catch (err) {
        const e = err;
        if (e?.statusCode === 404) {
            return { _id: DOC_ID, list: [] };
        }
        throw err;
    }
}
async function saveDoc(doc) {
    const db = getCouchDb();
    await db.insert(doc);
}
export async function listGeraete() {
    const doc = await getDoc();
    return doc.list ?? [];
}
export async function createGeraet(data) {
    const doc = await getDoc();
    const list = doc.list ?? [];
    const id = String(Math.max(0, ...list.map((g) => parseInt(g.id, 10) || 0)) + 1);
    const geraet = { ...data, id };
    doc.list = [...list, geraet];
    await saveDoc(doc);
    return geraet;
}
export async function updateGeraet(id, data) {
    const doc = await getDoc();
    const list = doc.list ?? [];
    const idx = list.findIndex((g) => g.id === id);
    if (idx < 0)
        return null;
    const geraet = { ...data, id };
    doc.list = [...list.slice(0, idx), geraet, ...list.slice(idx + 1)];
    await saveDoc(doc);
    return geraet;
}
export async function deleteGeraet(id) {
    const doc = await getDoc();
    const list = doc.list ?? [];
    const idx = list.findIndex((g) => g.id === id);
    if (idx < 0)
        return false;
    doc.list = list.filter((g) => g.id !== id);
    await saveDoc(doc);
    return true;
}
//# sourceMappingURL=geraete.js.map