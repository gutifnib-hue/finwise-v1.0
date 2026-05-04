import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp,
  Calendar,
  Wallet,
  Zap,
  PiggyBank,
  BarChart3,
  Info,
  Plus,
  Minus,
  X,
  Target,
  Clock,
  Save,
  Edit,
  Trash2,
  Eye,
  CheckCircle,
  AlertCircle,
  Settings,
  Sliders,
  DollarSign
} from "lucide-react";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";
import { useAuth } from "../../../contexts/AuthContext";
import usePermission from "../../../hooks/usePermission";
import toast from "react-hot-toast";
import ConfirmationModal from "../../components/ConfirmationModal";

const SavingsOptimizer = () => {
  const { user, token } = useAuth();
  const {
    canCreateSavingsProjection,
    canViewOwnSavings,
    canViewAllSavings
  } = usePermission();

  const isAdmin = user?.is_admin;
  const canCreate = canCreateSavingsProjection() || isAdmin;

  const [loading, setLoading] = useState(true);
  const [incomeData, setIncomeData] = useState([]);
  const [expenseData, setExpenseData] = useState([]);
  
  const [monthlySavings, setMonthlySavings] = useState(5000);
  const [currentSavings, setCurrentSavings] = useState(25000);
  const [interestRate, setInterestRate] = useState(5);
  const [years, setYears] = useState(10);
  
  const [showRangeSettings, setShowRangeSettings] = useState(false);
  const [ranges, setRanges] = useState({
    monthly: { min: 0, max: 50000, step: 500 },
    current: { min: 0, max: 500000, step: 1000 },
    rate: { min: 0, max: 15, step: 0.5 },
    years: { min: 1, max: 30, step: 1 }
  });
  
  const [inputMode, setInputMode] = useState('slider');
  const [savedScenarios, setSavedScenarios] = useState([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [scenarioName, setScenarioName] = useState('');
  const [selectedScenario, setSelectedScenario] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [scenarioToDelete, setScenarioToDelete] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailScenario, setDetailScenario] = useState(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareScenarios, setCompareScenarios] = useState([]);
  
  const [projectionData, setProjectionData] = useState([]);
  const [summary, setSummary] = useState({
    totalContributions: 0,
    totalInterest: 0,
    finalAmount: 0,
    year1: 0,
    year5: 0,
    year10: 0
  });
  const [comparisonData, setComparisonData] = useState([]);

  useEffect(() => {
    fetchUserData();
    loadSavedScenarios();
  }, []);

  useEffect(() => {
    calculateProjection();
  }, [monthlySavings, currentSavings, interestRate, years]);

  useEffect(() => {
    if (compareScenarios.length > 0) {
      buildComparisonData();
    } else {
      setComparisonData([]);
    }
  }, [compareScenarios]);

 const fetchUserData = async () => {
  setLoading(true);
  try {
    const token = localStorage.getItem("token");
    
    const [incomeRes, expenseRes] = await Promise.all([
      fetch("http://localhost:5000/api/incomes", {
        headers: { Authorization: `Bearer ${token}` }
      }),
      fetch("http://localhost:5000/api/expenses", {
        headers: { Authorization: `Bearer ${token}` }
      })
    ]);

    const incomeDataResult = await incomeRes.json();
    const expenseDataResult = await expenseRes.json();

    const incomes = incomeDataResult.incomes || [];
    const expenses = expenseDataResult.expenses || [];

    // Calculate average monthly savings from last 3 months
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let totalSavings = 0;
    let monthsCount = 0;

    for (let i = 0; i < 3; i++) {
      const date = new Date(currentYear, currentMonth - i, 1);
      const monthIncome = incomes
        .filter(t => t.status === 'approved' && t.active && new Date(t.date).getMonth() === date.getMonth() && new Date(t.date).getFullYear() === date.getFullYear())
        .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

      const monthExpenses = expenses
        .filter(t => t.status === 'approved' && t.active && new Date(t.date).getMonth() === date.getMonth() && new Date(t.date).getFullYear() === date.getFullYear())
        .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

      if (monthIncome > 0 || monthExpenses > 0) {
        totalSavings += (monthIncome - monthExpenses);
        monthsCount++;
      }
    }

    const avgMonthlySavings = monthsCount > 0 ? Math.round(totalSavings / monthsCount) : 5000;
    setMonthlySavings(avgMonthlySavings > 0 ? avgMonthlySavings : 5000);

  } catch (error) {
    console.error("Error fetching user data:", error);
    toast.error("Failed to load your savings data");
  } finally {
    setLoading(false);
  }
};

  const loadSavedScenarios = () => {
    const saved = localStorage.getItem('savingsScenarios');
    if (saved) {
      setSavedScenarios(JSON.parse(saved));
    }
  };

  const saveScenarios = (scenarios) => {
    localStorage.setItem('savingsScenarios', JSON.stringify(scenarios));
    setSavedScenarios(scenarios);
  };

  const calculateProjection = () => {
    const data = [];
    const monthlyRate = interestRate / 100 / 12;
    let balance = currentSavings;
    let totalContributions = 0;
    
    for (let year = 0; year <= years; year++) {
      if (year > 0) {
        for (let month = 0; month < 12; month++) {
          balance = balance * (1 + monthlyRate) + monthlySavings;
          totalContributions += monthlySavings;
        }
      }
      
      data.push({
        year: `Year ${year}`,
        amount: Math.round(balance),
        contributions: Math.round(totalContributions + currentSavings),
        interest: Math.round(balance - totalContributions - currentSavings)
      });
    }

    setProjectionData(data);
    
    setSummary({
      totalContributions: Math.round(totalContributions + currentSavings),
      totalInterest: Math.round(balance - totalContributions - currentSavings),
      finalAmount: Math.round(balance),
      year1: data[1]?.amount || 0,
      year5: data[5]?.amount || 0,
      year10: data[10]?.amount || 0
    });
  };

  const buildComparisonData = () => {
    const maxYears = Math.max(...compareScenarios.map(s => s.years), years);
    const data = [];
    
    for (let year = 0; year <= maxYears; year++) {
      const dataPoint = { year: `Year ${year}` };
      
      if (year <= years) {
        dataPoint['Current'] = projectionData[year]?.amount || 0;
      }
      
      compareScenarios.forEach(scenario => {
        if (year <= scenario.years) {
          const monthlyRate = scenario.interestRate / 100 / 12;
          let balance = scenario.currentSavings;
          
          for (let y = 1; y <= year; y++) {
            for (let month = 0; month < 12; month++) {
              balance = balance * (1 + monthlyRate) + scenario.monthlySavings;
            }
          }
          dataPoint[scenario.name] = Math.round(balance);
        }
      });
      
      data.push(dataPoint);
    }
    
    setComparisonData(data);
  };

  const handleSaveScenario = () => {
    if (!scenarioName.trim()) {
      toast.error('Please enter a name for this scenario');
      return;
    }

    const newScenario = {
      id: Date.now(),
      name: scenarioName,
      monthlySavings,
      currentSavings,
      interestRate,
      years,
      summary,
      projectionData,
      createdAt: new Date().toISOString()
    };

    const updated = [...savedScenarios, newScenario];
    saveScenarios(updated);
    setShowSaveModal(false);
    setScenarioName('');
    toast.success('Scenario saved successfully!');
  };

  const handleLoadScenario = (scenario) => {
    setMonthlySavings(scenario.monthlySavings);
    setCurrentSavings(scenario.currentSavings);
    setInterestRate(scenario.interestRate);
    setYears(scenario.years);
    setSelectedScenario(scenario);
    toast.success(`Loaded: ${scenario.name}`);
  };

  const handleDeleteScenario = () => {
    if (!scenarioToDelete) return;
    
    const updated = savedScenarios.filter(s => s.id !== scenarioToDelete.id);
    saveScenarios(updated);
    setShowDeleteModal(false);
    setScenarioToDelete(null);
    if (selectedScenario?.id === scenarioToDelete.id) setSelectedScenario(null);
    setCompareScenarios(compareScenarios.filter(s => s.id !== scenarioToDelete.id));
    toast.success('Scenario deleted');
  };

  const handleViewDetails = (scenario) => {
    setDetailScenario(scenario);
    setShowDetailModal(true);
  };

  const handleCompareToggle = (scenario) => {
    if (compareScenarios.find(s => s.id === scenario.id)) {
      setCompareScenarios(compareScenarios.filter(s => s.id !== scenario.id));
    } else {
      if (compareScenarios.length < 3) {
        setCompareScenarios([...compareScenarios, scenario]);
        setCompareMode(true);
      } else {
        toast.error('You can compare up to 3 scenarios at once');
      }
    }
  };

  const handleRangeChange = (param, field, value) => {
    setRanges(prev => ({ ...prev, [param]: { ...prev[param], [field]: parseFloat(value) || 0 } }));
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount || 0);
  };

  const handleSliderChange = (setter) => (e) => setter(parseFloat(e.target.value));
  const handleInputChange = (setter) => (e) => setter(parseFloat(e.target.value) || 0);

  if (loading) {
    return (
      <div className="optimizer-loading">
        <div className="optimizer-loading-spinner"></div>
        <p>Loading your savings data...</p>
      </div>
    );
  }

  return (
    <div className="optimizer-container">
      <div className="optimizer-header">
        <div className="optimizer-title-section" style={{ width: '100%', textAlign: 'center' }}>
          <h1>Savings Projections</h1>
          <p>See how your savings can grow over time with compound interest</p>
        </div>
        <div className="optimizer-badge" style={{ marginLeft: 'auto' }}>
          <PiggyBank size={16} />
          <span>Compound Calculator</span>
        </div>
      </div>

      {compareScenarios.length > 0 && (
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: 'linear-gradient(135deg, #6366f120, #8b5cf620)', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <BarChart3 size={20} color="#6366f1" />
            <span style={{ fontWeight: '600' }}>Comparing {compareScenarios.length} scenarios</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {compareScenarios.map(s => (<span key={s.id} style={{ padding: '0.2rem 0.5rem', background: 'var(--card-bg)', borderRadius: '40px', fontSize: '0.8rem' }}>{s.name}</span>))}
            </div>
          </div>
          <button className="btn-secondary" style={{ padding: '0.3rem 1rem' }} onClick={() => setCompareScenarios([])}>Clear Comparison</button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: compareScenarios.length > 0 ? '1fr 1.5fr' : '1fr 1fr', gap: '2rem' }}>
        <div>
          <div className="optimizer-chart-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3>Your Savings Parameters</h3>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className={`optimizer-preset-btn ${inputMode === 'slider' ? 'active' : ''}`} onClick={() => setInputMode('slider')} style={{ padding: '0.3rem 0.8rem' }}><Sliders size={14} /> Sliders</button>
                <button className={`optimizer-preset-btn ${inputMode === 'text' ? 'active' : ''}`} onClick={() => setInputMode('text')} style={{ padding: '0.3rem 0.8rem' }}><DollarSign size={14} /> Manual</button>
                <button className="optimizer-preset-btn" onClick={() => setShowRangeSettings(!showRangeSettings)} style={{ padding: '0.3rem 0.8rem' }}><Settings size={14} /> Range</button>
              </div>
            </div>

            <AnimatePresence>
              {showRangeSettings && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden', marginBottom: '1rem' }}>
                  <div style={{ padding: '1rem', background: 'var(--hover-bg)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                    <h4 style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>Customize Slider Ranges</h4>
                    <div style={{ marginBottom: '1rem' }}><label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Monthly Savings (ETB)</label><div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}><input type="number" value={ranges.monthly.min} onChange={(e) => handleRangeChange('monthly', 'min', e.target.value)} placeholder="Min" style={{ width: '80px', padding: '0.3rem' }} /><span>to</span><input type="number" value={ranges.monthly.max} onChange={(e) => handleRangeChange('monthly', 'max', e.target.value)} placeholder="Max" style={{ width: '80px', padding: '0.3rem' }} /><span>step:</span><input type="number" value={ranges.monthly.step} onChange={(e) => handleRangeChange('monthly', 'step', e.target.value)} placeholder="Step" style={{ width: '60px', padding: '0.3rem' }} /></div></div>
                    <div style={{ marginBottom: '1rem' }}><label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Current Savings (ETB)</label><div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}><input type="number" value={ranges.current.min} onChange={(e) => handleRangeChange('current', 'min', e.target.value)} placeholder="Min" style={{ width: '80px', padding: '0.3rem' }} /><span>to</span><input type="number" value={ranges.current.max} onChange={(e) => handleRangeChange('current', 'max', e.target.value)} placeholder="Max" style={{ width: '80px', padding: '0.3rem' }} /><span>step:</span><input type="number" value={ranges.current.step} onChange={(e) => handleRangeChange('current', 'step', e.target.value)} placeholder="Step" style={{ width: '60px', padding: '0.3rem' }} /></div></div>
                    <div style={{ marginBottom: '1rem' }}><label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Interest Rate (%)</label><div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}><input type="number" value={ranges.rate.min} onChange={(e) => handleRangeChange('rate', 'min', e.target.value)} placeholder="Min" style={{ width: '80px', padding: '0.3rem' }} step="0.1" /><span>to</span><input type="number" value={ranges.rate.max} onChange={(e) => handleRangeChange('rate', 'max', e.target.value)} placeholder="Max" style={{ width: '80px', padding: '0.3rem' }} step="0.1" /><span>step:</span><input type="number" value={ranges.rate.step} onChange={(e) => handleRangeChange('rate', 'step', e.target.value)} placeholder="Step" style={{ width: '60px', padding: '0.3rem' }} step="0.1" /></div></div>
                    <div style={{ marginBottom: '1rem' }}><label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Years</label><div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}><input type="number" value={ranges.years.min} onChange={(e) => handleRangeChange('years', 'min', e.target.value)} placeholder="Min" style={{ width: '80px', padding: '0.3rem' }} /><span>to</span><input type="number" value={ranges.years.max} onChange={(e) => handleRangeChange('years', 'max', e.target.value)} placeholder="Max" style={{ width: '80px', padding: '0.3rem' }} /><span>step:</span><input type="number" value={ranges.years.step} onChange={(e) => handleRangeChange('years', 'step', e.target.value)} placeholder="Step" style={{ width: '60px', padding: '0.3rem' }} /></div></div>
                    <button className="btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} onClick={() => setShowRangeSettings(false)}>Apply Ranges</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            
            <div style={{ marginTop: '1rem' }}>
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><label style={{ color: 'var(--text-secondary)' }}>Monthly Savings</label>{inputMode === 'text' ? <input type="number" value={monthlySavings} onChange={handleInputChange(setMonthlySavings)} min={ranges.monthly.min} max={ranges.monthly.max} step={ranges.monthly.step} style={{ width: '120px', padding: '0.3rem 0.5rem', background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', textAlign: 'right' }} /> : <span style={{ fontWeight: '600', color: '#10b981' }}>{formatCurrency(monthlySavings)}</span>}</div>
                {inputMode === 'slider' && <><input type="range" min={ranges.monthly.min} max={ranges.monthly.max} step={ranges.monthly.step} value={monthlySavings} onChange={handleSliderChange(setMonthlySavings)} style={{ width: '100%', accentColor: '#10b981' }} /><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem', fontSize: '0.8rem', color: 'var(--text-tertiary)' }}><span>{formatCurrency(ranges.monthly.min)}</span><span>{formatCurrency(ranges.monthly.max / 2)}</span><span>{formatCurrency(ranges.monthly.max)}</span></div></>}
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><label style={{ color: 'var(--text-secondary)' }}>Current Savings</label>{inputMode === 'text' ? <input type="number" value={currentSavings} onChange={handleInputChange(setCurrentSavings)} min={ranges.current.min} max={ranges.current.max} step={ranges.current.step} style={{ width: '120px', padding: '0.3rem 0.5rem', background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', textAlign: 'right' }} /> : <span style={{ fontWeight: '600', color: '#6366f1' }}>{formatCurrency(currentSavings)}</span>}</div>
                {inputMode === 'slider' && <><input type="range" min={ranges.current.min} max={ranges.current.max} step={ranges.current.step} value={currentSavings} onChange={handleSliderChange(setCurrentSavings)} style={{ width: '100%', accentColor: '#6366f1' }} /><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem', fontSize: '0.8rem', color: 'var(--text-tertiary)' }}><span>{formatCurrency(ranges.current.min)}</span><span>{formatCurrency(ranges.current.max / 2)}</span><span>{formatCurrency(ranges.current.max)}</span></div></>}
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><label style={{ color: 'var(--text-secondary)' }}>Annual Interest Rate</label>{inputMode === 'text' ? <input type="number" value={interestRate} onChange={handleInputChange(setInterestRate)} min={ranges.rate.min} max={ranges.rate.max} step={ranges.rate.step} style={{ width: '120px', padding: '0.3rem 0.5rem', background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', textAlign: 'right' }} /> : <span style={{ fontWeight: '600', color: '#8b5cf6' }}>{interestRate}%</span>}</div>
                {inputMode === 'slider' && <><input type="range" min={ranges.rate.min} max={ranges.rate.max} step={ranges.rate.step} value={interestRate} onChange={handleSliderChange(setInterestRate)} style={{ width: '100%', accentColor: '#8b5cf6' }} /><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem', fontSize: '0.8rem', color: 'var(--text-tertiary)' }}><span>{ranges.rate.min}%</span><span>{(ranges.rate.max / 2).toFixed(1)}%</span><span>{ranges.rate.max}%</span></div></>}
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><label style={{ color: 'var(--text-secondary)' }}>Projection Period</label>{inputMode === 'text' ? <input type="number" value={years} onChange={handleInputChange(setYears)} min={ranges.years.min} max={ranges.years.max} step={ranges.years.step} style={{ width: '120px', padding: '0.3rem 0.5rem', background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', textAlign: 'right' }} /> : <span style={{ fontWeight: '600', color: '#f59e0b' }}>{years} years</span>}</div>
                {inputMode === 'slider' && <><input type="range" min={ranges.years.min} max={ranges.years.max} step={ranges.years.step} value={years} onChange={handleSliderChange(setYears)} style={{ width: '100%', accentColor: '#f59e0b' }} /><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem', fontSize: '0.8rem', color: 'var(--text-tertiary)' }}><span>{ranges.years.min}y</span><span>{Math.round(ranges.years.max / 2)}y</span><span>{ranges.years.max}y</span></div></>}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
              <button className="btn-primary" style={{ flex: 1 }} onClick={() => setShowSaveModal(true)}><Save size={16} /> Save Scenario</button>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => { setMonthlySavings(5000); setCurrentSavings(25000); setInterestRate(5); setYears(10); }}>Reset</button>
            </div>

            <div style={{ marginTop: '1.5rem' }}>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Quick Presets:</p>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button className="optimizer-preset-btn" onClick={() => { setMonthlySavings(5000); setCurrentSavings(25000); setInterestRate(5); setYears(10); }}>Default</button>
                <button className="optimizer-preset-btn" onClick={() => { setMonthlySavings(10000); setCurrentSavings(50000); setInterestRate(7); setYears(15); }}>Aggressive</button>
                <button className="optimizer-preset-btn" onClick={() => { setMonthlySavings(2000); setCurrentSavings(10000); setInterestRate(3); setYears(20); }}>Conservative</button>
                <button className="optimizer-preset-btn" onClick={() => { setMonthlySavings(15000); setCurrentSavings(100000); setInterestRate(8); setYears(10); }}>High Growth</button>
              </div>
            </div>
          </div>

          {savedScenarios.length > 0 && (
            <div className="optimizer-chart-card" style={{ marginTop: '1rem' }}>
              <h3>Saved Scenarios</h3>
              <div style={{ marginTop: '1rem', maxHeight: '300px', overflowY: 'auto' }}>
                {savedScenarios.map(scenario => (
                  <div key={scenario.id} style={{ padding: '0.75rem', background: selectedScenario?.id === scenario.id ? 'var(--accent-glow)' : 'var(--hover-bg)', borderRadius: '8px', marginBottom: '0.5rem', border: selectedScenario?.id === scenario.id ? '1px solid var(--accent)' : '1px solid transparent', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ flex: 1 }} onClick={() => handleLoadScenario(scenario)}>
                        <div style={{ fontWeight: '500' }}>{scenario.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>{formatCurrency(scenario.monthlySavings)}/mo · {scenario.interestRate}% · {scenario.years}y</div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button className="icon-btn" onClick={() => handleViewDetails(scenario)} title="View Details"><Eye size={14} /></button>
                        <button className="icon-btn" onClick={() => handleCompareToggle(scenario)} title="Compare" style={{ background: compareScenarios.find(s => s.id === scenario.id) ? 'var(--accent)' : 'var(--hover-bg)', color: compareScenarios.find(s => s.id === scenario.id) ? 'white' : 'var(--text-secondary)' }}><BarChart3 size={14} /></button>
                        <button className="icon-btn delete" onClick={() => { setScenarioToDelete(scenario); setShowDeleteModal(true); }} title="Delete"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="optimizer-stat-card" style={{ padding: '1rem' }}><div className="optimizer-stat-icon" style={{ background: '#10b98120', color: '#10b981', width: '40px', height: '40px' }}><PiggyBank size={20} /></div><div className="optimizer-stat-content"><span className="optimizer-stat-label">Final Amount</span><span className="optimizer-stat-value" style={{ fontSize: '1.25rem' }}>{formatCurrency(summary.finalAmount)}</span></div></div>
            <div className="optimizer-stat-card" style={{ padding: '1rem' }}><div className="optimizer-stat-icon" style={{ background: '#6366f120', color: '#6366f1', width: '40px', height: '40px' }}><Wallet size={20} /></div><div className="optimizer-stat-content"><span className="optimizer-stat-label">You Contributed</span><span className="optimizer-stat-value" style={{ fontSize: '1.25rem' }}>{formatCurrency(summary.totalContributions)}</span></div></div>
            <div className="optimizer-stat-card" style={{ padding: '1rem' }}><div className="optimizer-stat-icon" style={{ background: '#8b5cf620', color: '#8b5cf6', width: '40px', height: '40px' }}><TrendingUp size={20} /></div><div className="optimizer-stat-content"><span className="optimizer-stat-label">Interest Earned</span><span className="optimizer-stat-value" style={{ fontSize: '1.25rem' }}>{formatCurrency(summary.totalInterest)}</span></div></div>
            <div className="optimizer-stat-card" style={{ padding: '1rem' }}><div className="optimizer-stat-icon" style={{ background: '#f59e0b20', color: '#f59e0b', width: '40px', height: '40px' }}><Clock size={20} /></div><div className="optimizer-stat-content"><span className="optimizer-stat-label">Years</span><span className="optimizer-stat-value" style={{ fontSize: '1.25rem' }}>{years}</span></div></div>
          </div>

          <div className="optimizer-chart-card">
            <h3>{compareScenarios.length > 0 ? 'Scenario Comparison' : 'Savings Growth Over Time'}</h3>
            <div className="optimizer-chart-container" style={{ height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                {compareScenarios.length > 0 ? (
                  <LineChart data={comparisonData} margin={{ top: 20, right: 30, left: 20, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="year" stroke="var(--text-tertiary)" />
                    <YAxis stroke="var(--text-tertiary)" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Legend />
                    <Line type="monotone" dataKey="Current" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    {compareScenarios.map((scenario, index) => { const colors = ['#6366f1', '#8b5cf6', '#f59e0b']; return <Line key={scenario.id} type="monotone" dataKey={scenario.name} stroke={colors[index % colors.length]} strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />; })}
                  </LineChart>
                ) : (
                  <AreaChart data={projectionData} margin={{ top: 20, right: 30, left: 20, bottom: 10 }}>
                    <defs><linearGradient id="savingsGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="year" stroke="var(--text-tertiary)" />
                    <YAxis stroke="var(--text-tertiary)" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Area type="monotone" dataKey="amount" stroke="#10b981" fill="url(#savingsGradient)" strokeWidth={2} name="Total Savings" />
                    <Line type="monotone" dataKey="contributions" stroke="#6366f1" strokeWidth={2} strokeDasharray="5 5" name="Your Contributions" />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          <div className="optimizer-chart-card" style={{ marginTop: '1rem' }}>
            <h3>Key Milestones</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginTop: '1rem' }}>
              <div style={{ textAlign: 'center', padding: '1rem', background: 'var(--hover-bg)', borderRadius: '12px' }}><div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Year 1</div><div style={{ fontSize: '1.1rem', fontWeight: '600', color: '#10b981' }}>{formatCurrency(summary.year1)}</div></div>
              <div style={{ textAlign: 'center', padding: '1rem', background: 'var(--hover-bg)', borderRadius: '12px' }}><div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Year 5</div><div style={{ fontSize: '1.1rem', fontWeight: '600', color: '#6366f1' }}>{formatCurrency(summary.year5)}</div></div>
              <div style={{ textAlign: 'center', padding: '1rem', background: 'var(--hover-bg)', borderRadius: '12px' }}><div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Year 10</div><div style={{ fontSize: '1.1rem', fontWeight: '600', color: '#8b5cf6' }}>{formatCurrency(summary.year10)}</div></div>
            </div>
          </div>

          <div className="optimizer-chart-card" style={{ marginTop: '1rem' }}>
            <h3>Year by Year Breakdown</h3>
            <div style={{ maxHeight: '200px', overflowY: 'auto', marginTop: '1rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr style={{ borderBottom: '1px solid var(--border-color)' }}><th style={{ textAlign: 'left', padding: '0.5rem', color: 'var(--text-secondary)' }}>Year</th><th style={{ textAlign: 'right', padding: '0.5rem', color: 'var(--text-secondary)' }}>Amount</th><th style={{ textAlign: 'right', padding: '0.5rem', color: 'var(--text-secondary)' }}>Contributions</th><th style={{ textAlign: 'right', padding: '0.5rem', color: 'var(--text-secondary)' }}>Interest</th></tr></thead>
                <tbody>{projectionData.map((item, index) => (<tr key={index} style={{ borderBottom: index < projectionData.length - 1 ? '1px solid var(--border-color)' : 'none' }}><td style={{ padding: '0.5rem', color: 'var(--text-primary)' }}>{item.year}</td><td style={{ textAlign: 'right', padding: '0.5rem', color: '#10b981', fontWeight: '500' }}>{formatCurrency(item.amount)}</td><td style={{ textAlign: 'right', padding: '0.5rem', color: '#6366f1' }}>{formatCurrency(item.contributions)}</td><td style={{ textAlign: 'right', padding: '0.5rem', color: '#8b5cf6' }}>{formatCurrency(item.interest)}</td></tr>))}</tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showSaveModal && (
          <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowSaveModal(false)}>
            <motion.div className="modal-content small" initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h2>Save Scenario</h2><button className="close-btn" onClick={() => setShowSaveModal(false)}><X size={20} /></button></div>
              <div className="form-group"><label>Scenario Name</label><input type="text" value={scenarioName} onChange={(e) => setScenarioName(e.target.value)} placeholder="e.g., Retirement, House Down Payment" autoFocus className="form-input" /></div>
              <div style={{ background: 'var(--hover-bg)', padding: '1rem', borderRadius: '12px', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>Monthly Savings:</span><span style={{ fontWeight: '600', color: '#10b981' }}>{formatCurrency(monthlySavings)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>Current Savings:</span><span style={{ fontWeight: '600', color: '#6366f1' }}>{formatCurrency(currentSavings)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>Interest Rate:</span><span style={{ fontWeight: '600', color: '#8b5cf6' }}>{interestRate}%</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>Years:</span><span style={{ fontWeight: '600', color: '#f59e0b' }}>{years}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}><span style={{ color: 'var(--text-secondary)' }}>Final Amount:</span><span style={{ fontWeight: '700', color: '#10b981' }}>{formatCurrency(summary.finalAmount)}</span></div>
              </div>
              <div className="modal-actions"><button type="button" className="btn-secondary" onClick={() => setShowSaveModal(false)}>Cancel</button><button type="button" className="btn-primary" onClick={handleSaveScenario}>Save Scenario</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDetailModal && detailScenario && (
          <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowDetailModal(false)}>
            <motion.div className="modal-content" initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h2>{detailScenario.name}</h2><button className="close-btn" onClick={() => setShowDetailModal(false)}><X size={20} /></button></div>
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                  <div style={{ background: 'var(--hover-bg)', padding: '1rem', borderRadius: '12px' }}><div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Monthly Savings</div><div style={{ fontSize: '1.2rem', fontWeight: '600', color: '#10b981' }}>{formatCurrency(detailScenario.monthlySavings)}</div></div>
                  <div style={{ background: 'var(--hover-bg)', padding: '1rem', borderRadius: '12px' }}><div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Current Savings</div><div style={{ fontSize: '1.2rem', fontWeight: '600', color: '#6366f1' }}>{formatCurrency(detailScenario.currentSavings)}</div></div>
                  <div style={{ background: 'var(--hover-bg)', padding: '1rem', borderRadius: '12px' }}><div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Interest Rate</div><div style={{ fontSize: '1.2rem', fontWeight: '600', color: '#8b5cf6' }}>{detailScenario.interestRate}%</div></div>
                  <div style={{ background: 'var(--hover-bg)', padding: '1rem', borderRadius: '12px' }}><div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Years</div><div style={{ fontSize: '1.2rem', fontWeight: '600', color: '#f59e0b' }}>{detailScenario.years}</div></div>
                </div>
                <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Results</h4>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>Final Amount:</span><span style={{ fontWeight: '600', color: '#10b981' }}>{formatCurrency(detailScenario.summary.finalAmount)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>You Contributed:</span><span style={{ fontWeight: '600', color: '#6366f1' }}>{formatCurrency(detailScenario.summary.totalContributions)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>Interest Earned:</span><span style={{ fontWeight: '600', color: '#8b5cf6' }}>{formatCurrency(detailScenario.summary.totalInterest)}</span></div>
                </div>
              </div>
              <div className="modal-actions"><button type="button" className="btn-secondary" onClick={() => setShowDetailModal(false)}>Close</button><button type="button" className="btn-primary" onClick={() => { handleLoadScenario(detailScenario); setShowDetailModal(false); }}>Load This Scenario</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmationModal isOpen={showDeleteModal} onClose={() => { setShowDeleteModal(false); setScenarioToDelete(null); }} onConfirm={handleDeleteScenario} title="Delete Scenario" message={`Are you sure you want to delete "${scenarioToDelete?.name}"? This action cannot be undone.`} confirmText="Delete" cancelText="Cancel" type="danger" />

      <div style={{ marginTop: '2rem', padding: '1rem', background: 'var(--hover-bg)', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
        <Info size={16} color="#6366f1" />
        <span>Projections assume monthly compounding and consistent monthly savings. Actual results may vary based on market conditions and your actual savings rate.</span>
      </div>
    </div>
  );
};

export default SavingsOptimizer;