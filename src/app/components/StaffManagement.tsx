import { useState, useEffect } from "react";
import { Users, Plus, CheckCircle, AlertCircle, Briefcase, BadgeCheck, DollarSign, Edit2, Trash2, Check, X } from "lucide-react";
import { api, Staff } from "../utils/api";

export function StaffManagement() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    role: "",
    department: "",
    salary: ""
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editDepartment, setEditDepartment] = useState("");
  const [editSalary, setEditSalary] = useState("");

  const loadStaff = async () => {
    try {
      const data = await api.getStaff();
      setStaff(data);
    } catch (error) {
      console.error("Failed to load staff:", error);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const newStaff = await api.createStaff({
        name: formData.name,
        role: formData.role,
        department: formData.department,
        salary: parseInt(formData.salary) || 0
      });
      console.log("Staff member registered:", newStaff);
      loadStaff();
      setFormData({ name: "", role: "", department: "", salary: "" });
      setShowForm(false);
      setMessage({ type: "success", text: "Staff member registered successfully to secure directory!" });
    } catch (error) {
      console.error(error);
      setMessage({ type: "error", text: "Failed to register staff member. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (member: Staff) => {
    setEditingId(member.id);
    setEditName(member.name);
    setEditRole(member.role);
    setEditDepartment(member.department);
    setEditSalary(member.salary.toString());
  };

  const handleSave = async (id: string) => {
    try {
      await api.updateStaff(id, {
        name: editName,
        role: editRole,
        department: editDepartment,
        salary: parseInt(editSalary) || 0
      });
      setEditingId(null);
      loadStaff();
    } catch (error) {
      console.error("Failed to update staff record:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this staff member from the secure directory?")) {
      try {
        await api.deleteStaff(id);
        loadStaff();
      } catch (error) {
        console.error("Failed to delete staff member:", error);
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-slate-800 rounded-2xl shadow-xl p-8 border border-slate-700">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Users className="w-8 h-8 text-red-500" />
            <h2 className="text-3xl font-bold">Staff Directory</h2>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition"
          >
            <Plus className="w-5 h-5" />
            Add Staff Member
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="mb-8 p-6 bg-slate-900 rounded-lg border border-slate-600 space-y-6">
            <h3 className="text-xl font-semibold mb-4 text-white">Register Staff Member</h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium mb-2 text-slate-300">Full Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 outline-none text-white"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-slate-300">Role / Position</label>
                <select
                  required
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 outline-none text-white"
                >
                  <option value="">Select Role</option>
                  <option value="Medical Director">Medical Director</option>
                  <option value="Head Nurse">Head Nurse</option>
                  <option value="Staff Nurse">Staff Nurse</option>
                  <option value="Lab Technician">Lab Technician</option>
                  <option value="Hematologist">Hematologist</option>
                  <option value="Administrator">Administrator</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-slate-300">Department</label>
                <select
                  required
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 outline-none text-white"
                >
                  <option value="">Select Department</option>
                  <option value="Hematology">Hematology</option>
                  <option value="Donation Clinic">Donation Clinic</option>
                  <option value="Inventory Control">Inventory Control</option>
                  <option value="Lab Operations">Lab Operations</option>
                  <option value="Administration">Administration</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-slate-300">Salary (Annual USD)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={formData.salary}
                  onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 outline-none text-white"
                  placeholder="e.g. 75000"
                />
              </div>
            </div>
            
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading}
                className="bg-red-600 hover:bg-red-700 text-white px-6 py-2.5 rounded-lg font-semibold transition"
              >
                {loading ? "Registering..." : "Register Staff"}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2.5 rounded-lg font-semibold transition"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {message && (
          <div
            className={`flex items-center gap-2 p-4 mb-6 rounded-lg ${
              message.type === "success"
                ? "bg-green-900/50 border border-green-700 text-green-300"
                : "bg-red-900/50 border border-red-700 text-red-300"
            }`}
          >
            {message.type === "success" ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span>{message.text}</span>
          </div>
        )}

        {staff.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">No staff records found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {staff.map((member) => {
              const isEditing = editingId === member.id;
              return (
                <div
                  key={member.id}
                  className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 rounded-xl border border-slate-700 hover:border-slate-600 transition flex flex-col justify-between relative group"
                >
                  {/* Action Buttons (Visible on Hover when not editing) */}
                  {!isEditing && (
                    <div className="absolute top-4 right-4 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <button
                        onClick={() => handleEdit(member)}
                        title="Edit Staff Member"
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded transition"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(member.id)}
                        title="Remove Staff Member"
                        className="p-1.5 bg-red-950/40 hover:bg-red-900 border border-red-900/40 text-red-400 rounded transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {isEditing ? (
                    <div className="space-y-4 w-full text-left">
                      <h4 className="text-xs text-slate-400 uppercase font-bold tracking-wider mb-2 border-b border-slate-700/60 pb-1">Edit Staff Info</h4>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Full Name</label>
                          <input
                            type="text"
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs outline-none text-white focus:ring-1 focus:ring-red-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Role / Position</label>
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs outline-none text-white focus:ring-1 focus:ring-red-500 cursor-pointer"
                          >
                            <option value="Medical Director" className="bg-slate-800 text-white">Medical Director</option>
                            <option value="Head Nurse" className="bg-slate-800 text-white">Head Nurse</option>
                            <option value="Staff Nurse" className="bg-slate-800 text-white">Staff Nurse</option>
                            <option value="Lab Technician" className="bg-slate-800 text-white">Lab Technician</option>
                            <option value="Hematologist" className="bg-slate-800 text-white">Hematologist</option>
                            <option value="Administrator" className="bg-slate-800 text-white">Administrator</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Department</label>
                          <select
                            value={editDepartment}
                            onChange={(e) => setEditDepartment(e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs outline-none text-white focus:ring-1 focus:ring-red-500 cursor-pointer"
                          >
                            <option value="Hematology" className="bg-slate-800 text-white">Hematology</option>
                            <option value="Donation Clinic" className="bg-slate-800 text-white">Donation Clinic</option>
                            <option value="Inventory Control" className="bg-slate-800 text-white">Inventory Control</option>
                            <option value="Lab Operations" className="bg-slate-800 text-white">Lab Operations</option>
                            <option value="Administration" className="bg-slate-800 text-white">Administration</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Annual Salary (USD)</label>
                          <input
                            type="number"
                            required
                            min="0"
                            value={editSalary}
                            onChange={(e) => setEditSalary(e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs outline-none text-white focus:ring-1 focus:ring-red-500"
                          />
                        </div>
                      </div>

                      <div className="flex gap-1.5 justify-end pt-3 border-t border-slate-700/60 mt-4">
                        <button
                          onClick={() => handleSave(member.id)}
                          className="flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white px-2.5 py-1.5 rounded text-[10px] font-bold transition shadow active:scale-95"
                        >
                          <Check className="w-3 h-3" />
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="flex items-center gap-1 bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-1.5 rounded text-[10px] font-bold transition active:scale-95"
                        >
                          <X className="w-3 h-3" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="flex items-center justify-between mb-4 pr-10">
                          <span className="text-xs uppercase bg-red-600/20 text-red-400 border border-red-500/20 px-2 py-1 rounded font-semibold tracking-wider">
                            {member.department}
                          </span>
                          <span className="text-slate-500 text-[10px] font-semibold">ID: {member.id.substring(0, 5)}</span>
                        </div>
                        <h3 className="text-xl font-bold mb-2 text-white">{member.name}</h3>
                        
                        <div className="space-y-2 mt-4 text-left">
                          <div className="flex items-center gap-2 text-slate-400 text-sm">
                            <Briefcase className="w-4 h-4 text-slate-500 animate-in fade-in duration-300" />
                            <span>Role: <strong className="text-slate-200">{member.role}</strong></span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400 text-sm">
                            <BadgeCheck className="w-4 h-4 text-slate-500 animate-in fade-in duration-300" />
                            <span>Security Level: <strong className="text-slate-200">Authorized</strong></span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-slate-700/60 mt-6 pt-4 flex items-center justify-between">
                        <span className="text-slate-400 text-xs uppercase font-semibold">Salary Plan</span>
                        <span className="text-green-400 font-bold flex items-center text-lg">
                          <DollarSign className="w-4 h-4 shrink-0 animate-in fade-in duration-300" />
                          {member.salary.toLocaleString()}/yr
                        </span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
