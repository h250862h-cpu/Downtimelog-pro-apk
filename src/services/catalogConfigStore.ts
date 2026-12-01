import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  canAccessFirestorePath,
  db,
  ensureFirebaseAuth,
  getDocServerFirst,
  getSafeMonotonicUpd,
  setDocOnlineWithAutoHeal,
} from '../firebase';
import { DEFAULT_REPORTERS } from '../types';
import { FACTORY_STAFF_ROSTER, FactoryStaffMember } from '../types/factoryStaff';
import { MASTER_JOB_CARDS } from '../types/jobCards';
import { isUserAdmin } from './downtimeStore';

const CUSTOM_PRODUCTS_KEY = 'lgplast_custom_products_v1';
const ARCHIVED_PRODUCTS_KEY = 'lgplast_archived_products_v1';
const PENDING_PRODUCTS_SYNC_KEY = 'lgplast_pending_products_sync_v1';

const CUSTOM_STAFF_KEY = 'lgplast_custom_staff_v1';
const ARCHIVED_STAFF_KEY = 'lgplast_archived_staff_v1';
const PENDING_STAFF_SYNC_KEY = 'lgplast_pending_staff_sync_v1';

export interface StaffOptionItem {
  label: string;
  value: string;
  designation: string;
  id?: number;
}

export interface PlantCatalogSnapshot {
  products: string[];
  customProducts: string[];
  archivedProducts: string[];
  staffRoster: FactoryStaffMember[];
  customStaff: FactoryStaffMember[];
  archivedStaff: FactoryStaffMember[];
  operatorOptions: StaffOptionItem[];
  generalHandOptions: StaffOptionItem[];
  maintenanceOptions: StaffOptionItem[];
  shiftInChargeOptions: StaffOptionItem[];
  whPersonnelOptions: StaffOptionItem[];
  recyclingOptions: StaffOptionItem[];
  mixingOptions: StaffOptionItem[];
  floorProductionTeamOptions: StaffOptionItem[];
  allStaffSelectOptions: StaffOptionItem[];
  reporterNames: string[];
}

export const STAFF_DESIGNATION_PRESETS: { value: string; label: string; category: string }[] = [
  { value: 'extruder operator', label: 'Extruder Operator', category: 'Operators' },
  { value: 'injection operator', label: 'Injection Operator', category: 'Operators' },
  { value: 'gumboot machine operator', label: 'Gumboot Machine Operator', category: 'Operators' },
  { value: 'polypipe operator', label: 'Polypipe Operator', category: 'Operators' },
  { value: 'extruder assistant', label: 'Extruder Assistant / General Hand', category: 'Assistants' },
  { value: 'injection assistant', label: 'Injection Assistant / General Hand', category: 'Assistants' },
  { value: 'gumboot machine assistant', label: 'Gumboot Machine Assistant', category: 'Assistants' },
  { value: 'shift in charge', label: 'Shift In Charge / Reporter', category: 'Supervision' },
  { value: 'supervisor', label: 'Supervisor / Production HOD', category: 'Supervision' },
  { value: 'production clerk', label: 'Production Clerk', category: 'Supervision' },
  { value: 'dispatch', label: 'Dispatch Personnel', category: 'Warehouse & Dispatch' },
  { value: 'Dispatch clerk', label: 'Dispatch Clerk', category: 'Warehouse & Dispatch' },
  { value: 'Stores', label: 'Stores / WH Personnel', category: 'Warehouse & Dispatch' },
  { value: 'recycling', label: 'Recycling Operator / Team', category: 'Recycling & Mixing' },
  { value: 'mixer operator', label: 'Mixer Operator', category: 'Recycling & Mixing' },
  { value: 'mixing', label: 'Mixing Assistant / Crew', category: 'Recycling & Mixing' },
  { value: 'WH Auto Mixer', label: 'WH Auto Mixer', category: 'Recycling & Mixing' },
  { value: 'maintenance', label: 'Maintenance Technician', category: 'Maintenance & Tooling' },
  { value: 'electrician', label: 'Electrician', category: 'Maintenance & Tooling' },
  { value: 'plumber', label: 'Plumber', category: 'Maintenance & Tooling' },
  { value: 'mold setter', label: 'Mold Setter', category: 'Maintenance & Tooling' },
  { value: 'sheq Officer', label: 'SHEQ / QC Officer', category: 'Quality & Safety' },
  { value: 'Security', label: 'Security', category: 'Other Plant Roles' },
  { value: 'Cleaner', label: 'Cleaner / General', category: 'Other Plant Roles' },
];

const catalogListeners = new Set<() => void>();

function notifyCatalogListeners() {
  for (const listener of Array.from(catalogListeners)) {
    try {
      listener();
    } catch {}
  }
}

export function subscribePlantCatalog(listener: () => void): () => void {
  catalogListeners.add(listener);
  return () => {
    catalogListeners.delete(listener);
  };
}

// =====================================
// STORAGE HELPERS (PRODUCTS)
// =====================================

export function getStoredCustomProducts(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRODUCTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((x) => String(x || '').trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function setStoredCustomProducts(list: string[]) {
  try {
    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const item of list) {
      const clean = String(item || '').trim().replace(/\s+/g, ' ');
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(clean);
      }
    }
    localStorage.setItem(CUSTOM_PRODUCTS_KEY, JSON.stringify(deduped));
  } catch {}
}

export function getStoredArchivedProducts(): string[] {
  try {
    const raw = localStorage.getItem(ARCHIVED_PRODUCTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((x) => String(x || '').trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function setStoredArchivedProducts(list: string[]) {
  try {
    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const item of list) {
      const clean = String(item || '').trim().replace(/\s+/g, ' ');
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(clean);
      }
    }
    localStorage.setItem(ARCHIVED_PRODUCTS_KEY, JSON.stringify(deduped));
  } catch {}
}

function setPendingProductsSync(pending: boolean) {
  try {
    if (pending) localStorage.setItem(PENDING_PRODUCTS_SYNC_KEY, '1');
    else localStorage.removeItem(PENDING_PRODUCTS_SYNC_KEY);
  } catch {}
}

function hasPendingProductsSync(): boolean {
  try {
    return localStorage.getItem(PENDING_PRODUCTS_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function getActiveProducts(): string[] {
  const custom = getStoredCustomProducts();
  const archived = new Set(getStoredArchivedProducts().map((p) => p.toLowerCase()));
  const merged: string[] = [];
  const seen = new Set<string>();

  // Put newly added Admin custom products first so staff see them immediately without scrolling
  for (const p of [...custom, ...MASTER_JOB_CARDS]) {
    const clean = String(p || '').trim().replace(/\s+/g, ' ');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (archived.has(key) || seen.has(key)) continue;
    seen.add(key);
    merged.push(clean);
  }
  return merged;
}

// =====================================
// STORAGE HELPERS (PLANT STAFF)
// =====================================

function sanitizeStaffMember(raw: any, fallbackId: number): FactoryStaffMember | null {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || '').trim().replace(/\s+/g, ' ');
  const designation = String(raw.designation || '').trim().replace(/\s+/g, ' ');
  if (!name || !designation) return null;
  const numId = Number(raw.id);
  const id = Number.isFinite(numId) && numId > 0 ? Math.round(numId) : fallbackId;
  return { id, name, designation };
}

export function getStoredCustomStaff(): FactoryStaffMember[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STAFF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: FactoryStaffMember[] = [];
    const seenNames = new Set<string>();
    parsed.forEach((item, idx) => {
      const m = sanitizeStaffMember(item, 500 + idx);
      if (!m) return;
      const key = m.name.toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        out.push(m);
      }
    });
    return out;
  } catch {
    return [];
  }
}

function setStoredCustomStaff(list: FactoryStaffMember[]) {
  try {
    const out: FactoryStaffMember[] = [];
    const seenNames = new Set<string>();
    list.forEach((item, idx) => {
      const m = sanitizeStaffMember(item, 500 + idx);
      if (!m) return;
      const key = m.name.toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        out.push(m);
      }
    });
    localStorage.setItem(CUSTOM_STAFF_KEY, JSON.stringify(out));
  } catch {}
}

export function getStoredArchivedStaff(): FactoryStaffMember[] {
  try {
    const raw = localStorage.getItem(ARCHIVED_STAFF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: FactoryStaffMember[] = [];
    const seen = new Set<string>();
    parsed.forEach((item, idx) => {
      const m = sanitizeStaffMember(item, 900 + idx);
      if (!m) return;
      const key = m.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(m);
      }
    });
    return out;
  } catch {
    return [];
  }
}

function setStoredArchivedStaff(list: FactoryStaffMember[]) {
  try {
    const out: FactoryStaffMember[] = [];
    const seen = new Set<string>();
    list.forEach((item, idx) => {
      const m = sanitizeStaffMember(item, 900 + idx);
      if (!m) return;
      const key = m.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(m);
      }
    });
    localStorage.setItem(ARCHIVED_STAFF_KEY, JSON.stringify(out));
  } catch {}
}

function setPendingStaffSync(pending: boolean) {
  try {
    if (pending) localStorage.setItem(PENDING_STAFF_SYNC_KEY, '1');
    else localStorage.removeItem(PENDING_STAFF_SYNC_KEY);
  } catch {}
}

function hasPendingStaffSync(): boolean {
  try {
    return localStorage.getItem(PENDING_STAFF_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function getActiveStaffRoster(): FactoryStaffMember[] {
  const custom = getStoredCustomStaff();
  const archived = getStoredArchivedStaff();
  const archivedNames = new Set(archived.map((s) => s.name.trim().toLowerCase()));

  const merged: FactoryStaffMember[] = [];
  const seenNames = new Set<string>();

  // Custom staff entries override or prepend so newly added staff appear cleanly
  for (const s of [...custom, ...FACTORY_STAFF_ROSTER]) {
    const key = s.name.trim().toLowerCase();
    if (archivedNames.has(key) || seenNames.has(key)) continue;
    seenNames.add(key);
    merged.push(s);
  }
  return merged;
}

export function getNextStaffId(): number {
  const all = [...FACTORY_STAFF_ROSTER, ...getStoredCustomStaff(), ...getStoredArchivedStaff()];
  let maxId = 101;
  for (const s of all) {
    if (Number.isFinite(s.id) && s.id > maxId) {
      maxId = s.id;
    }
  }
  return maxId + 1;
}

export function getStaffBucketOptions(roster: FactoryStaffMember[] = getActiveStaffRoster()) {
  const toOpt = (s: FactoryStaffMember): StaffOptionItem => ({
    label: `${s.name} (${s.designation}) [ID: ${s.id}]`,
    value: s.name,
    designation: s.designation,
    id: s.id,
  });

  const operatorOptions = roster
    .filter((s) => s.designation.toLowerCase().includes('operator'))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const generalHandOptions = roster
    .filter((s) => s.designation.toLowerCase().includes('assistant'))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const maintenanceOptions = roster
    .filter((s) => {
      const des = s.designation.toLowerCase();
      return (
        des.includes('maintenance') ||
        des.includes('electrician') ||
        des.includes('plumber') ||
        des.includes('mold setter')
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const shiftInChargeOptions = roster
    .filter((s) => {
      const des = s.designation.toLowerCase();
      return (
        des.includes('shift in charge') ||
        des.includes('supervisor') ||
        des.includes('production clerk')
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const whPersonnelOptions = roster
    .filter((s) => {
      const des = s.designation.toLowerCase();
      return des.includes('dispatch') || des.includes('stores') || des.includes('wh');
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const recyclingOptions = roster
    .filter((s) => s.designation.toLowerCase().includes('recycling'))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const mixingOptions = roster
    .filter((s) => {
      const des = s.designation.toLowerCase();
      return des.includes('mixing') || des.includes('mixer');
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const floorProductionTeamOptions = roster
    .filter((s) => {
      const des = s.designation.toLowerCase();
      return (
        des.includes('operator') ||
        des.includes('assistant') ||
        des.includes('mixing') ||
        des.includes('mixer') ||
        des.includes('recycling') ||
        des.includes('maintenance') ||
        des.includes('electrician') ||
        des.includes('plumber') ||
        des.includes('mold setter') ||
        des.includes('supervisor') ||
        des.includes('shift in charge')
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toOpt);

  const allStaffSelectOptions: StaffOptionItem[] = [...roster]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => ({
      label: `${s.name} - ${s.designation} (#${s.id})`,
      value: s.name,
      id: s.id,
      designation: s.designation,
    }));

  // Reporter names combine DEFAULT_REPORTERS + active Shift In Charge / Supervisors / Clerks / custom leadership
  const archivedNames = new Set(getStoredArchivedStaff().map((s) => s.name.trim().toLowerCase()));
  const reporterNames: string[] = [];
  const seenRep = new Set<string>();

  for (const def of DEFAULT_REPORTERS) {
    const key = def.trim().toLowerCase();
    if (!archivedNames.has(key) && !seenRep.has(key)) {
      seenRep.add(key);
      reporterNames.push(def);
    }
  }
  for (const s of shiftInChargeOptions) {
    const key = s.value.trim().toLowerCase();
    if (!seenRep.has(key)) {
      seenRep.add(key);
      reporterNames.push(s.value);
    }
  }
  // Include any custom added SHEQ / Clerk / Supervisor / Admin staff too
  for (const cs of getStoredCustomStaff()) {
    const des = cs.designation.toLowerCase();
    if (
      des.includes('shift') ||
      des.includes('supervisor') ||
      des.includes('clerk') ||
      des.includes('admin') ||
      des.includes('sheq')
    ) {
      const key = cs.name.trim().toLowerCase();
      if (!seenRep.has(key)) {
        seenRep.add(key);
        reporterNames.push(cs.name);
      }
    }
  }

  return {
    operatorOptions,
    generalHandOptions,
    maintenanceOptions,
    shiftInChargeOptions,
    whPersonnelOptions,
    recyclingOptions,
    mixingOptions,
    floorProductionTeamOptions,
    allStaffSelectOptions,
    reporterNames: reporterNames.length > 0 ? reporterNames : [...DEFAULT_REPORTERS],
  };
}

export function getActiveReporters(): string[] {
  return getStaffBucketOptions(getActiveStaffRoster()).reporterNames;
}

export function getPlantCatalogSnapshot(): PlantCatalogSnapshot {
  const staffRoster = getActiveStaffRoster();
  const buckets = getStaffBucketOptions(staffRoster);
  return {
    products: getActiveProducts(),
    customProducts: getStoredCustomProducts(),
    archivedProducts: getStoredArchivedProducts(),
    staffRoster,
    customStaff: getStoredCustomStaff(),
    archivedStaff: getStoredArchivedStaff(),
    ...buckets,
  };
}

export function usePlantCatalog(): PlantCatalogSnapshot {
  const [snapshot, setSnapshot] = useState<PlantCatalogSnapshot>(() => getPlantCatalogSnapshot());

  useEffect(() => {
    const refresh = () => {
      setSnapshot(getPlantCatalogSnapshot());
    };
    refresh();
    return subscribePlantCatalog(refresh);
  }, []);

  return snapshot;
}

// =====================================
// CLOUD SYNC: PRODUCTS (app_config/products)
// =====================================

export async function syncProductsConfigToFirebase(): Promise<boolean> {
  const ts = getSafeMonotonicUpd(Date.now());
  const payload = {
    customProducts: getStoredCustomProducts(),
    archivedProducts: getStoredArchivedProducts(),
    updatedAt: ts,
    upd: ts,
    updatedBy: auth.currentUser?.email || 'admin',
  };
  try {
    if (!canAccessFirestorePath('app_config')) {
      setPendingProductsSync(true);
      return false;
    }
    await setDocOnlineWithAutoHeal('app_config', 'products', payload, 20000);
    setPendingProductsSync(false);
    return true;
  } catch {
    setPendingProductsSync(true);
    return false;
  }
}

export async function pollProductsConfig(): Promise<string[]> {
  try {
    if (!canAccessFirestorePath('app_config')) return getActiveProducts();
    await ensureFirebaseAuth().catch(() => false);
    const snapshot = await getDocServerFirst(doc(db, 'app_config', 'products'));
    if (snapshot.exists()) {
      const data = snapshot.data();
      if (!hasPendingProductsSync()) {
        if (Array.isArray(data.customProducts)) {
          setStoredCustomProducts(data.customProducts);
        }
        if (Array.isArray(data.archivedProducts)) {
          setStoredArchivedProducts(data.archivedProducts);
        }
        notifyCatalogListeners();
      }
    }
  } catch {}
  return getActiveProducts();
}

export function subscribeProductsConfig(onUpdate?: (products: string[]) => void) {
  onUpdate?.(getActiveProducts());
  let unsub: (() => void) | null = null;
  let cancelled = false;
  let lastResumeAt = 0;

  const start = async () => {
    await ensureFirebaseAuth().catch(() => false);
    if (cancelled || !canAccessFirestorePath('app_config')) return;
    try {
      if (unsub) unsub();
      unsub = onSnapshot(
        doc(db, 'app_config', 'products'),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot.exists() && !hasPendingProductsSync()) {
            const data = snapshot.data();
            if (Array.isArray(data.customProducts)) {
              setStoredCustomProducts(data.customProducts);
            }
            if (Array.isArray(data.archivedProducts)) {
              setStoredArchivedProducts(data.archivedProducts);
            }
            notifyCatalogListeners();
            onUpdate?.(getActiveProducts());
          }
        },
        () => {}
      );
    } catch {}
  };

  start();

  const handleResume = () => {
    if (cancelled) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const now = Date.now();
    if (now - lastResumeAt < 2500) return;
    lastResumeAt = now;
    if (hasPendingProductsSync()) {
      void syncProductsConfigToFirebase();
    }
    pollProductsConfig()
      .then((products) => {
        if (!cancelled) onUpdate?.(products);
      })
      .catch(() => {});
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleResume);
    window.addEventListener('focus', handleResume);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleResume);
  }

  return () => {
    cancelled = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleResume);
      window.removeEventListener('focus', handleResume);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleResume);
    }
    if (unsub) unsub();
  };
}

// =====================================
// CLOUD SYNC: STAFF (app_config/staff)
// =====================================

export async function syncStaffConfigToFirebase(): Promise<boolean> {
  const ts = getSafeMonotonicUpd(Date.now());
  const payload = {
    customStaff: getStoredCustomStaff(),
    archivedStaff: getStoredArchivedStaff(),
    updatedAt: ts,
    upd: ts,
    updatedBy: auth.currentUser?.email || 'admin',
  };
  try {
    if (!canAccessFirestorePath('app_config')) {
      setPendingStaffSync(true);
      return false;
    }
    await setDocOnlineWithAutoHeal('app_config', 'staff', payload, 20000);
    setPendingStaffSync(false);
    return true;
  } catch {
    setPendingStaffSync(true);
    return false;
  }
}

export async function pollStaffConfig(): Promise<FactoryStaffMember[]> {
  try {
    if (!canAccessFirestorePath('app_config')) return getActiveStaffRoster();
    await ensureFirebaseAuth().catch(() => false);
    const snapshot = await getDocServerFirst(doc(db, 'app_config', 'staff'));
    if (snapshot.exists()) {
      const data = snapshot.data();
      if (!hasPendingStaffSync()) {
        if (Array.isArray(data.customStaff)) {
          setStoredCustomStaff(data.customStaff);
        }
        if (Array.isArray(data.archivedStaff)) {
          setStoredArchivedStaff(data.archivedStaff);
        }
        notifyCatalogListeners();
      }
    }
  } catch {}
  return getActiveStaffRoster();
}

export function subscribeStaffConfig(onUpdate?: (roster: FactoryStaffMember[]) => void) {
  onUpdate?.(getActiveStaffRoster());
  let unsub: (() => void) | null = null;
  let cancelled = false;
  let lastResumeAt = 0;

  const start = async () => {
    await ensureFirebaseAuth().catch(() => false);
    if (cancelled || !canAccessFirestorePath('app_config')) return;
    try {
      if (unsub) unsub();
      unsub = onSnapshot(
        doc(db, 'app_config', 'staff'),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot.exists() && !hasPendingStaffSync()) {
            const data = snapshot.data();
            if (Array.isArray(data.customStaff)) {
              setStoredCustomStaff(data.customStaff);
            }
            if (Array.isArray(data.archivedStaff)) {
              setStoredArchivedStaff(data.archivedStaff);
            }
            notifyCatalogListeners();
            onUpdate?.(getActiveStaffRoster());
          }
        },
        () => {}
      );
    } catch {}
  };

  start();

  const handleResume = () => {
    if (cancelled) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const now = Date.now();
    if (now - lastResumeAt < 2500) return;
    lastResumeAt = now;
    if (hasPendingStaffSync()) {
      void syncStaffConfigToFirebase();
    }
    pollStaffConfig()
      .then((roster) => {
        if (!cancelled) onUpdate?.(roster);
      })
      .catch(() => {});
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleResume);
    window.addEventListener('focus', handleResume);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleResume);
  }

  return () => {
    cancelled = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleResume);
      window.removeEventListener('focus', handleResume);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleResume);
    }
    if (unsub) unsub();
  };
}

export async function flushPendingCatalogConfig(): Promise<number> {
  let flushed = 0;
  if (hasPendingProductsSync()) {
    if (await syncProductsConfigToFirebase()) flushed++;
  }
  if (hasPendingStaffSync()) {
    if (await syncStaffConfigToFirebase()) flushed++;
  }
  return flushed;
}

export function getCatalogPendingCount(): number {
  return (hasPendingProductsSync() ? 1 : 0) + (hasPendingStaffSync() ? 1 : 0);
}

// =====================================
// ADMIN MUTATIONS: PRODUCTS
// =====================================

export async function addCustomProduct(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can add products to the catalogue.',
    };
  }

  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { ok: false, message: 'Please enter a valid product name.' };
  }

  const active = getActiveProducts();
  if (active.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
    return { ok: false, message: `"${cleaned}" already exists in the active product dropdown.` };
  }

  // Unarchive if previously archived
  const archived = getStoredArchivedProducts().filter(
    (p) => p.toLowerCase() !== cleaned.toLowerCase()
  );
  setStoredArchivedProducts(archived);

  // Add to custom list if not already in MASTER_JOB_CARDS
  const custom = getStoredCustomProducts();
  if (!MASTER_JOB_CARDS.some((m) => m.toLowerCase() === cleaned.toLowerCase())) {
    if (!custom.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      custom.unshift(cleaned);
      setStoredCustomProducts(custom);
    }
  }

  notifyCatalogListeners();
  const synced = await syncProductsConfigToFirebase();
  return {
    ok: true,
    message: synced
      ? `Product "${cleaned}" added and synced live to all plant dropdowns.`
      : `Product "${cleaned}" added locally and queued for cloud sync.`,
  };
}

export async function archiveProduct(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can archive products.',
    };
  }

  const cleaned = name.trim();
  if (!cleaned) return { ok: false, message: 'Select a product to archive.' };

  const archived = getStoredArchivedProducts();
  if (!archived.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
    archived.push(cleaned);
    setStoredArchivedProducts(archived);
  }

  notifyCatalogListeners();
  const synced = await syncProductsConfigToFirebase();
  return {
    ok: true,
    message: synced
      ? `Product "${cleaned}" archived from active dropdowns.`
      : `Product "${cleaned}" archived locally (pending cloud sync).`,
  };
}

export async function deleteCustomProductPermanent(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can remove products.',
    };
  }

  const cleaned = name.trim();
  const custom = getStoredCustomProducts().filter(
    (p) => p.toLowerCase() !== cleaned.toLowerCase()
  );
  setStoredCustomProducts(custom);

  if (MASTER_JOB_CARDS.some((m) => m.toLowerCase() === cleaned.toLowerCase())) {
    const archived = getStoredArchivedProducts();
    if (!archived.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
      archived.push(cleaned);
      setStoredArchivedProducts(archived);
    }
  } else {
    const archived = getStoredArchivedProducts().filter(
      (p) => p.toLowerCase() !== cleaned.toLowerCase()
    );
    setStoredArchivedProducts(archived);
  }

  notifyCatalogListeners();
  const synced = await syncProductsConfigToFirebase();
  return {
    ok: true,
    message: synced
      ? `Product "${cleaned}" removed from plant dropdowns.`
      : `Product "${cleaned}" removed locally (queued for sync).`,
  };
}

export async function restoreProduct(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can restore products.',
    };
  }

  const cleaned = name.trim();
  const archived = getStoredArchivedProducts().filter(
    (p) => p.toLowerCase() !== cleaned.toLowerCase()
  );
  setStoredArchivedProducts(archived);

  notifyCatalogListeners();
  const synced = await syncProductsConfigToFirebase();
  return {
    ok: true,
    message: synced
      ? `Product "${cleaned}" restored to active plant dropdowns.`
      : `Product "${cleaned}" restored locally (queued for sync).`,
  };
}

// =====================================
// ADMIN MUTATIONS: STAFF ROSTER
// =====================================

export async function addCustomStaffMember(
  name: string,
  designation: string,
  userEmail?: string | null,
  optionalClockId?: number
): Promise<{ ok: boolean; message: string; member?: FactoryStaffMember }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can add staff members.',
    };
  }

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const cleanDes = designation.trim().replace(/\s+/g, ' ');
  if (!cleanName || cleanName.length < 2) {
    return { ok: false, message: 'Please enter a valid staff full name.' };
  }
  if (!cleanDes || cleanDes.length < 2) {
    return { ok: false, message: 'Please select or enter a staff designation / department.' };
  }

  const active = getActiveStaffRoster();
  if (active.some((s) => s.name.trim().toLowerCase() === cleanName.toLowerCase())) {
    return {
      ok: false,
      message: `"${cleanName}" already exists in the active factory staff roster.`,
    };
  }

  // Unarchive if previously archived
  const archived = getStoredArchivedStaff().filter(
    (s) => s.name.trim().toLowerCase() !== cleanName.toLowerCase()
  );
  setStoredArchivedStaff(archived);

  const existingCustomIdx = getStoredCustomStaff().findIndex(
    (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  const existingBase = FACTORY_STAFF_ROSTER.find(
    (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
  );

  const id =
    optionalClockId && Number.isFinite(optionalClockId) && optionalClockId > 0
      ? Math.round(optionalClockId)
      : existingBase?.id || getNextStaffId();

  const member: FactoryStaffMember = { id, name: cleanName, designation: cleanDes };
  const custom = getStoredCustomStaff();
  if (existingCustomIdx >= 0) {
    custom[existingCustomIdx] = member;
  } else {
    custom.unshift(member);
  }
  setStoredCustomStaff(custom);

  notifyCatalogListeners();
  const synced = await syncStaffConfigToFirebase();
  return {
    ok: true,
    member,
    message: synced
      ? `Staff "${cleanName}" (${cleanDes}, ID #${id}) added and synced to all dropdowns.`
      : `Staff "${cleanName}" (${cleanDes}) added locally and queued for cloud sync.`,
  };
}

export async function archiveStaffMember(
  member: FactoryStaffMember,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can archive staff members.',
    };
  }

  const cleanName = member.name.trim();
  const archived = getStoredArchivedStaff();
  if (!archived.some((s) => s.name.trim().toLowerCase() === cleanName.toLowerCase())) {
    archived.push(member);
    setStoredArchivedStaff(archived);
  }

  notifyCatalogListeners();
  const synced = await syncStaffConfigToFirebase();
  return {
    ok: true,
    message: synced
      ? `Staff "${cleanName}" archived from active dropdowns.`
      : `Staff "${cleanName}" archived locally (pending cloud sync).`,
  };
}

export async function deleteStaffMemberPermanent(
  member: FactoryStaffMember,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can remove staff members.',
    };
  }

  const cleanName = member.name.trim();
  const custom = getStoredCustomStaff().filter(
    (s) => s.name.trim().toLowerCase() !== cleanName.toLowerCase()
  );
  setStoredCustomStaff(custom);

  if (FACTORY_STAFF_ROSTER.some((s) => s.name.trim().toLowerCase() === cleanName.toLowerCase())) {
    const archived = getStoredArchivedStaff();
    if (!archived.some((s) => s.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      archived.push(member);
      setStoredArchivedStaff(archived);
    }
  } else {
    const archived = getStoredArchivedStaff().filter(
      (s) => s.name.trim().toLowerCase() !== cleanName.toLowerCase()
    );
    setStoredArchivedStaff(archived);
  }

  notifyCatalogListeners();
  const synced = await syncStaffConfigToFirebase();
  return {
    ok: true,
    message: synced
      ? `Staff "${cleanName}" removed from active roster.`
      : `Staff "${cleanName}" removed locally (queued for sync).`,
  };
}

export async function restoreStaffMember(
  member: FactoryStaffMember,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can restore staff members.',
    };
  }

  const cleanName = member.name.trim();
  const archived = getStoredArchivedStaff().filter(
    (s) => s.name.trim().toLowerCase() !== cleanName.toLowerCase()
  );
  setStoredArchivedStaff(archived);

  notifyCatalogListeners();
  const synced = await syncStaffConfigToFirebase();
  return {
    ok: true,
    message: synced
      ? `Staff "${cleanName}" restored to active plant dropdowns.`
      : `Staff "${cleanName}" restored locally (queued for sync).`,
  };
}
