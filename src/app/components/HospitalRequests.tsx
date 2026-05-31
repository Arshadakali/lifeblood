import { useState, useEffect } from "react";
import { FileText, Check, X, AlertTriangle, Trash2, Building2, Clock, Droplet, ShoppingCart, DollarSign } from "lucide-react";
import { api, Hospital, BloodRequestData, InventoryItem } from "../utils/api";
import confetti from "canvas-confetti";

export function HospitalRequests() {
  const [requests, setRequests] = useState<BloodRequestData[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Procurement Modal States
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [buyRequest, setBuyRequest] = useState<BloodRequestData | null>(null);
  const [buyQuantity, setBuyQuantity] = useState(0);
  const [buySupplier, setBuySupplier] = useState("Red Cross Blood Services");

  const loadData = async () => {
    try {
      const [requestsData, hospitalsData, inventoryData] = await Promise.all([
        api.getRequests(),
        api.getHospitals(),
        api.getInventory()
      ]);
      setRequests(requestsData);
      setHospitals(hospitalsData);
      setInventory(inventoryData);
    } catch (error) {
      console.error("Failed to load hospital requests:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getHospitalInfo = (hospitalId: string) => {
    const hospital = hospitals.find(h => h.id === hospitalId);
    return hospital ? `${hospital.name} (${hospital.location})` : "Unknown Hospital";
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      await api.updateRequest(id, { status: newStatus });
      loadData();
    } catch (error) {
      console.error("Failed to update request status:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this blood request log?")) {
      try {
        await api.deleteRequest(id);
        loadData();
      } catch (error) {
        console.error("Failed to delete request:", error);
      }
    }
  };

  const getUrgencyStyles = (urgency: string) => {
    switch (urgency?.toLowerCase()) {
      case "critical":
        return "bg-red-950/40 text-red-400 border border-red-500/20";
      case "urgent":
        return "bg-amber-950/40 text-amber-400 border border-amber-500/20";
      default:
        return "bg-slate-900/60 text-slate-400 border border-slate-700/60";
    }
  };

  const getStatusStyles = (status: string) => {
    switch (status?.toLowerCase()) {
      case "approved":
        return "bg-green-950/40 text-green-400 border border-green-500/20";
      case "rejected":
        return "bg-red-950/40 text-red-400 border border-red-500/20";
      default:
        return "bg-yellow-950/40 text-yellow-400 border border-yellow-500/20 animate-pulse";
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-slate-800 rounded-2xl shadow-xl p-8 border border-slate-700">
        <div className="flex items-center gap-3 mb-6">
          <FileText className="w-8 h-8 text-red-500" />
          <h2 className="text-3xl font-bold">Hospital Blood Requests</h2>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-400">
            <Clock className="w-12 h-12 mx-auto mb-4 animate-spin opacity-50" />
            <p>Loading requests...</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">No hospital requests recorded yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map((request) => {
              const stockItem = inventory.find(i => i.bloodType === request.bloodType);
              const currentStock = stockItem ? stockItem.unitsAvailable : 0;
              const missingUnits = Math.max(0, request.quantity - currentStock);
              const hasShortage = request.status === "pending" && missingUnits > 0;

              return (
                <div
                  key={request.id}
                  className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 rounded-xl border border-slate-700 hover:border-slate-600 transition relative group"
                >
                {/* Delete Button on Hover */}
                <button
                  onClick={() => handleDelete(request.id)}
                  title="Delete Request Record"
                  className="absolute top-4 right-4 p-1.5 bg-red-950/40 hover:bg-red-900 border border-red-900/40 text-red-400 rounded transition opacity-0 group-hover:opacity-100 duration-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pr-8">
                  {/* Hospital Info */}
                  <div className="md:col-span-4 flex items-center gap-3">
                    <Building2 className="w-5 h-5 text-blue-400 shrink-0" />
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Hospital</p>
                      <p className="font-semibold text-slate-100 leading-tight">{getHospitalInfo(request.hospitalId)}</p>
                    </div>
                  </div>

                  {/* Blood Type */}
                  <div className="md:col-span-2 flex items-center gap-3">
                    <Droplet className="w-5 h-5 text-red-400 shrink-0" fill="currentColor" />
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Blood Type</p>
                      <p className="font-bold text-lg text-white leading-tight">{request.bloodType}</p>
                    </div>
                  </div>

                  {/* Quantity */}
                  <div className="md:col-span-2 flex items-center gap-3">
                    <Clock className="w-5 h-5 text-purple-400 shrink-0" />
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Requested</p>
                      <p className="font-bold text-slate-200 leading-tight">{request.quantity} units</p>
                    </div>
                  </div>

                  {/* Urgency & Status Badges */}
                  <div className="md:col-span-2 flex flex-wrap gap-2">
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase ${getUrgencyStyles(request.urgency)}`}>
                      {request.urgency}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase ${getStatusStyles(request.status)}`}>
                      {request.status}
                    </span>
                  </div>

                  {/* Manage Status Action Controls */}
                  <div className="md:col-span-2 flex items-center justify-start md:justify-end gap-1.5 bg-slate-950/40 p-1.5 rounded-lg border border-slate-800">
                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider px-1">Set:</span>
                    
                    <button
                      onClick={() => handleStatusChange(request.id, "approved")}
                      title="Approve request and allocate stock"
                      className={`p-1 rounded text-xs font-semibold flex items-center gap-1 transition ${
                        request.status === "approved"
                          ? "bg-green-600 text-white"
                          : "hover:bg-green-950/65 text-green-400 hover:text-green-300"
                      }`}
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    
                    <button
                      onClick={() => handleStatusChange(request.id, "pending")}
                      title="Mark as pending"
                      className={`p-1 rounded text-xs font-semibold flex items-center gap-1 transition ${
                        request.status === "pending"
                          ? "bg-yellow-600 text-white"
                          : "hover:bg-yellow-950/65 text-yellow-400 hover:text-yellow-300"
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                    </button>

                    <button
                      onClick={() => handleStatusChange(request.id, "rejected")}
                      title="Reject request"
                      className={`p-1 rounded text-xs font-semibold flex items-center gap-1 transition ${
                        request.status === "rejected"
                          ? "bg-red-600 text-white"
                          : "hover:bg-red-950/65 text-red-400 hover:text-red-300"
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Shortage Procurement Banner */}
                {hasShortage && (
                  <div className="mt-4 pt-4 border-t border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-3 bg-amber-950/20 p-4 rounded-lg border border-amber-900/20 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center gap-2.5 text-amber-400 text-left">
                      <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse shrink-0" />
                      <span className="text-xs font-semibold leading-relaxed">
                        Stock Shortage: {request.bloodType} has only {currentStock} units. {missingUnits} units are missing to fulfill this request.
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setBuyRequest(request);
                        setBuyQuantity(missingUnits);
                        setBuySupplier("Red Cross Blood Services");
                        setShowBuyModal(true);
                      }}
                      className="w-full sm:w-auto bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs px-3.5 py-2.5 rounded-lg flex items-center justify-center gap-1.5 shadow transition active:scale-95 cursor-pointer shrink-0"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Procure {missingUnits} Units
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
      {showBuyModal && buyRequest && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-200 text-left">
            <div className="flex items-center gap-3 mb-4 text-amber-400">
              <ShoppingCart className="w-7 h-7 animate-bounce" />
              <h3 className="text-xl font-bold text-white">Emergency Procurement</h3>
            </div>
            
            <div className="text-xs text-slate-300 bg-slate-950/65 p-3 rounded-lg border border-slate-800/80 mb-6 leading-relaxed">
              Procuring <strong>{buyQuantity} units</strong> of <strong>{buyRequest.bloodType}</strong> to resolve stock shortage for:
              <div className="mt-2 pl-3 border-l-2 border-amber-500 font-semibold text-slate-200">
                {getHospitalInfo(buyRequest.hospitalId)}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Supplier</label>
                <select
                  value={buySupplier}
                  onChange={(e) => setBuySupplier(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm outline-none text-white focus:ring-1 focus:ring-amber-500 cursor-pointer"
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
                  <span>Procurement Cost ($45.00 x {buyQuantity})</span>
                  <span>${(buyQuantity * 45).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Priority Cold-Chain Express Shipping</span>
                  <span>$25.00</span>
                </div>
                <div className="border-t border-slate-800/80 my-2 pt-2 flex justify-between text-sm font-bold text-white">
                  <span>Total Cost</span>
                  <span className="text-amber-400">${(buyQuantity * 45 + 25).toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-6">
              <button
                onClick={async () => {
                  try {
                    // 1. Replenish stock by missing units
                    await api.adjustInventoryStock(buyRequest.bloodType, buyQuantity);
                    // 2. Approve and fulfill the request immediately
                    await api.updateRequest(buyRequest.id, { status: "approved" });
                    
                    setShowBuyModal(false);
                    setBuyRequest(null);
                    
                    // Celebration Spray
                    confetti({
                      particleCount: 150,
                      spread: 80,
                      origin: { y: 0.6 }
                    });
                    
                    loadData();
                  } catch (e) {
                    console.error(e);
                  }
                }}
                className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Authorize &amp; Approve Request
              </button>
              <button
                onClick={() => {
                  setShowBuyModal(false);
                  setBuyRequest(null);
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-lg transition active:scale-95 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
