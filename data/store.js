const fs = require('fs').promises;
const path = require('path');

const DATA_DIR = path.join(__dirname);
const CUSTOMERS_FILE = path.join(DATA_DIR, 'customers.json');
const CATEGORIES_FILE = path.join(DATA_DIR, 'categories.json');

async function ensureDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (_) {}
}

async function readJson(file, defaultVal = []) {
  await ensureDir();
  try {
    const data = await fs.readFile(file, 'utf8');
    return JSON.parse(data);
  } catch {
    return defaultVal;
  }
}

async function writeJson(file, data) {
  await ensureDir();
  await fs.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// --- Müştərilər ---
async function getCustomers(categoryId = null) {
  const list = await readJson(CUSTOMERS_FILE);
  if (categoryId) return list.filter(c => c.categoryId === categoryId);
  return list;
}

async function getCustomer(id) {
  const list = await readJson(CUSTOMERS_FILE);
  return list.find(c => c.id === id);
}

async function addCustomer({ name, number, categoryId = '', notes = '' }) {
  const list = await readJson(CUSTOMERS_FILE);
  const customer = {
    id: generateId(),
    name: (name || '').trim(),
    number: String(number || '').trim().replace(/\D/g, ''),
    categoryId: (categoryId || '').trim(),
    notes: (notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  list.push(customer);
  await writeJson(CUSTOMERS_FILE, list);
  return customer;
}

async function updateCustomer(id, { name, number, categoryId, notes }) {
  const list = await readJson(CUSTOMERS_FILE);
  const i = list.findIndex(c => c.id === id);
  if (i === -1) return null;
  if (name !== undefined) list[i].name = String(name).trim();
  if (number !== undefined) list[i].number = String(number).trim().replace(/\D/g, '');
  if (categoryId !== undefined) list[i].categoryId = String(categoryId).trim();
  if (notes !== undefined) list[i].notes = String(notes).trim();
  await writeJson(CUSTOMERS_FILE, list);
  return list[i];
}

async function deleteCustomer(id) {
  const list = await readJson(CUSTOMERS_FILE);
  const filtered = list.filter(c => c.id !== id);
  if (filtered.length === list.length) return false;
  await writeJson(CUSTOMERS_FILE, filtered);
  return true;
}

// --- Kateqoriyalar ---
async function getCategories() {
  return readJson(CATEGORIES_FILE);
}

async function addCategory(name) {
  const list = await readJson(CATEGORIES_FILE);
  const id = generateId();
  list.push({ id, name: String(name || '').trim(), createdAt: new Date().toISOString() });
  await writeJson(CATEGORIES_FILE, list);
  return { id, name: list[list.length - 1].name, createdAt: list[list.length - 1].createdAt };
}

async function updateCategory(id, name) {
  const list = await readJson(CATEGORIES_FILE);
  const i = list.findIndex(c => c.id === id);
  if (i === -1) return null;
  list[i].name = String(name).trim();
  await writeJson(CATEGORIES_FILE, list);
  return list[i];
}

async function deleteCategory(id) {
  const list = await readJson(CATEGORIES_FILE);
  const filtered = list.filter(c => c.id !== id);
  if (filtered.length === list.length) return false;
  const customers = await readJson(CUSTOMERS_FILE);
  await writeJson(CUSTOMERS_FILE, customers.map(c => 
    c.categoryId === id ? { ...c, categoryId: '' } : c
  ));
  await writeJson(CATEGORIES_FILE, filtered);
  return true;
}

module.exports = {
  getCustomers,
  getCustomer,
  addCustomer,
  updateCustomer,
  deleteCustomer,
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory
};
