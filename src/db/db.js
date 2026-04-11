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
    upgrade(db, oldVersion, _newVersion, transaction) {
      // v1: initial schema
      if (oldVersion < 1) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: 'id',
          autoIncrement: true,
        });
        store.createIndex('createdAt', 'createdAt');
      }
      // v2: add tags multiEntry index.
      // Must use the `transaction` arg — calling db.transaction() here
      // throws InvalidStateError because upgradeneeded already has an
      // implicit version-change transaction in progress.
      if (oldVersion < 2) {
        const store = transaction.objectStore(STORE_NAME);
        if (!store.indexNames.contains('tags')) {
          store.createIndex('tags', 'tags', { multiEntry: true });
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

export const updateBillField = async (id, updates) => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  
  const record = await store.get(Number(id));
  if (!record) throw new Error('Bill not found');
  
  const updatedRecord = { ...record, ...updates };
  await store.put(updatedRecord);
  await tx.done;
  return updatedRecord;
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
