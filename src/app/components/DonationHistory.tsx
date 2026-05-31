import { useState, useEffect } from "react";
import { History, Calendar, User, Building2, Droplet, Edit2, Trash2, Check, X } from "lucide-react";
import { api, Donor, Hospital, Donation } from "../utils/api";

export function DonationHistory() {
  const [donors, setDonors] = useState<Donor[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDonorId, setEditDonorId] = useState<string>("");
  const [editHospitalId, setEditHospitalId] = useState<string>("");
  const [editUnits, setEditUnits] = useState<number>(1);
  const [editDate, setEditDate] = useState<string>("");

  const loadAllData = async () => {
    try {
      const [donorsData, hospitalsData, donationsData] = await Promise.all([
        api.getDonors(),
        api.getHospitals(),
        api.getDonations()
      ]);
      setDonors(donorsData);
      setHospitals(hospitalsData);
      setDonations(donationsData);
    } catch (error) {
      console.error("Failed to load donation history data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleEdit = (donation: Donation) => {
    setEditingId(donation.id);
    setEditDonorId(donation.donorId);
    setEditHospitalId(donation.hospitalId);
    setEditUnits(donation.units || 1);
    setEditDate(donation.date || new Date().toISOString().split("T")[0]);
  };

  const handleSave = async (id: string) => {
    try {
      await api.updateDonation(id, {
        donorId: editDonorId,
        hospitalId: editHospitalId,
        units: editUnits,
        date: editDate
      });
      setEditingId(null);
      loadAllData();
    } catch (error) {
      console.error("Failed to save donation log updates:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this donation record?")) {
      try {
        await api.deleteDonation(id);
        loadAllData();
      } catch (error) {
        console.error("Failed to delete donation record:", error);
      }
    }
  };

  const getDonorName = (donorId: string) => {
    const donor = donors.find((d) => d.id === donorId);
    return donor?.name || "Unknown Donor";
  };

  const handleClearAll = async () => {
    if (window.confirm("🔴 WARNING: Are you sure you want to permanently delete ALL donation history records? This cannot be undone.")) {
      try {
        localStorage.setItem("lb_donations", JSON.stringify([]));
        setDonations([]);
        
        // Background remote delete
        for (const item of donations) {
          api.deleteDonation(item.id).catch(() => {});
        }
      } catch (error) {
        console.error("Failed to delete all donation records:", error);
      }
    }
  };

  const getHospitalName = (hospitalId: string) => {
    const hospital = hospitals.find((h) => h.id === hospitalId);
    return hospital?.name || "Unknown Hospital";
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-slate-800 rounded-2xl shadow-xl p-8 border border-slate-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-700/50 pb-6">
          <div className="flex items-center gap-3">
            <History className="w-8 h-8 text-red-500" />
            <h2 className="text-3xl font-bold">Donation History</h2>
          </div>
          {donations.length > 0 && (
            <button
              onClick={handleClearAll}
              className="bg-red-950/40 hover:bg-red-900 border border-red-900/40 text-red-400 font-semibold text-sm px-4 py-2 rounded-lg flex items-center gap-2 transition active:scale-95 cursor-pointer w-fit"
            >
              <Trash2 className="w-4 h-4 text-red-500 animate-pulse" />
              Delete All Data
            </button>
          )}
        </div>

        {donations.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <History className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">No donation records yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {donations.map((donation) => {
              const isEditing = editingId === donation.id;
              return (
                <div
                  key={donation.id}
                  className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 rounded-xl border border-slate-700 hover:border-slate-600 transition relative group"
                >
                  {/* Action Buttons (Visible on Hover when not editing) */}
                  {!isEditing && (
                    <div className="absolute top-4 right-4 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity animate-in fade-in duration-200">
                      <button
                        onClick={() => handleEdit(donation)}
                        title="Edit Log Entry"
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded transition"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(donation.id)}
                        title="Delete Log Entry"
                        className="p-1.5 bg-red-950/40 hover:bg-red-900 border border-red-900/40 text-red-400 rounded transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {isEditing ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Donor</label>
                          <select
                            value={editDonorId}
                            onChange={(e) => setEditDonorId(e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm outline-none text-white focus:ring-1 focus:ring-red-500 cursor-pointer"
                          >
                            {donors.map(d => (
                              <option key={d.id} value={d.id} className="bg-slate-800 text-white">{d.name} ({d.bloodType})</option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Hospital</label>
                          <select
                            value={editHospitalId}
                            onChange={(e) => setEditHospitalId(e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm outline-none text-white focus:ring-1 focus:ring-red-500 cursor-pointer"
                          >
                            {hospitals.map(h => (
                              <option key={h.id} value={h.id} className="bg-slate-800 text-white">{h.name}</option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Units Donated</label>
                          <input
                            type="number"
                            min="1"
                            value={editUnits}
                            onChange={(e) => setEditUnits(parseInt(e.target.value) || 1)}
                            className="w-full px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm outline-none text-white focus:ring-1 focus:ring-red-500"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Date</label>
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm outline-none text-white focus:ring-1 focus:ring-red-500 cursor-pointer"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 justify-end pt-2">
                        <button
                          onClick={() => handleSave(donation.id)}
                          className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-xs font-bold transition shadow-md active:scale-95"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save Changes
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded text-xs font-bold transition active:scale-95"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid md:grid-cols-4 gap-4 pr-10">
                      <div className="flex items-center gap-3">
                        <User className="w-5 h-5 text-blue-400" />
                        <div>
                          <p className="text-xs text-slate-400">Donor</p>
                          <p className="font-semibold">{getDonorName(donation.donorId)}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Building2 className="w-5 h-5 text-green-400" />
                        <div>
                          <p className="text-xs text-slate-400">Hospital</p>
                          <p className="font-semibold">{getHospitalName(donation.hospitalId)}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Droplet className="w-5 h-5 text-red-400" fill="currentColor" />
                        <div>
                          <p className="text-xs text-slate-400">Units Donated</p>
                          <p className="font-semibold">{donation.units || 1}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Calendar className="w-5 h-5 text-purple-400" />
                        <div>
                          <p className="text-xs text-slate-400">Date</p>
                          <p className="font-semibold">
                            {new Date(donation.date).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {/* Quick Stats */}
            <div className="mt-8 p-6 bg-slate-900 rounded-xl border border-slate-700">
              <h3 className="text-xl font-semibold mb-4">Quick Stats</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-2xl font-bold text-red-400">{donations.length}</p>
                  <p className="text-sm text-slate-400">Total Donations</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-blue-400">{donors.length}</p>
                  <p className="text-sm text-slate-400">Registered Donors</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-green-400">{hospitals.length}</p>
                  <p className="text-sm text-slate-400">Partner Hospitals</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
