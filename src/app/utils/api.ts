// Client-side API Service for LifeBlood
// Connects to the Supabase Edge Function server with transparent LocalStorage fallbacks.

const isLocal = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
const BASE_URL = isLocal 
  ? "http://localhost:5000/api"
  : "https://oiotcukqdooghcqoazby.supabase.co/functions/v1/server/make-server-bbdff639";

// ===== Initial Mock Data for LocalStorage Fallback =====
const INITIAL_DONORS = [
  { id: "1", name: "John Smith", bloodType: "A+", contact: "555-0101", dob: "1990-05-15", eligibility: "eligible" },
  { id: "2", name: "Sarah Johnson", bloodType: "O-", contact: "555-0102", dob: "1988-11-23", eligibility: "eligible" },
  { id: "3", name: "Michael Chen", bloodType: "B+", contact: "555-0103", dob: "1995-02-10", eligibility: "eligible" }
];

const INITIAL_HOSPITALS = [
  { id: "1", name: "City General Hospital", location: "Downtown", contact: "555-2201" },
  { id: "2", name: "St. Mary's Medical Center", location: "Eastside", contact: "555-2202" },
  { id: "3", name: "Memorial Hospital", location: "Westside", contact: "555-2203" }
];

const INITIAL_STAFF = [
  { id: "1", name: "Dr. Amanda Ross", role: "Medical Director", department: "Hematology", salary: 120000 },
  { id: "2", name: "Sarah Jenkins", role: "Head Nurse", department: "Donation Clinic", salary: 75000 },
  { id: "3", name: "Robert Vance", role: "Lab Technician", department: "Inventory Control", salary: 65000 }
];

const INITIAL_INVENTORY = [
  { id: "1", bloodType: "A+", unitsAvailable: 25, expiryDate: "2026-07-15" },
  { id: "2", bloodType: "O-", unitsAvailable: 18, expiryDate: "2026-06-28" },
  { id: "3", bloodType: "B+", unitsAvailable: 32, expiryDate: "2026-08-10" },
  { id: "4", bloodType: "AB+", unitsAvailable: 15, expiryDate: "2026-07-22" }
];

const INITIAL_DONATIONS = [
  { id: "1", donorId: "1", hospitalId: "1", units: 2, date: "2026-05-20" },
  { id: "2", donorId: "2", hospitalId: "2", units: 1, date: "2026-05-18" },
  { id: "3", donorId: "3", hospitalId: "3", units: 2, date: "2026-05-15" },
  { id: "4", donorId: "1", donorName: "John Smith", hospitalId: "2", units: 1, date: "2026-05-10" }
];

const INITIAL_REQUESTS = [
  { id: "1", hospitalId: "1", bloodType: "O-", quantity: 3, urgency: "urgent", status: "pending", createdAt: "2026-05-25T10:00:00.000Z" },
  { id: "2", hospitalId: "2", bloodType: "A+", quantity: 5, urgency: "normal", status: "pending", createdAt: "2026-05-26T12:00:00.000Z" }
];

// Helper to initialize local storage data
const initLocalStorage = () => {
  if (!localStorage.getItem("lb_donors")) {
    localStorage.setItem("lb_donors", JSON.stringify(INITIAL_DONORS));
  }
  if (!localStorage.getItem("lb_hospitals")) {
    localStorage.setItem("lb_hospitals", JSON.stringify(INITIAL_HOSPITALS));
  }
  if (!localStorage.getItem("lb_staff")) {
    localStorage.setItem("lb_staff", JSON.stringify(INITIAL_STAFF));
  }
  if (!localStorage.getItem("lb_inventory")) {
    localStorage.setItem("lb_inventory", JSON.stringify(INITIAL_INVENTORY));
  }
  if (!localStorage.getItem("lb_donations")) {
    localStorage.setItem("lb_donations", JSON.stringify(INITIAL_DONATIONS));
  }
  if (!localStorage.getItem("lb_requests")) {
    localStorage.setItem("lb_requests", JSON.stringify(INITIAL_REQUESTS));
  }
  
  // Seed individual blood bags if not present
  if (!localStorage.getItem("lb_blood_bags")) {
    const inventory = JSON.parse(localStorage.getItem("lb_inventory") || "[]") as InventoryItem[];
    const initialBags: BloodBag[] = [];
    const today = new Date().toISOString().split("T")[0];
    
    // 1. Create a general stock bag for each inventory item with non-zero stock
    inventory.forEach(item => {
      if (item.unitsAvailable > 0) {
        initialBags.push({
          id: Math.random().toString(36).substring(2, 11).toUpperCase(),
          bloodType: item.bloodType,
          source: "initial_stock",
          units: item.unitsAvailable,
          donationDate: "2026-05-10",
          expiryDate: item.expiryDate || new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
        });
      }
    });

    // 2. Map existing initial donations to bags to connect donor records!
    const donations = JSON.parse(localStorage.getItem("lb_donations") || "[]") as Donation[];
    const donors = JSON.parse(localStorage.getItem("lb_donors") || "[]") as Donor[];
    
    donations.forEach(donation => {
      const donor = donors.find(d => d.id === donation.donorId);
      if (donor) {
        const donationBag: BloodBag = {
          id: `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
          bloodType: donor.bloodType,
          donorId: donor.id,
          donorName: donor.name,
          source: "donation",
          units: donation.units || 1,
          donationDate: donation.date || today,
          expiryDate: new Date(new Date(donation.date || today).getTime() + 42 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
        };
        initialBags.push(donationBag);
        
        // Reconcile by subtracting this from general initial_stock
        const stockBag = initialBags.find(b => b.bloodType === donor.bloodType && b.source === "initial_stock");
        if (stockBag) {
          stockBag.units = Math.max(0, stockBag.units - donationBag.units);
        }
      }
    });

    const finalBags = initialBags.filter(b => b.units > 0);
    localStorage.setItem("lb_blood_bags", JSON.stringify(finalBags));
  }
};

// Initialize if inside browser
if (typeof window !== "undefined") {
  initLocalStorage();
}

// ===== Blood Bag Aggregators & Helpers =====

export async function syncBagsToInventory(bloodType: string): Promise<void> {
  const storedBags = localStorage.getItem("lb_blood_bags");
  const bags = storedBags ? (JSON.parse(storedBags) as BloodBag[]) : [];
  
  // Sum units from all non-expired bags of this bloodType
  const todayStr = new Date().toISOString().split("T")[0];
  const activeBags = bags.filter(b => b.bloodType === bloodType && b.units > 0 && b.expiryDate >= todayStr);
  
  const totalUnits = activeBags.reduce((sum, b) => sum + b.units, 0);
  
  // Earliest expiry date
  let earliestExpiry = "";
  if (activeBags.length > 0) {
    const dates = activeBags.map(b => b.expiryDate).sort();
    earliestExpiry = dates[0];
  } else {
    // If no active stock, default to today + 45 days for future planning
    earliestExpiry = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  }

  const storedInventory = localStorage.getItem("lb_inventory");
  const inventoryItems = storedInventory ? (JSON.parse(storedInventory) as InventoryItem[]) : [];
  
  let existing = inventoryItems.find(i => i.bloodType === bloodType);
  if (existing) {
    existing.unitsAvailable = totalUnits;
    existing.expiryDate = earliestExpiry;
  } else {
    existing = {
      id: Math.random().toString(36).substring(2, 11),
      bloodType,
      unitsAvailable: totalUnits,
      expiryDate: earliestExpiry
    };
    inventoryItems.push(existing);
  }
  
  localStorage.setItem("lb_inventory", JSON.stringify(inventoryItems));
  
  // Trigger background remote sync to Supabase so stats stay correct
  try {
    await fetch(`${BASE_URL}/inventory/${existing.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unitsAvailable: existing.unitsAvailable, expiryDate: existing.expiryDate })
    });
  } catch (e) {
    // Ignore background sync errors
  }
}

export async function deductBagsFIFO(bloodType: string, quantity: number): Promise<void> {
  const storedBags = localStorage.getItem("lb_blood_bags");
  const bags = storedBags ? (JSON.parse(storedBags) as BloodBag[]) : [];
  
  const todayStr = new Date().toISOString().split("T")[0];
  
  // Sort by expiry date ascending (oldest first)
  const matchingBags = bags.filter(b => b.bloodType === bloodType && b.units > 0 && b.expiryDate >= todayStr);
  matchingBags.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  
  let remainingToDeduct = quantity;
  for (const bag of matchingBags) {
    if (remainingToDeduct <= 0) break;
    
    // Find the actual bag in the main array
    const mainBag = bags.find(b => b.id === bag.id);
    if (!mainBag) continue;
    
    if (mainBag.units <= remainingToDeduct) {
      remainingToDeduct -= mainBag.units;
      mainBag.units = 0;
    } else {
      mainBag.units -= remainingToDeduct;
      remainingToDeduct = 0;
    }
  }
  
  // Clean up empty bags from localStorage to keep it clean (or we can keep them at 0 units)
  const activeBags = bags.filter(b => b.units > 0);
  localStorage.setItem("lb_blood_bags", JSON.stringify(activeBags));
  
  // Recalculate aggregate totals
  await syncBagsToInventory(bloodType);
}

// ===== API Functions with Fallback =====

async function fetchFromApiOrFallback<T>(endpoint: string, storageKey: string, defaultValue: T): Promise<T> {
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });
    if (response.ok) {
      const data = await response.json();
      // Keep local storage updated from server data where relevant
      const key = endpoint.split("/").pop() || "";
      if (data && data[key]) {
        localStorage.setItem(storageKey, JSON.stringify(data[key]));
        return data[key] as T;
      }
      if (data && !data.error) {
        return data as T;
      }
    }
  } catch (error) {
    console.warn(`Supabase API unreachable for GET ${endpoint}. Falling back to LocalStorage.`, error);
  }
  
  // Fallback
  const stored = localStorage.getItem(storageKey);
  return stored ? JSON.parse(stored) : defaultValue;
}

async function postToApiOrFallback<T, R>(endpoint: string, storageKey: string, body: T, fallbackFn: (data: T) => R): Promise<R> {
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      const result = await response.json();
      const key = endpoint.split("/").pop() || "";
      // Update local storage
      const stored = localStorage.getItem(storageKey);
      const items = stored ? JSON.parse(stored) : [];
      const itemToAdd = result[key.slice(0, -1)] || result.item || result.staff || result.donor || result.donation || result.request || result;
      items.push(itemToAdd);
      localStorage.setItem(storageKey, JSON.stringify(items));
      
      return itemToAdd as R;
    }
  } catch (error) {
    console.warn(`Supabase API unreachable for POST ${endpoint}. Falling back to LocalStorage.`, error);
  }
  
  // Fallback
  const result = fallbackFn(body);
  const stored = localStorage.getItem(storageKey);
  const items = stored ? JSON.parse(stored) : [];
  items.push(result);
  localStorage.setItem(storageKey, JSON.stringify(items));
  return result;
}

export interface Donor {
  id: string;
  name: string;
  bloodType: string;
  contact: string;
  dob: string;
  eligibility: string;
}

export interface Hospital {
  id: string;
  name: string;
  location: string;
  contact: string;
}

export interface Staff {
  id: string;
  name: string;
  role: string;
  department: string;
  salary: number;
}

export interface Donation {
  id: string;
  donorId: string;
  hospitalId: string;
  units: number;
  date: string;
}

export interface BloodRequestData {
  id: string;
  hospitalId: string;
  bloodType: string;
  quantity: number;
  urgency: string;
  status: string;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  bloodType: string;
  unitsAvailable: number;
  expiryDate?: string;
}

export interface BloodBag {
  id: string;
  bloodType: string;
  donorId?: string;
  donorName?: string;
  source: "donation" | "procurement" | "initial_stock";
  units: number;
  donationDate: string;
  expiryDate: string;
  supplier?: string;
}

export interface GlobalStats {
  totalDonors: number;
  totalDonations: number;
  pendingRequests: number;
  totalUnits: number;
}

export const api = {
  // Stats
  getStats: async (): Promise<GlobalStats> => {
    try {
      const response = await fetch(`${BASE_URL}/stats`, {
        method: "GET",
        headers: { "Content-Type": "application/json" }
      });
      if (response.ok) {
        return await response.json();
      }
    } catch (e) {
      console.warn("Supabase API stats fetch failed. Calculating from LocalStorage fallback.");
    }
    
    // Fallback calculation
    const donors = JSON.parse(localStorage.getItem("lb_donors") || "[]") as Donor[];
    const donations = JSON.parse(localStorage.getItem("lb_donations") || "[]") as Donation[];
    const requests = JSON.parse(localStorage.getItem("lb_requests") || "[]") as BloodRequestData[];
    const inventory = JSON.parse(localStorage.getItem("lb_inventory") || "[]") as InventoryItem[];
    
    return {
      totalDonors: donors.length,
      totalDonations: donations.reduce((sum, d) => sum + (Number(d.units) || 0), 0),
      pendingRequests: requests.filter(r => r.status === "pending").length,
      totalUnits: inventory.reduce((sum, i) => sum + (Number(i.unitsAvailable) || 0), 0)
    };
  },

  // Donors
  getDonors: (): Promise<Donor[]> => 
    fetchFromApiOrFallback<Donor[]>("/donors", "lb_donors", INITIAL_DONORS),
    
  registerDonor: async (donor: Omit<Donor, "id">): Promise<Donor> => {
    // 1. Register donor
    const registered = await postToApiOrFallback<Omit<Donor, "id">, Donor>(
      "/donors",
      "lb_donors",
      donor,
      (d) => ({
        id: Math.random().toString(36).substr(2, 9),
        ...d,
        createdAt: new Date().toISOString()
      } as any)
    );

    // 2. Automatically log an initial donation of 1 unit
    try {
      const donation = {
        donorId: registered.id,
        hospitalId: "1", // Default hospital
        units: 1,
        date: new Date().toISOString().split("T")[0]
      };
      
      await postToApiOrFallback<any, any>(
        "/donations",
        "lb_donations",
        donation,
        (dn) => ({
          id: Math.random().toString(36).substr(2, 9),
          ...dn,
          createdAt: new Date().toISOString()
        } as any)
      );

      // 3. Automatically add a detailed physical Blood Bag (+1 unit)
      const storedBags = localStorage.getItem("lb_blood_bags");
      const bags = storedBags ? (JSON.parse(storedBags) as BloodBag[]) : [];
      const today = new Date().toISOString().split("T")[0];
      const expiry = new Date(Date.now() + 42 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      
      const newBag: BloodBag = {
        id: `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        bloodType: registered.bloodType,
        donorId: registered.id,
        donorName: registered.name,
        source: "donation",
        units: 1,
        donationDate: today,
        expiryDate: expiry
      };
      
      bags.push(newBag);
      localStorage.setItem("lb_blood_bags", JSON.stringify(bags));
      
      // Sync aggregates to inventory
      await syncBagsToInventory(registered.bloodType);
    } catch (e) {
      console.warn("Failed to record linked initial donation & bag:", e);
    }

    return registered;
  },

  // Hospitals
  getHospitals: (): Promise<Hospital[]> => 
    fetchFromApiOrFallback<Hospital[]>("/hospitals", "lb_hospitals", INITIAL_HOSPITALS),

  // Requests
  getRequests: (): Promise<BloodRequestData[]> => 
    fetchFromApiOrFallback<BloodRequestData[]>("/requests", "lb_requests", INITIAL_REQUESTS),

  createRequest: async (request: Omit<BloodRequestData, "id" | "status" | "createdAt">): Promise<BloodRequestData> => {
    // New requests enter as "pending" by default. They must be manually approved by staff in the portal.
    const requestStatus = "pending";
    
    const created = await postToApiOrFallback<any, BloodRequestData>(
      "/requests",
      "lb_requests",
      {
        ...request,
        status: requestStatus
      },
      (r) => ({
        id: Math.random().toString(36).substr(2, 9),
        ...r,
        createdAt: new Date().toISOString()
      } as any)
    );
    
    return created;
  },

  updateRequest: async (id: string, updates: Partial<BloodRequestData>): Promise<void> => {
    const stored = localStorage.getItem("lb_requests");
    const items = stored ? (JSON.parse(stored) as BloodRequestData[]) : [];
    const item = items.find(i => i.id === id);
    if (item) {
      // If status is changed from pending to approved, try to deduct stock
      if (updates.status === "approved" && item.status !== "approved") {
        await api.adjustInventoryStock(item.bloodType, -item.quantity);
      }
      // If status is changed from approved to pending/rejected, replenish stock
      if (item.status === "approved" && updates.status && updates.status !== "approved") {
        await api.adjustInventoryStock(item.bloodType, item.quantity);
      }
      
      Object.assign(item, updates);
      localStorage.setItem("lb_requests", JSON.stringify(items));
      
      try {
        await fetch(`${BASE_URL}/requests/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item)
        });
      } catch (e) {
        // Ignore network errors
      }
    }
  },

  deleteRequest: async (id: string): Promise<void> => {
    const stored = localStorage.getItem("lb_requests");
    const items = stored ? (JSON.parse(stored) as BloodRequestData[]) : [];
    const filtered = items.filter(i => i.id !== id);
    localStorage.setItem("lb_requests", JSON.stringify(filtered));
    
    try {
      await fetch(`${BASE_URL}/requests/${id}`, {
        method: "DELETE"
      });
    } catch (e) {
      // Ignore network errors
    }
  },

  // Inventory
  getInventory: (): Promise<InventoryItem[]> => 
    fetchFromApiOrFallback<InventoryItem[]>("/inventory", "lb_inventory", INITIAL_INVENTORY),

  addInventory: (item: Omit<InventoryItem, "id">): Promise<InventoryItem> => {
    return postToApiOrFallback<Omit<InventoryItem, "id">, InventoryItem>(
      "/inventory",
      "lb_inventory",
      item,
      (i) => ({
        id: Math.random().toString(36).substr(2, 9),
        ...i,
        createdAt: new Date().toISOString()
      } as any)
    );
  },

  initializeAllGroups: async (): Promise<InventoryItem[]> => {
    const allGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
    const stored = localStorage.getItem("lb_inventory");
    const existingItems = stored ? (JSON.parse(stored) as InventoryItem[]) : [];
    const existingTypes = existingItems.map(i => i.bloodType);
    const missingGroups = allGroups.filter(type => !existingTypes.includes(type));
    
    if (missingGroups.length === 0) {
      return existingItems;
    }
    
    const newItems: InventoryItem[] = [...existingItems];
    const expiryDate = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const addedItems: InventoryItem[] = [];
    
    for (const bloodType of missingGroups) {
      const newItem: InventoryItem = {
        id: Math.random().toString(36).substr(2, 9),
        bloodType,
        unitsAvailable: 0,
        expiryDate
      };
      newItems.push(newItem);
      addedItems.push(newItem);
    }
    
    localStorage.setItem("lb_inventory", JSON.stringify(newItems));
    
    // Background fire-and-forget sync
    for (const item of addedItems) {
      fetch(`${BASE_URL}/inventory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bloodType: item.bloodType,
          unitsAvailable: item.unitsAvailable,
          expiryDate: item.expiryDate
        })
      }).then(response => {
        if (response.ok) {
          response.json().then(result => {
            const serverItem = result.item || result;
            if (serverItem && serverItem.id) {
              const current = localStorage.getItem("lb_inventory");
              const currentItems = current ? (JSON.parse(current) as InventoryItem[]) : [];
              const target = currentItems.find(i => i.bloodType === item.bloodType);
              if (target) {
                target.id = serverItem.id;
                localStorage.setItem("lb_inventory", JSON.stringify(currentItems));
              }
            }
          });
        }
      }).catch(() => {
        // Ignore background fetch failures
      });
    }
    
    return newItems;
  },

  adjustInventoryStock: async (bloodType: string, amount: number): Promise<void> => {
    if (amount > 0) {
      // 1. Add detailed physical Blood Bag (+N units from procurement)
      const storedBags = localStorage.getItem("lb_blood_bags");
      const bags = storedBags ? (JSON.parse(storedBags) as BloodBag[]) : [];
      const today = new Date().toISOString().split("T")[0];
      const expiry = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      
      const newBag: BloodBag = {
        id: `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        bloodType,
        source: "procurement",
        units: amount,
        donationDate: today,
        expiryDate: expiry,
        supplier: "Red Cross Blood Services"
      };
      
      bags.push(newBag);
      localStorage.setItem("lb_blood_bags", JSON.stringify(bags));
      
      // Sync aggregates to inventory
      await syncBagsToInventory(bloodType);
    } else if (amount < 0) {
      // 2. Consume blood bags using FIFO
      await deductBagsFIFO(bloodType, Math.abs(amount));
    }
  },

  // Donations
  getDonations: (): Promise<Donation[]> => 
    fetchFromApiOrFallback<Donation[]>("/donations", "lb_donations", INITIAL_DONATIONS),

  createDonation: (donation: Omit<Donation, "id">): Promise<Donation> => {
    return postToApiOrFallback<Omit<Donation, "id">, Donation>(
      "/donations",
      "lb_donations",
      donation,
      (dn) => ({
        id: Math.random().toString(36).substr(2, 9),
        ...dn,
        createdAt: new Date().toISOString()
      } as any)
    );
  },

  updateDonation: async (id: string, updates: Partial<Donation>): Promise<void> => {
    const stored = localStorage.getItem("lb_donations");
    const items = stored ? (JSON.parse(stored) as Donation[]) : [];
    const item = items.find(i => i.id === id);
    if (item) {
      Object.assign(item, updates);
      localStorage.setItem("lb_donations", JSON.stringify(items));
      
      try {
        await fetch(`${BASE_URL}/donations/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item)
        });
      } catch (e) {
        // Ignore network errors
      }
    }
  },

  deleteDonation: async (id: string): Promise<void> => {
    const stored = localStorage.getItem("lb_donations");
    const items = stored ? (JSON.parse(stored) as Donation[]) : [];
    const filtered = items.filter(i => i.id !== id);
    localStorage.setItem("lb_donations", JSON.stringify(filtered));
    
    try {
      await fetch(`${BASE_URL}/donations/${id}`, {
        method: "DELETE"
      });
    } catch (e) {
      // Ignore network errors
    }
  },

  // Staff (Newly added to match the relational schema blueprint)
  getStaff: (): Promise<Staff[]> => 
    fetchFromApiOrFallback<Staff[]>("/staff", "lb_staff", INITIAL_STAFF),

  createStaff: (staff: Omit<Staff, "id">): Promise<Staff> => {
    return postToApiOrFallback<Omit<Staff, "id">, Staff>(
      "/staff",
      "lb_staff",
      staff,
      (s) => ({
        id: Math.random().toString(36).substr(2, 9),
        ...s,
        createdAt: new Date().toISOString()
      } as any)
    );
  },

  updateStaff: async (id: string, updates: Partial<Staff>): Promise<void> => {
    const stored = localStorage.getItem("lb_staff");
    const items = stored ? (JSON.parse(stored) as Staff[]) : [];
    const item = items.find(i => i.id === id);
    if (item) {
      Object.assign(item, updates);
      localStorage.setItem("lb_staff", JSON.stringify(items));
      
      try {
        await fetch(`${BASE_URL}/staff/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item)
        });
      } catch (e) {
        // Ignore network errors
      }
    }
  },

  deleteStaff: async (id: string): Promise<void> => {
    const stored = localStorage.getItem("lb_staff");
    const items = stored ? (JSON.parse(stored) as Staff[]) : [];
    const filtered = items.filter(i => i.id !== id);
    localStorage.setItem("lb_staff", JSON.stringify(filtered));
    
    try {
      await fetch(`${BASE_URL}/staff/${id}`, {
        method: "DELETE"
      });
    } catch (e) {
      // Ignore network errors
    }
  },

  updateInventoryItem: async (id: string, updates: Partial<InventoryItem>): Promise<void> => {
    const stored = localStorage.getItem("lb_inventory");
    const items = stored ? (JSON.parse(stored) as InventoryItem[]) : [];
    const item = items.find(i => i.id === id);
    if (item) {
      Object.assign(item, updates);
      localStorage.setItem("lb_inventory", JSON.stringify(items));
      
      try {
        await fetch(`${BASE_URL}/inventory/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item)
        });
      } catch (e) {
        // Ignore network errors
      }
    }
  },

  deleteInventoryItem: async (id: string): Promise<void> => {
    const stored = localStorage.getItem("lb_inventory");
    const items = stored ? (JSON.parse(stored) as InventoryItem[]) : [];
    const filtered = items.filter(i => i.id !== id);
    localStorage.setItem("lb_inventory", JSON.stringify(filtered));
    
    try {
      await fetch(`${BASE_URL}/inventory/${id}`, {
        method: "DELETE"
      });
    } catch (e) {
      // Ignore network errors
    }
  },

  // Blood Bags Management APIs
  getBags: (): Promise<BloodBag[]> => {
    const stored = localStorage.getItem("lb_blood_bags");
    return Promise.resolve(stored ? (JSON.parse(stored) as BloodBag[]) : []);
  },

  addBag: async (bag: Omit<BloodBag, "id">): Promise<BloodBag> => {
    const stored = localStorage.getItem("lb_blood_bags");
    const bags = stored ? (JSON.parse(stored) as BloodBag[]) : [];
    const newBag: BloodBag = {
      id: `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      ...bag
    };
    bags.push(newBag);
    localStorage.setItem("lb_blood_bags", JSON.stringify(bags));
    
    // Automatically recalculate aggregate inventory
    await syncBagsToInventory(bag.bloodType);
    return newBag;
  },

  updateBag: async (id: string, updates: Partial<BloodBag>): Promise<void> => {
    const stored = localStorage.getItem("lb_blood_bags");
    const bags = stored ? (JSON.parse(stored) as BloodBag[]) : [];
    const item = bags.find(b => b.id === id);
    if (item) {
      Object.assign(item, updates);
      localStorage.setItem("lb_blood_bags", JSON.stringify(bags));
      
      // Automatically recalculate aggregate inventory
      await syncBagsToInventory(item.bloodType);
    }
  },

  deleteBag: async (id: string): Promise<void> => {
    const stored = localStorage.getItem("lb_blood_bags");
    const bags = stored ? (JSON.parse(stored) as BloodBag[]) : [];
    const item = bags.find(b => b.id === id);
    if (item) {
      const filtered = bags.filter(b => b.id !== id);
      localStorage.setItem("lb_blood_bags", JSON.stringify(filtered));
      
      // Automatically recalculate aggregate inventory
      await syncBagsToInventory(item.bloodType);
    }
  }
};
