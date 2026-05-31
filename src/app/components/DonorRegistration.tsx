import { useState } from "react";
import { UserPlus, CheckCircle, AlertCircle } from "lucide-react";
import { api } from "../utils/api";

interface DonorRegistrationProps {
  onSuccess: () => void;
}

export function DonorRegistration({ onSuccess }: DonorRegistrationProps) {
  const [formData, setFormData] = useState({
    name: "",
    bloodType: "",
    contact: "",
    dob: "",
    eligibility: "eligible"
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      await api.registerDonor(formData);
      setMessage({ type: "success", text: "Donor registered successfully to LifeBlood registry!" });
      setFormData({ name: "", bloodType: "", contact: "", dob: "", eligibility: "eligible" });
      onSuccess();
    } catch (error) {
      console.error(error);
      setMessage({ type: "error", text: "Failed to register donor. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-slate-800 rounded-2xl shadow-xl p-8 border border-slate-700">
        <div className="flex items-center gap-3 mb-6">
          <UserPlus className="w-8 h-8 text-red-500" />
          <h2 className="text-3xl font-bold">Donor Registration</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Full Name</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white"
              placeholder="Enter your full name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Blood Type</label>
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
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Contact Number</label>
            <input
              type="tel"
              required
              value={formData.contact}
              onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white"
              placeholder="Phone number"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Date of Birth</label>
            <input
              type="date"
              required
              value={formData.dob}
              onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">Eligibility Status</label>
            <select
              value={formData.eligibility}
              onChange={(e) => setFormData({ ...formData, eligibility: e.target.value })}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none text-white"
            >
              <option value="eligible">Eligible</option>
              <option value="temporarily_ineligible">Temporarily Ineligible</option>
              <option value="permanently_ineligible">Permanently Ineligible</option>
            </select>
          </div>

          {message && (
            <div
              className={`flex items-center gap-2 p-4 rounded-lg ${
                message.type === "success"
                  ? "bg-green-900/50 border border-green-700"
                  : "bg-red-900/50 border border-red-700"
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
            disabled={loading}
            className="w-full bg-red-600 hover:bg-red-700 disabled:bg-slate-700 text-white font-semibold py-3 rounded-lg transition"
          >
            {loading ? "Registering..." : "Register as Donor"}
          </button>
        </form>
      </div>
    </div>
  );
}
