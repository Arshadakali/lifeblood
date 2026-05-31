import { useState, useEffect } from "react";
import { Heart, Droplet, Users, User, Check, AlertTriangle, Activity, Menu, X, ShieldAlert, LogOut, LayoutDashboard, ClipboardList, Database, FileText, Trash2, RotateCcw } from "lucide-react";
import { DonorRegistration } from "./components/DonorRegistration";
import { BloodRequest } from "./components/BloodRequest";
import { InventoryDisplay } from "./components/InventoryDisplay";
import { DonationHistory } from "./components/DonationHistory";
import { StaffManagement } from "./components/StaffManagement";
import { HospitalRequests } from "./components/HospitalRequests";
import { api } from "./utils/api";

const COMPATIBILITY_RULES: Record<string, { give: string[]; receive: string[]; desc: string }> = {
  "A+": {
    give: ["A+", "AB+"],
    receive: ["A+", "A-", "O+", "O-"],
    desc: "A+ is one of the most common blood types, meaning your donations can help a massive percentage of patients in surgeries and emergencies."
  },
  "A-": {
    give: ["A+", "A-", "AB+", "AB-"],
    receive: ["A-", "O-"],
    desc: "A- is a rare and highly needed blood type, especially for red blood cell transfusions."
  },
  "B+": {
    give: ["B+", "AB+"],
    receive: ["B+", "B-", "O+", "O-"],
    desc: "B+ donors can help patients of B+ and AB+ blood groups. Your red cells are always in steady demand."
  },
  "B-": {
    give: ["B+", "B-", "AB+", "AB-"],
    receive: ["B-", "O-"],
    desc: "B- is one of the rarest blood groups, making your donation extremely valuable for medical and clinical depots."
  },
  "AB+": {
    give: ["AB+"],
    receive: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    desc: "AB+ is the Universal Recipient! You can receive red blood cells from any blood type. However, your plasma is universally compatible and highly prized!"
  },
  "AB-": {
    give: ["AB+", "AB-"],
    receive: ["A-", "B-", "AB-", "O-"],
    desc: "AB- is the rarest blood type in the general population. Your donations are critical for emergencies involving rare types."
  },
  "O+": {
    give: ["A+", "B+", "AB+", "O+"],
    receive: ["O+", "O-"],
    desc: "O+ is the most common blood type in the world. It is the most frequently transfused type in hospitals, so your donation directly supports daily clinical needs."
  },
  "O-": {
    give: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    receive: ["O-"],
    desc: "O- is the Universal Donor! Your red blood cells can be safely transfused to patients of ANY blood group. It is heavily utilized in emergency rooms and trauma units."
  }
};

export default function App() {
  const [portalMode, setPortalMode] = useState<"public" | "staff">("public");
  const [activeTab, setActiveTab] = useState("home");
  const [activeStaffTab, setActiveStaffTab] = useState("inventory");
  const [stats, setStats] = useState({
    totalDonors: 0,
    totalDonations: 0,
    pendingRequests: 0,
    totalUnits: 0
  });
  const [menuOpen, setMenuOpen] = useState(false);

  // New homepage interactive feature states
  const [compatType, setCompatType] = useState<string>("O-");
  const [quizStep, setQuizStep] = useState<number>(0);
  const [quizEligible, setQuizEligible] = useState<"eligible" | "ineligible" | null>(null);
  const [impactUnits, setImpactUnits] = useState<number>(3);
  const [journeyStep, setJourneyStep] = useState<number>(0);

  // Homepage Real-time Stock Search States
  const [inventory, setInventory] = useState<any[]>([]);
  const [searchBloodType, setSearchBloodType] = useState("");
  const [searchResult, setSearchResult] = useState<{
    bloodType: string;
    units: number;
    status: "high" | "normal" | "low" | "out";
    expiry?: string;
  } | null>(null);

  const loadStats = async () => {
    try {
      const [statsData, inventoryData] = await Promise.all([
        api.getStats(),
        api.getInventory()
      ]);
      setStats(statsData);
      setInventory(inventoryData || []);
    } catch (e) {
      console.error("Failed to load stats:", e);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const updateStats = () => {
    loadStats();
  };

  const handleSearchBlood = (type: string) => {
    if (!type) {
      setSearchResult(null);
      return;
    }
    const cleanType = type.trim().toUpperCase();
    const item = inventory.find(i => i.bloodType === cleanType);
    const units = item ? item.unitsAvailable : 0;
    
    let status: "high" | "normal" | "low" | "out" = "out";
    if (units >= 20) status = "high";
    else if (units >= 10) status = "normal";
    else if (units > 0) status = "low";
    
    setSearchResult({
      bloodType: cleanType,
      units,
      status,
      expiry: item?.expiryDate
    });
  };

  const handleWipeDatabase = async () => {
    if (window.confirm("🔴 WARNING: Are you sure you want to permanently delete ALL records (Donors, Staff, Inventory, Donations, Requests, Hospitals) in the Staff Portal? This will reset all demo tables and cannot be undone.")) {
      try {
        localStorage.removeItem("lb_donors");
        localStorage.removeItem("lb_hospitals");
        localStorage.removeItem("lb_staff");
        localStorage.removeItem("lb_inventory");
        localStorage.removeItem("lb_donations");
        localStorage.removeItem("lb_requests");
        localStorage.removeItem("lb_blood_bags");
        
        // Success alert and reload
        alert("Database successfully wiped. Restoring fresh initial sandbox registry!");
        window.location.reload();
      } catch (err) {
        console.error("Failed to wipe database:", err);
      }
    }
  };

  if (portalMode === "staff") {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col lg:flex-row">
        {/* Staff Left Sidebar */}
        <aside className="w-full lg:w-64 bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col shrink-0">
          {/* Logo / Header */}
          <div className="p-6 border-b border-slate-800 flex items-center gap-2">
            <Database className="w-7 h-7 text-red-500 animate-pulse" />
            <div>
              <h2 className="font-bold text-lg leading-tight">LifeBlood</h2>
              <span className="text-xs text-red-400 font-semibold tracking-wider uppercase">Staff Portal</span>
            </div>
          </div>

          {/* Navigation Links (Wrapped flex row on mobile, stacked column on desktop) */}
          <nav className="flex flex-row flex-wrap lg:flex-col gap-2 p-4 shrink-0 lg:flex-1">
            <button
              onClick={() => setActiveStaffTab("inventory")}
              className={`flex-1 min-w-[130px] lg:w-full flex items-center justify-center lg:justify-start gap-2.5 px-3.5 py-2.5 rounded-lg text-xs lg:text-sm font-semibold transition ${
                activeStaffTab === "inventory"
                  ? "bg-red-600 text-white shadow-lg shadow-red-600/20"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <LayoutDashboard className="w-4 h-4 lg:w-5 lg:h-5" />
              Inventory Stock
            </button>
            <button
              onClick={() => setActiveStaffTab("history")}
              className={`flex-1 min-w-[130px] lg:w-full flex items-center justify-center lg:justify-start gap-2.5 px-3.5 py-2.5 rounded-lg text-xs lg:text-sm font-semibold transition ${
                activeStaffTab === "history"
                  ? "bg-red-600 text-white shadow-lg shadow-red-600/20"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <ClipboardList className="w-4 h-4 lg:w-5 lg:h-5" />
              Donation Logs
            </button>
            <button
              onClick={() => setActiveStaffTab("requests")}
              className={`flex-1 min-w-[130px] lg:w-full flex items-center justify-center lg:justify-start gap-2.5 px-3.5 py-2.5 rounded-lg text-xs lg:text-sm font-semibold transition ${
                activeStaffTab === "requests"
                  ? "bg-red-600 text-white shadow-lg shadow-red-600/20"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <FileText className="w-4 h-4 lg:w-5 lg:h-5" />
              Hospital Requests
            </button>
            <button
              onClick={() => setActiveStaffTab("staff")}
              className={`flex-1 min-w-[130px] lg:w-full flex items-center justify-center lg:justify-start gap-2.5 px-3.5 py-2.5 rounded-lg text-xs lg:text-sm font-semibold transition ${
                activeStaffTab === "staff"
                  ? "bg-red-600 text-white shadow-lg shadow-red-600/20"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Users className="w-4 h-4 lg:w-5 lg:h-5" />
              Staff Directory
            </button>
          </nav>

          {/* Exit Portal Option */}
          <div className="p-4 border-t border-slate-800 flex justify-end lg:block shrink-0">
            <button
              onClick={() => {
                setPortalMode("public");
                setActiveTab("home");
              }}
              className="w-full lg:w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2.5 rounded-lg text-xs lg:text-sm font-semibold transition active:scale-[0.98] cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-400" />
              Exit Staff Portal
            </button>
          </div>
        </aside>

        {/* Staff Main View */}
        <main className="flex-1 bg-slate-950 p-6 md:p-8 overflow-y-auto">
          {/* Staff Portal Top Header */}
          <header className="flex justify-between items-center mb-8 border-b border-slate-800 pb-4">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight">
                {activeStaffTab === "inventory" 
                  ? "Blood Inventory Management" 
                  : activeStaffTab === "history" 
                    ? "Donation Records" 
                    : activeStaffTab === "requests"
                      ? "Hospital Requests"
                      : "Staff Directory"}
              </h1>
              <p className="text-slate-400 text-sm mt-1">
                {activeStaffTab === "inventory"
                  ? "Monitor real-time blood group stock levels and allocate resources."
                  : activeStaffTab === "history"
                    ? "View historical donor contributions and partner hospital allocations."
                    : activeStaffTab === "requests"
                      ? "Approve, pending, or reject blood requests submitted by partner hospitals."
                      : "Manage active medical staff, doctors, nurses, and lab technicians."}
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 bg-red-950/40 border border-red-900/50 px-4 py-2 rounded-lg text-red-400 text-xs font-semibold">
              <ShieldAlert className="w-4 h-4" />
              Secure Staff Session
            </div>
          </header>

          <section className="animate-in fade-in duration-300">
            {activeStaffTab === "inventory" && <InventoryDisplay />}
            {activeStaffTab === "history" && <DonationHistory />}
            {activeStaffTab === "requests" && <HospitalRequests />}
            {activeStaffTab === "staff" && <StaffManagement />}
          </section>
        </main>
      </div>
    );
  }

  // PUBLIC PORTAL LAYOUT
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white flex flex-col justify-between">
      <div>
        {/* Navigation */}
        <nav className="bg-slate-900/80 backdrop-blur-sm border-b border-slate-700 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center gap-2">
                <Droplet className="w-8 h-8 text-red-500 animate-pulse" fill="currentColor" />
                <span className="text-2xl font-bold">LifeBlood</span>
              </div>

              {/* Desktop Menu */}
              <div className="hidden lg:flex items-center gap-6">
                <button
                  onClick={() => setActiveTab("home")}
                  className={`px-4 py-2 rounded-lg font-medium transition ${
                    activeTab === "home" ? "text-red-500 border-b-2 border-red-500 rounded-none px-1" : "hover:text-red-400"
                  }`}
                >
                  Home
                </button>
                <button
                  onClick={() => setActiveTab("donate")}
                  className={`px-4 py-2 rounded-lg font-medium transition ${
                    activeTab === "donate" ? "text-red-500 border-b-2 border-red-500 rounded-none px-1" : "hover:text-red-400"
                  }`}
                >
                  Donate
                </button>
                <button
                  onClick={() => setActiveTab("request")}
                  className={`px-4 py-2 rounded-lg font-medium transition ${
                    activeTab === "request" ? "text-red-500 border-b-2 border-red-500 rounded-none px-1" : "hover:text-red-400"
                  }`}
                >
                  Request Blood
                </button>

                {/* Navbar Stock Selector Dropdown Popover */}
                <div className="relative flex items-center bg-slate-950/80 border border-slate-700/80 rounded-xl px-3 py-1.5 gap-1.5 focus-within:ring-1 focus-within:ring-red-500">
                  <Droplet className="w-3.5 h-3.5 text-red-500 shrink-0" fill="currentColor" />
                  <select
                    value={searchBloodType}
                    onChange={(e) => {
                      setSearchBloodType(e.target.value);
                      handleSearchBlood(e.target.value);
                    }}
                    className="bg-transparent border-0 text-xs font-bold text-slate-300 outline-none pr-5 cursor-pointer focus:ring-0 appearance-none"
                    style={{ WebkitAppearance: "none", MozAppearance: "none" }}
                  >
                    <option value="" disabled className="bg-slate-900 text-slate-500">Check Stock...</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(type => (
                      <option key={type} value={type} className="bg-slate-900 text-slate-200">{type}</option>
                    ))}
                  </select>
                  
                  {/* Navbar Search Popover results */}
                  {searchResult && (
                    <div className="absolute right-0 top-full mt-3 w-[calc(100vw-2rem)] sm:w-80 max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-5 animate-in slide-in-from-top-2 duration-200 text-left z-50">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 ${
                            searchResult.status === "high"
                              ? "bg-green-600"
                              : searchResult.status === "normal"
                                ? "bg-blue-600"
                                : searchResult.status === "low"
                                  ? "bg-amber-600"
                                  : "bg-red-600"
                          }`}>
                            {searchResult.bloodType}
                          </div>
                          <div>
                            <p className="text-[8px] text-slate-500 font-bold uppercase tracking-wider">Depot Stock</p>
                            <p className="font-bold text-[11px] text-slate-250 leading-tight mt-0.5">
                              {searchResult.status === "high" && "High Stock (Stable)"}
                              {searchResult.status === "normal" && "Normal Stock"}
                              {searchResult.status === "low" && "Low Stock (Shortage)"}
                              {searchResult.status === "out" && "Out of Stock (Urgent)"}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSearchResult(null);
                            setSearchBloodType("");
                          }}
                          className="text-slate-500 hover:text-slate-300 p-0.5 rounded transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex justify-between items-baseline mb-3 bg-slate-950/40 px-3 py-2 rounded-lg border border-slate-850">
                        <span className="text-xs text-slate-400 font-medium">Available Units:</span>
                        <span className="text-lg font-black text-white">{searchResult.units} Units</span>
                      </div>

                      <div className="text-[11px] text-slate-400 leading-normal mb-3">
                        {searchResult.status === "out" || searchResult.status === "low" ? (
                          <p>
                            We are experiencing a shortage of <strong>{searchResult.bloodType}</strong>. Please consider donating to help replenish stocks.
                          </p>
                        ) : (
                          <p>
                            Stocks are currently stable. Hospitals may submit request logs for standard cold-chain fulfillment.
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        {(searchResult.status === "out" || searchResult.status === "low") && (
                          <button
                            onClick={() => {
                              setActiveTab("donate");
                              setSearchResult(null);
                              setSearchBloodType("");
                            }}
                            className="flex-1 bg-red-600 hover:bg-red-500 text-white text-center font-bold text-[10px] uppercase py-2 rounded-lg transition active:scale-95 cursor-pointer"
                          >
                            Donate Now
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setActiveTab("request");
                            setSearchResult(null);
                            setSearchBloodType("");
                          }}
                          className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-center font-bold text-[10px] uppercase py-2 rounded-lg transition active:scale-95 cursor-pointer border border-slate-700"
                        >
                          Request Stock
                        </button>
                      </div>
                      
                      {searchResult.expiry && (
                        <p className="text-[8px] text-slate-500 font-semibold uppercase mt-3 text-center tracking-wider">
                          Earliest Expiry: {new Date(searchResult.expiry).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="h-6 w-px bg-slate-700 mx-2"></div>

                <button
                  onClick={() => {
                    setPortalMode("staff");
                    setActiveStaffTab("inventory");
                  }}
                  className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-4 py-2 rounded-lg font-semibold transition flex items-center gap-2 cursor-pointer"
                >
                  <Database className="w-4 h-4 text-red-500" />
                  Staff Portal
                </button>
              </div>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="lg:hidden p-2 rounded-lg hover:bg-slate-800"
              >
                {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>

            {/* Mobile Menu */}
            {menuOpen && (
              <div className="lg:hidden pb-4 flex flex-col gap-2 border-t border-slate-800 pt-2 mt-2">
                <button
                  onClick={() => { setActiveTab("home"); setMenuOpen(false); }}
                  className={`px-4 py-2 rounded-lg text-left ${
                    activeTab === "home" ? "bg-red-600 text-white" : "hover:bg-slate-800"
                  }`}
                >
                  Home
                </button>
                <button
                  onClick={() => { setActiveTab("donate"); setMenuOpen(false); }}
                  className={`px-4 py-2 rounded-lg text-left ${
                    activeTab === "donate" ? "bg-red-600 text-white" : "hover:bg-slate-800"
                  }`}
                >
                  Donate
                </button>
                <button
                  onClick={() => { setActiveTab("request"); setMenuOpen(false); }}
                  className={`px-4 py-2 rounded-lg text-left ${
                    activeTab === "request" ? "bg-red-600 text-white" : "hover:bg-slate-800"
                  }`}
                >
                  Request Blood
                </button>

                {/* Mobile Stock Check Dropdown */}
                <div className="relative mt-2 p-3 bg-slate-950 border border-slate-800 rounded-xl flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Droplet className="w-3.5 h-3.5 text-red-500 shrink-0" fill="currentColor" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-350">Check Stock Availability</span>
                  </div>
                  <select
                    value={searchBloodType}
                    onChange={(e) => {
                      setSearchBloodType(e.target.value);
                      handleSearchBlood(e.target.value);
                    }}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-750 rounded-lg text-xs outline-none text-slate-200 cursor-pointer"
                  >
                    <option value="" disabled className="bg-slate-900 text-slate-500">Select Blood Type...</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(type => (
                      <option key={type} value={type} className="bg-slate-900 text-slate-200">{type}</option>
                    ))}
                  </select>

                  {/* Mobile Search Result Card */}
                  {searchResult && (
                    <div className={`mt-2 p-4 rounded-xl border text-left animate-in zoom-in-95 duration-200 ${
                      searchResult.status === "high"
                        ? "bg-green-950/20 border-green-800/40 text-green-400"
                        : searchResult.status === "normal"
                          ? "bg-blue-950/20 border-blue-800/40 text-blue-400"
                          : searchResult.status === "low"
                            ? "bg-amber-950/20 border-amber-800/40 text-amber-400 animate-pulse"
                            : "bg-red-950/20 border-red-800/40 text-red-400 animate-pulse"
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-[10px] text-white shrink-0 ${
                            searchResult.status === "high"
                              ? "bg-green-600"
                              : searchResult.status === "normal"
                                ? "bg-blue-600"
                                : searchResult.status === "low"
                                  ? "bg-amber-600"
                                  : "bg-red-600"
                          }`}>
                            {searchResult.bloodType}
                          </div>
                          <div>
                            <p className="font-bold text-[10px] text-slate-100">
                              {searchResult.status === "high" && "High Stock (Stable)"}
                              {searchResult.status === "normal" && "Normal Stock"}
                              {searchResult.status === "low" && "Low Stock (Shortage)"}
                              {searchResult.status === "out" && "Out of Stock!"}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-black text-slate-200">{searchResult.units} Units</span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-normal mb-3">
                        {searchResult.status === "out" || searchResult.status === "low" ? (
                          <>We are experiencing a shortage of <strong>{searchResult.bloodType}</strong>. Consider donating to help save lives.</>
                        ) : (
                          <>Depot stock levels are stable and ready for clinical requests.</>
                        )}
                      </p>
                      <div className="flex gap-2">
                        {(searchResult.status === "out" || searchResult.status === "low") && (
                          <button
                            onClick={() => {
                              setActiveTab("donate");
                              setSearchResult(null);
                              setSearchBloodType("");
                              setMenuOpen(false);
                            }}
                            className="flex-1 bg-red-650 hover:bg-red-600 text-white font-bold text-[9px] uppercase py-2 rounded-lg transition active:scale-95 cursor-pointer text-center"
                          >
                            Donate Now
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setSearchResult(null);
                            setSearchBloodType("");
                          }}
                          className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[9px] uppercase py-2 rounded-lg transition active:scale-95 cursor-pointer border border-slate-700"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setPortalMode("staff");
                    setActiveStaffTab("inventory");
                  }}
                  className="w-full flex items-center justify-start gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg font-semibold transition mt-2 border border-slate-700"
                >
                  <Database className="w-4 h-4 text-red-500" />
                  Staff Portal
                </button>
              </div>
            )}
          </div>
        </nav>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {activeTab === "home" && (
            <>
              {/* Hero Section */}
              <div className="grid md:grid-cols-2 gap-12 mb-16">
                <div className="flex flex-col justify-center">
                  <h1 className="text-6xl font-black mb-6 bg-gradient-to-r from-red-500 via-pink-500 to-red-500 bg-clip-text text-transparent leading-tight">
                    Save Lives with Your Blood
                  </h1>
                  <p className="text-xl text-slate-300 mb-8 leading-relaxed">
                    Every donation can save up to three lives. Join our community of heroes today and make a real impact.
                  </p>
                  <button
                    onClick={() => setActiveTab("donate")}
                    className="bg-red-600 hover:bg-red-700 text-white text-lg px-10 py-4 rounded-xl font-bold shadow-lg shadow-red-600/30 transition-all hover:scale-105 duration-300 w-fit"
                  >
                    Donate Now
                  </button>
                </div>
                <div className="rounded-3xl overflow-hidden shadow-2xl border-4 border-slate-800/80 hover:border-red-500/20 transition-all duration-500">
                  <img
                    src="https://images.unsplash.com/photo-1638202993928-7267aad84c31?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwyfHxtZWRpY2FsJTIwZG9jdG9yJTIwaGVhbHRoY2FyZSUyMHByb2Zlc3Npb25hbHxlbnwxfHx8fDE3Nzk5OTM2NTl8MA&ixlib=rb-4.1.0&q=80&w=1080"
                    alt="Healthcare professional"
                    className="w-full h-[250px] sm:h-[350px] md:h-[400px] object-cover"
                  />
                </div>
              </div>

              {/* Real-time Emergency Appeals Panel */}
              {(() => {
                const lowStockItems = inventory.filter(item => item.unitsAvailable < 10);
                const hasAppeals = lowStockItems.length > 0;
                
                return (
                  <div className="mb-12 animate-in fade-in slide-in-from-top-4 duration-500">
                    {hasAppeals ? (
                      <div className="bg-gradient-to-r from-red-950/40 via-amber-950/20 to-red-950/40 border border-red-500/20 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
                        {/* Glow effect */}
                        <div className="absolute -left-20 -top-20 w-40 h-40 bg-red-500/5 rounded-full blur-3xl pointer-events-none animate-pulse"></div>
                        <div className="flex items-center gap-3.5 relative z-10 text-left">
                          <div className="w-10 h-10 rounded-full bg-red-650 flex items-center justify-center text-white shrink-0 animate-pulse border border-red-500/35">
                            <Activity className="w-5 h-5 text-red-100" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-red-400 uppercase tracking-widest leading-none">Emergency Blood Appeal</h4>
                            <p className="text-xs text-slate-350 mt-1 leading-relaxed max-w-2xl">
                              We are experiencing critical inventory shortages for blood groups:{" "}
                              {lowStockItems.map((item) => (
                                <strong key={item.bloodType} className="text-red-400 font-extrabold mx-0.5 bg-red-950/70 border border-red-900/60 px-1.5 py-0.5 rounded text-[10px]">
                                  {item.bloodType} ({item.unitsAvailable} Units)
                                </strong>
                              ))}
                              . Please consider donating today. Every donation saves up to 3 lives.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => setActiveTab("donate")}
                          className="bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase px-5 py-3 rounded-lg transition active:scale-95 cursor-pointer shrink-0 z-10 border border-red-500/30"
                        >
                          Book Rapid Donation
                        </button>
                      </div>
                    ) : (
                      <div className="bg-gradient-to-r from-green-950/25 via-slate-900/60 to-green-950/25 border border-green-500/10 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden text-left">
                        <div className="flex items-center gap-3.5 relative z-10">
                          <div className="w-10 h-10 rounded-full bg-green-950 flex items-center justify-center text-white shrink-0 border border-green-800/30">
                            <Droplet className="w-5 h-5 text-green-400" fill="currentColor" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-green-400 uppercase tracking-widest leading-none">Depot Stocks Fully Stable</h4>
                            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                              Clinical inventory stores are currently stable and cold-chains are fully stocked. Thank you to our dedicated community of heroes!
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => setActiveTab("donate")}
                          className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs uppercase px-5 py-3 rounded-lg transition active:scale-95 cursor-pointer shrink-0 z-10 border border-slate-700"
                        >
                          Register for Future Drives
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Statistics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16 select-none">
                <button
                  onClick={() => setActiveTab("donate")}
                  className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-xl border border-slate-700/60 shadow-lg text-left w-full hover:border-blue-500/35 hover:scale-[1.02] transition duration-250 cursor-pointer focus:ring-2 focus:ring-blue-500/20 outline-none block group"
                  title="Click to register as a donor"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Users className="w-8 h-8 text-blue-400 group-hover:animate-bounce" />
                    <span className="text-3xl font-black text-blue-400">{stats.totalDonors}</span>
                  </div>
                  <h3 className="text-slate-300 text-sm font-semibold">Total Donors</h3>
                </button>

                <button
                  onClick={() => setActiveTab("donate")}
                  className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-xl border border-slate-700/60 shadow-lg text-left w-full hover:border-red-500/35 hover:scale-[1.02] transition duration-250 cursor-pointer focus:ring-2 focus:ring-red-500/20 outline-none block group"
                  title="Click to view donation pathways"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Heart className="w-8 h-8 text-red-400 group-hover:scale-110 transition-transform" fill="currentColor" />
                    <span className="text-3xl font-black text-red-400">{stats.totalDonations}</span>
                  </div>
                  <h3 className="text-slate-300 text-sm font-semibold">Total Donations (Units)</h3>
                </button>

                <button
                  onClick={() => setActiveTab("request")}
                  className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-xl border border-slate-700/60 shadow-lg text-left w-full hover:border-yellow-500/35 hover:scale-[1.02] transition duration-250 cursor-pointer focus:ring-2 focus:ring-yellow-500/20 outline-none block group"
                  title="Click to request blood stock"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Activity className="w-8 h-8 text-yellow-400 group-hover:animate-pulse" />
                    <span className="text-3xl font-black text-yellow-400">{stats.pendingRequests}</span>
                  </div>
                  <h3 className="text-slate-300 text-sm font-semibold">Pending Requests</h3>
                </button>

                <button
                  onClick={() => setActiveTab("request")}
                  className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-xl border border-slate-700/60 shadow-lg text-left w-full hover:border-green-500/35 hover:scale-[1.02] transition duration-250 cursor-pointer focus:ring-2 focus:ring-green-500/20 outline-none block group"
                  title="Click to view request pathways"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Droplet className="w-8 h-8 text-green-400 group-hover:animate-bounce" fill="currentColor" />
                    <span className="text-3xl font-black text-green-400">{stats.totalUnits}</span>
                  </div>
                  <h3 className="text-slate-300 text-sm font-semibold">Available Units</h3>
                </button>
              </div>

              {/* INTERACTIVE CLINICAL TOOLS ROW */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-16 select-none">
                
                {/* INTERACTIVE BLOOD COMPATIBILITY MATRIX */}
                <div className="bg-slate-850/80 p-8 rounded-2xl border border-slate-700/60 shadow-xl flex flex-col justify-between text-left relative overflow-hidden backdrop-blur-sm">
                  {/* Subtle ambient lighting */}
                  <div className="absolute -right-24 -bottom-24 w-48 h-48 bg-blue-500/5 rounded-full blur-3xl pointer-events-none"></div>
                  
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <Droplet className="w-6 h-6 text-red-500" fill="currentColor" />
                      <h3 className="text-xl font-bold text-white tracking-tight">Interactive Compatibility Matrix</h3>
                    </div>
                    <p className="text-xs text-slate-400 mb-6 leading-relaxed">
                      Select your blood type below to visually check which patients can safely receive your red blood cells, and which donors you can receive blood from.
                    </p>
                    
                    {/* Compatibility Selector Grid */}
                    <div className="grid grid-cols-4 gap-2.5 mb-6">
                      {Object.keys(COMPATIBILITY_RULES).map((type) => (
                        <button
                          key={type}
                          onClick={() => setCompatType(type)}
                          className={`py-3 rounded-xl border text-center font-black text-sm transition relative active:scale-95 cursor-pointer ${
                            compatType === type
                              ? "bg-red-600 border-red-500 text-white shadow-lg shadow-red-600/15"
                              : "bg-slate-900 border-slate-750 text-slate-350 hover:bg-slate-800 hover:border-slate-650 hover:text-white"
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>

                    {/* Highlights breakdown */}
                    {compatType && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                        {/* Can Give To */}
                        <div className="bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl text-left">
                          <span className="text-[9px] text-red-400 font-extrabold uppercase tracking-widest leading-none flex items-center gap-1 mb-2">
                            <Heart className="w-3 h-3" fill="currentColor" /> Can Give To:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {COMPATIBILITY_RULES[compatType].give.map(t => (
                              <span key={t} className="px-2 py-0.5 rounded bg-red-950/40 border border-red-900/40 text-red-400 text-xs font-bold font-mono">
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Can Receive From */}
                        <div className="bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl text-left">
                          <span className="text-[9px] text-blue-400 font-extrabold uppercase tracking-widest leading-none flex items-center gap-1 mb-2">
                            <Droplet className="w-3 h-3" fill="currentColor" /> Can Receive From:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {COMPATIBILITY_RULES[compatType].receive.map(t => (
                              <span key={t} className="px-2 py-0.5 rounded bg-blue-950/40 border border-blue-900/40 text-blue-400 text-xs font-bold font-mono">
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {compatType && (
                    <div className="mt-5 p-3.5 bg-slate-900/35 border border-slate-800/60 rounded-xl">
                      <p className="text-xs text-slate-350 leading-relaxed font-semibold italic">
                        "{COMPATIBILITY_RULES[compatType].desc}"
                      </p>
                    </div>
                  )}
                </div>

                {/* DYNAMIC DONATION IMPACT SLIDER */}
                <div className="bg-slate-850/80 p-8 rounded-2xl border border-slate-700/60 shadow-xl flex flex-col justify-between text-left relative overflow-hidden backdrop-blur-sm">
                  <div className="absolute -left-24 -top-24 w-48 h-48 bg-red-500/5 rounded-full blur-3xl pointer-events-none"></div>
                  
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <Heart className="w-6 h-6 text-red-500" fill="currentColor" />
                      <h3 className="text-xl font-bold text-white tracking-tight">Donation Impact Calculator</h3>
                    </div>
                    <p className="text-xs text-slate-400 mb-8 leading-relaxed">
                      Drag the clinical slider below to see how many units of blood you want to donate and discover the profound life-saving impact of your contribution.
                    </p>
                    
                    {/* Impact Calculator Slider */}
                    <div className="space-y-6 mb-8 px-2">
                      <div className="flex justify-between items-baseline">
                        <span className="text-slate-450 text-[10px] uppercase font-bold tracking-widest">Donation Volume</span>
                        <span className="text-red-400 font-mono font-black text-2xl">{impactUnits} {impactUnits === 1 ? "Unit" : "Units"}</span>
                      </div>
                      
                      <input
                        type="range"
                        min="1"
                        max="10"
                        value={impactUnits}
                        onChange={(e) => setImpactUnits(parseInt(e.target.value))}
                        className="w-full h-2 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-red-650"
                      />
                      
                      <div className="flex justify-between text-[10px] font-mono text-slate-500 font-bold">
                        <span>1 Unit</span>
                        <span>5 Units</span>
                        <span>10 Units</span>
                      </div>
                    </div>

                    {/* Impact Stats Grid */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl text-center">
                        <p className="text-3xl font-black text-red-400 animate-in zoom-in duration-200" key={impactUnits}>{impactUnits * 3}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">Lives Saved</p>
                      </div>

                      <div className="bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl flex flex-col justify-center items-center">
                        <div className="flex flex-wrap gap-1 justify-center animate-in zoom-in duration-200" key={impactUnits}>
                          {Array.from({ length: Math.min(3, Math.ceil(impactUnits / 2.5)) }).map((_, i) => (
                            <Heart key={i} className="w-5 h-5 text-red-500 animate-pulse" fill="currentColor" />
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1 text-center">Impact Rating</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 p-3.5 bg-red-950/15 border border-red-900/15 rounded-xl text-xs leading-relaxed text-slate-300">
                    <strong className="text-red-400 font-extrabold uppercase tracking-wider block mb-1">Supported Medical Fulfillments:</strong>
                    Your {impactUnits} units donation is sufficient to support:{" "}
                    {impactUnits >= 8 ? (
                      <span className="font-semibold text-slate-200">2 full organ transplant surgeries, 3 chemotherapy sessions, or up to 6 emergency trauma resuscitations!</span>
                    ) : impactUnits >= 5 ? (
                      <span className="font-semibold text-slate-200">1 full open-heart surgery, 2 oncology infusion treatments, or up to 4 pediatric intensive care transfers.</span>
                    ) : impactUnits >= 3 ? (
                      <span className="font-semibold text-slate-200">1 major orthopedic reconstructive surgery or up to 3 emergency newborn blood exchanges.</span>
                    ) : (
                      <span className="font-semibold text-slate-200">1 urgent emergency pediatric red-cell transfusion log. Every drop counts!</span>
                    )}
                  </div>
                </div>

              </div>

              {/* ELIGIBILITY WIZARD & JOURNEY ROW */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-16 select-none">
                
                {/* DONOR ELIGIBILITY QUICK-QUIZ */}
                <div className="bg-slate-850/80 p-8 rounded-2xl border border-slate-700/60 shadow-xl flex flex-col justify-between text-left relative overflow-hidden backdrop-blur-sm min-h-[420px]">
                  <div className="absolute -right-24 -top-24 w-48 h-48 bg-red-500/5 rounded-full blur-3xl pointer-events-none"></div>
                  
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <ClipboardList className="w-6 h-6 text-red-500" />
                      <h3 className="text-xl font-bold text-white tracking-tight">Donor Eligibility Quick-Quiz</h3>
                    </div>
                    
                    {quizStep === 0 && !quizEligible && (
                      <div className="animate-in fade-in duration-300">
                        <p className="text-xs text-slate-400 mb-6 leading-relaxed">
                          Wondering if you can donate? Take our interactive 4-step quick medical qualification audit. It takes less than 30 seconds to verify your initial eligibility status!
                        </p>
                        
                        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 text-center">
                          <Users className="w-12 h-12 mx-auto text-blue-400 mb-4 opacity-75" />
                          <h4 className="font-bold text-slate-200 mb-2">Check Eligibility Instantly</h4>
                          <p className="text-[10px] text-slate-500 mb-6 leading-relaxed max-w-sm mx-auto">
                            Covers core clinical guidelines such as age boundaries, weight thresholds, iron intervals, and active recovery periods.
                          </p>
                          <button
                            onClick={() => { setQuizStep(1); setQuizEligible(null); }}
                            className="bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase px-6 py-3 rounded-lg transition active:scale-95 cursor-pointer border border-red-500/35"
                          >
                            Start Eligibility Quiz
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Step Cards */}
                    {quizStep === 1 && (
                      <div className="animate-in slide-in-from-right-3 duration-200 text-left">
                        <span className="text-[9px] bg-red-950/40 border border-red-900/30 text-red-400 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">Step 1 of 4: Age Boundary</span>
                        <h4 className="text-base font-bold text-slate-200 mt-4 mb-3">Are you between 17 and 65 years old?</h4>
                        <p className="text-xs text-slate-450 leading-relaxed mb-6">
                          Clinical blood donation protocols require donors to fall within standard legal and medical age limits to ensure donor safety.
                        </p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => setQuizStep(2)}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            Yes, I am
                          </button>
                          <button
                            onClick={() => { setQuizStep(0); setQuizEligible("ineligible"); }}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            No, I am not
                          </button>
                        </div>
                      </div>
                    )}

                    {quizStep === 2 && (
                      <div className="animate-in slide-in-from-right-3 duration-200 text-left">
                        <span className="text-[9px] bg-red-950/40 border border-red-900/30 text-red-400 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">Step 2 of 4: Weight Threshold</span>
                        <h4 className="text-base font-bold text-slate-200 mt-4 mb-3">Do you weigh at least 110 lbs (50 kg)?</h4>
                        <p className="text-xs text-slate-450 leading-relaxed mb-6">
                          Donors must weigh a minimum of 110 lbs. This guarantees a safe total blood volume remains during and after the extraction of a standard clinical unit.
                        </p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => setQuizStep(3)}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            Yes, I do
                          </button>
                          <button
                            onClick={() => { setQuizStep(0); setQuizEligible("ineligible"); }}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            No, I don't
                          </button>
                        </div>
                      </div>
                    )}

                    {quizStep === 3 && (
                      <div className="animate-in slide-in-from-right-3 duration-200 text-left">
                        <span className="text-[9px] bg-red-950/40 border border-red-900/30 text-red-400 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">Step 3 of 4: Donation Interval</span>
                        <h4 className="text-base font-bold text-slate-200 mt-4 mb-3">Have you donated blood in the last 56 days?</h4>
                        <p className="text-xs text-slate-450 leading-relaxed mb-6">
                          The human body requires a minimum interval of 56 days between standard whole-blood donations to completely replenish red blood cells and iron stocks.
                        </p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => { setQuizStep(0); setQuizEligible("ineligible"); }}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            Yes, I have
                          </button>
                          <button
                            onClick={() => setQuizStep(4)}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            No, I haven't
                          </button>
                        </div>
                      </div>
                    )}

                    {quizStep === 4 && (
                      <div className="animate-in slide-in-from-right-3 duration-200 text-left">
                        <span className="text-[9px] bg-red-950/40 border border-red-900/30 text-red-400 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">Step 4 of 4: General Recovery &amp; Vitals</span>
                        <h4 className="text-base font-bold text-slate-200 mt-4 mb-3">Are you feeling healthy today, and free of recent tattoos?</h4>
                        <p className="text-xs text-slate-450 leading-relaxed mb-6">
                          You must be in good health today (no colds, flu, active infections) and have had no new tattoos or body piercings in the last 3 months.
                        </p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => { setQuizStep(0); setQuizEligible("eligible"); }}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            Yes, I'm healthy
                          </button>
                          <button
                            onClick={() => { setQuizStep(0); setQuizEligible("ineligible"); }}
                            className="flex-1 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer active:scale-95"
                          >
                            No, I am not
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Result Screens */}
                    {quizStep === 0 && quizEligible === "eligible" && (
                      <div className="animate-in zoom-in-95 duration-300 text-center">
                        <div className="w-16 h-16 rounded-full bg-green-950 flex items-center justify-center text-green-400 mx-auto mb-4 border border-green-800/40 shadow-lg shadow-green-500/5 animate-bounce">
                          <Check className="w-8 h-8" />
                        </div>
                        <h4 className="text-xl font-extrabold text-white mb-2">🎉 You are Highly Eligible!</h4>
                        <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto mb-6">
                          Awesome! Based on your core indicators, you meet the legal and medical prerequisites for blood donation. Join our team of active community heroes today!
                        </p>
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={() => setActiveTab("donate")}
                            className="bg-green-600 hover:bg-green-500 text-white font-bold text-xs uppercase px-5 py-3 rounded-lg transition active:scale-95 cursor-pointer shadow-lg shadow-green-600/10 border border-green-500/25"
                          >
                            Register as Donor Now
                          </button>
                          <button
                            onClick={() => { setQuizEligible(null); }}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-350 font-bold text-xs uppercase px-4 py-3 rounded-lg transition active:scale-95 cursor-pointer border border-slate-700"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    )}

                    {quizStep === 0 && quizEligible === "ineligible" && (
                      <div className="animate-in zoom-in-95 duration-300 text-center">
                        <div className="w-16 h-16 rounded-full bg-amber-950/50 flex items-center justify-center text-amber-500 mx-auto mb-4 border border-amber-900/35">
                          <AlertTriangle className="w-8 h-8 animate-pulse" />
                        </div>
                        <h4 className="text-xl font-extrabold text-white mb-2">Notice: Temporary Ineligibility</h4>
                        <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto mb-6">
                          You may not be eligible to donate blood at this moment. Don't worry! Many disqualifying factors are temporary (such as donation intervals or brief cold recovery periods).
                        </p>
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={() => { setQuizStep(1); setQuizEligible(null); }}
                            className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs uppercase px-5 py-3 rounded-lg transition active:scale-95 cursor-pointer border border-amber-500/25"
                          >
                            Retry Quiz
                          </button>
                          <button
                            onClick={() => { setQuizEligible(null); }}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-350 font-bold text-xs uppercase px-4 py-3 rounded-lg transition active:scale-95 cursor-pointer border border-slate-700"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* THE 4-STEP DONATION JOURNEY TIMELINE */}
                <div className="bg-slate-850/80 p-8 rounded-2xl border border-slate-700/60 shadow-xl flex flex-col justify-between text-left relative overflow-hidden backdrop-blur-sm min-h-[420px]">
                  <div className="absolute -left-24 -bottom-24 w-48 h-48 bg-blue-500/5 rounded-full blur-3xl pointer-events-none"></div>
                  
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <Activity className="w-6 h-6 text-red-500" />
                      <h3 className="text-xl font-bold text-white tracking-tight">The 4-Step Donation Journey</h3>
                    </div>
                    <p className="text-xs text-slate-400 mb-6 leading-relaxed">
                      First time donating blood? Click through the stages below to understand the secure, medical pathway from entering the clinic to leaving as a hero.
                    </p>

                    {/* Timeline Node Buttons (Responsive Flex-Row to Grid) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6 border border-slate-850 bg-slate-900/50 p-2 rounded-2xl relative z-10">
                      {[
                        { label: "1. Vitals", icon: User },
                        { label: "2. Check", icon: ClipboardList },
                        { label: "3. Donate", icon: Droplet },
                        { label: "4. Rest", icon: Heart }
                      ].map((step, idx) => {
                        const StepIcon = step.icon;
                        const isActive = idx === journeyStep;
                        
                        return (
                          <button
                            key={step.label}
                            onClick={() => setJourneyStep(idx)}
                            className={`py-3.5 px-2 rounded-xl flex flex-col items-center justify-center gap-1.5 transition cursor-pointer active:scale-95 ${
                              isActive
                                ? "bg-red-650 text-white shadow-lg shadow-red-650/15"
                                : "text-slate-450 hover:bg-slate-850 hover:text-slate-200"
                            }`}
                          >
                            <StepIcon className={`w-5 h-5 ${isActive ? "text-white" : "text-slate-500"}`} fill={idx === 2 || idx === 3 ? "currentColor" : "none"} />
                            <span className="text-[10px] font-black tracking-tight">{step.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Step descriptions */}
                    <div className="relative overflow-hidden min-h-[170px]" key={journeyStep}>
                      {journeyStep === 0 && (
                        <div className="animate-in slide-in-from-right-4 duration-300 space-y-3 bg-slate-900/55 p-5 border border-slate-800/80 rounded-2xl text-left">
                          <h4 className="text-sm font-black text-red-400 uppercase tracking-widest">Stage 1: Registration &amp; Vitals</h4>
                          <span className="text-[9px] font-mono text-slate-500 font-extrabold uppercase tracking-wide block">Duration: ~10 Minutes</span>
                          <p className="text-xs text-slate-350 leading-relaxed">
                            Upon arrival, staff verify your identity and contact details. A trained nurse performs a brief vitals check, measuring your blood pressure, temperature, pulse rate, and hemoglobin levels via a quick finger prick test.
                          </p>
                        </div>
                      )}

                      {journeyStep === 1 && (
                        <div className="animate-in slide-in-from-right-4 duration-300 space-y-3 bg-slate-900/55 p-5 border border-slate-800/80 rounded-2xl text-left">
                          <h4 className="text-sm font-black text-red-400 uppercase tracking-widest">Stage 2: Health Screening Interview</h4>
                          <span className="text-[9px] font-mono text-slate-500 font-extrabold uppercase tracking-wide block">Duration: ~5 Minutes</span>
                          <p className="text-xs text-slate-350 leading-relaxed">
                            You'll complete a private medical questionnaire with a hematologist or clinic advisor. This secure step ensures that blood donation is completely safe for you today and guarantees recipient security.
                          </p>
                        </div>
                      )}

                      {journeyStep === 2 && (
                        <div className="animate-in slide-in-from-right-4 duration-300 space-y-3 bg-slate-900/55 p-5 border border-slate-800/80 rounded-2xl text-left">
                          <h4 className="text-sm font-black text-red-400 uppercase tracking-widest">Stage 3: The Donation Process</h4>
                          <span className="text-[9px] font-mono text-slate-500 font-extrabold uppercase tracking-wide block">Duration: ~8-10 Minutes</span>
                          <p className="text-xs text-slate-350 leading-relaxed">
                            You will rest comfortably in an ergonomic clinic lounge chair. Staff cleanse your arm and extract exactly 1 unit (approx 470ml) of whole-blood using sterile single-use supplies. The extraction itself is very rapid and painless.
                          </p>
                        </div>
                      )}

                      {journeyStep === 3 && (
                        <div className="animate-in slide-in-from-right-4 duration-300 space-y-3 bg-slate-900/55 p-5 border border-slate-800/80 rounded-2xl text-left">
                          <h4 className="text-sm font-black text-red-400 uppercase tracking-widest">Stage 4: Refreshments &amp; Recovery</h4>
                          <span className="text-[9px] font-mono text-slate-500 font-extrabold uppercase tracking-wide block">Duration: ~15 Minutes</span>
                          <p className="text-xs text-slate-350 leading-relaxed">
                            After your donation, you will relax in our recovery lounge. Staff provide fresh fruit juices, cookies, and snacks to boost your glucose and fluid levels. You leave our depot with a hero badge, saving up to three patients!
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>

              {/* Call to Action Section */}
              <div className="bg-gradient-to-r from-red-600 via-pink-600 to-red-600 rounded-3xl p-10 text-center shadow-2xl border border-red-500/10">
                <h2 className="text-4xl font-extrabold mb-4">Be a Hero Today</h2>
                <p className="text-lg mb-8 text-white/95 max-w-2xl mx-auto leading-relaxed">
                  Your donation can make a difference. Register as a donor and help save lives in your community.
                </p>
                <div className="flex flex-wrap gap-4 justify-center">
                  <button
                    onClick={() => setActiveTab("donate")}
                    className="bg-white text-red-600 px-8 py-4 rounded-xl font-bold hover:bg-slate-100 hover:shadow-lg transition-all duration-300 hover:scale-105"
                  >
                    Register as Donor
                  </button>
                  <button
                    onClick={() => setActiveTab("request")}
                    className="bg-slate-950 text-white px-8 py-4 rounded-xl font-bold hover:bg-slate-900 border border-slate-800 hover:shadow-lg transition-all duration-300 hover:scale-105"
                  >
                    Request Blood
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === "donate" && <DonorRegistration onSuccess={updateStats} />}
          {activeTab === "request" && <BloodRequest onSuccess={updateStats} />}
        </main>
      </div>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-slate-400 text-sm">
            <p>&copy; 2026 LifeBlood. Saving lives, one donation at a time.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}