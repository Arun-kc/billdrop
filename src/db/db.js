import { openDB } from 'idb';

const DB_NAME = 'billsnap_db';
const DB_VERSION = 1;
const STORE_NAME = 'bills';

export const initDB = async () => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: 'id',
          autoIncrement: true,
        });
        store.createIndex('createdAt', 'createdAt');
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
    createdAt: timestamp,
  };
  
  await store.put(record);
  await tx.done;
  return record;
};

export const getAllBills = async () => {
  const db = await initDB();
  // using index to get them sorted by createdAt could be done, 
  // but let's just get all and sort in memory for simplicity MVP
  const allBills = await db.getAll(STORE_NAME);
  return allBills.sort((a, b) => b.createdAt - a.createdAt);
};

export const checkDuplicate = async (billData) => {
  // Checks if we have an existing bill with the same Vendor, Bill Number, Date, and Amount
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
