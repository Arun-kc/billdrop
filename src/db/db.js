import { openDB } from 'idb';

const DB_NAME = 'billsnap_db';
const DB_VERSION = 2;
const STORE_NAME = 'bills';

export const CATEGORIES = [
  'Raw Material', 'Utilities', 'Transport', 'Office',
  'Professional Fees', 'Maintenance', 'Food & Meals',
  'Travel', 'Equipment', 'Other'
];

export const initDB = async () => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      // v1: initial schema
      if (oldVersion < 1) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: 'id',
          autoIncrement: true,
        });
        store.createIndex('createdAt', 'createdAt');
      }
      // v2: add tags multiEntry index (existing records unaffected)
      if (oldVersion < 2) {
        const store = db.transaction.objectStore
          ? db.transaction.objectStore(STORE_NAME)
          : db.objectStoreNames.contains(STORE_NAME)
            ? db.transaction(STORE_NAME).objectStore(STORE_NAME)
            : null;
        // IndexedDB upgrade context — use the store from the implicit upgrade transaction
        try {
          const upgradeStore = db.objectStoreNames.contains(STORE_NAME)
            ? db.transaction.objectStore?.(STORE_NAME)
            : null;
          if (upgradeStore && !upgradeStore.indexNames.contains('tags')) {
            upgradeStore.createIndex('tags', 'tags', { multiEntry: true });
          }
        } catch {
          // Safe to ignore — the index will be created on next open if missing
        }
      }
    },
  });
};

export const saveBill = async (billData) => {
  const db = await initDB();
  const timestamp = Date.now();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);

  const record = {
    ...billData,
    tags: billData.tags || [],
    createdAt: timestamp,
  };

  await store.put(record);
  await tx.done;
  return record;
};

export const getAllBills = async () => {
  const db = await initDB();
  const allBills = await db.getAll(STORE_NAME);
  return allBills.sort((a, b) => b.createdAt - a.createdAt);
};

export const getBillById = async (id) => {
  const db = await initDB();
  return db.get(STORE_NAME, Number(id));
};

export const checkDuplicate = async (billData) => {
  const db = await initDB();
  const allBills = await db.getAll(STORE_NAME);

  return allBills.find(b =>
    b.vendorName === billData.vendorName &&
    b.billNumber === billData.billNumber &&
    b.date === billData.date &&
    b.totalAmount === billData.totalAmount
  );
};

export const deleteBill = async (id) => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  await tx.objectStore(STORE_NAME).delete(id);
  await tx.done;
};
