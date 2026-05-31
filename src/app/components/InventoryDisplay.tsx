import { useState, useEffect } from "react";
import { Package, Droplet, Edit2, Trash2, Check, X, Plus, DollarSign, ShoppingCart, Info, Search, Calendar, User, Eye, AlertTriangle } from "lucide-react";
import { api, InventoryItem, BloodBag } from "../utils/api";
import confetti from "canvas-confetti";

export function InventoryDisplay() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUnits, setEditUnits] = useState<number>(0);
  const [editExpiry, setEditExpiry] = useState<string>("");

  // Detailed Blood Bag Explorer States
  const [bags, setBags] = useState<BloodBag[]>([]);
  const [expandedType, setExpandedType] = useState<string | null>(null);
  const [editingBagId, setEditingBagId] = useState<string | null>(null);
  const [editBagUnits, setEditBagUnits] = useState<number>(1);
  const [editBagExpiry, setEditBagExpiry] = useState<string>("");
  const [bagSearchQuery, setBagSearchQuery] = useState("");

  // Add Custom Bag Form States
  const [showAddBagForm, setShowAddBagForm] = useState(false);
  const [addBagSource, setAddBagSource] = useState<"donation" | "procurement">("procurement");
  const [addBagDonorName, setAddBagDonorName] = useState("");
  const [addBagSupplier, setAddBagSupplier] = useState("Red Cross Blood Services");
  const [addBagUnits, setAddBagUnits] = useState(1);
  const [addBagExpiry, setAddBagExpiry] = useState(new Date(Date.now() + 42 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
  const [addBagDate, setAddBagDate] = useState(new Date().toISOString().split("T")[0]);

  // Procurement Modal States
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [buyBloodType, setBuyBloodType] = useState("A+");
  const [buyQuantity, setBuyQuantity] = useState(5);
  const [buySupplier, setBuySupplier] = useState("Red Cross Blood Services");

  const loadInventory = async () => {
    try {
      const [inventoryData, bagsData] = await Promise.all([
        api.getInventory(),
        (api as any).getBags()
      ]);
      setInventory(inventoryData);
      setBags(bagsData || []);
    } catch (error) {
      console.error("Failed to load inventory:", error);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const handleAddSingle = async (bloodType: string) => {
    try {
      const stored = localStorage.getItem("lb_inventory");
      const currentItems = stored ? (JSON.parse(stored) as InventoryItem[]) : [];
      if (currentItems.some(i => i.bloodType === bloodType)) return;
      
      const newItem: InventoryItem = {
        id: Math.random().toString(36).substr(2, 9),
        bloodType,
        unitsAvailable: 0,
        expiryDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
      };
      
      const updated = [...currentItems, newItem];
      localStorage.setItem("lb_inventory", JSON.stringify(updated));
      setInventory(updated);
      
      // Async background sync
      api.addInventory({
        bloodType: newItem.bloodType,
        unitsAvailable: newItem.unitsAvailable,
        expiryDate: newItem.expiryDate
      }).then(serverItem => {
        if (serverItem && serverItem.id) {
          const current = localStorage.getItem("lb_inventory");
          const latestItems = current ? (JSON.parse(current) as InventoryItem[]) : [];
          const target = latestItems.find(i => i.bloodType === bloodType);
          if (target) {
            target.id = serverItem.id;
            localStorage.setItem("lb_inventory", JSON.stringify(latestItems));
            setInventory(latestItems);
          }
        }
      }).catch(() => {
        // Ignore network failure, already saved locally!
      });
    } catch (error) {
      console.error("Failed to add inventory item:", error);
    }
  };

  const handleInitializeAll = async () => {
    try {
      // Robust batch helper adds all standard blood groups instantly to LocalStorage
      // and fires sync to Supabase in the background!
      const updated = await (api as any).initializeAllGroups();
      setInventory(updated);
    } catch (error) {
      console.error("Failed to initialize blood groups:", error);
    }
  };

  const handleClearAll = async () => {
    if (window.confirm("Are you sure you want to delete ALL inventory items? This cannot be undone.")) {
      try {
        // Immediate local state wipe
        localStorage.setItem("lb_inventory", JSON.stringify([]));
        setInventory([]);
        
        // Remote delete in background
        for (const item of inventory) {
          api.deleteInventoryItem(item.id).catch(() => {});
        }
      } catch (error) {
        console.error("Failed to delete all inventory items:", error);
      }
    }
  };

  const handleEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setEditUnits(item.unitsAvailable);
    setEditExpiry(item.expiryDate || "");
  };

  const handleSave = async (id: string) => {
    try {
      await api.updateInventoryItem(id, {
        unitsAvailable: editUnits,
        expiryDate: editExpiry
      });
      setEditingId(null);
      loadInventory();
    } catch (error) {
      console.error("Failed to save inventory updates:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this inventory item?")) {
      try {
        await api.deleteInventoryItem(id);
        loadInventory();
      } catch (error) {
        console.error("Failed to delete inventory item:", error);
      }
    }
  };

  // Detailed Blood Bag Management Handlers
  const handleEditBag = (bag: BloodBag) => {
    setEditingBagId(bag.id);
    setEditBagUnits(bag.units);
    setEditBagExpiry(bag.expiryDate);
  };

  const handleSaveBag = async (id: string) => {
    try {
      await (api as any).updateBag(id, {
        units: editBagUnits,
        expiryDate: editBagExpiry
      });
      setEditingBagId(null);
      loadInventory();
    } catch (e) {
      console.error("Failed to save physical bag updates:", e);
    }
  };

  const handleDeleteBag = async (id: string) => {
    if (window.confirm("Are you sure you want to discard this physical blood bag from stock?")) {
      try {
        await (api as any).deleteBag(id);
        loadInventory();
      } catch (e) {
        console.error("Failed to discard physical bag:", e);
      }
    }
  };

  const handleAddBagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expandedType) return;
    
    try {
      await (api as any).addBag({
        bloodType: expandedType,
        source: addBagSource,
        donorName: addBagSource === "donation" ? addBagDonorName : undefined,
        supplier: addBagSource === "procurement" ? addBagSupplier : undefined,
        units: addBagUnits,
        donationDate: addBagDate,
        expiryDate: addBagExpiry
      });

      // Reset form states
      setAddBagDonorName("");
      setAddBagUnits(1);
      setShowAddBagForm(false);
      
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 }
      });
      
      loadInventory();
    } catch (err) {
      console.error("Failed to register physical blood bag:", err);
    }
  };

  const getBloodTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      "A+": "bg-blue-600",
      "A-": "bg-blue-800",
      "B+": "bg-green-600",
      "B-": "bg-green-800",
      "AB+": "bg-purple-600",
      "AB-": "bg-purple-800",
      "O+": "bg-red-600",
      "O-": "bg-red-800"
    };
    return colors[type] || "bg-gray-600";
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-slate-800 rounded-2xl shadow-xl p-8 border border-slate-700">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-slate-700/50 pb-6">
          <div className="flex items-center gap-3">
            <Package className="w-8 h-8 text-red-500" />
            <h2 className="text-3xl font-bold text-white tracking-tight">Blood Inventory</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Purchase External Stock Button */}
            <button
              onClick={() => {
                setBuyBloodType("A+");
                setBuyQuantity(5);
                setBuySupplier("Red Cross Blood Services");
                setShowBuyModal(true);
              }}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white font-semibold text-sm px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg transition active:scale-95 cursor-pointer"
            >
              <DollarSign className="w-4 h-4" />
              Order Stock
            </button>
            {/* Initialize Single Missing Blood Group */}
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg p-1">
              <select
                id="missing-blood-type-select"
                className="bg-transparent border-0 text-slate-300 text-sm outline-none px-2 py-1 focus:ring-0 focus:border-0 cursor-pointer"
                defaultValue=""
                onChange={async (e) => {
                  const val = e.target.value;
                  if (val) {
                    await handleAddSingle(val);
                    e.target.value = ""; // Reset
                  }
                }}
              >
                <option value="" disabled className="bg-slate-900 text-slate-500">Add Missing Group...</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
                  .filter(type => !inventory.some(item => item.bloodType === type))
                  .map(type => (
                    <option key={type} value={type} className="bg-slate-900 text-slate-200">
                      {type}
                    </option>
                  ))
                }
              </select>
            </div>
            
            <button
              onClick={handleInitializeAll}
              className="bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-semibold text-sm px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Initialize All
            </button>
            
            {inventory.length > 0 && (
              <button
                onClick={handleClearAll}
                className="bg-red-950/40 hover:bg-red-900 border border-red-900/40 text-red-400 font-semibold text-sm px-4 py-2 rounded-lg flex items-center gap-2 transition active:scale-95"
              >
                <Trash2 className="w-4 h-4" />
                Delete All
              </button>
            )}
          </div>
        </div>

        {inventory.length === 0 ? (
          <div className="text-center py-16 px-4 bg-gradient-to-br from-slate-900/40 to-slate-800/40 rounded-xl border border-slate-700/60 shadow-inner">
            <Droplet className="w-20 h-20 mx-auto mb-6 text-red-500/30 animate-pulse" />
            <h3 className="text-xl font-bold text-white mb-2">Inventory is Empty</h3>
            <p className="max-w-md mx-auto text-slate-400 text-sm mb-8 leading-relaxed">
              There are no blood inventory cards registered in the system. You can automatically initialize all standard blood groups or start registering new donors.
            </p>
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
              <button
                onClick={handleInitializeAll}
                className="w-full sm:w-auto bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-semibold px-6 py-3 rounded-xl shadow-lg flex items-center justify-center gap-2 transition transform hover:-translate-y-0.5 active:scale-95"
              >
                <Droplet className="w-5 h-5" />
                Initialize All 8 Blood Groups
              </button>
              
              <div className="relative w-full sm:w-auto bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-xl px-4 py-3 flex items-center justify-center gap-2 cursor-pointer transition">
                <select
                  id="empty-state-blood-type-select"
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  defaultValue=""
                  onChange={async (e) => {
                    const val = e.target.value;
                    if (val) {
                      await handleAddSingle(val);
                    }
                  }}
                >
                  <option value="" disabled className="bg-slate-900 text-slate-500">Add Single Group...</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(type => (
                    <option key={type} value={type} className="bg-slate-900 text-slate-200">
                      {type}
                    </option>
                  ))}
                </select>
                <Plus className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-semibold text-slate-300">Add Single Blood Group...</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {inventory.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg relative group transition hover:border-slate-600"
                >
                  {/* Action Buttons (Visible on Hover when not editing) */}
                  {!isEditing && (
                    <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleEdit(item)}
                        title="Edit Stock"
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded transition"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        title="Delete Item"
                        className="p-1.5 bg-red-950/40 hover:bg-red-900 border border-red-900/40 text-red-400 rounded transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between mb-4">
                    <div className={`${getBloodTypeColor(item.bloodType)} w-12 h-12 rounded-full flex items-center justify-center shadow-inner`}>
                      <Droplet className="w-6 h-6 text-white" fill="currentColor" />
                    </div>
                    {isEditing ? (
                      <div className="flex flex-col items-end gap-1">
                        <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Units</label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditUnits(0)}
                            title="Set to 0 units"
                            className="text-[10px] bg-red-950/45 hover:bg-red-900/60 border border-red-900/40 text-red-400 px-1.5 py-1 rounded font-semibold transition"
                          >
                            Set 0
                          </button>
                          <input
                            type="number"
                            min="0"
                            value={editUnits}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setEditUnits(parseInt(e.target.value) || 0)}
                            className="w-16 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-right text-lg font-bold outline-none text-white focus:ring-1 focus:ring-red-500"
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-3xl font-black">{item.unitsAvailable}</span>
                    )}
                  </div>

                  <h3 className="text-xl font-bold mb-1">{item.bloodType}</h3>
                  <p className="text-sm text-slate-400">Units Available</p>
                  
                  {isEditing ? (
                    <div className="mt-4 pt-4 border-t border-slate-700/60 space-y-4">
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">Expiry Date</label>
                        <input
                          type="date"
                          value={editExpiry}
                          onChange={(e) => setEditExpiry(e.target.value)}
                          className="w-full px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs outline-none text-slate-200 focus:ring-1 focus:ring-red-500"
                        />
                      </div>
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => handleSave(item.id)}
                          className="flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded text-xs font-semibold transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="flex items-center gap-1 bg-slate-700 hover:bg-slate-600 text-white px-2 py-1 rounded text-xs font-semibold transition"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {item.expiryDate && (
                        <p className="text-xs text-slate-500 mt-2 font-medium">
                          Expires: {new Date(item.expiryDate).toLocaleDateString()}
                        </p>
                      )}

                      {/* Expiration Indicators & Alerts */}
                      {(() => {
                        const typeBags = bags.filter(b => b.bloodType === item.bloodType);
                        const todayStr = new Date().toISOString().split("T")[0];
                        const hasExpired = typeBags.some(b => b.expiryDate < todayStr);
                        const hasExpiringSoon = typeBags.some(b => b.expiryDate >= todayStr && b.expiryDate < new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
                        
                        if (hasExpired) {
                          return (
                            <div className="flex items-center gap-1.5 mt-2 bg-red-950/20 border border-red-900/25 px-2 py-1 rounded text-[10px] text-red-400 font-bold uppercase tracking-wider w-fit animate-pulse">
                              <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                              <span>Contains Expired Bags!</span>
                            </div>
                          );
                        } else if (hasExpiringSoon) {
                          return (
                            <div className="flex items-center gap-1.5 mt-2 bg-amber-950/20 border border-amber-900/25 px-2 py-1 rounded text-[10px] text-amber-400 font-bold uppercase tracking-wider w-fit">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>Expiring Soon</span>
                            </div>
                          );
                        }
                        return null;
                      })()}

                      <button
                        onClick={() => setExpandedType(item.bloodType)}
                        className="mt-4 w-full bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 hover:border-slate-600 text-slate-300 hover:text-white font-bold text-[11px] uppercase tracking-wider py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-red-500" />
                        Manage Bags ({bags.filter(b => b.bloodType === item.bloodType).length})
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Buy Stock Modal */}
      {showBuyModal && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-200 text-left">
            <div className="flex items-center gap-3 mb-4 text-green-400">
              <ShoppingCart className="w-7 h-7" />
              <h3 className="text-xl font-bold text-white">External Stock Procurement</h3>
            </div>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              Purchase blood units from accredited national suppliers to replenish local inventory levels.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Blood Type</label>
                <select
                  value={buyBloodType}
                  onChange={(e) => setBuyBloodType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm outline-none text-white focus:ring-1 focus:ring-green-500 cursor-pointer"
                >
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(type => (
                    <option key={type} value={type} className="bg-slate-800 text-white">{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Quantity (Units)</label>
                <input
                  type="number"
                  min="1"
                  value={buyQuantity}
                  onChange={(e) => setBuyQuantity(parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm outline-none text-white focus:ring-1 focus:ring-green-500"
                />
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Supplier</label>
                <select
                  value={buySupplier}
                  onChange={(e) => setBuySupplier(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm outline-none text-white focus:ring-1 focus:ring-green-500 cursor-pointer"
                >
                  <option value="Red Cross Blood Services" className="bg-slate-800 text-white">Red Cross Blood Services</option>
                  <option value="National Blood Exchange" className="bg-slate-800 text-white">National Blood Exchange</option>
                  <option value="BioLife Procurement Labs" className="bg-slate-800 text-white">BioLife Procurement Labs</option>
                  <option value="Apex Blood Bank Depot" className="bg-slate-800 text-white">Apex Blood Bank Depot</option>
                </select>
              </div>

              {/* Pricing Breakdown */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-2 mt-2">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Unit Cost ($45.00 x {buyQuantity})</span>
                  <span>${(buyQuantity * 45).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Secure Cold-Chain Delivery</span>
                  <span>$25.00</span>
                </div>
                <div className="border-t border-slate-800/80 my-2 pt-2 flex justify-between text-sm font-bold text-white">
                  <span>Total Procurement Cost</span>
                  <span className="text-green-400">${(buyQuantity * 45 + 25).toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-6">
              <button
                onClick={async () => {
                  try {
                    await api.adjustInventoryStock(buyBloodType, buyQuantity);
                    setShowBuyModal(false);
                    confetti({
                      particleCount: 100,
                      spread: 70,
                      origin: { y: 0.6 }
                    });
                    loadInventory();
                  } catch (e) {
                    console.error(e);
                  }
                }}
                className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Authorize &amp; Purchase
              </button>
              <button
                onClick={() => setShowBuyModal(false)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-lg transition active:scale-95 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAILED PHYSICAL BLOOD BAG EXPLORER MODAL */}
      {expandedType && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full p-6 md:p-8 shadow-2xl flex flex-col max-h-[90vh] text-left animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="flex justify-between items-start border-b border-slate-700/60 pb-5 mb-5 shrink-0">
              <div className="flex items-center gap-3">
                <div className={`${getBloodTypeColor(expandedType)} w-12 h-12 rounded-full flex items-center justify-center shadow-lg shrink-0`}>
                  <Droplet className="w-6 h-6 text-white animate-pulse" fill="currentColor" />
                </div>
                <div>
                  <h3 className="text-2xl font-extrabold text-white flex items-center gap-2">
                    {expandedType} Blood Bag Registry
                  </h3>
                  <p className="text-slate-400 text-xs mt-0.5 leading-relaxed">
                    View, register, edit, and audit individual physical blood bags and cold-chain expiry timers.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setExpandedType(null);
                  setShowAddBagForm(false);
                  setEditingBagId(null);
                }}
                className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 p-2 rounded-lg transition active:scale-95 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Registry Stats Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-950/40 p-4 rounded-xl border border-slate-800/80 mb-6 shrink-0 text-center">
              <div>
                <p className="text-2xl font-black text-white">
                  {bags.filter(b => b.bloodType === expandedType && b.units > 0).length}
                </p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Active Bags</p>
              </div>
              <div>
                <p className="text-2xl font-black text-red-400">
                  {bags.filter(b => b.bloodType === expandedType).reduce((sum, b) => sum + b.units, 0)}
                </p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Total Volume (Units)</p>
              </div>
              <div>
                <p className="text-sm font-bold text-green-400 leading-8">
                  {(() => {
                    const active = bags.filter(b => b.bloodType === expandedType && b.units > 0);
                    if (active.length === 0) return "N/A";
                    const dates = active.map(b => b.expiryDate).sort();
                    return new Date(dates[0]).toLocaleDateString();
                  })()}
                </p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Earliest Expiration</p>
              </div>
              <div>
                <p className="text-2xl font-black text-amber-500">
                  {(() => {
                    const todayStr = new Date().toISOString().split("T")[0];
                    return bags.filter(b => b.bloodType === expandedType && b.units > 0 && b.expiryDate < todayStr).length;
                  })()}
                </p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Expired Bags</p>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between mb-5 shrink-0">
              <div className="relative w-full sm:max-w-md">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by Bag ID, Donor name, or Supplier..."
                  value={bagSearchQuery}
                  onChange={(e) => setBagSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-200 outline-none focus:ring-1 focus:ring-red-500 placeholder-slate-500"
                />
              </div>
              <button
                onClick={() => {
                  setShowAddBagForm(!showAddBagForm);
                  setAddBagDonorName("");
                  setAddBagUnits(1);
                  setAddBagDate(new Date().toISOString().split("T")[0]);
                  setAddBagExpiry(new Date(Date.now() + 42 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
                }}
                className="w-full sm:w-auto bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs px-4 py-2.5 rounded-lg flex items-center justify-center gap-1.5 shadow transition active:scale-95 cursor-pointer shrink-0"
              >
                {showAddBagForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {showAddBagForm ? "Close Form" : "Register Physical Bag"}
              </button>
            </div>

            {/* Add Custom Bag Form */}
            {showAddBagForm && (
              <form onSubmit={handleAddBagSubmit} className="bg-slate-950/60 border border-slate-800 rounded-xl p-5 mb-5 shrink-0 space-y-4 animate-in slide-in-from-top-3 duration-300">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-slate-800 pb-2">
                  Physical Bag Registration Form ({expandedType})
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Source</label>
                    <select
                      value={addBagSource}
                      onChange={(e) => setAddBagSource(e.target.value as any)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs outline-none text-white focus:ring-1 focus:ring-red-500 cursor-pointer"
                    >
                      <option value="donation">Donation (Local Donor)</option>
                      <option value="procurement">Procurement (External)</option>
                    </select>
                  </div>

                  {addBagSource === "donation" ? (
                    <div>
                      <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Donor Name</label>
                      <input
                        type="text"
                        required
                        placeholder="Donor's Full Name"
                        value={addBagDonorName}
                        onChange={(e) => setAddBagDonorName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs outline-none text-white focus:ring-1 focus:ring-red-500"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Supplier</label>
                      <select
                        value={addBagSupplier}
                        onChange={(e) => setAddBagSupplier(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs outline-none text-white focus:ring-1 focus:ring-red-500 cursor-pointer"
                      >
                        <option value="Red Cross Blood Services">Red Cross Blood Services</option>
                        <option value="National Blood Exchange">National Blood Exchange</option>
                        <option value="BioLife Procurement Labs">BioLife Procurement Labs</option>
                        <option value="Apex Blood Bank Depot">Apex Blood Bank Depot</option>
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Volume (Units)</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={addBagUnits}
                      onChange={(e) => setAddBagUnits(parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs outline-none text-white focus:ring-1 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={addBagExpiry}
                      onChange={(e) => setAddBagExpiry(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs outline-none text-slate-200 focus:ring-1 focus:ring-red-500 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="submit"
                    className="bg-green-600 hover:bg-green-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition active:scale-95 cursor-pointer flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save Physical Bag
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddBagForm(false)}
                    className="bg-slate-850 hover:bg-slate-800 text-slate-300 font-bold text-xs px-4 py-2 rounded-lg transition"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Scrollable Bags Registry Table */}
            <div className="flex-1 overflow-y-auto pr-1 select-none">
              {(() => {
                const typeBags = bags.filter(b => b.bloodType === expandedType);
                const filteredBags = typeBags.filter(b => {
                  if (!bagSearchQuery) return true;
                  const query = bagSearchQuery.toLowerCase();
                  const matchesId = b.id.toLowerCase().includes(query);
                  const matchesDonor = b.donorName?.toLowerCase().includes(query);
                  const matchesSupplier = b.supplier?.toLowerCase().includes(query);
                  const matchesSource = b.source.toLowerCase().includes(query);
                  return matchesId || matchesDonor || matchesSupplier || matchesSource;
                });

                if (filteredBags.length === 0) {
                  return (
                    <div className="text-center py-12 text-slate-500 border border-dashed border-slate-800 rounded-xl">
                      <Info className="w-10 h-10 mx-auto mb-3 opacity-30" />
                      <p className="text-sm font-semibold">No physical stock bags found.</p>
                      <p className="text-xs text-slate-600 mt-1">Try relaxing your search terms or register a new physical bag above.</p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3">
                    {filteredBags.map((bag) => {
                      const isBagEditing = editingBagId === bag.id;
                      
                      // Calculate days remaining
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const exp = new Date(bag.expiryDate);
                      exp.setHours(0, 0, 0, 0);
                      const diffTime = exp.getTime() - today.getTime();
                      const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                      const isExpired = daysRemaining < 0;
                      const isExpiringSoon = daysRemaining >= 0 && daysRemaining < 15;

                      return (
                        <div
                          key={bag.id}
                          className={`bg-slate-950/45 p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:bg-slate-950/70 ${
                            isExpired
                              ? "border-red-950/60 hover:border-red-900/60"
                              : isExpiringSoon
                                ? "border-amber-950/60 hover:border-amber-900/60"
                                : "border-slate-800 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1">
                            {/* Barcode & Bag ID */}
                            <div className="flex items-center gap-2">
                              <Droplet className={`w-4 h-4 ${isExpired ? "text-red-500 animate-pulse" : isExpiringSoon ? "text-amber-500" : "text-blue-400"}`} fill="currentColor" />
                              <span className="font-mono text-xs font-black text-slate-300">#{bag.id}</span>
                            </div>

                            {/* Bag Source Indicator & Origin Details */}
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5">
                                {bag.source === "donation" ? (
                                  <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-green-950/50 border border-green-800/40 text-green-400">
                                    <User className="w-2.5 h-2.5" />
                                    Donation
                                  </span>
                                ) : bag.source === "procurement" ? (
                                  <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-950/50 border border-purple-800/40 text-purple-400">
                                    <ShoppingCart className="w-2.5 h-2.5" />
                                    Procurement
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800/50 border border-slate-700/40 text-slate-400">
                                    <Package className="w-2.5 h-2.5" />
                                    Initial Stock
                                  </span>
                                )}

                                <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                  Recd: {new Date(bag.donationDate).toLocaleDateString()}
                                </span>
                              </div>
                              
                              <p className="text-sm font-semibold text-slate-100 mt-1 leading-tight">
                                {bag.source === "donation" ? (
                                  <>Donor: <span className="text-blue-400">{bag.donorName || "Anonymous"}</span></>
                                ) : bag.source === "procurement" ? (
                                  <>Supplier: <span className="text-purple-400">{bag.supplier || "Red Cross Services"}</span></>
                                ) : (
                                  <span className="text-slate-400">Legacy Seeding Stock</span>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Volume & Expiry Tracking Grid */}
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0 justify-end">
                            {/* Units Volume */}
                            <div className="text-left sm:text-right shrink-0">
                              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Bag Volume</p>
                              {isBagEditing ? (
                                <input
                                  type="number"
                                  min="1"
                                  value={editBagUnits}
                                  onChange={(e) => setEditBagUnits(parseInt(e.target.value) || 1)}
                                  className="w-16 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-center text-xs font-bold outline-none text-white focus:ring-1 focus:ring-red-500 mt-0.5"
                                />
                              ) : (
                                <p className="font-bold text-slate-200 text-sm leading-tight mt-0.5">{bag.units} units</p>
                              )}
                            </div>

                            {/* Cold Chain Expiry */}
                            <div className="text-left sm:text-right shrink-0 min-w-[140px]">
                              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Cold-Chain Expiry</p>
                              {isBagEditing ? (
                                <input
                                  type="date"
                                  value={editBagExpiry}
                                  onChange={(e) => setEditBagExpiry(e.target.value)}
                                  className="w-full px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs outline-none text-slate-200 focus:ring-1 focus:ring-red-500 mt-0.5 cursor-pointer"
                                />
                              ) : (
                                <div className="mt-0.5 leading-tight">
                                  <p className="text-xs font-bold text-slate-200">{new Date(bag.expiryDate).toLocaleDateString()}</p>
                                  {isExpired ? (
                                    <span className="text-[9px] font-bold text-red-500 uppercase flex items-center gap-0.5 justify-start sm:justify-end mt-0.5">
                                      <AlertTriangle className="w-2.5 h-2.5 animate-pulse" />
                                      Expired {Math.abs(daysRemaining)} days ago
                                    </span>
                                  ) : isExpiringSoon ? (
                                    <span className="text-[9px] font-bold text-amber-500 uppercase flex items-center gap-0.5 justify-start sm:justify-end mt-0.5 animate-pulse">
                                      <Calendar className="w-2.5 h-2.5" />
                                      Expiring in {daysRemaining} days
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-bold text-green-400 uppercase flex items-center gap-0.5 justify-start sm:justify-end mt-0.5">
                                      <Check className="w-2.5 h-2.5" />
                                      Fresh ({daysRemaining} days left)
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Bag Fulfill Control Panel */}
                            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800/80 p-1.5 rounded-lg shrink-0 w-full sm:w-auto justify-end">
                              {isBagEditing ? (
                                <>
                                  <button
                                    onClick={() => handleSaveBag(bag.id)}
                                    title="Save bag details"
                                    className="p-1 text-green-400 hover:text-green-300 hover:bg-slate-800 rounded transition cursor-pointer"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => setEditingBagId(null)}
                                    title="Cancel"
                                    className="p-1 text-slate-400 hover:text-slate-300 hover:bg-slate-800 rounded transition cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleEditBag(bag)}
                                    title="Edit physical stock bag parameters"
                                    className="p-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded transition cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteBag(bag.id)}
                                    title="Discard physical bag from registry (FIFO Audit)"
                                    className="p-1 text-red-500 hover:text-red-400 hover:bg-red-950/30 rounded transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
