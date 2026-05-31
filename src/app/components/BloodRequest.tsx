import { useState, useEffect } from "react";
import { FileText, CheckCircle, AlertCircle } from "lucide-react";
import { api, Hospital } from "../utils/api";

interface BloodRequestProps {
  onSuccess: () => void;
}

export function BloodRequest({ onSuccess }: BloodRequestProps) {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    hospitalId: "",
    bloodType: "",
    quantity: "",
    urgency: "normal"
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const loadHospitalsAndInventory = async () => {
      try {
        const [hospitalsData, inventoryData] = await Promise.all([
          api.getHospitals(),
          api.getInventory()
        ]);
        setHospitals(hospitalsData);
        setInventory(inventoryData);
      } catch (error) {
        console.error("Failed to fetch hospitals or inventory:", error);
      }
    };
    loadHospitalsAndInventory();
  }, []);

  const getSelectedStock = () => {
    if (!formData.bloodType) return 0;
    const item = inventory.find(i => i.bloodType === formData.bloodType);
    return item ? item.unitsAvailable : 0;
  };
  
  const selectedStock = getSelectedStock();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const quantityNum = parseInt(formData.quantity) || 1;
    const isSufficient = selectedStock >= quantityNum;

    try {
      await api.createRequest({
        hospitalId: formData.hospitalId,
        bloodType: formData.bloodType,
        quantity: quantityNum,
        urgency: formData.urgency
      });
      
      if (isSufficient) {
        setMessage({ 
          type: "success", 
          text: `Blood request submitted successfully! Request status is PENDING and awaiting clinical approval in the Staff Portal. Sufficient stock (${selectedStock} units) is available.` 
        });
      } else {
        setMessage({ 
          type: "success", 
          text: `Blood request submitted! Warning: Insufficient stock (Available: ${selectedStock} units). Request status is PENDING.` 
        });
      }
      
      setFormData({ hospitalId: "", bloodType: "", quantity: "", urgency: "normal" });
      
      // Reload inventory to update stock count
      const inventoryData = await api.getInventory();
      setInventory(inventoryData);
      
      onSuccess();
    } catch (error) {
      console.error(error);
      setMessage({ type: "error", text: "Failed to submit request. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-slate-800 rounded-2xl shadow-xl p-8 border border-slate-700">
        <div className="flex items-center gap-3 mb-6">
          <FileText className="w-8 h-8 text-red-500" />
          <h2 className="text-3xl font-bold">Blood Request Form</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Hospital</label>
            <select
              required
              value={formData.hospitalId}
              onChange={(e) => setFormData({ ...formData, hospitalId: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white"
            >
              <option value="">Select hospital</option>
              {hospitals.map((hospital) => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.name} - {hospital.location}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Blood Type Required</label>
            <select
              required
              value={formData.bloodType}
              onChange={(e) => setFormData({ ...formData, bloodType: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white"
            >
              <option value="">Select blood type</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
            </select>
            {formData.bloodType && (
              <p className={`text-xs mt-2 font-semibold ${
                selectedStock > 0 ? "text-green-400" : "text-red-400 animate-pulse"
              }`}>
                Current Stock: {selectedStock} units available {selectedStock === 0 && "(Out of Stock - Request Blocked)"}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Quantity (Units)</label>
            <input
              type="number"
              required
              min="1"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white disabled:bg-slate-950/40 disabled:text-slate-500"
              placeholder="Number of units needed"
              disabled={formData.bloodType !== "" && selectedStock <= 0}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Urgency Level</label>
            <select
              value={formData.urgency}
              onChange={(e) => setFormData({ ...formData, urgency: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white disabled:bg-slate-950/40 disabled:text-slate-500"
              disabled={formData.bloodType !== "" && selectedStock <= 0}
            >
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          {formData.bloodType !== "" && selectedStock <= 0 && (
            <div className="flex items-start gap-2.5 p-4 bg-red-950/40 border border-red-900/40 text-red-400 rounded-lg text-xs leading-relaxed animate-in fade-in slide-in-from-top-2 duration-300 text-left">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>
                <strong>Inventory Stock Empty:</strong> There is currently no stock in the inventory for <strong>{formData.bloodType}</strong>. Request submission is blocked until new stock is ordered or purchased by lab staff in the portal.
              </span>
            </div>
          )}

          {message && (
            <div
              className={`flex items-center gap-2 p-4 rounded-lg text-sm text-left ${
                message.type === "success"
                  ? "bg-green-900/50 border border-green-700 text-green-300"
                  : "bg-red-900/50 border border-red-700 text-red-300"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle className="w-5 h-5 text-green-400" />
              ) : (
                <AlertCircle className="w-5 h-5 text-red-400" />
              )}
              <span className="text-white">{message.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (formData.bloodType !== "" && selectedStock <= 0)}
            className="w-full bg-red-600 hover:bg-red-700 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg transition"
          >
            {loading ? "Submitting..." : (formData.bloodType !== "" && selectedStock <= 0) ? "Request Blocked - Stock Empty" : "Submit Request"}
          </button>
        </form>
      </div>
    </div>
  );
}
